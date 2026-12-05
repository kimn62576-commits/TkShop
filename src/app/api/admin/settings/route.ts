import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminSession } from "@/lib/admin-security";
import { recordAdminLog } from "@/lib/admin-logger";
import { getAdmin2FaEmail, sendAdminSecurityAlertEmail } from "@/lib/mailer";
import { getLiveSepayConfig } from "@/lib/payment/sepay";
import { getLiveDoithecaoCredentials } from "@/lib/card-service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireAdminSession(req);
  if (!auth.ok) return auth.response;

  const [settings, provider, liveSepay, liveCard] = await Promise.all([
    prisma.websiteSetting.findMany(),
    prisma.paymentProvider.findFirst({ where: { code: "VIETQR" } }),
    getLiveSepayConfig(),
    getLiveDoithecaoCredentials(),
  ]);

  const rawSettings = Object.fromEntries(settings.map((s) => [s.key, s.value]));

  return NextResponse.json({
    settings: {
      ...rawSettings,
      BANK_BIN: rawSettings.BANK_BIN || liveSepay.bankBin,
      SEPAY_USER_API_TOKEN: rawSettings.SEPAY_USER_API_TOKEN || liveSepay.userApiToken,
      CARD_PARTNER_ID: rawSettings.CARD_PARTNER_ID || liveCard.partnerId,
      CARD_PARTNER_KEY: rawSettings.CARD_PARTNER_KEY || liveCard.partnerKey,
      CARD_GATEWAY_URL: rawSettings.CARD_GATEWAY_URL || liveCard.endpoint,
    },
    bankConfig: {
      bankName: liveSepay.bankName || provider?.bankName || "MBBank",
      bankAccount: liveSepay.bankAccount,
      bankAccountName: liveSepay.bankAccountName,
      webhookSecret: liveSepay.webhookApiKey,
    },
  });
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdminSession(req);
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const { settings, bankConfig, testAdmin2faEmail } = await req.json();

    if (settings) {
      for (const [key, value] of Object.entries(settings)) {
        await prisma.websiteSetting.upsert({
          where: { key },
          update: { value: String(value) },
          create: { key, value: String(value) },
        });
      }
    }

    if (bankConfig) {
      await prisma.paymentProvider.upsert({
        where: { code: "VIETQR" },
        update: {
          bankName: bankConfig.bankName,
          bankAccount: bankConfig.bankAccount,
          bankAccountName: bankConfig.bankAccountName,
          webhookSecret: bankConfig.webhookSecret,
        },
        create: {
          code: "VIETQR",
          name: "VietQR SePay",
          isActive: true,
          isSandbox: false,
          bankName: bankConfig.bankName,
          bankAccount: bankConfig.bankAccount,
          bankAccountName: bankConfig.bankAccountName,
          webhookSecret: bankConfig.webhookSecret,
        },
      });
      const syncPairs: Array<[string, string]> = [
        ["BANK_NAME", String(bankConfig.bankName || "")],
        ["BANK_ACCOUNT", String(bankConfig.bankAccount || "")],
        ["BANK_ACCOUNT_NAME", String(bankConfig.bankAccountName || "")],
        ["SEPAY_API_KEY", String(bankConfig.webhookSecret || "")],
      ];
      for (const [k, v] of syncPairs) {
        if (v) {
          await prisma.websiteSetting.upsert({
            where: { key: k },
            update: { value: v },
            create: { key: k, value: v },
          });
        }
      }
    }

    await recordAdminLog({
      adminId: session.id,
      action: "UPDATE_WEBSITE_SETTINGS",
      targetType: "SETTING",
      details: { settingsKeys: Object.keys(settings || {}), testAdmin2faEmail: Boolean(testAdmin2faEmail) },
      ipAddress: req.headers.get("x-forwarded-for"),
    });

    if (testAdmin2faEmail) {
      const targetEmail = await getAdmin2FaEmail();
      const mailRes = await sendAdminSecurityAlertEmail({
        to: targetEmail,
        title: "Kiểm Tra Kết Nối Email Lớp 2 Thành Công",
        details: `Email nhận mật khẩu/OTP lớp 2 cho Admin TKSHOP.VN (${session.email}) đang hoạt động bình thường qua cấu hình mới nhất.`,
        ipAddress: req.headers.get("x-forwarded-for") || "127.0.0.1",
      });
      if (!mailRes.sent) {
        return NextResponse.json(
          {
            error: `Đã lưu cấu hình nhưng gửi mail test tới ${targetEmail} thất bại: ${mailRes.reason || "Chưa điền đủ SMTP / Resend Key"}`,
          },
          { status: 422 }
        );
      }
      return NextResponse.json({
        success: true,
        message: `Đã lưu cấu hình và gửi mail thử thành công tới ${targetEmail} (${mailRes.provider})!`,
      });
    }

    return NextResponse.json({ success: true, message: "Cập nhật cấu hình thành công!" });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to update settings" }, { status: 500 });
  }
}
