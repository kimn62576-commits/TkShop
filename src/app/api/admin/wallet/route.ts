import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminSession } from "@/lib/admin-security";
import { recordAdminLog } from "@/lib/admin-logger";

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdminSession(req);
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const { userId, type, amount, reason } = await req.json(); // type: "CREDIT" | "DEBIT"
    const parsedAmount = Number(amount);
    const cleanReason =
      typeof reason === "string" && reason.trim()
        ? reason.trim()
        : "Admin điều chỉnh số dư thủ công";

    if (!userId || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      return NextResponse.json({
        error: "Vui lòng chọn tài khoản và nhập số tiền > 0.",
      }, { status: 400 });
    }

    const result = await prisma.$transaction(async (tx) => {
      let wallet = await tx.wallet.findUnique({ where: { userId } });
      if (!wallet) {
        wallet = await tx.wallet.create({
          data: { userId, balance: 0, totalDeposited: 0, totalSpent: 0, spinTickets: 0 },
        });
      }

      const balanceBefore = wallet.balance;
      let balanceAfter = balanceBefore;

      if (type === "CREDIT") {
        balanceAfter = balanceBefore + parsedAmount;
      } else {
        if (balanceBefore < parsedAmount) {
          throw new Error(`Số dư hiện tại (${balanceBefore.toLocaleString("vi-VN")}đ) nhỏ hơn số tiền muốn trừ.`);
        }
        balanceAfter = balanceBefore - parsedAmount;
      }

      await tx.wallet.update({
        where: { id: wallet.id },
        data: { balance: balanceAfter },
      });

      const txRecord = await tx.walletTransaction.create({
        data: {
          walletId: wallet.id,
          type: "ADMIN_ADJUSTMENT",
          amount: type === "CREDIT" ? parsedAmount : -parsedAmount,
          balanceBefore,
          balanceAfter,
          referenceId: `ADJ-${Date.now()}`,
          description: `Điều chỉnh bởi Admin: ${cleanReason}`,
          status: "COMPLETED",
        },
      });

      await tx.notification.create({
        data: {
          userId,
          title: "Thông báo điều chỉnh số dư ví 🔔",
          message: `Số dư ví của bạn đã được ${type === "CREDIT" ? "cộng" : "trừ"} ${parsedAmount.toLocaleString("vi-VN")}đ. Lý do: ${cleanReason}. Số dư mới: ${balanceAfter.toLocaleString("vi-VN")}đ.`,
          type: type === "CREDIT" ? "SUCCESS" : "WARNING",
          link: "/dashboard/wallet",
        },
      });

      return { balanceAfter, txRecord };
    });

    await recordAdminLog({
      adminId: session.id,
      action: "WALLET_ADJUSTMENT",
      targetType: "WALLET",
      targetId: userId,
      details: { type, amount: parsedAmount, reason: cleanReason, newBalance: result.balanceAfter },
      ipAddress: req.headers.get("x-forwarded-for"),
    });

    return NextResponse.json({
      success: true,
      message: "Điều chỉnh số dư ví thành công!",
      newBalance: result.balanceAfter,
    });
  } catch (error: any) {
    console.error("Wallet adjustment error:", error);
    return NextResponse.json({ error: error.message || "Failed to adjust wallet" }, { status: 500 });
  }
}
