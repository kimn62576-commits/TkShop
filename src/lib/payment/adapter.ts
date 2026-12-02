import crypto from "crypto";
import { prisma } from "../prisma";

export interface WebhookPayload {
  transactionCode: string;
  amount: number;
  bankAccountNumber?: string;
  transferContent?: string;
  timestamp?: number;
}

export function generateHMACSignature(payload: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(payload).digest("hex");
}

export function verifyWebhookSignature(payload: string, signature: string, secret: string): boolean {
  try {
    const expected = generateHMACSignature(payload, secret);
    return crypto.timingSafeEqual(Buffer.from(signature, "hex"), Buffer.from(expected, "hex"));
  } catch {
    return false;
  }
}

export async function processDepositCompletion({
  transactionCode,
  amount,
  notes,
}: {
  transactionCode: string;
  amount: number;
  notes?: string;
}) {
  if (!transactionCode || amount <= 0) {
    throw new Error("Thông tin giao dịch nạp tiền không hợp lệ");
  }

  // Database Transaction to guarantee ACID consistency and idempotency
  return await prisma.$transaction(async (tx) => {
    const deposit = await tx.deposit.findUnique({
      where: { transactionCode: transactionCode.toUpperCase() },
      include: {
        user: {
          include: { wallet: true },
        },
      },
    });

    if (!deposit) {
      throw new Error(`Không tìm thấy đơn nạp với mã '${transactionCode}'.`);
    }

    // 1. Idempotency Check: Tuyệt đối không cộng tiền 2 lần
    if (deposit.status === "COMPLETED") {
      return {
        alreadyProcessed: true,
        deposit,
        newBalance: deposit.user?.wallet?.balance || 0,
      };
    }

    if (deposit.status === "FAILED" || deposit.status === "EXPIRED") {
      throw new Error(
        `Đơn nạp '${deposit.transactionCode}' đang ở trạng thái ${deposit.status}. Không thể cộng tiền.`
      );
    }

    // 2. Đảm bảo tài khoản có ví
    let wallet = deposit.user.wallet;
    if (!wallet) {
      wallet = await tx.wallet.create({
        data: { userId: deposit.userId, balance: 0 },
      });
    }

    // Cộng tiền dựa trên số tiền thực tế nhận từ ngân hàng + 20% khuyến mãi
    const bonusRate = 0.2;
    const finalCredit = Math.round(amount * (1 + bonusRate));
    const currentBalance = wallet.balance;
    const newBalance = currentBalance + finalCredit;

    // 3. Cập nhật trạng thái đơn nạp
    const updatedDeposit = await tx.deposit.update({
      where: { id: deposit.id },
      data: {
        status: "COMPLETED",
        completedAt: new Date(),
        adminNotes: notes || deposit.adminNotes || "Processed via SePay Webhook",
      },
    });

    // 4. Cộng số dư ví atomic
    await tx.wallet.update({
      where: { id: wallet.id },
      data: {
        balance: newBalance,
        totalDeposited: wallet.totalDeposited + finalCredit,
      },
    });

    // 5. Ghi lịch sử biến động số dư
    await tx.walletTransaction.create({
      data: {
        walletId: wallet.id,
        type: "DEPOSIT",
        amount: finalCredit,
        balanceBefore: currentBalance,
        balanceAfter: newBalance,
        referenceId: deposit.transactionCode,
        description: `Nạp tiền VietQR (${deposit.transactionCode}) +20% Khuyến mại`,
        status: "COMPLETED",
      },
    });

    // 6. Gửi thông báo
    try {
      await tx.notification.create({
        data: {
          userId: deposit.userId,
          title: "Nạp tiền thành công! (+20% Khuyến mại)",
          message: `Ví của bạn đã được cộng ${finalCredit.toLocaleString("vi-VN")} VNĐ (Gốc: ${amount.toLocaleString("vi-VN")} VNĐ + Thưởng 20%). Số dư mới: ${newBalance.toLocaleString("vi-VN")} VNĐ.`,
          type: "WALLET",
        },
      });
    } catch {
      // ignore notification failure
    }

    return {
      alreadyProcessed: false,
      deposit: updatedDeposit,
      newBalance,
    };
  });
}
