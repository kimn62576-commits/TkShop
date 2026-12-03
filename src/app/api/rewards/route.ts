import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";
import { DEPOSIT_MILESTONES, VIP_TIERS, getVipStatus } from "@/lib/vip";
import { sendDiscordNotification } from "@/lib/discord";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json({ error: "Vui lòng đăng nhập" }, { status: 401 });
    }

    const [wallet, claims] = await Promise.all([
      prisma.wallet.findUnique({ where: { userId: session.id } }),
      prisma.rewardClaim.findMany({ where: { userId: session.id } }),
    ]);

    const totalDeposited = wallet?.totalDeposited || 0;
    const vip = getVipStatus(totalDeposited);
    const claimedSet = new Set(claims.map((c) => c.milestoneKey));

    const milestones = DEPOSIT_MILESTONES.map((m) => ({
      ...m,
      claimed: claimedSet.has(m.key),
      eligible: totalDeposited >= m.requiredDeposited && !claimedSet.has(m.key),
    }));

    return NextResponse.json({
      vip,
      tiers: VIP_TIERS,
      milestones,
    });
  } catch (error) {
    console.error("Rewards GET error:", error);
    return NextResponse.json({ error: "Không thể tải thông tin VIP" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json({ error: "Vui lòng đăng nhập" }, { status: 401 });
    }

    const { milestoneKey } = await req.json();
    const milestone = DEPOSIT_MILESTONES.find((m) => m.key === milestoneKey);
    if (!milestone) {
      return NextResponse.json({ error: "Mốc quà không hợp lệ" }, { status: 400 });
    }

    const result = await prisma.$transaction(async (tx) => {
      const wallet = await tx.wallet.findUnique({
        where: { userId: session.id },
      });
      if (!wallet) {
        throw new Error("Không tìm thấy ví tài khoản");
      }

      if (wallet.totalDeposited < milestone.requiredDeposited) {
        throw new Error(
          `Tổng nạp cần đạt tối thiểu ${milestone.requiredDeposited.toLocaleString("vi-VN")}đ để nhận quà này.`
        );
      }

      const existingClaim = await tx.rewardClaim.findUnique({
        where: {
          userId_milestoneKey: {
            userId: session.id,
            milestoneKey: milestone.key,
          },
        },
      });
      if (existingClaim) {
        throw new Error("Bạn đã nhận mốc quà này rồi.");
      }

      await tx.rewardClaim.create({
        data: {
          userId: session.id,
          milestoneKey: milestone.key,
          rewardAmount: milestone.rewardAmount,
        },
      });

      const before = wallet.balance;
      const after = before + milestone.rewardAmount;

      await tx.wallet.update({
        where: { id: wallet.id },
        data: { balance: after },
      });

      await tx.walletTransaction.create({
        data: {
          walletId: wallet.id,
          type: "DEPOSIT",
          amount: milestone.rewardAmount,
          balanceBefore: before,
          balanceAfter: after,
          referenceId: `VIP_GIFT_${milestone.key}`,
          description: `Nhận ${milestone.title} (+${milestone.rewardAmount.toLocaleString("vi-VN")}đ)`,
          status: "COMPLETED",
        },
      });

      await tx.notification.create({
        data: {
          userId: session.id,
          title: `Nhận thành công: ${milestone.title}`,
          message: `Ví của bạn vừa được cộng thưởng +${milestone.rewardAmount.toLocaleString("vi-VN")}đ từ chương trình Quà Nạp VIP.`,
          type: "SUCCESS",
          link: "/dashboard/wallet",
        },
      });

      return { newBalance: after };
    });

    await sendDiscordNotification({
      title: "🎁 Thành Viên Nhận Quà Nạp VIP",
      level: "INFO",
      fields: [
        { name: "Khách hàng", value: session.email, inline: true },
        { name: "Mốc quà", value: milestone.title, inline: true },
        {
          name: "Tiền thưởng",
          value: `+${milestone.rewardAmount.toLocaleString("vi-VN")}đ`,
          inline: true,
        },
      ],
    });

    return NextResponse.json({
      success: true,
      newBalance: result.newBalance,
      message: `Chúc mừng! Bạn đã nhận +${milestone.rewardAmount.toLocaleString("vi-VN")}đ vào ví.`,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Không thể nhận quà" },
      { status: 400 }
    );
  }
}
