import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminSession } from "@/lib/admin-security";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAdminSession(req);
    if (!auth.ok) return auth.response;

    const now = new Date();
    const onlineCutoff = new Date(now.getTime() - 3 * 60 * 1000); // Active in last 3 minutes
    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    // Tự động chuyển trạng thái các đơn QR quá hạn
    await prisma.deposit.updateMany({
      where: {
        status: "PENDING",
        expiresAt: { lt: now },
      },
      data: {
        status: "EXPIRED",
        adminNotes: "Tự động hết hạn (quá 15 phút)",
      },
    });

    const [
      completedOrderAgg,
      todayOrderAgg,
      weekOrderAgg,
      failedOrdersCount,
      refundedOrdersCount,
      totalUsers,
      bannedUsers,
      newUsersToday,
      newUsers7d,
      totalProducts,
      depositGroups,
      cardGroups,
      walletAgg,
      onlineVisitorsRaw,
      bestSellers,
      recentOrders,
      recentDeposits,
      recentCards,
      recentSecurityLogs,
      failedAttempts24h,
      pendingReviewProducts,
      pendingPayoutAgg,
      openTicketsCount,
      totalSellers,
      feeSetting,
    ] = await Promise.all([
      prisma.order.aggregate({
        where: {
          status: "COMPLETED",
          paymentMethod: { not: "DEMO_SANDBOX" },
          user: { role: { not: "DEMO_TESTER" } },
        },
        _sum: { totalAmount: true },
        _count: { _all: true },
      }),
      prisma.order.aggregate({
        where: {
          status: "COMPLETED",
          paymentMethod: { not: "DEMO_SANDBOX" },
          user: { role: { not: "DEMO_TESTER" } },
          createdAt: { gte: todayStart },
        },
        _sum: { totalAmount: true },
        _count: { _all: true },
      }),
      prisma.order.aggregate({
        where: {
          status: "COMPLETED",
          paymentMethod: { not: "DEMO_SANDBOX" },
          user: { role: { not: "DEMO_TESTER" } },
          createdAt: { gte: sevenDaysAgo },
        },
        _sum: { totalAmount: true },
        _count: { _all: true },
      }),
      prisma.order.count({ where: { status: "FAILED" } }),
      prisma.order.count({ where: { status: "REFUNDED" } }),
      prisma.user.count(),
      prisma.user.count({ where: { isBanned: true } }),
      prisma.user.count({ where: { createdAt: { gte: todayStart } } }),
      prisma.user.count({ where: { createdAt: { gte: sevenDaysAgo } } }),
      prisma.product.count({ where: { status: "PUBLISHED" } }),
      prisma.deposit.groupBy({
        by: ["status"],
        _count: { _all: true },
        _sum: { amount: true },
      }),
      prisma.cardDeposit.groupBy({
        by: ["status"],
        _count: { _all: true },
        _sum: { declaredAmount: true, receivedAmount: true },
      }),
      prisma.wallet.aggregate({
        _sum: {
          balance: true,
          totalDeposited: true,
          totalSpent: true,
        },
      }),
      prisma.activeVisitor.findMany({
        where: { lastSeenAt: { gte: onlineCutoff } },
        orderBy: { lastSeenAt: "desc" },
        take: 50,
        include: {
          user: {
            select: {
              id: true,
              email: true,
              role: true,
              profile: { select: { displayName: true, avatarUrl: true } },
            },
          },
        },
      }),
      prisma.product.findMany({
        take: 5,
        where: { status: "PUBLISHED" },
        orderBy: { salesCount: "desc" },
        select: {
          id: true,
          title: true,
          salesCount: true,
          price: true,
          isFree: true,
          ratingAverage: true,
          images: { take: 1, select: { imageUrl: true } },
          category: { select: { name: true } },
        },
      }),
      prisma.order.findMany({
        take: 15,
        orderBy: { createdAt: "desc" },
        include: {
          user: { include: { profile: true } },
          items: { include: { product: { select: { title: true } } } },
        },
      }),
      prisma.deposit.findMany({
        take: 15,
        orderBy: { createdAt: "desc" },
        include: {
          user: { select: { email: true, profile: { select: { displayName: true } } } },
        },
      }),
      prisma.cardDeposit.findMany({
        take: 15,
        orderBy: { createdAt: "desc" },
        include: {
          user: { select: { email: true, profile: { select: { displayName: true } } } },
        },
      }),
      prisma.userSecurityLog.findMany({
        take: 12,
        orderBy: { createdAt: "desc" },
        include: {
          user: {
            select: {
              email: true,
              role: true,
              profile: { select: { displayName: true } },
            },
          },
        },
      }),
      prisma.loginAttempt.count({
        where: {
          success: false,
          createdAt: { gte: new Date(now.getTime() - 24 * 60 * 60 * 1000) },
        },
      }),
      prisma.product.count({ where: { status: "PENDING_REVIEW" } }),
      prisma.sellerPayout.aggregate({
        where: { status: "PENDING" },
        _count: { _all: true },
        _sum: { amount: true },
      }),
      prisma.supportTicket.count({
        where: { status: { in: ["OPEN", "IN_PROGRESS"] } },
      }),
      prisma.user.count({ where: { role: "SELLER" } }),
      prisma.websiteSetting.findUnique({ where: { key: "SELLER_FEE_PERCENT" } }),
    ]);

    const depositByStatus = Object.fromEntries(
      depositGroups.map((g) => [
        g.status,
        { count: g._count._all, amount: g._sum.amount || 0 },
      ])
    );

    const cardByStatus = Object.fromEntries(
      cardGroups.map((g) => [
        g.status,
        {
          count: g._count._all,
          declared: g._sum.declaredAmount || 0,
          received: g._sum.receivedAmount || 0,
        },
      ])
    );

    const onlineLoggedIn = onlineVisitorsRaw.filter((v) => Boolean(v.userId)).length;
    const onlineAdmins = onlineVisitorsRaw.filter((v) => v.isAdmin).length;
    const onlineGuests = onlineVisitorsRaw.length - onlineLoggedIn;

    // Gộp luồng giao dịch hợp nhất (Mọi trạng thái: COMPLETED, SUCCESS, PENDING, FAILED, EXPIRED, REFUNDED)
    const unifiedTransactions = [
      ...recentOrders.map((o) => ({
        id: `ord_${o.id}`,
        kind: "ORDER" as const,
        code: o.orderNumber,
        userEmail: o.user?.email || "N/A",
        userName: o.user?.profile?.displayName || o.user?.email || "User",
        amount: o.totalAmount,
        status: o.status,
        detail:
          o.items.map((i) => i.product.title).join(", ") ||
          o.adminNotes ||
          "Mua sản phẩm",
        note: o.adminNotes,
        createdAt: o.createdAt,
      })),
      ...recentDeposits.map((d) => ({
        id: `dep_${d.id}`,
        kind: "VIETQR" as const,
        code: d.transactionCode,
        userEmail: d.user?.email || "N/A",
        userName: d.user?.profile?.displayName || d.user?.email || "User",
        amount: d.amount,
        status: d.status,
        detail: `Nạp VietQR ${d.bankName || "MBBank"}`,
        note: d.adminNotes,
        createdAt: d.createdAt,
      })),
      ...recentCards.map((c) => ({
        id: `crd_${c.id}`,
        kind: "CARD" as const,
        code: c.requestId,
        userEmail: c.user?.email || "N/A",
        userName: c.user?.profile?.displayName || c.user?.email || "User",
        amount: c.receivedAmount > 0 ? c.receivedAmount : c.declaredAmount,
        status: c.status,
        detail: `Thẻ ${c.telco} ${c.declaredAmount.toLocaleString("vi-VN")}đ`,
        note: c.note,
        createdAt: c.createdAt,
      })),
    ]
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      )
      .slice(0, 25);

    // Biểu đồ doanh thu 7 ngày gần nhất từ dữ liệu thực
    const sevenDayBuckets: { name: string; revenue: number; deposits: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const dayStart = new Date(now);
      dayStart.setDate(now.getDate() - i);
      dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(dayStart);
      dayEnd.setHours(23, 59, 59, 999);

      const label = `${dayStart.getDate().toString().padStart(2, "0")}/${(
        dayStart.getMonth() + 1
      )
        .toString()
        .padStart(2, "0")}`;

      const [ordDay, depDay, cardDay] = await Promise.all([
        prisma.order.aggregate({
          where: {
            status: "COMPLETED",
            paymentMethod: { not: "DEMO_SANDBOX" },
            user: { role: { not: "DEMO_TESTER" } },
            createdAt: { gte: dayStart, lte: dayEnd },
          },
          _sum: { totalAmount: true },
        }),
        prisma.deposit.aggregate({
          where: {
            status: "COMPLETED",
            createdAt: { gte: dayStart, lte: dayEnd },
          },
          _sum: { amount: true },
        }),
        prisma.cardDeposit.aggregate({
          where: {
            status: "SUCCESS",
            createdAt: { gte: dayStart, lte: dayEnd },
          },
          _sum: { receivedAmount: true },
        }),
      ]);

      sevenDayBuckets.push({
        name: label,
        revenue: ordDay._sum.totalAmount || 0,
        deposits:
          (depDay._sum.amount || 0) + (cardDay._sum.receivedAmount || 0),
      });
    }

    const totalCompletedDeposits = depositByStatus["COMPLETED"]?.amount || 0;
    const totalCardSuccessReceived = cardByStatus["SUCCESS"]?.received || 0;
    const sellerFeePercent = Math.max(
      0,
      Math.min(50, parseFloat(feeSetting?.value ?? "20") ?? 20)
    );

    return NextResponse.json({
      stats: {
        totalRevenue: completedOrderAgg._sum.totalAmount || 0,
        revenueToday: todayOrderAgg._sum.totalAmount || 0,
        revenue7d: weekOrderAgg._sum.totalAmount || 0,
        totalOrders: completedOrderAgg._count._all,
        ordersToday: todayOrderAgg._count._all,
        failedOrders: failedOrdersCount,
        refundedOrders: refundedOrdersCount,
        totalUsers,
        totalSellers,
        bannedUsers,
        newUsersToday,
        newUsers7d,
        totalProducts,
        pendingDeposits: depositByStatus["PENDING"]?.count || 0,
        totalDeposits: totalCompletedDeposits + totalCardSuccessReceived,
        vietqr: {
          completedCount: depositByStatus["COMPLETED"]?.count || 0,
          completedAmount: totalCompletedDeposits,
          pendingCount: depositByStatus["PENDING"]?.count || 0,
          pendingAmount: depositByStatus["PENDING"]?.amount || 0,
          failedCount: depositByStatus["FAILED"]?.count || 0,
          expiredCount: depositByStatus["EXPIRED"]?.count || 0,
        },
        cards: {
          successCount: cardByStatus["SUCCESS"]?.count || 0,
          successDeclared: cardByStatus["SUCCESS"]?.declared || 0,
          successReceived: totalCardSuccessReceived,
          pendingCount: cardByStatus["PENDING"]?.count || 0,
          failedCount: cardByStatus["FAILED"]?.count || 0,
        },
        wallets: {
          totalBalance: walletAgg._sum.balance || 0,
          totalDeposited: walletAgg._sum.totalDeposited || 0,
          totalSpent: walletAgg._sum.totalSpent || 0,
        },
        online: {
          total: onlineVisitorsRaw.length,
          loggedIn: onlineLoggedIn,
          guests: onlineGuests,
          admins: onlineAdmins,
          windowMinutes: 3,
        },
        security: {
          failedAttempts24h,
        },
        actionQueue: {
          pendingReviewProducts,
          pendingPayoutsCount: pendingPayoutAgg._count._all,
          pendingPayoutsAmount: pendingPayoutAgg._sum.amount || 0,
          openTickets: openTicketsCount,
        },
        commission: {
          sellerFeePercent,
          sellerSharePercent: Math.max(0, 100 - sellerFeePercent),
        },
      },
      onlineVisitors: onlineVisitorsRaw.map((v) => ({
        id: v.id,
        sessionKey: v.sessionKey.slice(0, 12),
        path: v.path,
        ipAddress: v.ipAddress || "unknown",
        userAgent: v.userAgent || "",
        isAdmin: v.isAdmin,
        lastSeenAt: v.lastSeenAt,
        user: v.user
          ? {
              id: v.user.id,
              email: v.user.email,
              role: v.user.role,
              displayName: v.user.profile?.displayName || v.user.email,
              avatarUrl: v.user.profile?.avatarUrl,
            }
          : null,
      })),
      bestSellers,
      recentOrders: recentOrders.slice(0, 8),
      unifiedTransactions,
      recentSecurityLogs,
      chartData: sevenDayBuckets,
      serverTime: now.toISOString(),
    });
  } catch (error) {
    console.error("Analytics Error:", error);
    return NextResponse.json(
      { error: "Failed to load analytics" },
      { status: 500 }
    );
  }
}
