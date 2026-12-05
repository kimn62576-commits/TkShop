import nodemailer from "nodemailer";
import { prisma } from "./prisma";

export interface MailConfig {
  resendApiKey: string;
  emailFrom: string;
  smtpHost: string;
  smtpPort: number;
  smtpUser: string;
  smtpPass: string;
}

export async function getMailConfig(): Promise<MailConfig> {
  let dbMap: Record<string, string> = {};
  try {
    const rows = await prisma.websiteSetting.findMany({
      where: {
        key: {
          in: [
            "RESEND_API_KEY",
            "EMAIL_FROM",
            "SMTP_HOST",
            "SMTP_PORT",
            "SMTP_USER",
            "SMTP_PASS",
          ],
        },
      },
    });
    dbMap = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  } catch {
    dbMap = {};
  }

  return {
    resendApiKey: (process.env.RESEND_API_KEY || dbMap.RESEND_API_KEY || "").trim(),
    emailFrom: (
      process.env.EMAIL_FROM ||
      dbMap.EMAIL_FROM ||
      "TKSHOP.VN <onboarding@resend.dev>"
    ).trim(),
    smtpHost: (process.env.SMTP_HOST || dbMap.SMTP_HOST || "").trim(),
    smtpPort: Number(process.env.SMTP_PORT || dbMap.SMTP_PORT || 587) || 587,
    smtpUser: (process.env.SMTP_USER || dbMap.SMTP_USER || "").trim(),
    smtpPass: (process.env.SMTP_PASS || dbMap.SMTP_PASS || "").trim(),
  };
}

export async function sendEmail(params: {
  to: string;
  subject: string;
  html: string;
  text?: string;
}): Promise<{ sent: boolean; provider?: "RESEND" | "SMTP"; reason?: string }> {
  const cfg = await getMailConfig();

  // 1. Ưu tiên gửi qua Resend API
  if (cfg.resendApiKey) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${cfg.resendApiKey}`,
        },
        body: JSON.stringify({
          from: cfg.emailFrom,
          to: [params.to],
          subject: params.subject,
          html: params.html,
          ...(params.text ? { text: params.text } : {}),
        }),
        signal: AbortSignal.timeout(8000),
      });

      if (!res.ok) {
        const errBody = await res.text().catch(() => "");
        console.error("[Resend Error]", res.status, errBody);
        return { sent: false, provider: "RESEND", reason: `Resend HTTP ${res.status}` };
      }

      return { sent: true, provider: "RESEND" };
    } catch (err: any) {
      console.error("[Resend Exception]", err);
      return { sent: false, provider: "RESEND", reason: err?.message || "Resend error" };
    }
  }

  // 2. Fallback sang SMTP (Nodemailer)
  if (cfg.smtpHost && cfg.smtpUser && cfg.smtpPass) {
    try {
      const transporter = nodemailer.createTransport({
        host: cfg.smtpHost,
        port: cfg.smtpPort,
        secure: cfg.smtpPort === 465,
        auth: {
          user: cfg.smtpUser,
          pass: cfg.smtpPass,
        },
      });

      await transporter.sendMail({
        from: cfg.emailFrom || cfg.smtpUser,
        to: params.to,
        subject: params.subject,
        html: params.html,
        text: params.text,
      });

      return { sent: true, provider: "SMTP" };
    } catch (err: any) {
      console.error("[SMTP Error]", err);
      return { sent: false, provider: "SMTP", reason: err?.message || "SMTP error" };
    }
  }

  return { sent: false, reason: "EMAIL_NOT_CONFIGURED" };
}

export async function sendPasswordResetEmail(params: {
  to: string;
  displayName: string;
  otpCode: string;
  resetUrl: string;
}) {
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#0b111e;color:#f1f3f6;border-radius:12px;border:1px solid #263554;">
      <h2 style="color:#38bdf8;margin-top:0;">TKSHOP.VN - Khôi Phục Mật Khẩu</h2>
      <p>Xin chào <strong>${params.displayName}</strong>,</p>
      <p>Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản <strong>${params.to}</strong>.</p>
      <div style="margin:20px 0;padding:16px;background:#162036;border:1px solid #38bdf8;border-radius:8px;text-align:center;">
        <div style="font-size:12px;color:#929baa;margin-bottom:6px;">MÃ XÁC NHẬN OTP (Hiệu lực 15 phút)</div>
        <div style="font-size:28px;font-weight:bold;letter-spacing:6px;color:#38bdf8;font-family:monospace;">${params.otpCode}</div>
      </div>
      <p style="font-size:13px;color:#929baa;">Hoặc bấm trực tiếp liên kết sau để đặt lại mật khẩu:</p>
      <p style="text-align:center;margin:18px 0;">
        <a href="${params.resetUrl}" style="display:inline-block;padding:10px 22px;background:#38bdf8;color:#0b111e;font-weight:bold;text-decoration:none;border-radius:8px;">Đặt Lại Mật Khẩu Ngay</a>
      </p>
      <p style="font-size:12px;color:#626d7d;border-top:1px solid #263554;padding-top:12px;">
        Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email và kiểm tra bảo mật tài khoản.
      </p>
    </div>
  `;

  return sendEmail({
    to: params.to,
    subject: `[TKSHOP.VN] Mã xác nhận đặt lại mật khẩu: ${params.otpCode}`,
    html,
    text: `Mã OTP đặt lại mật khẩu TKSHOP.VN của bạn là: ${params.otpCode} (hiệu lực 15 phút). Link: ${params.resetUrl}`,
  });
}

