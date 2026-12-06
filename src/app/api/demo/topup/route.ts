import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";
import {
  DEMO_TESTER_MAX_BALANCE,
  DEMO_TESTER_MAX_TICKETS,
  isDemoTesterRole,
} from "@/lib/demo-tester";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json({ error: "Vui lòng đăng nhập" }, { status: 401 });
    }

    if (!isDemoTesterRole(session.role)) {
      return NextResponse.json(
        { error: "Tính năng này chỉ dành riêng cho tài khoản Demo Tester." },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const action = body?.action === "RESET_SANDBOX" ? "RESET_SANDBOX" : "TOPUP";

    if (action === "RESET_SANDBOX") {
      await prisma.$transaction(async (tx) => {
        await tx.productLicense.deleteMany({ where: { userId: session.id } });
        await tx.order.deleteMany({ where: { userId: session.id } });
        await tx.gachaPlay.deleteMany({ where: { userId: session.id } });
        await tx.rewardClaim.deleteMany({ where: { userId: session.id } });

        await tx.wallet.upsert({
          where: { userId: session.id },
          update: {
            balance: 5_000_000,
            spinTickets: 10,
            totalDeposited: 0,
            totalSpent: 0,
          },
          create: {
            userId: session.id,
            balance: 5_000_000,
            spinTickets: 10,
            totalDeposited: 0,
            totalSpent: 0,
          },
        });
      });

      return NextResponse.json({
        success: true,
        newBalance: 5_000_000,
        spinTickets: 10,
        message: "Đã reset dữ liệu Sandbox: xóa đơn test cũ & đặt lại 5.000.000đ + 10 Vé Quay!",
      });
    }

    const result = await prisma.$transaction(async (tx) => {
      let wallet = await tx.wallet.findUnique({ where: { userId: session.id } });
      if (!wallet) {
        wallet = await tx.wallet.create({
          data: {
            userId: session.id,
            balance: 0,
            totalDeposited: 0,
            totalSpent: 0,
            spinTickets: 0,
          },
        });
      }

      const before = wallet.balance;
      const addedMoney = Math.max(0, Math.min(1_000_000, DEMO_TESTER_MAX_BALANCE - before));
      const nextBalance = before + addedMoney;
      const beforeTickets = wallet.spinTickets || 0;
      const addedTickets = Math.max(0, Math.min(5, DEMO_TESTER_MAX_TICKETS - beforeTickets));
      const nextTickets = beforeTickets + addedTickets;

      if (addedMoney === 0 && addedTickets === 0) {
        throw new Error(
          `Ví Demo đã đạt mức trần test (${DEMO_TESTER_MAX_BALANCE.toLocaleString("vi-VN")}đ & ${DEMO_TESTER_MAX_TICKETS} vé).`
        );
      }

      await tx.wallet.update({
        where: { id: wallet.id },
        data: {
          balance: nextBalance,
          spinTickets: nextTickets,
        },
      });

      if (addedMoney > 0) {
        await tx.walletTransaction.create({
          data: {
            walletId: wallet.id,
            type: "ADMIN_ADJUSTMENT",
            amount: addedMoney,
            balanceBefore: before,
            balanceAfter: nextBalance,
            referenceId: `DEMO_TOPUP_${Date.now().toString().slice(-6)}`,
            description: `Nạp tiền test Sandbox (+${addedMoney.toLocaleString("vi-VN")}đ${addedTickets > 0 ? ` & +${addedTickets} vé` : ""})`,
            status: "COMPLETED",
          },
        });
      }

      return { newBalance: nextBalance, spinTickets: nextTickets, addedMoney, addedTickets };
    });

    return NextResponse.json({
      success: true,
      ...result,
      message: `Đã cấp thêm ${result.addedMoney > 0 ? `+${result.addedMoney.toLocaleString("vi-VN")}đ ví test` : ""}${result.addedMoney > 0 && result.addedTickets > 0 ? " và " : ""}${result.addedTickets > 0 ? `+${result.addedTickets} vé quay` : ""}!`,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Không thể nạp tiền test Sandbox" },
      { status: 400 }
    );
  }
}
