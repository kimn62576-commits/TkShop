import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";
import { processDepositCompletion } from "@/lib/payment/adapter";

// Chỉ ADMIN / SUPER_ADMIN mới được phép xác nhận thủ công đơn nạp
export async function POST(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session || (session.role !== "ADMIN" && session.role !== "SUPER_ADMIN")) {
      return NextResponse.json(
        { error: "Hệ thống đang chạy thanh toán tự động SePay, không hỗ trợ tự duyệt" },
        { status: 403 }
      );
    }

    const { transactionCode } = await req.json();
    if (!transactionCode) {
      return NextResponse.json({ error: "Missing transactionCode" }, { status: 400 });
    }

    const deposit = await prisma.deposit.findUnique({
      where: { transactionCode },
    });

    if (!deposit) {
      return NextResponse.json({ error: "Deposit not found" }, { status: 404 });
    }

    const result = await processDepositCompletion({
      transactionCode,
      amount: deposit.amount,
      notes: "Admin xác nhận thủ công",
    });

    return NextResponse.json({
      success: true,
      message: "Xác nhận nạp tiền thành công",
      deposit: result.deposit,
      newBalance: result.newBalance,
    });
  } catch (error: any) {
    console.error("Manual deposit confirm error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to confirm deposit" },
      { status: 500 }
    );
  }
}
