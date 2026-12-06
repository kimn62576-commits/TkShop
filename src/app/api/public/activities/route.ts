import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

// Hàm che tên tài khoản người dùng theo chuẩn bảo mật e-commerce (Ví dụ: "nguyen****25", "dev_****88")
function maskUsername(name: string): string {
  if (!name) return "Khách****";
  const clean = name.trim();
  if (clean.includes("@")) {
    const parts = clean.split("@");
    const namePart = parts[0];
    if (namePart.length <= 3) return namePart[0] + "****@" + parts[1];
    return namePart.slice(0, 3) + "****@" + parts[1];
  }
  if (clean.length <= 4) {
    return clean.slice(0, 2) + "****";
  }
  if (clean.length <= 7) {
    return clean.slice(0, 3) + "****";
  }
  return clean.slice(0, 4) + "****" + clean.slice(-2);
}

function formatTimeAgo(createdAt: Date): string {
  const diffMinutes = Math.max(1, Math.floor((Date.now() - new Date(createdAt).getTime()) / 60000));
  if (diffMinutes < 60) return `${diffMinutes} phút trước`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} giờ trước`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays} ngày trước`;
}

const REAL_USER_FILTER = {
  AND: [
    { role: { not: "DEMO_TESTER" } },
    { email: { not: { endsWith: "@robloxmarket.dev" } } },
  ],
};

export async function GET() {
  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const lastDay = new Date(now.getFullYear(), currentMonth, 0).getDate();
  const paddedMonth = String(currentMonth).padStart(2, "0");
  const cycleTitle = `ĐUA TOP NẠP THÁNG ${currentMonth} — NHẬN QUÀ VIP`;
  const cycleSubtitle = `Thời gian diễn ra từ 01/${paddedMonth} đến ${lastDay}/${paddedMonth}. Dữ liệu cập nhật 100% từ giao dịch người dùng thật.`;

  try {
    // 01. Lấy dữ liệu Top nạp thật từ DB (loại trừ Demo Tester và tài khoản seed mẫu)
    const topWallets = await prisma.wallet.findMany({
      where: {
        totalDeposited: { gt: 0 },
        user: REAL_USER_FILTER,
      },
      orderBy: { totalDeposited: "desc" },
      take: 10,
      include: {
        user: {
          include: { profile: true },
        },
      },
    });

    const topDepositors = topWallets.map((w, index) => {
      const rawName = w.user?.profile?.displayName || w.user?.email || `User_${w.userId.slice(-4)}`;
      const prize =
        index === 0
          ? "Cúp Vàng + 350.000đ"
          : index === 1
            ? "Cúp Bạc + 200.000đ"
            : index === 2
              ? "Cúp Đồng + 150.000đ"
              : index < 8
                ? "Giftcode 50.000đ"
                : "Huy hiệu VIP";
      return {
        rank: index + 1,
        maskedName: maskUsername(rawName),
        totalAmount: w.totalDeposited,
        prize,
        badge: `TOP ${index + 1}`,
      };
    });

    // 02. Lấy giao dịch thật gần đây: Đơn hàng, Nạp VietQR và Nạp thẻ thành công
    const [realOrders, realDeposits, realCardDeposits] = await Promise.all([
      prisma.order.findMany({
        where: {
          status: "COMPLETED",
          paymentMethod: { not: "DEMO_SANDBOX" },
          user: REAL_USER_FILTER,
        },
        orderBy: { createdAt: "desc" },
        take: 10,
        include: {
          user: { include: { profile: true } },
          items: { include: { product: true } },
        },
      }),
      prisma.deposit.findMany({
        where: {
          status: "COMPLETED",
          user: REAL_USER_FILTER,
        },
        orderBy: { createdAt: "desc" },
        take: 10,
        include: {
          user: { include: { profile: true } },
        },
      }),
      prisma.cardDeposit.findMany({
        where: {
          status: "SUCCESS",
          user: REAL_USER_FILTER,
        },
        orderBy: { createdAt: "desc" },
        take: 10,
        include: {
          user: { include: { profile: true } },
        },
      }),
    ]);

    const mappedOrders = realOrders.map((o) => {
      const rawName = o.user?.profile?.displayName || o.user?.email || "Khách hàng";
      const productTitle = o.items[0]?.product?.title || "Roblox Asset";
      const actionLabel =
        o.paymentMethod === "GACHA_WHEEL"
          ? "vừa trúng vòng quay"
          : o.paymentMethod === "MODEL_PACK"
            ? "vừa mở pack model"
            : "vừa mua model";

      return {
        type: "ORDER" as const,
        maskedUser: maskUsername(rawName),
        title: productTitle,
        amount: o.totalAmount,
        actionLabel,
        timeAgo: formatTimeAgo(o.createdAt),
        _ts: new Date(o.createdAt).getTime(),
      };
    });

    const mappedDeposits = realDeposits.map((d) => {
      const rawName = d.user?.profile?.displayName || d.user?.email || "Khách hàng";
      return {
        type: "DEPOSIT" as const,
        maskedUser: maskUsername(rawName),
        title: `Nạp ví ${d.provider || "VietQR"}`,
        amount: d.amount,
        actionLabel: "vừa nạp ví",
        timeAgo: formatTimeAgo(d.createdAt),
        _ts: new Date(d.createdAt).getTime(),
      };
    });

    const mappedCards = realCardDeposits.map((c) => {
      const rawName = c.user?.profile?.displayName || c.user?.email || "Khách hàng";
      return {
        type: "DEPOSIT" as const,
        maskedUser: maskUsername(rawName),
        title: `Nạp thẻ ${c.telco}`,
        amount: c.receivedAmount,
        actionLabel: "vừa nạp thẻ",
        timeAgo: formatTimeAgo(c.createdAt),
        _ts: new Date(c.createdAt).getTime(),
      };
    });

    const recentActivities = [...mappedOrders, ...mappedDeposits, ...mappedCards]
      .sort((a, b) => b._ts - a._ts)
      .slice(0, 10)
      .map(({ _ts, ...entry }) => entry);

    return NextResponse.json({
      success: true,
      cycleTitle,
      cycleSubtitle,
      topDepositors,
      recentActivities,
    });
  } catch (error: any) {
    console.error("Lỗi lấy thông tin BXH:", error);
    return NextResponse.json({
      success: true,
      cycleTitle,
      cycleSubtitle,
      topDepositors: [],
      recentActivities: [],
    });
  }
}