export async function getAdmin2FaEmail(): Promise<string> {
  const envEmail = process.env.ADMIN_2FA_EMAIL?.trim();
  if (envEmail) return envEmail;
  try {
    const row = await prisma.websiteSetting.findUnique({
      where: { key: "ADMIN_2FA_EMAIL" },
    });
    if (row?.value?.trim()) return row.value.trim();
  } catch {
    // fallback below
  }
  return "kimn62576@gmail.com";
}

export function maskEmailAddress(email: string): string {
  const clean = (email || "").trim();
  const [local, domain] = clean.split("@");
  if (!local || !domain) return "***";
  if (local.length <= 4) {
    return `${local.slice(0, 1)}***@${domain}`;
  }
  return `${local.slice(0, 3)}***${local.slice(-2)}@${domain}`;
}

export async function sendAdminVaultOtpEmail(params: {
  to: string;
  adminEmail: string;
  otpCode: string;
  ipAddress: string;
  userAgent: string;
}) {
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:540px;margin:0 auto;padding:24px;background:#050912;color:#f1f3f6;border-radius:14px;border:1px solid #1e3a5f;">
      <div style="border-bottom:1px solid #1e293b;padding-bottom:14px;margin-bottom:18px;">
        <h2 style="color:#38bdf8;margin:0;font-size:18px;letter-spacing:0.5px;">🔐 TKSHOP.VN · MẬT KHẨU LỚP 2 ADMIN VAULT</h2>
        <p style="color:#94a3b8;font-size:12px;margin:6px 0 0;">Yêu cầu mở khóa trang quản trị (/admin)</p>
      </div>
      <p style="font-size:14px;line-height:1.5;">Hệ thống vừa nhận được yêu cầu gửi mã xác thực 2FA lớp 2 cho tài khoản quản trị <strong style="color:#ffffff;">${params.adminEmail}</strong>.</p>
      <div style="margin:20px 0;padding:18px;background:#0f172a;border:2px solid #38bdf8;border-radius:10px;text-align:center;">
        <div style="font-size:11px;color:#94a3b8;margin-bottom:8px;text-transform:uppercase;letter-spacing:1px;">MÃ XÁC THỰC LỚP 2 (Hiệu lực 10 phút)</div>
        <div style="font-size:32px;font-weight:bold;letter-spacing:8px;color:#38bdf8;font-family:monospace;">${params.otpCode}</div>
      </div>
      <div style="background:#0b111e;border:1px solid #1e293b;border-radius:8px;padding:12px;font-size:12px;color:#94a3b8;">
        <div><strong>IP yêu cầu:</strong> ${params.ipAddress}</div>
        <div style="margin-top:4px;word-break:break-all;"><strong>Thiết bị:</strong> ${params.userAgent}</div>
      </div>
      <p style="font-size:12px;color:#f87171;margin-top:16px;">
        Nếu KHÔNG phải bạn đang đăng nhập Admin, tuyệt đối không chia sẻ mã này và hãy khóa Vault / đổi mật khẩu ngay lập tức.
      </p>
    </div>
  `;

  return sendEmail({
    to: params.to,
    subject: `[TKSHOP ADMIN 2FA] Mã mở khóa lớp 2: ${params.otpCode}`,
    html,
    text: `Mã mở khóa lớp 2 Admin TKSHOP.VN cho ${params.adminEmail} là: ${params.otpCode} (hiệu lực 10 phút). IP: ${params.ipAddress}`,
  });
}

export async function sendAdminSecurityAlertEmail(params: {
  to: string;
  title: string;
  details: string;
  ipAddress?: string;
}) {
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:22px;background:#050912;color:#f1f3f6;border-radius:12px;border:1px solid #334155;">
      <h3 style="color:#fbbf24;margin-top:0;">🛡️ ${params.title}</h3>
      <p style="font-size:13px;color:#cbd5e1;line-height:1.6;">${params.details}</p>
      ${params.ipAddress ? `<p style="font-size:12px;color:#94a3b8;font-family:monospace;">IP: ${params.ipAddress} · Thời gian: ${new Date().toLocaleString("vi-VN")}</p>` : ""}
    </div>
  `;

  return sendEmail({
    to: params.to,
    subject: `[TKSHOP SECURITY] ${params.title}`,
    html,
    text: `${params.title} - ${params.details}`,
  });
}
