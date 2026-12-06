import { prisma } from "./prisma";
import { sendDiscordNotification } from "./discord";

export const GIFTCODE_KEY_PREFIX = "GIFTCODE_ITEM:";
export const GIFTCODE_CLAIM_PREFIX = "GIFTCODE:";

export type GiftcodeRewardType = "WALLET" | "SPIN_TICKET" | "BOTH";

export interface GiftcodeRecord {
  code: string;
  title: string;
  description?: string;
  rewardType: GiftcodeRewardType;
  walletAmount: number;
  spinTickets: number;
  maxUses: number;
  usedCount: number;
  minDepositedRequired: number;
  expiresAt: string;
  isActive: boolean;
  createdAt: string;
  createdBy?: string;
}

export function normalizeGiftcode(raw: unknown): string {
  return String(raw || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, "");
}

export function makeGiftcodeSettingKey(code: string): string {
  return `${GIFTCODE_KEY_PREFIX}${normalizeGiftcode(code)}`;
}

export function parseGiftcodeRow(value: string): GiftcodeRecord | null {
  try {
    const parsed = JSON.parse(value);
    if (!parsed || typeof parsed !== "object" || !parsed.code) return null;
    const rewardType: GiftcodeRewardType =
      parsed.rewardType === "SPIN_TICKET" || parsed.rewardType === "BOTH"
        ? parsed.rewardType
        : "WALLET";
    return {
      code: normalizeGiftcode(parsed.code),
      title: String(parsed.title || `Mã quà tặng ${parsed.code}`).trim(),
      description: parsed.description ? String(parsed.description).trim() : "",
      rewardType,
      walletAmount: Math.max(0, Math.round(Number(parsed.walletAmount) || 0)),
      spinTickets: Math.max(0, Math.floor(Number(parsed.spinTickets) || 0)),
      maxUses: Math.max(1, Math.floor(Number(parsed.maxUses) || 1)),
      usedCount: Math.max(0, Math.floor(Number(parsed.usedCount) || 0)),
      minDepositedRequired: Math.max(0, Math.round(Number(parsed.minDepositedRequired) || 0)),
      expiresAt: String(parsed.expiresAt || new Date(Date.now() + 30 * 86400_000).toISOString()),
      isActive: parsed.isActive !== undefined ? Boolean(parsed.isActive) : true,
      createdAt: String(parsed.createdAt || new Date().toISOString()),
      createdBy: parsed.createdBy ? String(parsed.createdBy) : undefined,
    };
  } catch {
    return null;
  }
}

