import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminSession } from "@/lib/admin-security";
import { recordAdminLog } from "@/lib/admin-logger";
import { getAdmin2FaEmail, sendAdminSecurityAlertEmail } from "@/lib/mailer";

export async function GET(req: NextRequest) {
  const auth = await requireAdminSession(req);
  if (!auth.ok) return auth.response;

  const settings = await prisma.websiteSetting.findMany();
  const provider = await prisma.paymentProvider.findFirst({
    where: { code: "VIETQR" },
  });

  return NextResponse.json({
    settings: Object.fromEntries(settings.map((s) => [s.key, s.value])),
    bankConfig: {
      bankName: provider?.bankName || "MBBank",
      bankAccount: provider?.bankAccount || "999988886666",
      bankAccountName: provider?.bankAccountName || "ROBLOX ASSET MARKETPLACE",
      webhookSecret: provider?.webhookSecret || "whsec_rbxmarket_super_secure_secret_2026",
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
      await prisma.paymentProvider.updateMany({
        where: { code: "VIETQR" },
        data: {
          bankName: bankConfig.bankName,
          bankAccount: bankConfig.bankAccount,
          bankAccountName: bankConfig.bankAccountName,
          webhookSecret: bankConfig.webhookSecret,
        },
      });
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
