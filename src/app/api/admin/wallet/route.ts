import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminSession } from "@/lib/admin-security";
import { recordAdminLog } from "@/lib/admin-logger";

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdminSession(req);
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const { userId, type, amount, reason } = await req.json(); // type: "CREDIT" | "DEBIT" | "SET"
    const parsedAmount = Number(amount);
    const mode: "CREDIT" | "DEBIT" | "SET" =
      type === "DEBIT" || type === "SET" ? type : "CREDIT";
    const cleanReason =
      typeof reason === "string" && reason.trim()
        ? reason.trim()
        : "Admin điều chỉnh số dư thủ công";

    const invalidAmount =
      !Number.isFinite(parsedAmount) ||
      (mode === "SET" ? parsedAmount < 0 : parsedAmount <= 0);

    if (!userId || invalidAmount) {
      return NextResponse.json(
        {
          error:
            mode === "SET"
              ? "Vui lòng chọn tài khoản và nhập số dư muốn đặt (>= 0)."
              : "Vui lòng chọn tài khoản và nhập số tiền > 0.",
        },
        { status: 400 }
      );
    }

    const targetUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true },
    });
    if (!targetUser) {
      return NextResponse.json({ error: "Không tìm thấy người dùng." }, { status: 404 });
    }
    if (targetUser.role === "SUPER_ADMIN" && session.role !== "SUPER_ADMIN") {
      return NextResponse.json(
        { error: "Chỉ Super Admin mới được điều chỉnh ví tài khoản Super Admin." },
        { status: 403 }
      );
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
      let deltaAmount = 0;

      if (mode === "CREDIT") {
        balanceAfter = balanceBefore + parsedAmount;
        deltaAmount = parsedAmount;
      } else if (mode === "DEBIT") {
        if (balanceBefore < parsedAmount) {
          throw new Error(
            `Số dư hiện tại (${balanceBefore.toLocaleString("vi-VN")}đ) nhỏ hơn số tiền muốn trừ.`
          );
        }
        balanceAfter = balanceBefore - parsedAmount;
        deltaAmount = -parsedAmount;
      } else {
        balanceAfter = parsedAmount;
        deltaAmount = balanceAfter - balanceBefore;
      }

      await tx.wallet.update({
        where: { id: wallet.id },
        data: { balance: balanceAfter },
      });

      const actionDesc =
        mode === "SET"
          ? `Đặt số dư trực tiếp thành ${balanceAfter.toLocaleString("vi-VN")}đ (${deltaAmount >= 0 ? "+" : ""}${deltaAmount.toLocaleString("vi-VN")}đ)`
          : mode === "CREDIT"
            ? `Cộng +${parsedAmount.toLocaleString("vi-VN")}đ`
            : `Trừ -${parsedAmount.toLocaleString("vi-VN")}đ`;

      const txRecord = await tx.walletTransaction.create({
        data: {
          walletId: wallet.id,
          type: "ADMIN_ADJUSTMENT",
          amount: deltaAmount,
          balanceBefore,
          balanceAfter,
          referenceId: `ADJ-${Date.now()}`,
          description: `Điều chỉnh bởi Admin (${actionDesc}): ${cleanReason}`,
          status: "COMPLETED",
        },
      });

      await tx.notification.create({
        data: {
          userId,
          title: "Thông báo điều chỉnh số dư ví 🔔",
          message:
            mode === "SET"
              ? `Số dư ví của bạn đã được Admin cập nhật trực tiếp thành ${balanceAfter.toLocaleString("vi-VN")}đ. Lý do: ${cleanReason}.`
              : `Số dư ví của bạn đã được ${mode === "CREDIT" ? "cộng" : "trừ"} ${parsedAmount.toLocaleString("vi-VN")}đ. Lý do: ${cleanReason}. Số dư mới: ${balanceAfter.toLocaleString("vi-VN")}đ.`,
          type: deltaAmount >= 0 ? "SUCCESS" : "WARNING",
          link: "/dashboard/wallet",
        },
      });

      return { balanceBefore, balanceAfter, deltaAmount, txRecord };
    });

    await recordAdminLog({
      adminId: session.id,
      action: mode === "SET" ? "WALLET_SET_BALANCE" : "WALLET_ADJUSTMENT",
      targetType: "WALLET",
      targetId: userId,
      details: {
        type: mode,
        amount: parsedAmount,
        delta: result.deltaAmount,
        balanceBefore: result.balanceBefore,
        newBalance: result.balanceAfter,
        reason: cleanReason,
      },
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
