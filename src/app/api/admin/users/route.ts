import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { requireAdminSession } from "@/lib/admin-security";
import { recordAdminLog } from "@/lib/admin-logger";
import { hashPassword } from "@/lib/auth";

const ALLOWED_ROLES = new Set(["USER", "DEMO_TESTER", "SELLER", "ADMIN", "SUPER_ADMIN"]);

export async function GET(req: NextRequest) {
  const auth = await requireAdminSession(req);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q") || "";
  const role = searchParams.get("role");

  const where: any = {};
  if (q) {
    where.OR = [
      { id: { contains: q, mode: "insensitive" } },
      { email: { contains: q, mode: "insensitive" } },
      { profile: { displayName: { contains: q, mode: "insensitive" } } },
      { profile: { robloxUsername: { contains: q, mode: "insensitive" } } },
    ];
  }
  if (role) {
    where.role = role;
  }

  const users = await prisma.user.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      profile: true,
      wallet: true,
      accounts: {
        select: { provider: true },
      },
      _count: {
        select: {
          orders: true,
          deposits: true,
          cardDeposits: true,
          securityLogs: true,
          gachaPlays: true,
          downloadLogs: true,
        },
      },
    },
  });

  return NextResponse.json({
    users: users.map((u) => ({
      id: u.id,
      email: u.email,
      role: u.role,
      isBanned: u.isBanned,
      banReason: u.banReason,
      createdAt: u.createdAt,
      lastLoginAt: u.lastLoginAt,
      lastSeenAt: u.lastSeenAt,
      lastIp: u.lastIp,
      hasPassword: Boolean(u.passwordHash),
      oauthProviders: u.accounts.map((a) => a.provider),
      hasAdminPin: Boolean(u.adminPinHash),
      displayName: u.profile?.displayName || "N/A",
      robloxUsername: u.profile?.robloxUsername || "N/A",
      avatarUrl: u.profile?.avatarUrl,
      walletBalance: u.wallet?.balance || 0,
      spinTickets: u.wallet?.spinTickets || 0,
      totalOrders: u._count.orders,
      totalDeposits: u._count.deposits,
      totalCardDeposits: u._count.cardDeposits,
      totalSecurityLogs: u._count.securityLogs,
      totalGachaPlays: u._count.gachaPlays,
      totalDownloads: u._count.downloadLogs,
    })),
  });
}

export async function PUT(req: NextRequest) {
  try {
    const auth = await requireAdminSession(req);
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const { userId, role, isBanned, banReason } = await req.json();
    if (!userId) {
      return NextResponse.json({ error: "User ID required" }, { status: 400 });
    }

    const targetUser = await prisma.user.findUnique({ where: { id: userId } });
    if (!targetUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (role !== undefined && !ALLOWED_ROLES.has(String(role))) {
      return NextResponse.json({ error: "Vai trò không hợp lệ" }, { status: 400 });
    }

    // Security Check: Normal ADMIN cannot modify SUPER_ADMIN or grant SUPER_ADMIN
    if (session.role !== "SUPER_ADMIN") {
      if (targetUser.role === "SUPER_ADMIN") {
        return NextResponse.json({ error: "Chỉ Super Admin mới có quyền quản lý tài khoản Super Admin." }, { status: 403 });
      }
      if (role === "SUPER_ADMIN") {
        return NextResponse.json({ error: "Bạn không có quyền cấp quyền Super Admin." }, { status: 403 });
      }
    }

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: {
        ...(role && { role }),
        ...(isBanned !== undefined && { isBanned }),
        ...(banReason !== undefined && { banReason }),
        ...(role || isBanned ? { tokenVersion: { increment: 1 } } : {}),
      },
    });

    await recordAdminLog({
      adminId: session.id,
      action: isBanned !== undefined ? (isBanned ? "BAN_USER" : "UNBAN_USER") : "UPDATE_USER_ROLE",
      targetType: "USER",
      targetId: userId,
      details: { role, isBanned, banReason },
      ipAddress: req.headers.get("x-forwarded-for"),
    });

    return NextResponse.json({ success: true, user: updatedUser });
  } catch (error: any) {
    console.error("Update user error:", error);
    return NextResponse.json({ error: error.message || "Failed to update user" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdminSession(req);
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const body = await req.json();
    const rawEmail = String(body?.email || "").trim().toLowerCase();
    const rawPassword = String(body?.password || "").trim();
    const displayName = String(body?.displayName || "").trim() || "Demo Tester TKSHOP";
    const initialBalance = Math.max(0, Math.min(50_000_000, Math.round(Number(body?.initialBalance) || 0)));
    const initialTickets = Math.max(0, Math.min(200, Math.floor(Number(body?.initialTickets) || 0)));

    if (!rawEmail || !rawEmail.includes("@")) {
      return NextResponse.json({ error: "Email không hợp lệ" }, { status: 400 });
    }
    if (rawPassword.length < 6) {
      return NextResponse.json({ error: "Mật khẩu tối thiểu 6 ký tự" }, { status: 400 });
    }

    const existing = await prisma.user.findUnique({ where: { email: rawEmail } });
    if (existing) {
      return NextResponse.json({ error: `Email "${rawEmail}" đã tồn tại trên hệ thống!` }, { status: 400 });
    }

    const passwordHash = await hashPassword(rawPassword);
    const refCode = `DEMO-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

    const created = await prisma.user.create({
      data: {
        email: rawEmail,
        passwordHash,
        role: "DEMO_TESTER",
        referralCode: refCode,
        profile: {
          create: {
            displayName,
          },
        },
        wallet: {
          create: {
            balance: initialBalance,
            spinTickets: initialTickets,
            totalDeposited: 0,
            totalSpent: 0,
          },
        },
      },
      include: {
        profile: true,
        wallet: true,
      },
    });

    await recordAdminLog({
      adminId: session.id,
      action: "CREATE_DEMO_TESTER",
      targetType: "USER",
      targetId: created.id,
      details: { email: created.email, displayName, initialBalance, initialTickets },
      ipAddress: req.headers.get("x-forwarded-for"),
    });

    return NextResponse.json({
      success: true,
      user: {
        id: created.id,
        email: created.email,
        role: created.role,
        displayName: created.profile?.displayName || displayName,
        walletBalance: created.wallet?.balance || 0,
        spinTickets: created.wallet?.spinTickets || 0,
      },
    });
  } catch (error: any) {
    console.error("Create demo tester error:", error);
    return NextResponse.json(
      { error: error.message || "Không thể tạo tài khoản Demo Tester" },
      { status: 500 }
    );
  }
}
