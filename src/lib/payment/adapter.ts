import crypto from "crypto";
import { prisma } from "../prisma";
import { sendDiscordNotification } from "../discord";
import { getVipStatus } from "../vip";
import { executeOrderCheckout } from "../checkout";
import { UserRole } from "@/types";

export interface WebhookPayload {
  transactionCode: string;
  amount: number;
  bankAccountNumber?: string;
  transferContent?: string;
  timestamp?: number;
}

export interface DirectOrderMeta {
  kind: "DIRECT_ORDER";
  productId: string;
  licenseType: string;
  couponCode?: string | null;
  expectedAmount: number;
  orderNumber?: string;
  webhookNotes?: string;
}

export function parseDirectOrderMeta(raw?: string | null): DirectOrderMeta | null {
  if (!raw || !raw.trim().startsWith("{")) return null;
  try {
    const parsed = JSON.parse(raw);
    if (parsed?.kind === "DIRECT_ORDER" && parsed?.productId) {
      return parsed as DirectOrderMeta;
    }
    return null;
  } catch {
    return null;
  }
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
  const txResult = await prisma.$transaction(async (tx) => {
    const deposit = await tx.deposit.findUnique({
      where: { transactionCode: transactionCode.toUpperCase() },
      include: {
        user: {
          include: { wallet: true, profile: true },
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
        finalCredit: 0,
        userEmail: deposit.user.email,
        vipLabel: "",
        directOrderMeta: parseDirectOrderMeta(deposit.adminNotes),
        sessionUser: null as any,
      };
    }

    if (deposit.status === "FAILED" || deposit.status === "EXPIRED") {
      throw new Error(
        `Đơn nạp '${deposit.transactionCode}' đang ở trạng thái ${deposit.status}. Không thể cộng tiền.`
      );
    }

    const directMeta =
      deposit.provider === "VIETQR_DIRECT" ? parseDirectOrderMeta(deposit.adminNotes) : null;

    const nextAdminNotes = directMeta
      ? JSON.stringify({
          ...directMeta,
          webhookNotes: notes || "Processed via SePay Webhook",
        })
      : notes || deposit.adminNotes || "Processed via SePay Webhook";

    // Atomic conditional claim để chống race condition giữa Webhook & Auto-Poll
    const claimed = await tx.deposit.updateMany({
      where: { id: deposit.id, status: "PENDING" },
      data: {
        status: "COMPLETED",
        completedAt: new Date(),
        adminNotes: nextAdminNotes,
      },
    });

    if (claimed.count === 0) {
      return {
        alreadyProcessed: true,
        deposit,
        newBalance: deposit.user?.wallet?.balance || 0,
        finalCredit: 0,
        userEmail: deposit.user.email,
        vipLabel: "",
        directOrderMeta: directMeta,
        sessionUser: null as any,
      };
    }

    // 2. Đảm bảo tài khoản có ví
    let wallet = deposit.user.wallet;
    if (!wallet) {
      wallet = await tx.wallet.create({
        data: { userId: deposit.userId, balance: 0 },
      });
    }

    // Với đơn thanh toán QR trực tiếp đúng giá sản phẩm -> cộng đúng 100% số tiền chuyển để trừ đơn ngay (không nhân +20%)
    const vip = getVipStatus(wallet.totalDeposited);
    const bonusRate = directMeta ? 0 : 0.2 + vip.depositBonusPercent / 100;
    const finalCredit = Math.round(amount * (1 + bonusRate));
    const currentBalance = wallet.balance;
    const newBalance = currentBalance + finalCredit;

    const updatedDeposit = await tx.deposit.findUniqueOrThrow({
      where: { id: deposit.id },
    });

    // 4. Cộng số dư ví atomic
    await tx.wallet.update({
      where: { id: wallet.id },
      data: {
        balance: newBalance,
        totalDeposited: wallet.totalDeposited + finalCredit,
      },
    });

    const bonusPct = Math.round(bonusRate * 100);
    // 5. Ghi lịch sử biến động số dư
    await tx.walletTransaction.create({
      data: {
        walletId: wallet.id,
        type: "DEPOSIT",
        amount: finalCredit,
        balanceBefore: currentBalance,
        balanceAfter: newBalance,
        referenceId: deposit.transactionCode,
        description: directMeta
          ? `Thanh toán VietQR trực tiếp (${deposit.transactionCode})`
          : `Nạp tiền VietQR (${deposit.transactionCode}) +${bonusPct}% (${vip.label})`,
        status: "COMPLETED",
      },
    });

    // 6. Gửi thông báo
    if (!directMeta) {
      try {
        await tx.notification.create({
          data: {
            userId: deposit.userId,
            title: `Nạp tiền thành công! (+${bonusPct}%)`,
            message: `Ví của bạn đã được cộng ${finalCredit.toLocaleString("vi-VN")} VNĐ (Gốc: ${amount.toLocaleString("vi-VN")} VNĐ + Thưởng ${bonusPct}%). Số dư mới: ${newBalance.toLocaleString("vi-VN")} VNĐ.`,
            type: "WALLET",
            link: "/dashboard/wallet",
          },
        });
      } catch {
        // ignore notification failure
      }
    }

    const sessionUser = {
      id: deposit.user.id,
      email: deposit.user.email,
      displayName: deposit.user.profile?.displayName || deposit.user.email.split("@")[0],
      role: deposit.user.role as UserRole,
      avatarUrl: deposit.user.profile?.avatarUrl || null,
      tokenVersion: deposit.user.tokenVersion,
    };

    return {
      alreadyProcessed: false,
      deposit: updatedDeposit,
      newBalance,
      finalCredit,
      userEmail: deposit.user.email,
      vipLabel: vip.label,
      directOrderMeta: directMeta,
      sessionUser,
    };
  });

  // Nếu là đơn QR mua trực tiếp sản phẩm và số tiền nhận >= giá đơn hàng -> hoàn tất đơn & cấp License ngay
  let fulfilledOrder: { orderNumber: string; licenses: any[]; newBalance: number } | null = null;
  if (
    !txResult.alreadyProcessed &&
    txResult.directOrderMeta &&
    txResult.sessionUser &&
    amount >= txResult.directOrderMeta.expectedAmount
  ) {
    try {
      const orderRes = await executeOrderCheckout({
        session: txResult.sessionUser,
        items: [
          {
            productId: txResult.directOrderMeta.productId,
            licenseType: txResult.directOrderMeta.licenseType || "STANDARD",
          },
        ],
        couponCode: txResult.directOrderMeta.couponCode || undefined,
        paymentMethod: "VIETQR_DIRECT",
      });
      fulfilledOrder = orderRes;

      await prisma.deposit.update({
        where: { id: txResult.deposit.id },
        data: {
          adminNotes: JSON.stringify({
            ...txResult.directOrderMeta,
            webhookNotes: notes || "SePay Verified",
            orderNumber: orderRes.orderNumber,
          }),
        },
      });
    } catch (checkoutErr) {
      console.error("[Direct QR Order Fulfillment Error]:", checkoutErr);
    }
  }

  if (!txResult.alreadyProcessed && txResult.finalCredit > 0) {
    await sendDiscordNotification({
      title: txResult.directOrderMeta
        ? "💳 Mua Asset Qua VietQR Trực Tiếp Thành Công"
        : "💳 Nạp Tiền VietQR (SePay) Thành Công",
      level: "SUCCESS",
      fields: [
        { name: "Mã GD", value: txResult.deposit.transactionCode, inline: true },
        { name: "Khách hàng", value: txResult.userEmail || txResult.deposit.userId, inline: true },
        { name: "Số tiền nhận", value: `${amount.toLocaleString("vi-VN")}đ`, inline: true },
        ...(fulfilledOrder
          ? [{ name: "Mã đơn hàng", value: fulfilledOrder.orderNumber, inline: true }]
          : [
              {
                name: "Thực cộng (+KM/VIP)",
                value: `${txResult.finalCredit.toLocaleString("vi-VN")}đ (${txResult.vipLabel})`,
                inline: true,
              },
            ]),
      ],
    });
  }

  return {
    ...txResult,
    newBalance: fulfilledOrder ? fulfilledOrder.newBalance : txResult.newBalance,
    orderNumber: fulfilledOrder?.orderNumber || null,
    licenses: fulfilledOrder?.licenses || [],
  };
}
