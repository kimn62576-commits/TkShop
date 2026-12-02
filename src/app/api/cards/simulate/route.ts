import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { handleCardCallbackResult } from "@/lib/card-service";
import { prisma } from "@/lib/prisma";

// Chỉ cho phép ADMIN / SUPER_ADMIN xử lý thủ công nếu cần (chặn user tự bấm giả lập)
export async function POST(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session || (session.role !== "ADMIN" && session.role !== "SUPER_ADMIN")) {
      return NextResponse.json(
        { error: "Hệ thống đang kết nối Doithecao.com thực tế, tính năng giả lập đã tắt" },
        { status: 403 }
      );
    }

    const { requestId, outcome } = await req.json();
    if (!requestId) {
      return NextResponse.json({ error: "Thiếu requestId" }, { status: 400 });
    }

    const card = await prisma.cardDeposit.findUnique({
      where: { requestId },
    });

    if (!card) {
      return NextResponse.json({ error: "Không tìm thấy thẻ cào" }, { status: 404 });
    }

    let status = 1;
    let realAmount = card.declaredAmount;
    let message = "Admin duyệt thủ công";

    if (outcome === "WRONG_AMOUNT") {
      status = 2;
      realAmount = Math.max(10000, Math.floor(card.declaredAmount / 2));
      message = `Thẻ sai mệnh giá (Khai ${card.declaredAmount.toLocaleString()}đ, thực ${realAmount.toLocaleString()}đ)`;
    } else if (outcome === "FAILED") {
      status = 3;
      message = "Admin đánh dấu thẻ không hợp lệ";
    }

    const result = await handleCardCallbackResult({
      requestId,
      status,
      realAmount,
      message,
    });

    return NextResponse.json({
      success: true,
      message: `Đã xử lý kết quả: ${outcome}`,
      result,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Lỗi xử lý thẻ" },
      { status: 500 }
    );
  }
}
