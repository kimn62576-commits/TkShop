import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/admin-security";
import { fetchSepayTransactions, getLiveSepayConfig } from "@/lib/payment/sepay";
import { fetchDoithecaoFees, getLiveDoithecaoCredentials } from "@/lib/card-service";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const auth = await requireAdminSession(req);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json().catch(() => ({}));
    const target = String(body?.target || "ALL").toUpperCase();

    const results: Record<string, any> = {};

    if (target === "SEPAY" || target === "ALL") {
      const cfg = await getLiveSepayConfig();
      const txs = await fetchSepayTransactions(5);
      results.sepay = {
        ok: Array.isArray(txs),
        bankName: cfg.bankName,
        bankAccount: cfg.bankAccount,
        bankAccountName: cfg.bankAccountName,
        hasUserApiToken: Boolean(cfg.userApiToken),
        hasWebhookKey: Boolean(cfg.webhookApiKey),
        recentTransactionCount: Array.isArray(txs) ? txs.length : 0,
        latestTxTime: Array.isArray(txs) && txs[0] ? txs[0].transaction_date : null,
        message: Array.isArray(txs)
          ? `Kết nối SePay UserAPI thành công! Đọc được ${txs.length} giao dịch ngân hàng gần nhất cho STK ${cfg.bankAccount}.`
          : "Không lấy được giao dịch từ SePay UserAPI (kiểm tra lại SEPAY_USER_API_TOKEN hoặc STK).",
      };
    }

    if (target === "CARD" || target === "ALL") {
      const creds = await getLiveDoithecaoCredentials();
      const fees = await fetchDoithecaoFees();
      results.card = {
        ok: Array.isArray(fees) && fees.length > 0,
        partnerId: creds.partnerId,
        endpoint: creds.endpoint,
        ratesCount: Array.isArray(fees) ? fees.length : 0,
        message:
          Array.isArray(fees) && fees.length > 0
            ? `Kết nối cổng gạch thẻ thành công (${fees.length} mệnh giá đang hoạt động).`
            : "Không lấy được bảng phí từ cổng gạch thẻ (kiểm tra CARD_PARTNER_ID / CARD_GATEWAY_URL).",
      };
    }

    return NextResponse.json({ success: true, results });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Lỗi kiểm tra kết nối thanh toán" },
      { status: 500 }
    );
  }
}
