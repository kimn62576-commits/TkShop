import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  getSessionFromRequest,
  hashPassword,
  setAuthCookie,
  signToken,
  verifyPassword,
} from "@/lib/auth";
import {
  attachAdminVaultCookie,
  checkAuthRateLimit,
  clearAdminVaultCookie,
  getRequestMeta,
  recordAuthAttempt,
  recordUserSecurityLog,
  requireAdminSession,
  signAdminVaultToken,
} from "@/lib/admin-security";
import { recordAdminLog } from "@/lib/admin-logger";
import {
  getAdmin2FaEmail,
  getMailConfig,
  maskEmailAddress,
  sendAdminSecurityAlertEmail,
} from "@/lib/mailer";
import { hashAdminOtpToken } from "./email-otp/route";
import { UserRole } from "@/types";

export const dynamic = "force-dynamic";

const unlockSchema = z.object({
  mode: z.enum(["PIN", "EMAIL_OTP"]).optional(),
  pin: z.string().optional(),
  otp: z.string().optional(),
});

const securityActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("REVOKE_SESSIONS"),
    currentPin: z.string().min(4),
  }),
  z.object({
    action: z.literal("CHANGE_PIN"),
    currentPassword: z.string().min(1),
    currentPin: z.string().min(4),
    newPin: z
      .string()
      .min(6, "Mã PIN mới tối thiểu 6 ký tự")
      .max(64),
  }),
  z.object({
    action: z.literal("CHANGE_PASSWORD"),
    currentPassword: z.string().min(1),
    currentPin: z.string().min(4),
    newPassword: z
      .string()
      .min(12, "Mật khẩu Admin tối thiểu 12 ký tự")
      .max(128),
  }),
]);

export async function GET(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  }
  if (session.role !== "ADMIN" && session.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { ipAddress } = getRequestMeta(req);
  const [rate, targetEmail, mailCfg] = await Promise.all([
    checkAuthRateLimit({
      identifier: `pin:${session.id}`,
      attemptType: "ADMIN_PIN",
      ipAddress,
      maxIdentifierAttempts: 5,
      maxIpAttempts: 15,
      windowMinutes: 15,
    }),
    getAdmin2FaEmail(),
    getMailConfig(),
  ]);

  const emailMailConfigured = Boolean(
    mailCfg.resendApiKey || (mailCfg.smtpHost && mailCfg.smtpUser && mailCfg.smtpPass)
  );

  return NextResponse.json({
    unlocked: Boolean(session.adminVaultUnlocked),
    hasAdminPin: Boolean(session.hasAdminPin),
    email: session.email,
    role: session.role,
    displayName: session.displayName,
    tokenVersion: session.tokenVersion ?? 1,
    twoFaEmailMasked: maskEmailAddress(targetEmail),
    emailMailConfigured,
    rateLimit: rate,
  });
}

