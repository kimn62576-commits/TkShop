import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";
import { getGachaConfigs } from "@/lib/gacha-service";

export const dynamic = "force-dynamic";

function getTodayKeyVN(): string {
  const now = new Date();
  const vnTime = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  const yyyy = vnTime.getUTCFullYear();
  const mm = String(vnTime.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(vnTime.getUTCDate()).padStart(2, "0");
  return `CHECKIN_${yyyy}-${mm}-${dd}`;
}

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json({ loggedIn: false, checkedInToday: false, totalCheckins: 0 });
    }

    const todayKey = getTodayKeyVN();
    const checkins = await prisma.rewardClaim.findMany({
      where: { userId: session.id, milestoneKey: { startsWith: "CHECKIN_" } },
      orderBy: { claimedAt: "desc" },
      take: 30,
    });

    return NextResponse.json({
      loggedIn: true,
      todayKey,
      checkedInToday: checkins.some((c) => c.milestoneKey === todayKey),
      totalCheckins: checkins.length,
    });
  } catch (error) {
    console.error("Check-in GET error:", error);
    return NextResponse.json({ checkedInToday: false, totalCheckins: 0 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json({ error: "Vui lòng đăng nhập để điểm danh nhận quà" }, { status: 401 });
    }

    const todayKey = getTodayKeyVN();
    const { wheel } = await getGachaConfigs();
    const bonusTicket = wheel.enabled && wheel.freeTicketOnCheckin ? 1 : 0;

    const result = await prisma.$transaction(async (tx) => {
      const already = await tx.rewardClaim.findUnique({
        where: { userId_milestoneKey: { userId: session.id, milestoneKey: todayKey } },
      });
      if (already) {
        throw new Error("Hôm nay bạn đã điểm danh nhận quà rồi. Quay lại vào ngày mai nhé!");
      }

      const prevCount = await tx.rewardClaim.count({
        where: { userId: session.id, milestoneKey: { startsWith: "CHECKIN_" } },
      });

      // Chuỗi 7 ngày: ngày thứ 7 nhận mốc đặc biệt +5.000đ, các ngày thường +1.000đ -> +2.000đ
      const dayInCycle = (prevCount % 7) + 1;
      const rewardAmount = dayInCycle === 7 ? 5000 : dayInCycle >= 4 ? 2000 : 1000;

      await tx.rewardClaim.create({
        data: {
          userId: session.id,
          milestoneKey: todayKey,
          rewardAmount,
        },
      });

      let wallet = await tx.wallet.findUnique({ where: { userId: session.id } });
      if (!wallet) {
        wallet = await tx.wallet.create({
          data: { userId: session.id, balance: 0, totalDeposited: 0, totalSpent: 0, spinTickets: 0 },
        });
      }

      const before = wallet.balance;
      const after = before + rewardAmount;
      await tx.wallet.update({
        where: { id: wallet.id },
        data: {
          balance: after,
          ...(bonusTicket > 0 ? { spinTickets: { increment: bonusTicket } } : {}),
        },
      });

      await tx.walletTransaction.create({
        data: {
          walletId: wallet.id,
          type: "DEPOSIT",
          amount: rewardAmount,
          balanceBefore: before,
          balanceAfter: after,
          referenceId: todayKey,
          description: `Quà điểm danh ngày #${dayInCycle} (+${rewardAmount.toLocaleString("vi-VN")}đ${bonusTicket > 0 ? " + 1 Vé Quay" : ""})`,
          status: "COMPLETED",
        },
      });

      return {
        rewardAmount,
        bonusTicket,
        dayInCycle,
        newBalance: after,
        totalCheckins: prevCount + 1,
      };
    });

    return NextResponse.json({
      success: true,
      ...result,
      message: `Điểm danh ngày ${result.dayInCycle}/7 thành công! Ví được cộng +${result.rewardAmount.toLocaleString("vi-VN")}đ${result.bonusTicket > 0 ? " và +1 Vé Quay May Mắn" : ""}.`,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Không thể điểm danh lúc này" },
      { status: 400 }
    );
  }
}
