import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  handleCardCallbackResult,
  checkDoithecaoCardStatus,
  getLiveDoithecaoCredentials,
  md5,
} from "@/lib/card-service";

export async function GET(req: NextRequest) {
  return handleCallback(req);
}

export async function POST(req: NextRequest) {
  return handleCallback(req);
}

async function handleCallback(req: NextRequest) {
  try {
    let params: Record<string, string> = {};

    if (req.method === "GET") {
      const { searchParams } = new URL(req.url);
      searchParams.forEach((val, key) => {
        params[key] = val;
      });

      // Cho phép ping kiểm tra kết nối endpoint khi không truyền query params
      if (Object.keys(params).length === 0) {
        return NextResponse.json({
          success: true,
          status: "READY",
          message: "Card Callback Endpoint is Active",
          endpoint: "/api/cards/callback",
        });
      }
    } else {
      const contentType = req.headers.get("content-type") || "";
      if (contentType.includes("application/json")) {
        params = await req.json();
      } else if (contentType.includes("application/x-www-form-urlencoded")) {
        const text = await req.text();
        new URLSearchParams(text).forEach((val, key) => {
          params[key] = val;
        });
      } else {
        const formData = await req.formData();
        formData.forEach((val, key) => {
          params[key] = val.toString();
        });
      }
    }

    // Các biến chuẩn theo tài liệu Postman của Doithecao.com (GET & POST)
    const statusRaw = params.status || params.trangthai || params.Status;
    const requestId = params.request_id || params.requestid || params.RequestId || params.content;
    const declaredAmountRaw = params.declared_value || params.pricesvalue || params.menhgia;
    const realAmountRaw =
      params.value || params.card_value || params.real_amount || params.declared_value;
    const gatewayPayoutRaw = params.amount;
    const message = params.message || params.msg || params.ghichu || "";
    const callbackSign = (params.callback_sign || params.sign || "").toString().trim();

    if (!requestId) {
      return NextResponse.json({ status: "error", message: "Thiếu request_id" }, { status: 400 });
    }

    const card = await prisma.cardDeposit.findUnique({
      where: { requestId: requestId.toString() },
    });

    if (!card) {
      return NextResponse.json(
        { status: "error", message: `Không tìm thấy giao dịch ${requestId}` },
        { status: 404 }
      );
    }

    const { partnerKey } = await getLiveDoithecaoCredentials();
    const codeParam = (params.code || params.card_code || "").toString();
    const serialParam = (params.serial || params.card_seri || "").toString();

    let status = parseInt((statusRaw || "0").toString(), 10);
    let realAmount = realAmountRaw ? parseInt(realAmountRaw.toString(), 10) : undefined;
    let declaredAmount = declaredAmountRaw ? parseInt(declaredAmountRaw.toString(), 10) : undefined;
    let gatewayPayout =
      gatewayPayoutRaw !== undefined && gatewayPayoutRaw !== ""
        ? parseInt(gatewayPayoutRaw.toString(), 10)
        : undefined;
    let finalMessage = message;

    // Bảo mật: Xác thực callback_sign = md5(partner_key + code + serial)
    if (callbackSign) {
      const expectedFromParams = md5(partnerKey + codeParam + serialParam).toLowerCase();
      const expectedFromDb = md5(partnerKey + card.pin + card.serial).toLowerCase();
      const gotSign = callbackSign.toLowerCase();

      if (gotSign !== expectedFromParams && gotSign !== expectedFromDb) {
        console.warn(`[Card Callback] Chữ ký không hợp lệ cho request ${requestId}`);
        return NextResponse.json(
          { status: "error", message: "Sai chữ ký callback_sign" },
          { status: 403 }
        );
      }
    } else {
      // Nếu thiếu callback_sign, bắt buộc đối soát server-to-server trực tiếp với Doithecao (command=check)
      const verified = await checkDoithecaoCardStatus({
        telco: card.telco,
        pin: card.pin,
        serial: card.serial,
        amount: card.declaredAmount,
        requestId: card.requestId,
      });

      const verifiedStatus = Number(verified?.status);
      if (![1, 2, 3, 4].includes(verifiedStatus)) {
        return NextResponse.json(
          { status: "error", message: "Thiếu callback_sign hợp lệ" },
          { status: 403 }
        );
      }

      status = verifiedStatus;
      realAmount = verified?.value ? Number(verified.value) : realAmount;
      gatewayPayout = verified?.amount !== undefined ? Number(verified.amount) : gatewayPayout;
      finalMessage = verified?.message || finalMessage;
    }

    const result = await handleCardCallbackResult({
      requestId: card.requestId,
      status,
      realAmount,
      declaredAmount,
      gatewayPayout,
      message: finalMessage,
    });

    return NextResponse.json({
      status: "success",
      message: "Đã xử lý callback thẻ cào thành công",
      result,
    });
  } catch (error: any) {
    console.error("Lỗi xử lý callback thẻ cào:", error);
    return NextResponse.json(
      { status: "error", message: error.message || "Lỗi xử lý callback" },
      { status: 500 }
    );
  }
}
