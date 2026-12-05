import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";
import {
  checkAuthRateLimit,
  getRequestMeta,
  recordAuthAttempt,
  recordUserSecurityLog,
} from "@/lib/admin-security";
import {
  getAdmin2FaEmail,
  getMailConfig,
  maskEmailAddress,
  sendAdminVaultOtpEmail,
} from "@/lib/mailer";

export const dynamic = "force-dynamic";

export function hashAdminOtpToken(userId: string, otp: string): string {
  const digest = crypto
    .createHash("sha256")
    .update(`tkshop_admin_vault_otp:${userId}:${otp.trim()}`)
    .digest("hex");
  return `ADMIN_2FA:${digest}`;
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }
    if (session.role !== "ADMIN" && session.role !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { ipAddress, userAgent } = getRequestMeta(req);
    const identifier = `otp_send:${session.id}`;
    const rate = await checkAuthRateLimit({
      identifier,
      attemptType: "ADMIN_PIN",
      ipAddress,
      maxIdentifierAttempts: 6,
      maxIpAttempts: 15,
      windowMinutes: 15,
    });

    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: rate.reason || "Gửi mã OTP quá nhiều lần, vui lòng đợi vài phút.",
          retryAfterSeconds: rate.retryAfterSeconds,
        },
        { status: 429 }
      );
    }

    // Cooldown 45 giây giữa các lần gửi OTP
    const recentToken = await prisma.passwordResetToken.findFirst({
      where: {
        userId: session.id,
        tokenHash: { startsWith: "ADMIN_2FA:" },
        usedAt: null,
        createdAt: { gt: new Date(Date.now() - 45 * 1000) },
      },
      orderBy: { createdAt: "desc" },
    });

    if (recentToken) {
      const elapsedSec = Math.floor((Date.now() - recentToken.createdAt.getTime()) / 1000);
      const waitSec = Math.max(1, 45 - elapsedSec);
      return NextResponse.json(
        {
          error: `Vui lòng đợi ${waitSec} giây trước khi yêu cầu gửi lại mã mới.`,
          retryAfterSeconds: waitSec,
        },
        { status: 429 }
      );
    }

    const targetEmail = await getAdmin2FaEmail();
    const targetEmailMasked = maskEmailAddress(targetEmail);
    const mailCfg = await getMailConfig();
    const isConfigured = Boolean(
      mailCfg.resendApiKey || (mailCfg.smtpHost && mailCfg.smtpUser && mailCfg.smtpPass)
    );

    if (!isConfigured) {
      return NextResponse.json(
        {
          error:
            `Chưa cấu hình Resend API Key hoặc Gmail SMTP nên chưa thể gửi email tới ${targetEmail}. Hãy mở khóa bằng Mã PIN cố định dự phòng rồi cấu hình Email trong Cài Đặt Hệ Thống (/admin/settings).`,
          code: "EMAIL_NOT_CONFIGURED",
          targetEmailMasked,
        },
        { status: 422 }
      );
    }

    const otpCode = String(crypto.randomInt(100000, 999999));
    const tokenHash = hashAdminOtpToken(session.id, otpCode);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 phút

    await prisma.$transaction(async (tx) => {
      // Vô hiệu hóa các mã OTP Admin cũ chưa sử dụng
      await tx.passwordResetToken.updateMany({
        where: {
          userId: session.id,
          tokenHash: { startsWith: "ADMIN_2FA:" },
          usedAt: null,
        },
        data: { usedAt: new Date() },
      });

      await tx.passwordResetToken.create({
        data: {
          userId: session.id,
          tokenHash,
          expiresAt,
          ipAddress,
        },
      });
    });

    const mailRes = await sendAdminVaultOtpEmail({
      to: targetEmail,
      adminEmail: session.email,
      otpCode,
      ipAddress,
      userAgent,
    });

    if (!mailRes.sent) {
      await recordUserSecurityLog({
        userId: session.id,
        eventType: "ADMIN_VAULT_OTP_FAILED",
        status: "FAILED",
        details: `Gửi OTP lớp 2 tới ${targetEmailMasked} thất bại: ${mailRes.reason || "UNKNOWN"}`,
        ipAddress,
        userAgent,
      });
      return NextResponse.json(
        {
          error: `Không gửi được email tới ${targetEmailMasked} (${mailRes.reason || "Lỗi SMTP/Resend"}). Vui lòng kiểm tra cấu hình Mail hoặc dùng Mã PIN dự phòng.`,
          code: "EMAIL_SEND_FAILED",
          targetEmailMasked,
        },
        { status: 502 }
      );
    }

    await Promise.all([
      recordAuthAttempt({
        identifier,
        attemptType: "ADMIN_PIN",
        ipAddress,
        userAgent,
        success: false, // tính vào giới hạn số lần gửi trong cửa sổ 15 phút
        reason: "OTP_DISPATCHED",
      }),
      recordUserSecurityLog({
        userId: session.id,
        eventType: "ADMIN_VAULT_OTP_SENT",
        status: "INFO",
        details: `Đã gửi mã OTP 2FA lớp 2 tới ${targetEmailMasked} qua ${mailRes.provider}`,
        ipAddress,
        userAgent,
      }),
    ]);

    return NextResponse.json({
      success: true,
      targetEmailMasked,
      provider: mailRes.provider,
      expiresInSeconds: 600,
      cooldownSeconds: 45,
      message: `Đã gửi mã xác thực lớp 2 (6 số) tới ${targetEmailMasked}. Kiểm tra hộp thư đến hoặc Spam!`,
    });
  } catch (error) {
    console.error("Admin email OTP send error:", error);
    return NextResponse.json(
      { error: "Lỗi máy chủ khi gửi mã OTP lớp 2" },
      { status: 500 }
    );
  }
}
