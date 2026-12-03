import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth";
import {
  checkAuthRateLimit,
  getRequestMeta,
  recordAuthAttempt,
  recordUserSecurityLog,
} from "@/lib/admin-security";
import { sendPasswordResetEmail } from "@/lib/mailer";
import { sendDiscordNotification } from "@/lib/discord";

export const dynamic = "force-dynamic";

const requestResetSchema = z.object({
  email: z.string().email("Email không hợp lệ"),
});

const confirmResetSchema = z.object({
  email: z.string().email("Email không hợp lệ"),
  code: z.string().trim().min(6, "Mã OTP gồm 6 chữ số").max(12),
  newPassword: z.string().min(6, "Mật khẩu mới tối thiểu 6 ký tự").max(128),
});

function sha256(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

// POST: Gửi mã OTP đặt lại mật khẩu qua Email (Resend / SMTP)
export async function POST(req: NextRequest) {
  try {
    const { ipAddress, userAgent } = getRequestMeta(req);
    const body = await req.json();
    const parsed = requestResetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues?.[0]?.message || "Email không hợp lệ" },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase().trim();
    const rate = await checkAuthRateLimit({
      identifier: `reset:${email}`,
      attemptType: "PASSWORD",
      ipAddress,
      maxIdentifierAttempts: 5,
      maxIpAttempts: 15,
      windowMinutes: 15,
    });

    if (!rate.allowed) {
      return NextResponse.json(
        { error: rate.reason || "Bạn gửi quá nhiều yêu cầu. Vui lòng thử lại sau." },
        { status: 429 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email },
      include: { profile: true },
    });

    if (!user || user.isBanned) {
      // Không tiết lộ tồn tại tài khoản để tránh user enumeration
      return NextResponse.json({
        success: true,
        message: "Nếu email này tồn tại trên hệ thống, mã OTP khôi phục đã được gửi tới hộp thư của bạn.",
      });
    }

    const otpCode = String(crypto.randomInt(100000, 999999));
    const tokenHash = sha256(`${email}:${otpCode}`);
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
        ipAddress,
      },
    });

    const origin =
      req.headers.get("origin") ||
      process.env.NEXT_PUBLIC_APP_URL ||
      "https://tk-shop-sooty.vercel.app";
    const resetUrl = `${origin.replace(/\/+$/, "")}/forgot-password?email=${encodeURIComponent(
      email
    )}&code=${otpCode}`;

    const mailRes = await sendPasswordResetEmail({
      to: email,
      displayName: user.profile?.displayName || email.split("@")[0],
      otpCode,
      resetUrl,
    });

    await Promise.all([
      recordUserSecurityLog({
        userId: user.id,
        eventType: "PASSWORD_RESET_REQUESTED",
        status: mailRes.sent ? "INFO" : "FAILED",
        details: mailRes.sent
          ? `Đã gửi OTP qua ${mailRes.provider}`
          : `Chưa gửi được email (${mailRes.reason})`,
        ipAddress,
        userAgent,
      }),
      sendDiscordNotification({
        title: "🔑 Yêu Cầu Quên Mật Khẩu",
        level: "INFO",
        fields: [
          { name: "Email", value: email, inline: true },
          {
            name: "Kênh Email",
            value: mailRes.sent ? `Đã gửi (${mailRes.provider})` : `Chưa cấu hình (${mailRes.reason})`,
            inline: true,
          },
          { name: "IP", value: ipAddress, inline: true },
        ],
      }),
    ]);

    if (!mailRes.sent && mailRes.reason === "EMAIL_NOT_CONFIGURED") {
      return NextResponse.json(
        {
          error:
            "Máy chủ chưa cấu hình Resend API Key hoặc SMTP Email. Admin vui lòng cấu hình trong /admin/settings hoặc biến môi trường.",
          code: "EMAIL_NOT_CONFIGURED",
        },
        { status: 503 }
      );
    }

    return NextResponse.json({
      success: true,
      message:
        "Mã OTP 6 số khôi phục mật khẩu đã được gửi qua Email (hiệu lực 15 phút). Vui lòng kiểm tra cả thư mục Spam.",
    });
  } catch (error) {
    console.error("Forgot password POST error:", error);
    return NextResponse.json(
      { error: "Lỗi xử lý yêu cầu đặt lại mật khẩu" },
      { status: 500 }
    );
  }
}

// PUT: Xác nhận mã OTP & đặt lại mật khẩu mới
export async function PUT(req: NextRequest) {
  try {
    const { ipAddress, userAgent } = getRequestMeta(req);
    const body = await req.json();
    const parsed = confirmResetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues?.[0]?.message || "Dữ liệu không hợp lệ" },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase().trim();
    const code = parsed.data.code.trim();
    const identifier = `reset:${email}`;

    const rate = await checkAuthRateLimit({
      identifier,
      attemptType: "PASSWORD",
      ipAddress,
      maxIdentifierAttempts: 5,
      maxIpAttempts: 15,
      windowMinutes: 15,
    });
    if (!rate.allowed) {
      return NextResponse.json(
        { error: rate.reason || "Nhập sai quá nhiều lần. Vui lòng thử lại sau." },
        { status: 429 }
      );
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || user.isBanned) {
      return NextResponse.json(
        { error: "Mã xác nhận hoặc email không đúng" },
        { status: 400 }
      );
    }

    const expectedHash = sha256(`${email}:${code}`);
    const tokenRecord = await prisma.passwordResetToken.findFirst({
      where: {
        userId: user.id,
        tokenHash: expectedHash,
        usedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
    });

    if (!tokenRecord) {
      await recordAuthAttempt({
        identifier,
        attemptType: "PASSWORD",
        ipAddress,
        userAgent,
        success: false,
        reason: "INVALID_RESET_OTP",
      });
      return NextResponse.json(
        { error: "Mã OTP không đúng hoặc đã hết hạn." },
        { status: 400 }
      );
    }

    if (
      (user.role === "ADMIN" || user.role === "SUPER_ADMIN") &&
      parsed.data.newPassword.length < 12
    ) {
      return NextResponse.json(
        { error: "Tài khoản Admin yêu cầu mật khẩu tối thiểu 12 ký tự." },
        { status: 400 }
      );
    }

    const newHash = await hashPassword(parsed.data.newPassword);
    await prisma.$transaction(async (tx) => {
      await tx.passwordResetToken.update({
        where: { id: tokenRecord.id },
        data: { usedAt: new Date() },
      });
      await tx.user.update({
        where: { id: user.id },
        data: {
          passwordHash: newHash,
          tokenVersion: { increment: 1 },
        },
      });
    });

    await Promise.all([
      recordAuthAttempt({
        identifier,
        attemptType: "PASSWORD",
        ipAddress,
        userAgent,
        success: true,
        reason: "PASSWORD_RESET_OK",
      }),
      recordUserSecurityLog({
        userId: user.id,
        eventType: "PASSWORD_RESET_EMAIL",
        status: "SUCCESS",
        details: "Đặt lại mật khẩu thành công qua OTP Email & thu hồi phiên cũ",
        ipAddress,
        userAgent,
      }),
    ]);

    return NextResponse.json({
      success: true,
      message: "Đặt lại mật khẩu thành công! Bạn có thể đăng nhập bằng mật khẩu mới ngay.",
    });
  } catch (error) {
    console.error("Forgot password PUT error:", error);
    return NextResponse.json(
      { error: "Lỗi cập nhật mật khẩu mới" },
      { status: 500 }
    );
  }
}
