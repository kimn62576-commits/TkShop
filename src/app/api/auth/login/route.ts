import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { verifyPassword, signToken, setAuthCookie } from "@/lib/auth";
import {
  checkAuthRateLimit,
  clearAdminVaultCookie,
  getRequestMeta,
  recordAuthAttempt,
  recordUserSecurityLog,
} from "@/lib/admin-security";
import { UserRole } from "@/types";

const loginSchema = z.object({
  email: z.string().email("Email không hợp lệ"),
  password: z.string().min(1, "Vui lòng nhập mật khẩu"),
  rememberMe: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const { ipAddress, userAgent } = getRequestMeta(req);
    const body = await req.json();
    const validated = loginSchema.safeParse(body);

    if (!validated.success) {
      const msg = validated.error.issues?.[0]?.message || "Dữ liệu không hợp lệ";
      return NextResponse.json({ error: msg }, { status: 400 });
    }

    const { email, password, rememberMe = true } = validated.data;
    const normalizedEmail = email.toLowerCase().trim();

    const rate = await checkAuthRateLimit({
      identifier: normalizedEmail,
      attemptType: "PASSWORD",
      ipAddress,
      maxIdentifierAttempts: 5,
      maxIpAttempts: 15,
      windowMinutes: 15,
    });

    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: {
        profile: true,
        wallet: true,
      },
    });

    if (!rate.allowed) {
      await recordAuthAttempt({
        identifier: normalizedEmail,
        attemptType: "PASSWORD",
        ipAddress,
        userAgent,
        success: false,
        reason: "RATE_LIMITED",
      });
      if (user) {
        await recordUserSecurityLog({
          userId: user.id,
          eventType: "LOGIN_BLOCKED",
          status: "BLOCKED",
          details: `Bị chặn do thử sai quá nhiều lần (${ipAddress})`,
          ipAddress,
          userAgent,
        });
      }
      return NextResponse.json(
        { error: rate.reason || "Quá nhiều lần đăng nhập thất bại. Vui lòng thử lại sau." },
        { status: 429 }
      );
    }

    if (!user) {
      await recordAuthAttempt({
        identifier: normalizedEmail,
        attemptType: "PASSWORD",
        ipAddress,
        userAgent,
        success: false,
        reason: "USER_NOT_FOUND",
      });
      return NextResponse.json(
        { error: "Email hoặc mật khẩu không chính xác." },
        { status: 401 }
      );
    }

    if (user.isBanned) {
      await recordAuthAttempt({
        identifier: normalizedEmail,
        attemptType: "PASSWORD",
        ipAddress,
        userAgent,
        success: false,
        reason: "BANNED",
      });
      await recordUserSecurityLog({
        userId: user.id,
        eventType: "LOGIN_BLOCKED",
        status: "BLOCKED",
        details: `Tài khoản đang bị khóa: ${user.banReason || "Vi phạm"}`,
        ipAddress,
        userAgent,
      });
      return NextResponse.json(
        { error: `Tài khoản của bạn đã bị khóa. Lý do: ${user.banReason || "Vi phạm điều khoản cộng đồng"}` },
        { status: 403 }
      );
    }

    if (!user.passwordHash) {
      return NextResponse.json(
        { error: "Tài khoản này được đăng ký qua liên kết mạng xã hội (Google/Discord/...). Vui lòng sử dụng nút đăng nhập tương ứng." },
        { status: 400 }
      );
    }

    const isMatch = await verifyPassword(password, user.passwordHash);
    if (!isMatch) {
      await recordAuthAttempt({
        identifier: normalizedEmail,
        attemptType: "PASSWORD",
        ipAddress,
        userAgent,
        success: false,
        reason: "INVALID_PASSWORD",
      });
      await recordUserSecurityLog({
        userId: user.id,
        eventType: "LOGIN_FAILED",
        status: "FAILED",
        details: `Sai mật khẩu (còn ${Math.max(0, rate.remaining - 1)} lần thử)`,
        ipAddress,
        userAgent,
      });
      return NextResponse.json(
        {
          error: `Email hoặc mật khẩu không chính xác. Còn ${Math.max(0, rate.remaining - 1)} lần thử trước khi tạm khóa.`,
        },
        { status: 401 }
      );
    }

    const now = new Date();
    await Promise.all([
      prisma.user.update({
        where: { id: user.id },
        data: {
          lastLoginAt: now,
          lastSeenAt: now,
          lastIp: ipAddress,
        },
      }),
      recordAuthAttempt({
        identifier: normalizedEmail,
        attemptType: "PASSWORD",
        ipAddress,
        userAgent,
        success: true,
        reason: "OK",
      }),
      recordUserSecurityLog({
        userId: user.id,
        eventType: "LOGIN_SUCCESS",
        status: "SUCCESS",
        details: `Đăng nhập thành công (${user.role})`,
        ipAddress,
        userAgent,
      }),
    ]);

    const token = signToken({
      userId: user.id,
      email: user.email,
      role: user.role as UserRole,
      tokenVersion: user.tokenVersion,
    });

    await setAuthCookie(token, rememberMe);

    const res = NextResponse.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        displayName: user.profile?.displayName || user.email.split("@")[0],
        avatarUrl: user.profile?.avatarUrl,
        robloxUsername: user.profile?.robloxUsername,
        walletBalance: user.wallet?.balance || 0,
        hasAdminPin: Boolean(user.adminPinHash),
      },
    });
    // Xóa cookie 2FA Admin cũ mỗi lần đăng nhập mới để bắt buộc mở Vault lại
    clearAdminVaultCookie(res);
    return res;
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json(
      { error: "Lỗi đăng nhập máy chủ. Vui lòng thử lại sau." },
      { status: 500 }
    );
  }
}
