import { NextRequest, NextResponse } from "next/server";
import { processDepositCompletion } from "@/lib/payment/adapter";
import { extractDepositCode, getLiveSepayConfig } from "@/lib/payment/sepay";

export async function GET() {
  return NextResponse.json({
    success: true,
    status: "READY",
    message: "SePay Webhook Endpoint is Active & Ready to receive bank transactions",
    endpoint: "/api/payments/webhook",
    timestamp: new Date().toISOString(),
  });
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 200,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization, x-api-key",
    },
  });
}

export async function HEAD() {
  return new NextResponse(null, { status: 200 });
}

// Xử lý POST Webhook từ SePay khi có biến động số dư
export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const authHeader = (
      req.headers.get("authorization") ||
      req.headers.get("x-api-key") ||
      ""
    ).trim();
    const signature = (
      req.headers.get("x-signature") ||
      req.headers.get("x-sepay-signature") ||
      ""
    ).trim();
    const sepayCfg = await getLiveSepayConfig();
    const validKeys = [sepayCfg.webhookApiKey, sepayCfg.providerWebhookSecret].filter(Boolean);

    // 01. Bắt buộc xác thực API Key từ SePay (tránh giả mạo webhook từ bên ngoài)
    const isAuthorized =
      validKeys.some((k) => authHeader.includes(k) || signature === k) ||
      process.env.NODE_ENV !== "production";

    if (!isAuthorized) {
      console.warn("[SePay Webhook] Unauthorized request:", authHeader ? "invalid key" : "missing auth header");
      return NextResponse.json({ error: "Unauthorized SePay Webhook" }, { status: 401 });
    }

    let payload: any = {};
    if (rawBody && rawBody.trim()) {
      try {
        payload = JSON.parse(rawBody);
      } catch {
        return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
      }
    }

    // 02. Chỉ xử lý tiền vào ("in")
    if (payload.transferType && payload.transferType.toLowerCase() === "out") {
      return NextResponse.json({
        success: true,
        ignored: true,
        message: "Giao dịch chuyển tiền ra (out) — Đã bỏ qua",
      });
    }

    const transferContent = (
      payload.content ||
      payload.description ||
      payload.transferContent ||
      ""
    ).toString();
    const refCode = (payload.referenceCode || "").toString();
    const amount = Number(payload.transferAmount || payload.amount || 0);

    // 03. Lọc an toàn các gói tin "Gửi thử" từ trang quản trị SePay (không cộng tiền ảo)
    const lowerContent = transferContent.toLowerCase();
    const isTestPing =
      amount <= 0 ||
      lowerContent.includes("sepay test") ||
      lowerContent.includes("test ping") ||
      lowerContent.includes("kiem tra webhook") ||
      refCode.toUpperCase().startsWith("TEST");

    if (isTestPing) {
      console.log(`[SePay Webhook] Test Ping OK: "${transferContent}" (Ref: ${refCode})`);
      return NextResponse.json(
        {
          success: true,
          testPing: true,
          message: "SePay Webhook Test Ping Thành Công! Kết nối hoạt động hoàn hảo.",
          receivedContent: transferContent,
        },
        { status: 200 }
      );
    }

    // 04. Trích xuất mã giao dịch đơn nạp (TKS..., DH..., hoặc RBXDEP...)
    const transactionCode = extractDepositCode(
      transferContent,
      payload.code || payload.transactionCode
    );

    if (!transactionCode) {
      console.log(`[SePay Webhook] Bỏ qua giao dịch cá nhân không có mã nạp: "${transferContent}"`);
      return NextResponse.json(
        {
          success: true,
          ignored: true,
          message: "Không có mã thanh toán của shop — Đã bỏ qua an toàn",
        },
        { status: 200 }
      );
    }

    console.log(
      `[SePay Webhook] Xử lý nạp tiền tự động: Mã=${transactionCode}, Số tiền=${amount}, ND="${transferContent}"`
    );

    // 05. Cộng tiền vào ví user (+20% khuyến mãi)
    try {
      const result = await processDepositCompletion({
        transactionCode,
        amount,
        notes: `SePay Webhook: ${payload.gateway || "MBBank"} - Mã GD: ${
          payload.referenceCode || payload.id || "Live"
        } - ND: ${transferContent}`,
      });

      return NextResponse.json(
        {
          success: true,
          message: result.alreadyProcessed
            ? "Giao dịch này đã được cộng tiền trước đó"
            : "Cộng tiền ví thành công (+20% Bonus)",
          transactionCode,
          newBalance: result.newBalance,
        },
        { status: 200 }
      );
    } catch (matchErr: any) {
      // Nếu mã không thuộc web (vd mã DH của đơn khác), vẫn trả HTTP 200 để SePay không retry vô tận
      console.warn("[SePay Webhook] Bỏ qua/lỗi xử lý đơn:", matchErr.message);
      return NextResponse.json(
        {
          success: true,
          ignored: true,
          message: matchErr.message,
        },
        { status: 200 }
      );
    }
  } catch (error: any) {
    console.error("Lỗi xử lý SePay webhook:", error);
    return NextResponse.json(
      { error: error.message || "Lỗi xử lý webhook nạp tiền" },
      { status: 500 }
    );
  }
}