export async function listAllGiftcodes(): Promise<GiftcodeRecord[]> {
  const rows = await prisma.websiteSetting.findMany({
    where: { key: { startsWith: GIFTCODE_KEY_PREFIX } },
    orderBy: { updatedAt: "desc" },
  });
  return rows
    .map((r) => parseGiftcodeRow(r.value))
    .filter((g): g is GiftcodeRecord => Boolean(g))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function getUserRedeemedGiftcodes(userId: string) {
  const claims = await prisma.rewardClaim.findMany({
    where: {
      userId,
      milestoneKey: { startsWith: GIFTCODE_CLAIM_PREFIX },
    },
    orderBy: { claimedAt: "desc" },
    take: 25,
  });

  return claims.map((c) => ({
    id: c.id,
    code: c.milestoneKey.slice(GIFTCODE_CLAIM_PREFIX.length),
    rewardAmount: c.rewardAmount,
    claimedAt: c.claimedAt,
  }));
}

export async function redeemGiftcodeForUser(params: {
  userId: string;
  userEmail: string;
  userDisplayName: string;
  rawCode: string;
}) {
  const cleanCode = normalizeGiftcode(params.rawCode);
  if (!cleanCode || cleanCode.length < 3) {
    throw new Error("Mã Giftcode không hợp lệ.");
  }

  const settingKey = makeGiftcodeSettingKey(cleanCode);
  const claimKey = `${GIFTCODE_CLAIM_PREFIX}${cleanCode}`;

  const outcome = await prisma.$transaction(async (tx) => {
    // Khóa dòng Giftcode tránh race-condition khi nhiều người nhập cùng lúc
    const lockedRows = await tx.$queryRaw<Array<{ value: string }>>`
      SELECT value FROM "WebsiteSetting" WHERE key = ${settingKey} FOR UPDATE
    `;

    if (!lockedRows || lockedRows.length === 0) {
      throw new Error("Mã Giftcode không tồn tại hoặc đã bị thu hồi.");
    }

    const giftcode = parseGiftcodeRow(lockedRows[0].value);
    if (!giftcode || !giftcode.isActive) {
      throw new Error("Mã Giftcode này hiện đang tạm khóa.");
    }

    const now = new Date();
    const exp = new Date(giftcode.expiresAt);
    if (!Number.isNaN(exp.getTime()) && exp.getTime() < now.getTime()) {
      throw new Error("Mã Giftcode này đã hết hạn sử dụng.");
    }

    if (giftcode.usedCount >= giftcode.maxUses) {
      throw new Error("Mã Giftcode này đã hết lượt quy đổi.");
    }

    const existingClaim = await tx.rewardClaim.findUnique({
      where: {
        userId_milestoneKey: {
          userId: params.userId,
          milestoneKey: claimKey,
        },
      },
    });
    if (existingClaim) {
      throw new Error("Bạn đã nhập mã Giftcode này rồi!");
    }

    let wallet = await tx.wallet.findUnique({
      where: { userId: params.userId },
    });
    if (!wallet) {
      wallet = await tx.wallet.create({
        data: {
          userId: params.userId,
          balance: 0,
          totalDeposited: 0,
          totalSpent: 0,
          spinTickets: 0,
        },
      });
    }

    if (
      giftcode.minDepositedRequired > 0 &&
      wallet.totalDeposited < giftcode.minDepositedRequired
    ) {
      throw new Error(
        `Mã ${cleanCode} yêu cầu tài khoản đã nạp tối thiểu ${giftcode.minDepositedRequired.toLocaleString("vi-VN")}đ.`
      );
    }

    const rewardWallet =
      giftcode.rewardType === "WALLET" || giftcode.rewardType === "BOTH"
        ? giftcode.walletAmount
        : 0;
    const rewardTickets =
      giftcode.rewardType === "SPIN_TICKET" || giftcode.rewardType === "BOTH"
        ? giftcode.spinTickets
        : 0;

    if (rewardWallet <= 0 && rewardTickets <= 0) {
      throw new Error("Cấu hình phần thưởng của Giftcode không hợp lệ.");
    }

    const updatedGiftcode: GiftcodeRecord = {
      ...giftcode,
      usedCount: giftcode.usedCount + 1,
    };

    await tx.websiteSetting.update({
      where: { key: settingKey },
      data: { value: JSON.stringify(updatedGiftcode) },
    });

    await tx.rewardClaim.create({
      data: {
        userId: params.userId,
        milestoneKey: claimKey,
        rewardAmount: rewardWallet,
      },
    });

    const beforeBalance = wallet.balance;
    const afterBalance = beforeBalance + rewardWallet;
    const afterTickets = (wallet.spinTickets || 0) + rewardTickets;

    await tx.wallet.update({
      where: { id: wallet.id },
      data: {
        balance: afterBalance,
        spinTickets: afterTickets,
      },
    });

    const rewardParts: string[] = [];
    if (rewardWallet > 0) {
      rewardParts.push(`+${rewardWallet.toLocaleString("vi-VN")}đ ví`);
    }
    if (rewardTickets > 0) {
      rewardParts.push(`+${rewardTickets} Vé Quay May Mắn`);
    }
    const rewardText = rewardParts.join(" & ");

    if (rewardWallet > 0) {
      await tx.walletTransaction.create({
        data: {
          walletId: wallet.id,
          type: "DEPOSIT",
          amount: rewardWallet,
          balanceBefore: beforeBalance,
          balanceAfter: afterBalance,
          referenceId: `GIFTCODE_${cleanCode}`,
          description: `Nhập Giftcode ${cleanCode}: ${giftcode.title} (${rewardText})`,
          status: "COMPLETED",
        },
      });
    }

    await tx.notification.create({
      data: {
        userId: params.userId,
        title: `🎁 Đổi Giftcode ${cleanCode} thành công!`,
        message: `Bạn vừa nhận ${rewardText} từ sự kiện "${giftcode.title}".`,
        type: "SUCCESS",
        link: rewardTickets > 0 ? "/gacha" : "/dashboard/wallet",
      },
    });

    return {
      code: cleanCode,
      title: giftcode.title,
      rewardWallet,
      rewardTickets,
      rewardText,
      newBalance: afterBalance,
      newSpinTickets: afterTickets,
    };
  });

  await sendDiscordNotification({
    title: "🎁 Khách Hàng Đổi Giftcode Sự Kiện",
    level: "SUCCESS",
    fields: [
      { name: "Mã Giftcode", value: outcome.code, inline: true },
      { name: "Khách hàng", value: `${params.userDisplayName} (${params.userEmail})`, inline: true },
      { name: "Phần thưởng", value: outcome.rewardText, inline: true },
    ],
  }).catch(() => null);

  return outcome;
}
