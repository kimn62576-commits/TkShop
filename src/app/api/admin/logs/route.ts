import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminSession } from "@/lib/admin-security";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAdminSession(req);
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim().toLowerCase();
    const statusFilter = (searchParams.get("status") || "ALL").toUpperCase();

    const onlineCutoff = new Date(Date.now() - 5 * 60 * 1000);

    const [
      adminLogs,
      securityLogs,
      loginAttempts,
      orders,
      deposits,
      cards,
      walletTxs,
      onlineVisitors,
    ] = await Promise.all([
      prisma.adminLog.findMany({
        take: 150,
        orderBy: { createdAt: "desc" },
        include: {
          admin: {
            select: {
              email: true,
              role: true,
              profile: { select: { displayName: true } },
            },
          },
        },
      }),
      prisma.userSecurityLog.findMany({
        take: 150,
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
      prisma.loginAttempt.findMany({
        take: 150,
        orderBy: { createdAt: "desc" },
      }),
      prisma.order.findMany({
        take: 120,
        orderBy: { createdAt: "desc" },
        include: {
          user: {
            select: {
              email: true,
              profile: { select: { displayName: true } },
            },
          },
          items: { include: { product: { select: { title: true } } } },
        },
      }),
      prisma.deposit.findMany({
        take: 120,
        orderBy: { createdAt: "desc" },
        include: {
          user: {
            select: {
              email: true,
              profile: { select: { displayName: true } },
            },
          },
        },
      }),
      prisma.cardDeposit.findMany({
        take: 120,
        orderBy: { createdAt: "desc" },
        include: {
          user: {
            select: {
              email: true,
              profile: { select: { displayName: true } },
            },
          },
        },
      }),
      prisma.walletTransaction.findMany({
        take: 120,
        orderBy: { createdAt: "desc" },
        include: {
          wallet: {
            include: {
              user: {
                select: {
                  email: true,
                  profile: { select: { displayName: true } },
                },
              },
            },
          },
        },
      }),
      prisma.activeVisitor.findMany({
        where: { lastSeenAt: { gte: onlineCutoff } },
        orderBy: { lastSeenAt: "desc" },
        take: 100,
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
    ]);

    let unifiedTransactions = [
      ...orders.map((o) => ({
        id: `ord_${o.id}`,
        kind: "ORDER" as const,
        code: o.orderNumber,
        userEmail: o.user?.email || "N/A",
        userName: o.user?.profile?.displayName || o.user?.email || "User",
        amount: o.totalAmount,
        status: o.status,
        summary:
          o.items.map((i) => i.product.title).join(", ") ||
          "Đơn hàng sản phẩm",
        note: o.adminNotes || o.paymentMethod,
        createdAt: o.createdAt,
      })),
      ...deposits.map((d) => ({
        id: `dep_${d.id}`,
        kind: "VIETQR" as const,
        code: d.transactionCode,
        userEmail: d.user?.email || "N/A",
        userName: d.user?.profile?.displayName || d.user?.email || "User",
        amount: d.amount,
        status: d.status,
        summary: `Nạp VietQR (${d.bankName || "MBBank"})`,
        note: d.adminNotes || d.transferContent,
        createdAt: d.createdAt,
      })),
      ...cards.map((c) => ({
        id: `crd_${c.id}`,
        kind: "CARD" as const,
        code: c.requestId,
        userEmail: c.user?.email || "N/A",
        userName: c.user?.profile?.displayName || c.user?.email || "User",
        amount: c.receivedAmount > 0 ? c.receivedAmount : c.declaredAmount,
        declaredAmount: c.declaredAmount,
        status: c.status,
        summary: `Thẻ ${c.telco} ${c.declaredAmount.toLocaleString("vi-VN")}đ (Serial: ${c.serial})`,
        note: c.note,
        createdAt: c.createdAt,
      })),
      ...walletTxs.map((t) => ({
        id: `wtx_${t.id}`,
        kind: "WALLET_TX" as const,
        code: t.referenceId || t.id.slice(-8).toUpperCase(),
        userEmail: t.wallet?.user?.email || "N/A",
        userName:
          t.wallet?.user?.profile?.displayName ||
          t.wallet?.user?.email ||
          "User",
        amount: t.amount,
        status: t.status,
        summary: `[${t.type}] ${t.description}`,
        note: `Số dư: ${t.balanceBefore.toLocaleString("vi-VN")}đ -> ${t.balanceAfter.toLocaleString("vi-VN")}đ`,
        createdAt: t.createdAt,
      })),
    ].sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    if (statusFilter !== "ALL") {
      if (statusFilter === "FAILED_ALL") {
        unifiedTransactions = unifiedTransactions.filter((tx) =>
          ["FAILED", "EXPIRED", "CANCELLED", "REFUNDED"].includes(tx.status)
        );
      } else if (statusFilter === "SUCCESS_ALL") {
        unifiedTransactions = unifiedTransactions.filter((tx) =>
          ["COMPLETED", "SUCCESS"].includes(tx.status)
        );
      } else {
        unifiedTransactions = unifiedTransactions.filter(
          (tx) => tx.status === statusFilter
        );
      }
    }

    if (q) {
      unifiedTransactions = unifiedTransactions.filter(
        (tx) =>
          tx.code.toLowerCase().includes(q) ||
          tx.userEmail.toLowerCase().includes(q) ||
          tx.userName.toLowerCase().includes(q) ||
          tx.summary.toLowerCase().includes(q) ||
          (tx.note || "").toLowerCase().includes(q)
      );
    }

    const filteredSecurity = q
      ? securityLogs.filter(
          (s) =>
            s.user?.email.toLowerCase().includes(q) ||
            s.eventType.toLowerCase().includes(q) ||
            (s.details || "").toLowerCase().includes(q) ||
            (s.ipAddress || "").toLowerCase().includes(q)
        )
      : securityLogs;

    const filteredAdminLogs = q
      ? adminLogs.filter(
          (l) =>
            l.admin?.email.toLowerCase().includes(q) ||
            l.action.toLowerCase().includes(q) ||
            l.targetType.toLowerCase().includes(q) ||
            l.details.toLowerCase().includes(q)
        )
      : adminLogs;

    return NextResponse.json({
      adminLogs: filteredAdminLogs,
      securityLogs: filteredSecurity,
      loginAttempts,
      unifiedTransactions: unifiedTransactions.slice(0, 200),
      onlineVisitors: onlineVisitors.map((v) => ({
        id: v.id,
        sessionKey: v.sessionKey.slice(0, 12),
        path: v.path,
        ipAddress: v.ipAddress || "unknown",
        userAgent: v.userAgent || "",
        isAdmin: v.isAdmin,
        lastSeenAt: v.lastSeenAt,
        user: v.user
          ? {
              email: v.user.email,
              role: v.user.role,
              displayName: v.user.profile?.displayName || v.user.email,
            }
          : null,
      })),
    });
  } catch (error) {
    console.error("Admin logs error:", error);
    return NextResponse.json(
      { error: "Không thể tải nhật ký hệ thống" },
      { status: 500 }
    );
  }
}
