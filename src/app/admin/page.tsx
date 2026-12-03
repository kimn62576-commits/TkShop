"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  DollarSign,
  ShoppingBag,
  Users,
  Package,
  QrCode,
  CreditCard,
  Wallet,
  ShieldAlert,
  RefreshCw,
  Globe,
  Activity,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  Store,
  Landmark,
  MessageSquare,
  ArrowUpRight,
  Crown,
} from "lucide-react";
import { formatVND, formatDate } from "@/lib/utils";

function StatusBadge({ status }: { status: string }) {
  const s = (status || "").toUpperCase();
  if (s === "COMPLETED" || s === "SUCCESS" || s === "PAID") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-mono text-emerald-300">
        <CheckCircle2 className="w-3 h-3" />
        THÀNH CÔNG
      </span>
    );
  }
  if (s === "PENDING") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-[10px] font-mono text-amber-300">
        <Clock className="w-3 h-3" />
        ĐANG CHỜ
      </span>
    );
  }
  if (s === "EXPIRED") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-500/15 border border-slate-500/30 text-[10px] font-mono text-slate-300">
        <Clock className="w-3 h-3" />
        HẾT HẠN
      </span>
    );
  }
  if (s === "REFUNDED") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-500/15 border border-sky-500/30 text-[10px] font-mono text-sky-300">
        <RefreshCw className="w-3 h-3" />
        HOÀN TIỀN
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/15 border border-rose-500/30 text-[10px] font-mono text-rose-300">
      <XCircle className="w-3 h-3" />
      {s === "BLOCKED" ? "BỊ CHẶN" : "THẤT BẠI"}
    </span>
  );
}

