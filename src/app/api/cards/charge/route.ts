import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";
import {
  generateCardRequestId,
  sendToTheSieuReGateway,
  handleCardCallbackResult,
  normalizeTelcoCode,
  fetchDoithecaoFees,
  getDoithecaoCredentials,
} from "@/lib/card-service";

const cardChargeSchema = z.object({
  telco: z.string().min(2, "Vui lòng chọn loại thẻ"),
  declaredAmount: z.number().min(5000, "Mệnh giá tối thiểu là 5.000đ"),
  pin: z.string().min(5, "Mã thẻ PIN tối thiểu 5 ký tự"),
  serial: z.string().min(5, "Số seri tối thiểu 5 ký tự"),
});

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json(
        { error: "Vui lòng đăng nhập để nạp thẻ cào" },
        { status: 401 }
      );
    }

    const body = await req.json();
    const validated = cardChargeSchema.safeParse(body);
    if (!validated.success) {
      const msg = validated.error.issues?.[0]?.message || "Thông tin thẻ không hợp lệ";
      return NextResponse.json({ error: msg }, { status: 400 });
    }

    const { telco, declaredAmount, pin, serial } = validated.data;
    const mappedTelco = normalizeTelcoCode(telco);
    const cleanPin = pin.trim().replace(/\s+/g, "");
    const cleanSerial = serial.trim().replace(/\s+/g, "");

    // 01. Chỉ chặn gửi trùng nếu thẻ đang chờ duyệt hoặc đã nạp thành công trước đó
    const existing = await prisma.cardDeposit.findFirst({
      where: {
        pin: cleanPin,
        serial: cleanSerial,
        telco: mappedTelco,
        status: { in: ["PENDING", "SUCCESS"] },
      },
    });

    if (existing) {
      return NextResponse.json(
        { error: "Thẻ này đang xử lý hoặc đã được nạp thành công trước đó!" },
        { status: 400 }
      );
    }

    // 02. Kiểm tra giới hạn thẻ đang chờ xử lý của user (chống spam flood)
    const pendingCount = await prisma.cardDeposit.count({
      where: {
        userId: session.id,
        status: "PENDING",
      },
    });

    if (pendingCount >= 5) {
      return NextResponse.json(
        { error: "Bạn đang có 5 thẻ đang chờ xử lý. Vui lòng đợi trong giây lát!" },
        { status: 429 }
      );
    }

    // 03. Lấy mức chiết khấu chuẩn từ DB + live getfee trên Doithecao.com
    const [discountRecord, liveFees] = await Promise.all([
      prisma.cardDiscount.findFirst({
        where: {
          telco: { in: [mappedTelco, telco.trim().toUpperCase()] },
          amount: declaredAmount,
        },
      }),
      fetchDoithecaoFees(),
    ]);

    if (discountRecord && !discountRecord.isActive) {
      return NextResponse.json(
        { error: `Loại thẻ ${mappedTelco} mệnh giá ${declaredAmount.toLocaleString("vi-VN")}đ đang tạm bảo trì` },
        { status: 400 }
      );
    }

    const liveItem = liveFees?.find(
      (f) => f.telco === mappedTelco && f.value === declaredAmount
    );

    if (liveFees && !liveItem) {
      return NextResponse.json(
        { error: `Cổng Doithecao hiện không hỗ trợ ${mappedTelco} mệnh giá ${declaredAmount.toLocaleString("vi-VN")}đ hoặc đang bảo trì` },
        { status: 400 }
      );
    }

    const discountFee = liveItem
      ? discountRecord
        ? Math.max(discountRecord.discount, liveItem.fees)
        : liveItem.fees
      : discountRecord?.discount ?? 20;

    const receivedAmount = Math.round(
      declaredAmount - (declaredAmount * discountFee) / 100
    );
    const requestId = generateCardRequestId();

    // 04. Tạo bản ghi CardDeposit trước khi gửi sang Doithecao.com
    const newCard = await prisma.cardDeposit.create({
      data: {
        userId: session.id,
        requestId,
        telco: mappedTelco,
        declaredAmount,
        receivedAmount,
        discountFee,
        pin: cleanPin,
        serial: cleanSerial,
        status: "PENDING",
        gateway: "DOITHECAO",
        note: "Đang gửi thẻ sang cổng Doithecao.com...",
      },
    });

    // 05. Gửi thẻ thật sang Doithecao.com (/chargingws/v2)
    const { partnerId, partnerKey, endpoint } = getDoithecaoCredentials();
    const gatewayResponse = await sendToTheSieuReGateway({
      telco: mappedTelco,
      pin: cleanPin,
      serial: cleanSerial,
      amount: declaredAmount,
      requestId,
      partnerId,
      partnerKey,
      endpoint,
    });

    const gwStatus = Number(gatewayResponse?.status);

    // Status 99: Đang chờ nhà mạng duyệt (trả kết quả về callback / check)
    if (gwStatus === 99) {
      const updatedPending = await prisma.cardDeposit.update({
        where: { id: newCard.id },
        data: {
          note: "Đã tiếp nhận lên Doithecao.com — Đang chờ nhà mạng duyệt (5-30 giây)",
        },
      });

      return NextResponse.json({
        success: true,
        status: "PENDING",
        deposit: updatedPending,
        message: "Thẻ đã gửi lên Doithecao.com thành công! Hệ thống sẽ tự động cộng tiền sau 5-30 giây.",
      });
    }

    // Status 1 / 2 (Hoàn tất tức thì hiếm gặp)
    if (gwStatus === 1 || gwStatus === 2 || gwStatus === 200 || gwStatus === 201) {
      const realValue = Number(
        gatewayResponse?.value ||
          gatewayResponse?.card_value ||
          gatewayResponse?.declared_value ||
          declaredAmount
      );
      const gatewayPayout =
        gatewayResponse?.amount !== undefined ? Number(gatewayResponse.amount) : undefined;

      await handleCardCallbackResult({
        requestId,
        status: gwStatus,
        realAmount: realValue,
        gatewayPayout,
        message: gatewayResponse?.message,
      });

      const refreshed = await prisma.cardDeposit.findUnique({ where: { id: newCard.id } });
      return NextResponse.json({
        success: true,
        status: refreshed?.status || "SUCCESS",
        deposit: refreshed,
        message: gatewayResponse?.message || "Nạp thẻ thành công",
      });
    }

    // Status 3 / 4 / 100 hoặc lỗi khác -> Đánh dấu FAILED và trả lỗi rõ ràng cho giao diện
    const errStatus = Number.isFinite(gwStatus) && gwStatus > 0 ? gwStatus : 100;
    const errMsg = gatewayResponse?.message || "Gửi thẻ lên Doithecao.com thất bại";

    await handleCardCallbackResult({
      requestId,
      status: errStatus,
      message: errMsg,
    });

    const failedCard = await prisma.cardDeposit.findUnique({ where: { id: newCard.id } });
    return NextResponse.json(
      {
        success: false,
        error: errMsg,
        deposit: failedCard,
      },
      { status: 400 }
    );
  } catch (error: any) {
    console.error("Lỗi nạp thẻ cào:", error);
    return NextResponse.json(
      { error: error.message || "Đã xảy ra lỗi khi gửi thẻ cào" },
      { status: 500 }
    );
  }
}