export async function POST(req: NextRequest) {
  try {
    const { ipAddress, userAgent } = getRequestMeta(req);
    const session = await getSessionFromRequest(req);

    if (!session) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }
    if (session.role !== "ADMIN" && session.role !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const identifier = `pin:${session.id}`;
    const rate = await checkAuthRateLimit({
      identifier,
      attemptType: "ADMIN_PIN",
      ipAddress,
      maxIdentifierAttempts: 5,
      maxIpAttempts: 15,
      windowMinutes: 15,
    });

    if (!rate.allowed) {
      await recordAuthAttempt({
        identifier,
        attemptType: "ADMIN_PIN",
        ipAddress,
        userAgent,
        success: false,
        reason: "PIN_RATE_LIMITED",
      });
      await recordUserSecurityLog({
        userId: session.id,
        eventType: "ADMIN_VAULT_BLOCKED",
        status: "BLOCKED",
        details: `Admin Vault tạm khóa do sai PIN quá nhiều lần (${ipAddress})`,
        ipAddress,
        userAgent,
      });
      return NextResponse.json(
        {
          error: rate.reason || "Admin Vault tạm khóa. Vui lòng thử lại sau.",
          retryAfterSeconds: rate.retryAfterSeconds,
        },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = unlockSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues?.[0]?.message || "Mã PIN không hợp lệ" },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: session.id },
      select: {
        id: true,
        email: true,
        role: true,
        tokenVersion: true,
        adminPinHash: true,
        isBanned: true,
      },
    });

    if (!user || user.isBanned) {
      return NextResponse.json(
        { error: "Tài khoản Admin không hợp lệ hoặc đang bị khóa." },
        { status: 403 }
      );
    }

    const useEmailOtp =
      parsed.data.mode === "EMAIL_OTP" ||
      (!parsed.data.pin && Boolean(parsed.data.otp?.trim()));

    let valid = false;
    let unlockMethod: "PIN" | "EMAIL_OTP" = "PIN";

    if (useEmailOtp) {
      unlockMethod = "EMAIL_OTP";
      const cleanOtp = (parsed.data.otp || "").replace(/\s+/g, "");
      if (!/^\d{6}$/.test(cleanOtp)) {
        return NextResponse.json(
          { error: "Vui lòng nhập đủ 6 chữ số mã OTP gửi về Email." },
          { status: 400 }
        );
      }

      const tokenHash = hashAdminOtpToken(user.id, cleanOtp);
      const tokenRecord = await prisma.passwordResetToken.findFirst({
        where: {
          userId: user.id,
          tokenHash,
          usedAt: null,
          expiresAt: { gt: new Date() },
        },
        orderBy: { createdAt: "desc" },
      });

      if (tokenRecord) {
        await prisma.passwordResetToken.update({
          where: { id: tokenRecord.id },
          data: { usedAt: new Date() },
        });
        valid = true;
      }
    } else {
      const cleanPin = (parsed.data.pin || "").trim();
      if (cleanPin.length < 4) {
        return NextResponse.json(
          { error: "Mã PIN bảo mật tối thiểu 4 ký tự" },
          { status: 400 }
        );
      }
      if (!user.adminPinHash) {
        return NextResponse.json(
          { error: "Tài khoản Admin chưa được cấp Mã PIN Bảo Mật 2FA." },
          { status: 403 }
        );
      }
      valid = await verifyPassword(cleanPin, user.adminPinHash);
    }

    if (!valid) {
      await Promise.all([
        recordAuthAttempt({
          identifier,
          attemptType: "ADMIN_PIN",
          ipAddress,
          userAgent,
          success: false,
          reason: useEmailOtp ? "INVALID_EMAIL_OTP" : "INVALID_PIN",
        }),
        recordUserSecurityLog({
          userId: session.id,
          eventType: "ADMIN_VAULT_FAILED",
          status: "FAILED",
          details: `Nhập sai ${useEmailOtp ? "OTP Email" : "PIN"} Admin Vault (còn ${Math.max(0, rate.remaining - 1)} lần)`,
          ipAddress,
          userAgent,
        }),
      ]);
      return NextResponse.json(
        {
          error: `${useEmailOtp ? "Mã OTP Email" : "Mã PIN Bảo Mật"} không đúng hoặc đã hết hạn. Còn ${Math.max(0, rate.remaining - 1)} lần thử.`,
          remaining: Math.max(0, rate.remaining - 1),
        },
        { status: 401 }
      );
    }

    await Promise.all([
      recordAuthAttempt({
        identifier,
        attemptType: "ADMIN_PIN",
        ipAddress,
        userAgent,
        success: true,
        reason: `VAULT_UNLOCKED_${unlockMethod}`,
      }),
      recordUserSecurityLog({
        userId: session.id,
        eventType: "ADMIN_VAULT_UNLOCK",
        status: "SUCCESS",
        details: `Mở khóa Admin Vault 2FA thành công (${unlockMethod})`,
        ipAddress,
        userAgent,
      }),
      recordAdminLog({
        adminId: session.id,
        action: "ADMIN_VAULT_UNLOCK",
        targetType: "ADMIN_AUTH",
        targetId: session.id,
        details: { method: unlockMethod, userAgent },
        ipAddress,
      }),
    ]);

    // Gửi cảnh báo bảo mật về email lớp 2 nếu đã cấu hình Mail
    getAdmin2FaEmail()
      .then((targetEmail) =>
        sendAdminSecurityAlertEmail({
          to: targetEmail,
          title: "Admin Vault 2FA Vừa Được Mở Khóa",
          details: `Tài khoản <strong>${user.email}</strong> vừa mở khóa Admin Command Center bằng phương thức <strong>${unlockMethod}</strong>.`,
          ipAddress,
        })
      )
      .catch(() => null);

    const vaultToken = signAdminVaultToken({
      userId: user.id,
      role: user.role,
      tokenVersion: user.tokenVersion,
    });

    const res = NextResponse.json({
      success: true,
      unlocked: true,
      method: unlockMethod,
      message: "Xác thực 2FA Admin Vault thành công!",
    });
    attachAdminVaultCookie(res, vaultToken);
    return res;
  } catch (error) {
    console.error("Admin vault unlock error:", error);
    return NextResponse.json(
      { error: "Lỗi xác thực Admin Vault" },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const auth = await requireAdminSession(req);
    if (!auth.ok) return auth.response;

    const body = await req.json();
    const parsed = securityActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues?.[0]?.message || "Dữ liệu không hợp lệ" },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: auth.session.id },
      select: {
        id: true,
        email: true,
        role: true,
        passwordHash: true,
        adminPinHash: true,
        tokenVersion: true,
      },
    });

    if (!user || !user.adminPinHash) {
      return NextResponse.json(
        { error: "Không tìm thấy thông tin bảo mật Admin" },
        { status: 404 }
      );
    }

    const data = parsed.data;
    const pinOk = await verifyPassword(data.currentPin.trim(), user.adminPinHash);
    if (!pinOk) {
      await recordUserSecurityLog({
        userId: user.id,
        eventType: "ADMIN_VAULT_FAILED",
        status: "FAILED",
        details: `Sai PIN khi thực hiện ${data.action}`,
        ipAddress: auth.ipAddress,
        userAgent: auth.userAgent,
      });
      return NextResponse.json(
        { error: "Mã PIN hiện tại không chính xác." },
        { status: 401 }
      );
    }

    if (data.action === "REVOKE_SESSIONS") {
      const updated = await prisma.user.update({
        where: { id: user.id },
        data: { tokenVersion: { increment: 1 } },
      });

      const newSessionToken = signToken({
        userId: user.id,
        email: user.email,
        role: user.role as UserRole,
        tokenVersion: updated.tokenVersion,
      });
      await setAuthCookie(newSessionToken, true);

      const newVaultToken = signAdminVaultToken({
        userId: user.id,
        role: user.role,
        tokenVersion: updated.tokenVersion,
      });

      await Promise.all([
        recordUserSecurityLog({
          userId: user.id,
          eventType: "SESSIONS_REVOKED",
          status: "SUCCESS",
          details: `Thu hồi toàn bộ phiên đăng nhập cũ (Token v${updated.tokenVersion})`,
          ipAddress: auth.ipAddress,
          userAgent: auth.userAgent,
        }),
        recordAdminLog({
          adminId: user.id,
          action: "REVOKE_ALL_SESSIONS",
          targetType: "SECURITY",
          targetId: user.id,
          details: { newTokenVersion: updated.tokenVersion },
          ipAddress: auth.ipAddress,
        }),
      ]);

      const res = NextResponse.json({
        success: true,
        tokenVersion: updated.tokenVersion,
        message: "Đã đăng xuất toàn bộ thiết bị khác & cấp phiên mới bảo mật!",
      });
      attachAdminVaultCookie(res, newVaultToken);
      return res;
    }

    if (!user.passwordHash) {
      return NextResponse.json(
        { error: "Tài khoản chưa thiết lập mật khẩu" },
        { status: 400 }
      );
    }

    const passOk = await verifyPassword(data.currentPassword, user.passwordHash);
    if (!passOk) {
      return NextResponse.json(
        { error: "Mật khẩu hiện tại không chính xác." },
        { status: 401 }
      );
    }

    if (data.action === "CHANGE_PIN") {
      const newPinHash = await hashPassword(data.newPin.trim());
      const updated = await prisma.user.update({
        where: { id: user.id },
        data: {
          adminPinHash: newPinHash,
          tokenVersion: { increment: 1 },
        },
      });

      const newSessionToken = signToken({
        userId: user.id,
        email: user.email,
        role: user.role as UserRole,
        tokenVersion: updated.tokenVersion,
      });
      await setAuthCookie(newSessionToken, true);

      const newVaultToken = signAdminVaultToken({
        userId: user.id,
        role: user.role,
        tokenVersion: updated.tokenVersion,
      });

      await Promise.all([
        recordUserSecurityLog({
          userId: user.id,
          eventType: "PIN_CHANGED",
          status: "SUCCESS",
          details: "Đổi Mã PIN Bảo Mật 2FA & thu hồi phiên cũ",
          ipAddress: auth.ipAddress,
          userAgent: auth.userAgent,
        }),
        recordAdminLog({
          adminId: user.id,
          action: "CHANGE_ADMIN_PIN",
          targetType: "SECURITY",
          targetId: user.id,
          details: { newTokenVersion: updated.tokenVersion },
          ipAddress: auth.ipAddress,
        }),
      ]);

      const res = NextResponse.json({
        success: true,
        tokenVersion: updated.tokenVersion,
        message: "Đổi Mã PIN Bảo Mật 2FA thành công!",
      });
      attachAdminVaultCookie(res, newVaultToken);
      return res;
    }

    if (data.action === "CHANGE_PASSWORD") {
      const newPasswordHash = await hashPassword(data.newPassword);
      const updated = await prisma.user.update({
        where: { id: user.id },
        data: {
          passwordHash: newPasswordHash,
          tokenVersion: { increment: 1 },
        },
      });

      const newSessionToken = signToken({
        userId: user.id,
        email: user.email,
        role: user.role as UserRole,
        tokenVersion: updated.tokenVersion,
      });
      await setAuthCookie(newSessionToken, true);

      const newVaultToken = signAdminVaultToken({
        userId: user.id,
        role: user.role,
        tokenVersion: updated.tokenVersion,
      });

      await Promise.all([
        recordUserSecurityLog({
          userId: user.id,
          eventType: "PASSWORD_CHANGED",
          status: "SUCCESS",
          details: "Đổi mật khẩu Admin & thu hồi phiên cũ",
          ipAddress: auth.ipAddress,
          userAgent: auth.userAgent,
        }),
        recordAdminLog({
          adminId: user.id,
          action: "CHANGE_ADMIN_PASSWORD",
          targetType: "SECURITY",
          targetId: user.id,
          details: { newTokenVersion: updated.tokenVersion },
          ipAddress: auth.ipAddress,
        }),
      ]);

      const res = NextResponse.json({
        success: true,
        tokenVersion: updated.tokenVersion,
        message: "Đổi mật khẩu Admin bảo mật cao thành công!",
      });
      attachAdminVaultCookie(res, newVaultToken);
      return res;
    }

    return NextResponse.json({ error: "Thao tác không hỗ trợ" }, { status: 400 });
  } catch (error) {
    console.error("Admin security update error:", error);
    return NextResponse.json(
      { error: "Lỗi cập nhật bảo mật Admin" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  const { ipAddress, userAgent } = getRequestMeta(req);

  if (session && (session.role === "ADMIN" || session.role === "SUPER_ADMIN")) {
    await recordUserSecurityLog({
      userId: session.id,
      eventType: "ADMIN_VAULT_LOCK",
      status: "INFO",
      details: "Admin chủ động khóa lại lớp Vault 2FA",
      ipAddress,
      userAgent,
    });
  }

  const res = NextResponse.json({
    success: true,
    unlocked: false,
    message: "Đã khóa Admin Vault 2FA.",
  });
  clearAdminVaultCookie(res);
  return res;
}