export default function AdminDashboardPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [txFilter, setTxFilter] = useState<"ALL" | "SUCCESS" | "PENDING" | "FAILED">("ALL");
  const [hoveredDay, setHoveredDay] = useState<any | null>(null);

  const fetchAnalytics = useCallback(async (isSilent = false) => {
    if (!isSilent) setRefreshing(true);
    try {
      const res = await fetch("/api/admin/analytics", { cache: "no-store" });
      if (res.status === 423) {
        window.dispatchEvent(new Event("adminVaultLocked"));
        return;
      }
      const json = await res.json();
      setData(json);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchAnalytics(false);
    const timer = setInterval(() => fetchAnalytics(true), 15000);
    return () => clearInterval(timer);
  }, [fetchAnalytics]);

  if (loading) {
    return (
      <div className="p-8 rounded-2xl bg-[#0B1324] border border-slate-800 text-xs font-mono text-sky-400">
        Đang đồng bộ telemetry toàn hệ thống...
      </div>
    );
  }

  const stats = data?.stats || {};
  const online = stats.online || {};
  const vietqr = stats.vietqr || {};
  const cards = stats.cards || {};
  const wallets = stats.wallets || {};
  const actionQueue = stats.actionQueue || {};
  const commission = stats.commission || { sellerFeePercent: 20, sellerSharePercent: 80 };
  const onlineVisitors = data?.onlineVisitors || [];
  const unifiedTransactions = data?.unifiedTransactions || [];
  const bestSellers = data?.bestSellers || [];
  const recentSecurityLogs = data?.recentSecurityLogs || [];
  const chartData = data?.chartData || [];

  const maxChartVal = Math.max(
    1,
    ...chartData.map((d: any) => Math.max(d.revenue || 0, d.deposits || 0))
  );

  const filteredTx = unifiedTransactions.filter((tx: any) => {
    const s = (tx.status || "").toUpperCase();
    if (txFilter === "SUCCESS") return ["COMPLETED", "SUCCESS", "PAID"].includes(s);
    if (txFilter === "PENDING") return s === "PENDING";
    if (txFilter === "FAILED") {
      return ["FAILED", "EXPIRED", "CANCELLED", "REFUNDED"].includes(s);
    }
    return true;
  });

  const onlineLoggedInPct =
    (online.total || 0) > 0
      ? Math.round(((online.loggedIn || 0) / online.total) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* 01. EXECUTIVE COMMAND HERO STRIP */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0E172B] via-[#0B1222] to-[#080E1B] border border-sky-500/25 p-5 sm:p-6 shadow-[0_0_50px_rgba(14,165,233,0.08)]">
        <div className="pointer-events-none absolute -right-16 -top-16 w-64 h-64 rounded-full bg-sky-500/10 blur-3xl" />
        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-mono font-bold text-emerald-400">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                SYSTEM OPERATIONAL
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-sky-500/10 border border-sky-500/25 text-[10px] font-mono text-sky-300">
                Seller {commission.sellerSharePercent}% · Shop {commission.sellerFeePercent}%
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/10 border border-indigo-500/25 text-[10px] font-mono text-indigo-300">
                Auto-Sync 15s
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
              Trung Tâm Điều Hành Hệ Thống TKSHOP.VN
            </h1>
            <p className="text-xs text-slate-400">
              Giám sát traffic thời gian thực, dòng tiền VietQR & Thẻ cào, doanh thu Seller và an ninh bảo mật 2FA.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="px-3.5 py-2 rounded-xl bg-[#060B14] border border-emerald-500/30 flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_10px_rgba(52,211,153,0.8)]" />
              <div className="font-mono">
                <span className="text-[10px] text-slate-400 block leading-none">
                  ĐANG ONLINE
                </span>
                <strong className="text-sm text-emerald-400">
                  {online.total || 0} phiên
                </strong>
              </div>
            </div>

            <Link
              href="/admin/logs"
              className="px-3.5 py-2.5 rounded-xl bg-[#0F192D] hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 flex items-center gap-1.5 transition-colors"
            >
              <Activity className="w-3.5 h-3.5 text-sky-400" />
              <span>Audit & Logs</span>
            </Link>

            <button
              onClick={() => fetchAnalytics(false)}
              disabled={refreshing}
              className="px-3.5 py-2.5 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-bold flex items-center gap-1.5 transition-colors shadow-[0_0_20px_rgba(56,189,248,0.25)] cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
              <span>Làm mới</span>
            </button>
          </div>
        </div>
      </div>

      {/* 02. HÀNG ĐỢI CẦN ADMIN XỬ LÝ NGAY (ACTION QUEUE) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {
            href: "/admin/products",
            label: "SP Seller Chờ Duyệt",
            count: actionQueue.pendingReviewProducts || 0,
            sub: "Kiểm duyệt lên sàn",
            icon: Package,
            urgentColor: "border-amber-500/50 bg-amber-500/10 text-amber-300",
          },
          {
            href: "/admin/sellers",
            label: "Lệnh Rút Tiền Seller",
            count: actionQueue.pendingPayoutsCount || 0,
            sub: formatVND(actionQueue.pendingPayoutsAmount || 0),
            icon: Landmark,
            urgentColor: "border-emerald-500/50 bg-emerald-500/10 text-emerald-300",
          },
          {
            href: "/admin/cards",
            label: "Thẻ & QR Đang Chờ",
            count: (cards.pendingCount || 0) + (vietqr.pendingCount || 0),
            sub: `${cards.pendingCount || 0} thẻ · ${vietqr.pendingCount || 0} VietQR`,
            icon: CreditCard,
            urgentColor: "border-sky-500/50 bg-sky-500/10 text-sky-300",
          },
          {
            href: "/admin/tickets",
            label: "Ticket Hỗ Trợ Mở",
            count: actionQueue.openTickets || 0,
            sub: "Phản hồi khách hàng",
            icon: MessageSquare,
            urgentColor: "border-rose-500/50 bg-rose-500/10 text-rose-300",
          },
        ].map((q) => {
          const Icon = q.icon;
          const hasWork = q.count > 0;
          return (
            <Link
              key={q.label}
              href={q.href}
              className={`group p-3.5 rounded-xl border transition-all flex items-center justify-between ${
                hasWork
                  ? q.urgentColor
                  : "bg-[#0B1222] border-slate-800/90 hover:border-slate-700 text-slate-300"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-[#050912]/60 border border-white/10 flex items-center justify-center flex-shrink-0">
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white truncate">{q.label}</p>
                  <p className="text-[10px] font-mono opacity-80 truncate">{q.sub}</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 flex-shrink-0">
                <span
                  className={`px-2 py-0.5 rounded-full font-mono text-xs font-bold ${
                    hasWork
                      ? "bg-[#050912]/80 text-white"
                      : "bg-slate-800 text-slate-400"
                  }`}
                >
                  {q.count}
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 opacity-60 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
              </div>
            </Link>
          );
        })}
      </div>

      {/* 03. LƯỚI 4 CHỈ SỐ TÀI CHÍNH & TRAFFIC CHÍNH (HIGH-IMPACT KPI MATRIX) */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* KPI 1: ONLINE TRAFFIC */}
        <div className="p-5 rounded-2xl bg-[#0B1222] border border-slate-800 hover:border-emerald-500/40 transition-colors space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              Người Đang Online (3m)
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Globe className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <p className="text-3xl font-bold font-mono text-white">
              {online.total || 0}
            </p>
            <span className="text-[11px] font-mono text-emerald-400">
              {online.admins || 0} Admin online
            </span>
          </div>
          <div className="space-y-1.5">
            <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden flex">
              <div
                style={{ width: `${onlineLoggedInPct}%` }}
                className="bg-sky-400"
              />
              <div
                style={{ width: `${100 - onlineLoggedInPct}%` }}
                className="bg-slate-600"
              />
            </div>
            <p className="text-[11px] font-mono text-slate-400 flex justify-between">
              <span className="text-sky-400">{online.loggedIn || 0} Thành viên</span>
              <span>{online.guests || 0} Khách</span>
            </p>
          </div>
        </div>

        {/* KPI 2: DOANH THU */}
        <div className="p-5 rounded-2xl bg-[#0B1222] border border-slate-800 hover:border-sky-500/40 transition-colors space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              Doanh Thu Bán Hàng
            </span>
            <div className="w-8 h-8 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div>
            <p className="text-2xl font-bold font-mono text-white">
              {formatVND(stats.totalRevenue || 0)}
            </p>
            <p className="text-[11px] font-mono text-emerald-400 mt-0.5">
              Hôm nay: {formatVND(stats.revenueToday || 0)} · 7d: {formatVND(stats.revenue7d || 0)}
            </p>
          </div>
          <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px] font-mono text-slate-400">
            <span>{stats.totalOrders || 0} đơn xong</span>
            <span className="text-rose-400">{stats.failedOrders || 0} lỗi</span>
            <span className="text-sky-400">{stats.refundedOrders || 0} hoàn</span>
          </div>
        </div>

        {/* KPI 3: TỔNG NẠP VIETQR + THẺ CÀO */}
        <div className="p-5 rounded-2xl bg-[#0B1222] border border-slate-800 hover:border-amber-500/40 transition-colors space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              Tổng Nạp VietQR & Thẻ
            </span>
            <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <QrCode className="w-4 h-4" />
            </div>
          </div>
          <div>
            <p className="text-2xl font-bold font-mono text-white">
              {formatVND(stats.totalDeposits || 0)}
            </p>
            <p className="text-[11px] font-mono text-slate-400 mt-0.5">
              QR: <span className="text-amber-300">{formatVND(vietqr.completedAmount || 0)}</span> · Thẻ:{" "}
              <span className="text-sky-300">{formatVND(cards.successReceived || 0)}</span>
            </p>
          </div>
          <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px] font-mono text-slate-400">
            <span className="text-emerald-400">
              {(vietqr.completedCount || 0) + (cards.successCount || 0)} thành công
            </span>
            <span className="text-rose-400">
              {(vietqr.failedCount || 0) + (vietqr.expiredCount || 0) + (cards.failedCount || 0)} lỗi/hết hạn
            </span>
          </div>
        </div>

        {/* KPI 4: QUỸ VÍ & AN NINH */}
        <div className="p-5 rounded-2xl bg-[#0B1222] border border-slate-800 hover:border-purple-500/40 transition-colors space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              Quỹ Ví Users & An Ninh
            </span>
            <div className="w-8 h-8 rounded-xl bg-purple-500/15 border border-purple-500/30 flex items-center justify-center text-purple-400">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <div>
            <p className="text-2xl font-bold font-mono text-white">
              {formatVND(wallets.totalBalance || 0)}
            </p>
            <p className="text-[11px] font-mono text-slate-400 mt-0.5">
              {stats.totalUsers || 0} thành viên ·{" "}
              <span className="text-cyan-400">{stats.totalSellers || 0} Seller</span> ·{" "}
              {stats.totalProducts || 0} SP
            </p>
          </div>
          <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px] font-mono">
            <span className="text-slate-400">Thử sai 24h:</span>
            <span
              className={
                (stats.security?.failedAttempts24h || 0) > 10
                  ? "text-rose-400 font-bold"
                  : "text-emerald-400"
              }
            >
              {stats.security?.failedAttempts24h || 0} lượt
            </span>
          </div>
        </div>
      </div>

      {/* 04. BIỂU ĐỒ DÒNG TIỀN 7 NGÀY + RADAR ONLINE TRỰC TIẾP */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Biểu đồ 7 ngày */}
        <div className="lg:col-span-7 p-5 rounded-2xl bg-[#0B1222] border border-slate-800 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div>
              <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <Activity className="w-4 h-4 text-sky-400" />
                <span>Biểu Đồ Dòng Tiền 7 Ngày Gần Nhất</span>
              </h3>
              <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                {hoveredDay
                  ? `Ngày ${hoveredDay.name} · Doanh thu: ${formatVND(
                      hoveredDay.revenue
                    )} · Tiền nạp: ${formatVND(hoveredDay.deposits)}`
                  : "Rà chuột vào từng cột ngày để xem số liệu chính xác"}
              </p>
            </div>
            <div className="flex items-center gap-3 text-[10px] font-mono">
              <span className="flex items-center gap-1 text-sky-400">
                <span className="w-2.5 h-2.5 rounded-sm bg-sky-400" />
                Doanh thu đơn
              </span>
              <span className="flex items-center gap-1 text-emerald-400">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-400" />
                Tiền nạp vào
              </span>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-3 items-end h-52 pt-4 px-2">
            {chartData.map((item: any) => {
              const revH = Math.max(
                6,
                Math.round(((item.revenue || 0) / maxChartVal) * 100)
              );
              const depH = Math.max(
                6,
                Math.round(((item.deposits || 0) / maxChartVal) * 100)
              );
              const isHovered = hoveredDay?.name === item.name;
              return (
                <div
                  key={item.name}
                  onMouseEnter={() => setHoveredDay(item)}
                  onMouseLeave={() => setHoveredDay(null)}
                  className={`flex flex-col items-center gap-2 h-full justify-end p-1.5 rounded-xl transition-colors cursor-pointer ${
                    isHovered ? "bg-slate-800/60" : ""
                  }`}
                >
                  <div className="w-full flex items-end justify-center gap-1.5 h-36">
                    <div
                      style={{ height: `${revH}%` }}
                      className="w-3 sm:w-4 rounded-t-md bg-gradient-to-t from-sky-600 to-cyan-400 shadow-[0_0_12px_rgba(56,189,248,0.3)] transition-all"
                    />
                    <div
                      style={{ height: `${depH}%` }}
                      className="w-3 sm:w-4 rounded-t-md bg-gradient-to-t from-emerald-600 to-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.3)] transition-all"
                    />
                  </div>
                  <span className="text-[10px] font-mono text-slate-400">
                    {item.name}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Radar Người Đang Online Trực Tiếp */}
        <div className="lg:col-span-5 p-5 rounded-2xl bg-[#0B1222] border border-slate-800 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Radar Người Đang Online ({onlineVisitors.length})</span>
            </h3>
            <Link
              href="/admin/logs"
              className="text-[11px] font-mono text-sky-400 hover:underline"
            >
              Xem chi tiết →
            </Link>
          </div>

          <div className="max-h-52 overflow-y-auto divide-y divide-slate-800/80 pr-1">
            {onlineVisitors.length === 0 ? (
              <p className="text-xs text-slate-500 py-10 text-center font-mono">
                Chưa có kết nối nào trong 3 phút qua.
              </p>
            ) : (
              onlineVisitors.map((v: any) => (
                <div
                  key={v.id}
                  className="py-2.5 flex items-center justify-between text-xs gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`px-1.5 py-0.5 rounded font-mono text-[9px] font-bold ${
                          v.isAdmin
                            ? "bg-purple-500/20 text-purple-300 border border-purple-500/30"
                            : v.user?.role === "SELLER"
                              ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/30"
                              : v.user
                                ? "bg-sky-500/20 text-sky-300 border border-sky-500/30"
                                : "bg-slate-800 text-slate-400 border border-slate-700"
                        }`}
                      >
                        {v.user ? v.user.role : "GUEST"}
                      </span>
                      <span className="font-medium text-slate-100 truncate">
                        {v.user ? v.user.email : `Khách #${v.sessionKey}`}
                      </span>
                    </div>
                    <p className="text-[10px] font-mono text-slate-400 truncate mt-0.5">
                      Xem: <span className="text-sky-400">{v.path}</span> · IP:{" "}
                      {v.ipAddress}
                    </p>
                  </div>
                  <span className="text-[10px] font-mono text-emerald-400 flex-shrink-0">
                    {new Date(v.lastSeenAt).toLocaleTimeString("vi-VN")}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* 05. LUỒNG GIAO DỊCH TOÀN HỆ THỐNG CÓ LỌC NHANH */}
      <div className="p-5 rounded-2xl bg-[#0B1222] border border-slate-800 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div>
            <h3 className="text-xs font-bold text-white uppercase tracking-wider">
              Luồng Giao Dịch Toàn Hệ Thống (Mọi Trạng Thái)
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Đơn hàng · Nạp VietQR · Thẻ cào Doithecao
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
            {[
              { key: "ALL", label: "Tất cả" },
              { key: "SUCCESS", label: "Thành công" },
              { key: "PENDING", label: "Đang chờ" },
              { key: "FAILED", label: "Thất bại / Hết hạn" },
            ].map((t) => (
              <button
                key={t.key}
                onClick={() => setTxFilter(t.key as any)}
                className={`px-2.5 py-1 rounded-lg transition-colors ${
                  txFilter === t.key
                    ? "bg-sky-400 text-slate-950 font-bold"
                    : "bg-[#0F192D] text-slate-300 hover:text-white border border-slate-800"
                }`}
              >
                {t.label}
              </button>
            ))}
            <Link
              href="/admin/logs"
              className="ml-2 text-sky-400 hover:underline"
            >
              Mở Logs đầy đủ →
            </Link>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[10px] font-mono text-slate-400 uppercase">
                <th className="py-2.5 pr-3">Kênh</th>
                <th className="py-2.5 pr-3">Mã Tham Chiếu</th>
                <th className="py-2.5 pr-3">Tài Khoản</th>
                <th className="py-2.5 pr-3">Nội Dung</th>
                <th className="py-2.5 pr-3 text-right">Giá Trị</th>
                <th className="py-2.5 pr-3">Trạng Thái</th>
                <th className="py-2.5 text-right">Thời Gian</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filteredTx.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center font-mono text-slate-500">
                    Không có giao dịch nào trong nhóm này.
                  </td>
                </tr>
              ) : (
                filteredTx.map((tx: any) => (
                  <tr key={tx.id} className="hover:bg-[#111C33]/60 transition-colors">
                    <td className="py-2.5 pr-3 font-mono text-[10px] text-sky-400">
                      {tx.kind}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-white">{tx.code}</td>
                    <td className="py-2.5 pr-3 text-slate-200">{tx.userEmail}</td>
                    <td className="py-2.5 pr-3 text-slate-400 max-w-xs truncate">
                      {tx.detail}
                      {tx.note ? ` · ${tx.note}` : ""}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono font-semibold text-white">
                      {formatVND(tx.amount || 0)}
                    </td>
                    <td className="py-2.5 pr-3">
                      <StatusBadge status={tx.status} />
                    </td>
                    <td className="py-2.5 text-right font-mono text-[10px] text-slate-500">
                      {formatDate(tx.createdAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 06. TOP BÁN CHẠY & SỰ KIỆN AN NINH */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-5 rounded-2xl bg-[#0B1222] border border-slate-800 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <Crown className="w-4 h-4 text-amber-400" />
              <span>Top Tài Nguyên Bán Chạy</span>
            </h3>
            <Link
              href="/admin/products"
              className="text-xs font-mono text-sky-400 hover:underline"
            >
              Quản lý →
            </Link>
          </div>
          <div className="divide-y divide-slate-800/80">
            {bestSellers.map((item: any, idx: number) => (
              <div
                key={item.id}
                className="py-3 flex items-center justify-between text-xs"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-6 h-6 rounded-full font-mono text-[11px] font-bold flex items-center justify-center flex-shrink-0 ${
                      idx === 0
                        ? "bg-amber-400 text-slate-950"
                        : idx === 1
                          ? "bg-slate-300 text-slate-950"
                          : idx === 2
                            ? "bg-amber-700 text-white"
                            : "bg-slate-800 text-slate-400"
                    }`}
                  >
                    #{idx + 1}
                  </span>
                  <img
                    src={
                      item.images?.[0]?.imageUrl ||
                      "https://images.unsplash.com/photo-1542751371-adc38448a05e?w=100"
                    }
                    alt={item.title}
                    className="w-10 h-10 rounded-lg object-cover border border-slate-700 flex-shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="font-semibold text-white truncate">
                      {item.title}
                    </p>
                    <p className="text-[10px] text-slate-400 font-mono">
                      {item.category?.name || "Asset"} · {formatVND(item.price)}
                    </p>
                  </div>
                </div>
                <span className="font-bold text-emerald-400 font-mono flex-shrink-0">
                  {item.salesCount} đã bán
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[#0B1222] border border-slate-800 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-400" />
              <span>Cảnh Báo & Nhật Ký Bảo Mật</span>
            </h3>
            <Link
              href="/admin/logs"
              className="text-xs font-mono text-sky-400 hover:underline"
            >
              Xem toàn bộ →
            </Link>
          </div>
          <div className="divide-y divide-slate-800/80">
            {recentSecurityLogs.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center font-mono">
                Chưa có sự kiện bảo mật mới.
              </p>
            ) : (
              recentSecurityLogs.map((log: any) => (
                <div
                  key={log.id}
                  className="py-2.5 flex items-center justify-between text-xs gap-2"
                >
                  <div className="min-w-0">
                    <p className="font-mono text-white truncate">
                      {log.eventType} · {log.user?.email}
                    </p>
                    <p className="text-[10px] text-slate-400 truncate">
                      {log.details} ({log.ipAddress || "N/A"})
                    </p>
                  </div>
                  <div className="text-right flex-shrink-0 space-y-0.5">
                    <StatusBadge status={log.status} />
                    <p className="text-[10px] font-mono text-slate-500">
                      {formatDate(log.createdAt)}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
