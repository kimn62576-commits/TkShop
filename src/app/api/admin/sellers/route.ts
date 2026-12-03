import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth";
import { recordAdminLog } from "@/lib/admin-logger";
import { recordUserSecurityLog, requireAdminSession } from "@/lib/admin-security";

export const dynamic = "force-dynamic";

function generateSellerPassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789@#!";
  let out = "";
  for (let i = 0; i < 12; i++) {
    out += chars[crypto.randomInt(0, chars.length)];
  }
  return out;
}

const createSellerSchema = z.object({
  email: z.string().email("Email không hợp lệ"),
  displayName: z.string().trim().min(2, "Tên Seller tối thiểu 2 ký tự").max(60),
  robloxUsername: z.string().trim().max(50).optional().nullable(),
  password: z.string().min(8, "Mật khẩu Seller tối thiểu 8 ký tự").optional(),
});

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAdminSession(req);
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim();

    const where: any = { role: "SELLER" };
    if (q) {
      where.OR = [
        { email: { contains: q } },
        { profile: { displayName: { contains: q } } },
        { profile: { robloxUsername: { contains: q } } },
      ];
    }

    const [sellers, feeSetting, candidateUsers] = await Promise.all([
      prisma.user.findMany({
        where,
        orderBy: { createdAt: "desc" },
        include: {
          profile: true,
          wallet: true,
          sellerProducts: {
            select: {
              id: true,
              status: true,
              salesCount: true,
              price: true,
            },
          },
        },
      }),
      prisma.websiteSetting.findUnique({ where: { key: "SELLER_FEE_PERCENT" } }),
      prisma.user.findMany({
        where: { role: "USER", isBanned: false },
        take: 30,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          email: true,
          profile: { select: { displayName: true } },
        },
      }),
    ]);

    const sellerIds = sellers.map((s) => s.id);
    const orderItems =
      sellerIds.length > 0
        ? await prisma.orderItem.findMany({
            where: {
              order: { status: "COMPLETED" },
              product: { sellerId: { in: sellerIds } },
            },
            select: {
              price: true,
              product: { select: { sellerId: true } },
            },
          })
        : [];

    const revenueMap = new Map<string, number>();
    for (const item of orderItems) {
      const sid = item.product?.sellerId;
      if (sid) {
        revenueMap.set(sid, (revenueMap.get(sid) || 0) + (item.price || 0));
      }
    }

    const feePercent = Math.max(
      0,
      Math.min(50, parseFloat(feeSetting?.value || "20") || 0)
    );

    return NextResponse.json({
      sellers: sellers.map((s) => ({
        id: s.id,
        email: s.email,
        displayName: s.profile?.displayName || s.email.split("@")[0],
        robloxUsername: s.profile?.robloxUsername || "",
        isBanned: s.isBanned,
        banReason: s.banReason,
        createdAt: s.createdAt,
        lastLoginAt: s.lastLoginAt,
        lastSeenAt: s.lastSeenAt,
        lastIp: s.lastIp,
        walletBalance: s.wallet?.balance || 0,
        totalProducts: s.sellerProducts.length,
        publishedCount: s.sellerProducts.filter((p) => p.status === "PUBLISHED").length,
        pendingCount: s.sellerProducts.filter((p) => p.status === "PENDING_REVIEW").length,
        rejectedCount: s.sellerProducts.filter((p) => p.status === "REJECTED").length,
        totalSales: s.sellerProducts.reduce((sum, p) => sum + (p.salesCount || 0), 0),
        grossRevenue: revenueMap.get(s.id) || 0,
      })),
      candidateUsers: candidateUsers.map((u) => ({
        id: u.id,
        email: u.email,
        displayName: u.profile?.displayName || u.email,
      })),
      sellerFeePercent: feePercent,
    });
  } catch (error) {
    console.error("Admin sellers GET error:", error);
    return NextResponse.json(
      { error: "Không thể tải danh sách Seller" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdminSession(req);
    if (!auth.ok) return auth.response;
    const { session, ipAddress } = auth;

    const body = await req.json();

    // Trường hợp nâng cấp một tài khoản USER có sẵn thành SELLER
    if (body?.upgradeUserId) {
      const target = await prisma.user.findUnique({
        where: { id: body.upgradeUserId },
        include: { profile: true },
      });
      if (!target) {
        return NextResponse.json({ error: "Không tìm thấy người dùng" }, { status: 404 });
      }
      if (target.role === "ADMIN" || target.role === "SUPER_ADMIN") {
        return NextResponse.json(
          { error: "Không thể hạ quyền tài khoản Admin thành Seller" },
          { status: 400 }
        );
      }

      const updated = await prisma.user.update({
        where: { id: target.id },
        data: {
          role: "SELLER",
          tokenVersion: { increment: 1 },
        },
      });

      await Promise.all([
        prisma.notification.create({
          data: {
            userId: target.id,
            title: "Bạn đã được cấp quyền Seller!",
            message:
              "Tài khoản của bạn đã được Admin kích hoạt Kênh Người Bán. Hãy vào mục Kênh Người Bán để đăng sản phẩm.",
            type: "SUCCESS",
            link: "/dashboard/seller",
          },
        }),
        recordUserSecurityLog({
          userId: target.id,
          eventType: "ROLE_PROMOTED_SELLER",
          status: "INFO",
          details: `Admin ${session.email} cấp quyền SELLER`,
          ipAddress,
        }),
        recordAdminLog({
          adminId: session.id,
          action: "PROMOTE_SELLER",
          targetType: "SELLER",
          targetId: target.id,
          details: { email: target.email },
          ipAddress,
        }),
      ]);

      return NextResponse.json({
        success: true,
        message: `Đã nâng cấp ${target.email} thành tài khoản Seller!`,
        seller: updated,
      });
    }

    // Trường hợp Admin tạo mới hoàn toàn tài khoản Seller để cấp cho Seller
    const parsed = createSellerSchema.safeParse({
      ...body,
      password: body?.password ? String(body.password) : undefined,
    });
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues?.[0]?.message || "Thông tin tạo Seller không hợp lệ" },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase().trim();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "Email này đã tồn tại trên hệ thống. Bạn có thể nâng cấp từ danh sách user có sẵn." },
        { status: 400 }
      );
    }

    const plainPassword = parsed.data.password?.trim() || generateSellerPassword();
    const passwordHash = await hashPassword(plainPassword);

    const created = await prisma.$transaction(async (tx) => {
      const u = await tx.user.create({
        data: {
          email,
          passwordHash,
          role: "SELLER",
          emailVerified: new Date(),
          tokenVersion: 1,
          profile: {
            create: {
              displayName: parsed.data.displayName,
              robloxUsername: parsed.data.robloxUsername || null,
              bio: "Seller đối tác chính thức trên TKSHOP.VN",
            },
          },
          wallet: {
            create: {
              balance: 0,
              totalDeposited: 0,
              totalSpent: 0,
            },
          },
          notifications: {
            create: {
              title: "Chào mừng Seller đến với TKSHOP.VN!",
              message:
                "Tài khoản Seller của bạn đã sẵn sàng. Vào Kênh Người Bán để đăng sản phẩm (sẽ hiển thị sau khi Admin kiểm duyệt).",
              type: "SUCCESS",
              link: "/dashboard/seller",
            },
          },
        },
        include: { profile: true },
      });
      return u;
    });

    await Promise.all([
      recordUserSecurityLog({
        userId: created.id,
        eventType: "SELLER_CREATED",
        status: "SUCCESS",
        details: `Admin ${session.email} khởi tạo tài khoản Seller`,
        ipAddress,
      }),
      recordAdminLog({
        adminId: session.id,
        action: "CREATE_SELLER_ACCOUNT",
        targetType: "SELLER",
        targetId: created.id,
        details: { email: created.email, displayName: parsed.data.displayName },
        ipAddress,
      }),
    ]);

    return NextResponse.json({
      success: true,
      message: "Đã tạo tài khoản Seller mới! Hãy copy thông tin bên dưới để cấp cho Seller.",
      credentials: {
        email: created.email,
        password: plainPassword,
        displayName: parsed.data.displayName,
        role: "SELLER",
      },
      seller: {
        id: created.id,
        email: created.email,
      },
    });
  } catch (error: any) {
    console.error("Admin create seller error:", error);
    return NextResponse.json(
      { error: error.message || "Không thể tạo tài khoản Seller" },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const auth = await requireAdminSession(req);
    if (!auth.ok) return auth.response;
    const { session, ipAddress } = auth;

    const body = await req.json();
    const { action } = body;

    if (action === "UPDATE_FEE") {
      const fee = Math.max(0, Math.min(50, Number(body.feePercent ?? 0)));
      await prisma.websiteSetting.upsert({
        where: { key: "SELLER_FEE_PERCENT" },
        update: { value: String(fee), description: "Phí sàn chia sẻ doanh thu Seller (%)" },
        create: {
          key: "SELLER_FEE_PERCENT",
          value: String(fee),
          description: "Phí sàn chia sẻ doanh thu Seller (%)",
        },
      });
      await recordAdminLog({
        adminId: session.id,
        action: "UPDATE_SELLER_FEE",
        targetType: "SETTING",
        details: { sellerFeePercent: fee },
        ipAddress,
      });
      return NextResponse.json({
        success: true,
        sellerFeePercent: fee,
        message: `Đã cập nhật mức phí sàn Seller: ${fee}%`,
      });
    }

    const { sellerId } = body;
    if (!sellerId) {
      return NextResponse.json({ error: "Thiếu Seller ID" }, { status: 400 });
    }

    const target = await prisma.user.findUnique({ where: { id: sellerId } });
    if (!target) {
      return NextResponse.json({ error: "Không tìm thấy Seller" }, { status: 404 });
    }
    if (target.role === "ADMIN" || target.role === "SUPER_ADMIN") {
      return NextResponse.json(
        { error: "Không thể thao tác tài khoản Admin tại đây" },
        { status: 403 }
      );
    }

    if (action === "RESET_PASSWORD") {
      const newPass = body.newPassword?.trim() || generateSellerPassword();
      if (newPass.length < 8) {
        return NextResponse.json(
          { error: "Mật khẩu mới tối thiểu 8 ký tự" },
          { status: 400 }
        );
      }
      const passwordHash = await hashPassword(newPass);
      await prisma.user.update({
        where: { id: sellerId },
        data: {
          passwordHash,
          tokenVersion: { increment: 1 },
        },
      });
      await Promise.all([
        recordUserSecurityLog({
          userId: sellerId,
          eventType: "PASSWORD_RESET_BY_ADMIN",
          status: "INFO",
          details: `Admin ${session.email} đặt lại mật khẩu Seller`,
          ipAddress,
        }),
        recordAdminLog({
          adminId: session.id,
          action: "RESET_SELLER_PASSWORD",
          targetType: "SELLER",
          targetId: sellerId,
          details: { email: target.email },
          ipAddress,
        }),
      ]);

      return NextResponse.json({
        success: true,
        credentials: {
          email: target.email,
          password: newPass,
        },
        message: "Đã cấp mật khẩu mới và đăng xuất các phiên cũ của Seller!",
      });
    }

    if (action === "REVOKE_SELLER_ROLE") {
      await prisma.user.update({
        where: { id: sellerId },
        data: {
          role: "USER",
          tokenVersion: { increment: 1 },
        },
      });
      if (body.hideProducts) {
        await prisma.product.updateMany({
          where: { sellerId, status: { in: ["PUBLISHED", "PENDING_REVIEW"] } },
          data: { status: "ARCHIVED", reviewNote: "Admin thu hồi quyền Seller" },
        });
      }
      await recordAdminLog({
        adminId: session.id,
        action: "REVOKE_SELLER_ROLE",
        targetType: "SELLER",
        targetId: sellerId,
        details: { email: target.email, hideProducts: Boolean(body.hideProducts) },
        ipAddress,
      });
      return NextResponse.json({
        success: true,
        message: "Đã thu hồi quyền Seller về USER.",
      });
    }

    // Mặc định: khóa / mở khóa Seller
    const isBanned = Boolean(body.isBanned);
    const banReason = isBanned
      ? body.banReason?.trim() || "Vi phạm quy định Seller"
      : null;

    await prisma.user.update({
      where: { id: sellerId },
      data: {
        isBanned,
        banReason,
        tokenVersion: { increment: 1 },
      },
    });

    if (isBanned && body.hideProducts) {
      await prisma.product.updateMany({
        where: { sellerId, status: { in: ["PUBLISHED", "PENDING_REVIEW"] } },
        data: { status: "ARCHIVED", reviewNote: `Tài khoản Seller bị khóa: ${banReason}` },
      });
    }

    await Promise.all([
      recordUserSecurityLog({
        userId: sellerId,
        eventType: isBanned ? "SELLER_BANNED" : "SELLER_UNBANNED",
        status: isBanned ? "BLOCKED" : "SUCCESS",
        details: isBanned ? banReason : "Admin mở khóa tài khoản Seller",
        ipAddress,
      }),
      recordAdminLog({
        adminId: session.id,
        action: isBanned ? "BAN_SELLER" : "UNBAN_SELLER",
        targetType: "SELLER",
        targetId: sellerId,
        details: { email: target.email, isBanned, banReason },
        ipAddress,
      }),
    ]);

    return NextResponse.json({
      success: true,
      message: isBanned
        ? "Đã khóa tài khoản Seller và thu hồi phiên đăng nhập."
        : "Đã mở khóa tài khoản Seller!",
    });
  } catch (error: any) {
    console.error("Admin sellers PUT error:", error);
    return NextResponse.json(
      { error: error.message || "Lỗi cập nhật Seller" },
      { status: 500 }
    );
  }
}
