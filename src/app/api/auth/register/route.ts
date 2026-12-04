import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword, setAuthCookie, signToken } from "@/lib/auth";
import { UserRole } from "@/types";

const registerSchema = z.object({
  email: z.string().email("Email không hợp lệ"),
  password: z.string().min(6, "Mật khẩu phải có ít nhất 6 ký tự"),
  displayName: z.string().min(2, "Tên hiển thị phải có ít nhất 2 ký tự"),
  robloxUsername: z.string().optional(),
  referralCode: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const validated = registerSchema.safeParse(body);

    if (!validated.success) {
      const msg = validated.error.issues?.[0]?.message || "Dữ liệu đăng ký không hợp lệ";
      return NextResponse.json({ error: msg }, { status: 400 });
    }

    const { email, password, displayName, robloxUsername, referralCode } = validated.data;

    // Check if email already registered
    const existing = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });

    if (existing) {
      return NextResponse.json(
        { error: "Email này đã được sử dụng. Vui lòng đăng nhập hoặc dùng email khác." },
        { status: 400 }
      );
    }

    let referredById: string | null = null;
    if (referralCode && referralCode.trim()) {
      const referrer = await prisma.user.findUnique({
        where: { referralCode: referralCode.trim().toUpperCase() },
        select: { id: true },
      });
      if (referrer) {
        referredById = referrer.id;
      }
    }

    const cleanPrefix = displayName.replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(0, 4) || "TKS";
    const myReferralCode = `${cleanPrefix}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

    const passwordHash = await hashPassword(password);

    // Create user, profile, and initial wallet in a transaction
    const newUser = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: email.toLowerCase(),
          passwordHash,
          role: "USER",
          referralCode: myReferralCode,
          referredById,
          profile: {
            create: {
              displayName,
              robloxUsername: robloxUsername || null,
            },
          },
          wallet: {
            create: {
              balance: 0,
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

      // Welcome Notification
      await tx.notification.create({
        data: {
          userId: user.id,
          title: "Chào mừng bạn đến với TKSHOP.VN! 🚀",
          message: "Khám phá các Assets, Scripts và Systems đỉnh cao phục vụ xây dựng game Roblox chuyên nghiệp.",
          type: "INFO",
          link: "/marketplace",
        },
      });

      if (referredById) {
        await tx.notification.create({
          data: {
            userId: referredById,
            title: "Bạn vừa mời được 1 thành viên mới!",
            message: `${displayName} vừa đăng ký qua link giới thiệu của bạn. Bạn sẽ nhận 5% hoa hồng khi bạn ấy mua hàng!`,
            type: "INFO",
            link: "/dashboard/affiliate",
          },
        });
      }

      return user;
    });

    const token = signToken({
      userId: newUser.id,
      email: newUser.email,
      role: newUser.role as UserRole,
      tokenVersion: newUser.tokenVersion,
    });

    await setAuthCookie(token);

    return NextResponse.json({
      success: true,
      user: {
        id: newUser.id,
        email: newUser.email,
        role: newUser.role,
        displayName: newUser.profile?.displayName,
        robloxUsername: newUser.profile?.robloxUsername,
        walletBalance: newUser.wallet?.balance || 0,
      },
    });
  } catch (error) {
    console.error("Register error:", error);
    return NextResponse.json(
      { error: "Đã xảy ra lỗi trong quá trình đăng ký. Vui lòng thử lại." },
      { status: 500 }
    );
  }
}
