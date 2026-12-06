import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getSessionFromRequest,
  hashPassword,
  setAuthCookie,
  signToken,
  verifyPassword,
} from "@/lib/auth";
import { getRequestMeta, recordUserSecurityLog } from "@/lib/admin-security";
import { maskSerial } from "@/lib/card-service";
import { getInstallVideoMap } from "@/lib/install-video-service";
import { UserRole } from "@/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Tự động đánh dấu EXPIRED cho các đơn VietQR đã hết hạn của người dùng
  await prisma.deposit.updateMany({
    where: {
      userId: session.id,
      status: "PENDING",
      expiresAt: { lt: new Date() },
    },
    data: {
      status: "EXPIRED",
      adminNotes: "Quá thời hạn 15 phút không chuyển khoản",
    },
  });

  const user = await prisma.user.findUnique({
    where: { id: session.id },
    select: {
      id: true,
      email: true,
      role: true,
      isBanned: true,
      createdAt: true,
      lastLoginAt: true,
      lastSeenAt: true,
      profile: true,
      wallet: {
        include: {
          transactions: {
            orderBy: { createdAt: "desc" },
            take: 100,
          },
        },
      },
      orders: {
        orderBy: { createdAt: "desc" },
        take: 100,
        include: {
          items: {
            include: {
              product: {
                include: {
                  category: true,
                  files: {
                    orderBy: { createdAt: "desc" },
                    select: {
                      id: true,
                      productId: true,
                      fileName: true,
                      fileSize: true,
                      fileFormat: true,
                      version: true,
                      isLatest: true,
                      createdAt: true,
                    },
                  },
                  images: { where: { isThumbnail: true }, take: 1 },
                },
              },
            },
          },
        },
      },
      deposits: {
        orderBy: { createdAt: "desc" },
        take: 100,
        select: {
          id: true,
          transactionCode: true,
          amount: true,
          provider: true,
          status: true,
          bankName: true,
          bankAccountNumber: true,
          transferContent: true,
          adminNotes: true,
          completedAt: true,
          expiresAt: true,
          createdAt: true,
        },
      },
      cardDeposits: {
        orderBy: { createdAt: "desc" },
        take: 100,
      },
      downloadLogs: {
        orderBy: { downloadedAt: "desc" },
        take: 50,
        include: {
          product: {
            select: { title: true, slug: true },
          },
        },
      },
      securityLogs: {
        orderBy: { createdAt: "desc" },
        take: 50,
      },
      _count: {
        select: {
          orders: true,
          deposits: true,
          cardDeposits: true,
          wishlists: true,
          supportTickets: true,
        },
      },
    },
  });

  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  // Che bớt PIN/Serial khi trả về trong profile & gắn Video hướng dẫn cho từng Asset đã mua
  const sanitizedCards = (user.cardDeposits || []).map((c) => ({
    ...c,
    pin: "••••••••" + c.pin.slice(-4),
    serial: maskSerial(c.serial),
  }));

  const purchasedIds = (user.orders || []).flatMap((o) =>
    (o.items || []).map((it) => it.product?.id).filter((id): id is string => Boolean(id))
  );
  const installVideoMap = await getInstallVideoMap(purchasedIds);
  const ordersWithVideos = (user.orders || []).map((o) => ({
    ...o,
    items: (o.items || []).map((it) =>
      it.product
        ? {
            ...it,
            product: {
              ...it.product,
              installVideoUrl: installVideoMap.get(it.product.id) || null,
            },
          }
        : it
    ),
  }));

  return NextResponse.json({
    user: {
      ...user,
      orders: ordersWithVideos,
      cardDeposits: sanitizedCards,
    },
  });
}

export async function PUT(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { ipAddress, userAgent } = getRequestMeta(req);
    const {
      displayName,
      robloxUsername,
      bio,
      avatarUrl,
      currentPassword,
      newPassword,
    } = await req.json();

    if (newPassword) {
      if (String(newPassword).length < 6) {
        return NextResponse.json(
          { error: "Mật khẩu mới phải có ít nhất 6 ký tự." },
          { status: 400 }
        );
      }

      if (!currentPassword) {
        return NextResponse.json(
          { error: "Vui lòng nhập mật khẩu hiện tại." },
          { status: 400 }
        );
      }

      const user = await prisma.user.findUnique({ where: { id: session.id } });
      if (!user)
        return NextResponse.json({ error: "User not found" }, { status: 404 });

      if (user.passwordHash) {
        const isMatch = await verifyPassword(currentPassword, user.passwordHash);
        if (!isMatch) {
          return NextResponse.json(
            { error: "Mật khẩu hiện tại không đúng." },
            { status: 400 }
          );
        }
      }

      const passwordHash = await hashPassword(newPassword);
      const updated = await prisma.user.update({
        where: { id: session.id },
        data: {
          passwordHash,
          tokenVersion: { increment: 1 },
        },
      });

      const refreshedToken = signToken({
        userId: updated.id,
        email: updated.email,
        role: updated.role as UserRole,
        tokenVersion: updated.tokenVersion,
      });
      await setAuthCookie(refreshedToken, true);

      await recordUserSecurityLog({
        userId: session.id,
        eventType: "PASSWORD_CHANGED",
        status: "SUCCESS",
        details: "Người dùng tự đổi mật khẩu tài khoản",
        ipAddress,
        userAgent,
      });
    }

    const updatedProfile = await prisma.userProfile.upsert({
      where: { userId: session.id },
      update: {
        ...(displayName && { displayName }),
        ...(robloxUsername !== undefined && { robloxUsername }),
        ...(bio !== undefined && { bio }),
        ...(avatarUrl !== undefined && { avatarUrl }),
      },
      create: {
        userId: session.id,
        displayName: displayName || session.email.split("@")[0],
        robloxUsername: robloxUsername || null,
        bio: bio || null,
        avatarUrl: avatarUrl || null,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Cập nhật thông tin thành công!",
      profile: updatedProfile,
    });
  } catch (error: any) {
    console.error("Profile update error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to update profile" },
      { status: 500 }
    );
  }
}
