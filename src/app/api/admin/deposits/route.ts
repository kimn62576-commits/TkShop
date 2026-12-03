import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminSession } from "@/lib/admin-security";
import { recordAdminLog } from "@/lib/admin-logger";
import { processDepositCompletion } from "@/lib/payment/adapter";

export async function GET(req: NextRequest) {
  const auth = await requireAdminSession(req);
  if (!auth.ok) return auth.response;

  // Tự động đánh dấu EXPIRED các QR đã quá hạn trước khi thống kê
  await prisma.deposit.updateMany({
    where: {
      status: "PENDING",
      expiresAt: { lt: new Date() },
    },
    data: {
      status: "EXPIRED",
      adminNotes: "Tự động hết hạn (quá 15 phút không thanh toán)",
    },
  });

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status");

  const where: any = {};
  if (status && status !== "ALL") {
    where.status = status;
  }

  const deposits = await prisma.deposit.findMany({
    where,
    take: 200,
    orderBy: { createdAt: "desc" },
    include: {
      user: {
        include: { profile: true },
      },
    },
  });

  return NextResponse.json({ deposits });
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdminSession(req);
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const { depositId, action, notes } = await req.json(); // action: "APPROVE" | "REJECT"

    const deposit = await prisma.deposit.findUnique({
      where: { id: depositId },
      include: { user: true },
    });

    if (!deposit) {
      return NextResponse.json({ error: "Deposit not found" }, { status: 404 });
    }

    if (deposit.status !== "PENDING") {
      return NextResponse.json({ error: `Giao dịch này đã ở trạng thái ${deposit.status}` }, { status: 400 });
    }

    if (action === "APPROVE") {
      const result = await processDepositCompletion({
        transactionCode: deposit.transactionCode,
        amount: deposit.amount,
        notes: `Duyệt thủ công bởi Admin ${session.displayName}: ${notes || "Xác nhận đã nhận chuyển khoản"}`,
      });

      await recordAdminLog({
        adminId: session.id,
        action: "MANUAL_APPROVE_DEPOSIT",
        targetType: "WALLET",
        targetId: deposit.userId,
        details: { transactionCode: deposit.transactionCode, amount: deposit.amount, notes },
        ipAddress: req.headers.get("x-forwarded-for"),
      });

      return NextResponse.json({
        success: true,
        message: "Đã duyệt và cộng tiền vào ví thành công!",
        deposit: result.deposit,
      });
    } else {
      const rejected = await prisma.deposit.update({
        where: { id: depositId },
        data: {
          status: "FAILED",
          adminNotes: `Từ chối bởi Admin ${session.displayName}: ${notes || "Không khớp thông tin"}`,
        },
      });

      await recordAdminLog({
        adminId: session.id,
        action: "MANUAL_REJECT_DEPOSIT",
        targetType: "WALLET",
        targetId: deposit.userId,
        details: { transactionCode: deposit.transactionCode, amount: deposit.amount, notes },
        ipAddress: req.headers.get("x-forwarded-for"),
      });

      return NextResponse.json({
        success: true,
        message: "Đã từ chối giao dịch nạp tiền.",
        deposit: rejected,
      });
    }
  } catch (error: any) {
    console.error("Admin deposit action error:", error);
    return NextResponse.json({ error: error.message || "Failed to process deposit action" }, { status: 500 });
  }
}
