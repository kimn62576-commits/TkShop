import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminSession } from "@/lib/admin-security";
import { recordAdminLog } from "@/lib/admin-logger";
import { hashPassword } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireAdminSession(req);
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const userId = params.id;
    if (!userId) {
      return NextResponse.json({ error: "Thiếu User ID" }, { status: 400 });
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        profile: true,
        accounts: {
          select: {
            id: true,
            provider: true,
            providerAccountId: true,
            createdAt: true,
          },
        },
        wallet: {
          include: {
            transactions: {
              orderBy: { createdAt: "desc" },
              take: 50,
            },
          },
        },
        orders: {
          orderBy: { createdAt: "desc" },
          take: 30,
          include: {
            items: {
              include: {
                product: { select: { id: true, title: true, slug: true } },
              },
            },
          },
        },
        deposits: {
          orderBy: { createdAt: "desc" },
          take: 30,
        },
        cardDeposits: {
          orderBy: { createdAt: "desc" },
          take: 30,
        },
        gachaPlays: {
          orderBy: { createdAt: "desc" },
          take: 30,
        },
        downloadLogs: {
          orderBy: { downloadedAt: "desc" },
          take: 30,
          include: {
            product: { select: { id: true, title: true, slug: true } },
          },
        },
        securityLogs: {
          orderBy: { createdAt: "desc" },
          take: 40,
        },
        licenses: {
          orderBy: { createdAt: "desc" },
          take: 30,
          include: {
            product: { select: { id: true, title: true, slug: true } },
          },
        },
        supportTickets: {
          orderBy: { createdAt: "desc" },
          take: 20,
          select: {
            id: true,
            ticketNumber: true,
            subject: true,
            category: true,
            priority: true,
            status: true,
            createdAt: true,
          },
        },
        _count: {
          select: {
            orders: true,
            deposits: true,
            cardDeposits: true,
            gachaPlays: true,
            downloadLogs: true,
            securityLogs: true,
            supportTickets: true,
            reviews: true,
            referrals: true,
          },
        },
      },
    });

    if (!user) {
      return NextResponse.json({ error: "Không tìm thấy người dùng." }, { status: 404 });
    }

    const [loginAttempts, adminAuditLogs] = await Promise.all([
      prisma.loginAttempt.findMany({
        where: {
          OR: [{ identifier: user.email }, { identifier: `pin:${user.id}` }],
        },
        orderBy: { createdAt: "desc" },
        take: 25,
      }),
      prisma.adminLog.findMany({
        where: { targetId: user.id },
        orderBy: { createdAt: "desc" },
        take: 20,
        include: {
          admin: {
            select: {
              email: true,
              profile: { select: { displayName: true } },
            },
          },
        },
      }),
    ]);

    const hashPreview = user.passwordHash
      ? `${user.passwordHash.slice(0, 14)}••••••${user.passwordHash.slice(-6)}`
      : null;

    const canModifySensitive =
      session.role === "SUPER_ADMIN" || user.role !== "SUPER_ADMIN";

    return NextResponse.json({
      canModifySensitive,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        isBanned: user.isBanned,
        banReason: user.banReason,
        emailVerified: user.emailVerified,
        hasPassword: Boolean(user.passwordHash),
        passwordHashMasked: hashPreview,
        hasAdminPin: Boolean(user.adminPinHash),
        tokenVersion: user.tokenVersion,
        referralCode: user.referralCode,
        lastLoginAt: user.lastLoginAt,
        lastSeenAt: user.lastSeenAt,
        lastIp: user.lastIp,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
        profile: user.profile,
        accounts: user.accounts,
        wallet: user.wallet || {
          balance: 0,
          totalDeposited: 0,
          totalSpent: 0,
          spinTickets: 0,
          transactions: [],
        },
        orders: user.orders,
        deposits: user.deposits,
        cardDeposits: user.cardDeposits,
        gachaPlays: user.gachaPlays,
        downloadLogs: user.downloadLogs,
        securityLogs: user.securityLogs,
        licenses: user.licenses,
        supportTickets: user.supportTickets,
        loginAttempts,
        adminAuditLogs,
        counts: user._count,
      },
    });
  } catch (error: any) {
    console.error("Inspect user error:", error);
    return NextResponse.json(
      { error: error.message || "Không thể tải dữ liệu inspect người dùng" },
      { status: 500 }
    );
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireAdminSession(req);
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const userId = params.id;
    const body = await req.json().catch(() => ({}));
    const action = String(body?.action || "");

    const targetUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, role: true },
    });

    if (!targetUser) {
      return NextResponse.json({ error: "Không tìm thấy tài khoản." }, { status: 404 });
    }

    if (targetUser.role === "SUPER_ADMIN" && session.role !== "SUPER_ADMIN") {
      return NextResponse.json(
        { error: "Chỉ Super Admin mới được phép thao tác bảo mật trên tài khoản Super Admin." },
        { status: 403 }
      );
    }

    const ipAddress = req.headers.get("x-forwarded-for") || "unknown";

    if (action === "SET_PASSWORD") {
      const newPassword = String(body?.newPassword || "");
      const revokeSessions = body?.revokeSessions !== false;

      if (newPassword.length < 6) {
        return NextResponse.json(
          { error: "Mật khẩu mới phải có ít nhất 6 ký tự." },
          { status: 400 }
        );
      }

      const passwordHash = await hashPassword(newPassword);

      await prisma.$transaction([
        prisma.user.update({
          where: { id: userId },
          data: {
            passwordHash,
            ...(revokeSessions ? { tokenVersion: { increment: 1 } } : {}),
          },
        }),
        prisma.userSecurityLog.create({
          data: {
            userId,
            eventType: "PASSWORD_CHANGED",
            status: "SUCCESS",
            details: `Admin (${session.email}) đặt lại mật khẩu tài khoản`,
            ipAddress,
          },
        }),
      ]);

      await recordAdminLog({
        adminId: session.id,
        action: "ADMIN_SET_USER_PASSWORD",
        targetType: "USER",
        targetId: userId,
        details: { email: targetUser.email, revokeSessions },
        ipAddress,
      });

      return NextResponse.json({
        success: true,
        message: `Đã đặt mật khẩu mới cho ${targetUser.email}!`,
      });
    }

    if (action === "REVOKE_SESSIONS") {
      await prisma.$transaction([
        prisma.user.update({
          where: { id: userId },
          data: { tokenVersion: { increment: 1 } },
        }),
        prisma.userSecurityLog.create({
          data: {
            userId,
            eventType: "SESSIONS_REVOKED",
            status: "SUCCESS",
            details: `Admin (${session.email}) ép đăng xuất mọi thiết bị`,
            ipAddress,
          },
        }),
      ]);

      await recordAdminLog({
        adminId: session.id,
        action: "ADMIN_REVOKE_USER_SESSIONS",
        targetType: "USER",
        targetId: userId,
        details: { email: targetUser.email },
        ipAddress,
      });

      return NextResponse.json({
        success: true,
        message: `Đã đăng xuất toàn bộ phiên đăng nhập của ${targetUser.email}!`,
      });
    }

    return NextResponse.json({ error: "Hành động không hợp lệ." }, { status: 400 });
  } catch (error: any) {
    console.error("Inspect user POST error:", error);
    return NextResponse.json(
      { error: error.message || "Không thể xử lý yêu cầu" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireAdminSession(req);
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const userId = params.id;
    if (!userId) {
      return NextResponse.json({ error: "Thiếu User ID" }, { status: 400 });
    }

    if (userId === session.id) {
      return NextResponse.json(
        { error: "Không thể tự xóa tài khoản Admin đang đăng nhập." },
        { status: 400 }
      );
    }

    const targetUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, role: true },
    });

    if (!targetUser) {
      return NextResponse.json({ error: "Không tìm thấy người dùng." }, { status: 404 });
    }

    if (
      (targetUser.role === "SUPER_ADMIN" || targetUser.role === "ADMIN") &&
      session.role !== "SUPER_ADMIN"
    ) {
      return NextResponse.json(
        { error: "Chỉ SUPER_ADMIN mới có quyền xóa tài khoản Admin khác." },
        { status: 403 }
      );
    }

    await prisma.user.delete({ where: { id: userId } });

    await recordAdminLog({
      adminId: session.id,
      action: "DELETE_USER",
      targetType: "USER",
      targetId: userId,
      details: { email: targetUser.email, role: targetUser.role },
      ipAddress: req.headers.get("x-forwarded-for"),
    });

    return NextResponse.json({
      success: true,
      message: `Đã xóa vĩnh viễn tài khoản ${targetUser.email}.`,
    });
  } catch (error: any) {
    console.error("Delete user error:", error);
    return NextResponse.json(
      { error: error.message || "Không thể xóa tài khoản người dùng" },
      { status: 500 }
    );
  }
}
