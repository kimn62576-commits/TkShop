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
} from "lucide-react";
import { formatVND, formatDate } from "@/lib/utils";

function StatusBadge({ status }: { status: string }) {
  const s = (status || "").toUpperCase();
  if (s === "COMPLETED" || s === "SUCCESS") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20 text-[10px] font-mono text-emerald-400">
        <CheckCircle2 className="w-3 h-3" />
        THÀNH CÔNG
      </span>
    );
  }
  if (s === "PENDING") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/20 text-[10px] font-mono text-amber-400">
        <Clock className="w-3 h-3" />
        CHỜ XỬ LÝ
      </span>
    );
  }
  if (s === "EXPIRED") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-500/10 border border-slate-500/20 text-[10px] font-mono text-slate-400">
        <Clock className="w-3 h-3" />
        HẾT HẠN
      </span>
    );
  }
  if (s === "REFUNDED") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/10 border border-sky-500/20 text-[10px] font-mono text-sky-400">
        <RefreshCw className="w-3 h-3" />
        HOÀN TIỀN
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-500/10 border border-rose-500/20 text-[10px] font-mono text-rose-400">
      <XCircle className="w-3 h-3" />
      {s === "BLOCKED" ? "BỊ CHẶN" : "THẤT BẠI"}
    </span>
  );
}

export default function AdminDashboardPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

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
      <div className="text-xs font-mono text-[#929BAA]">
        Đang tải dữ liệu thống kê toàn hệ thống...
      </div>
    );
  }

  const stats = data?.stats || {};
  const online = stats.online || {};
  const vietqr = stats.vietqr || {};
  const cards = stats.cards || {};
  const wallets = stats.wallets || {};
  const onlineVisitors = data?.onlineVisitors || [];
  const unifiedTransactions = data?.unifiedTransactions || [];
  const bestSellers = data?.bestSellers || [];
  const recentSecurityLogs = data?.recentSecurityLogs || [];
  const chartData = data?.chartData || [];

  const maxChartVal = Math.max(
    1,
    ...chartData.map((d: any) => Math.max(d.revenue || 0, d.deposits || 0))
  );

  return (
    <div className="space-y-6">
      {/* Tiêu đề + Live Pulse */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-[#F1F3F6] tracking-tight">
            Trung Tâm Điều Hành & Thống Kê Thời Gian Thực
          </h1>
          <p className="text-xs text-[#929BAA] mt-1">
            Theo dõi người dùng đang online, biến động doanh thu, VietQR, gạch thẻ cào và nhật ký bảo mật.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-xs font-mono text-emerald-400">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>{online.total || 0} ĐANG ONLINE</span>
          </span>
          <button
            onClick={() => fetchAnalytics(false)}
            disabled={refreshing}
            className="px-3 py-1.5 rounded-lg bg-[#162036] border border-[#263554] hover:border-[#38BDF8] text-xs font-mono text-[#CBD5E1] flex items-center gap-1.5 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
            <span>Làm mới</span>
          </button>
        </div>
      </div>

      {/* Hàng KPI chính (8 thẻ thống kê đầy đủ) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* 1. Người đang Online */}
        <div className="p-4 rounded-lg bg-[#162036] border border-emerald-500/30 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono text-emerald-400 uppercase">
              Người Đang Online (3m)
            </span>
            <div className="w-7 h-7 rounded bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Globe className="w-3.5 h-3.5" />
            </div>
          </div>
          <p className="text-2xl font-bold text-[#F1F3F6] font-mono">
            {online.total || 0}
          </p>
          <p className="text-[11px] text-[#929BAA] font-mono">
            {online.loggedIn || 0} Thành viên · {online.guests || 0} Khách ·{" "}
            {online.admins || 0} Admin
          </p>
        </div>

        {/* 2. Doanh Thu Đơn Hàng */}
        <div className="p-4 rounded-lg bg-[#162036] border border-[#263554] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono text-[#929BAA] uppercase">
              Tổng Doanh Thu Shop
            </span>
            <div className="w-7 h-7 rounded bg-[#1E2B48] border border-[#263554] flex items-center justify-center text-emerald-400">
              <DollarSign className="w-3.5 h-3.5" />
            </div>
          </div>
          <p className="text-2xl font-bold text-[#F1F3F6] font-mono">
            {formatVND(stats.totalRevenue || 0)}
          </p>
          <p className="text-[11px] text-emerald-400 font-mono">
            Hôm nay: {formatVND(stats.revenueToday || 0)} · 7d:{" "}
            {formatVND(stats.revenue7d || 0)}
          </p>
        </div>

        {/* 3. Nạp VietQR SePay */}
        <div className="p-4 rounded-lg bg-[#162036] border border-[#263554] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono text-[#929BAA] uppercase">
              Tổng Nạp VietQR (SePay)
            </span>
            <div className="w-7 h-7 rounded bg-[#1E2B48] border border-[#263554] flex items-center justify-center text-amber-400">
              <QrCode className="w-3.5 h-3.5" />
            </div>
          </div>
          <p className="text-2xl font-bold text-[#F1F3F6] font-mono">
            {formatVND(vietqr.completedAmount || 0)}
          </p>
          <p className="text-[11px] text-[#929BAA] font-mono">
            <span className="text-emerald-400">{vietqr.completedCount || 0} xong</span> ·{" "}
            <span className="text-amber-400">{vietqr.pendingCount || 0} chờ</span> ·{" "}
            <span className="text-rose-400">
              {(vietqr.failedCount || 0) + (vietqr.expiredCount || 0)} lỗi/hết hạn
            </span>
          </p>
        </div>

        {/* 4. Nạp Thẻ Cào */}
        <div className="p-4 rounded-lg bg-[#162036] border border-[#263554] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono text-[#929BAA] uppercase">
              Nạp Thẻ Cào (Thực Nhận)
            </span>
            <div className="w-7 h-7 rounded bg-[#1E2B48] border border-[#263554] flex items-center justify-center text-sky-400">
              <CreditCard className="w-3.5 h-3.5" />
            </div>
          </div>
          <p className="text-2xl font-bold text-[#F1F3F6] font-mono">
            {formatVND(cards.successReceived || 0)}
          </p>
          <p className="text-[11px] text-[#929BAA] font-mono">
            <span className="text-emerald-400">{cards.successCount || 0} đúng</span> ·{" "}
            <span className="text-amber-400">{cards.pendingCount || 0} chờ</span> ·{" "}
            <span className="text-rose-400">{cards.failedCount || 0} sai/lỗi</span>
          </p>
        </div>

        {/* 5. Đơn Hàng */}
        <div className="p-4 rounded-lg bg-[#162036] border border-[#263554] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono text-[#929BAA] uppercase">
              Thống Kê Đơn Hàng
            </span>
            <div className="w-7 h-7 rounded bg-[#1E2B48] border border-[#263554] flex items-center justify-center text-[#38BDF8]">
              <ShoppingBag className="w-3.5 h-3.5" />
            </div>
          </div>
          <p className="text-xl font-semibold text-[#F1F3F6] font-mono">
            {stats.totalOrders || 0} Thành Công
          </p>
          <p className="text-[11px] font-mono text-[#929BAA]">
            Hôm nay: {stats.ordersToday || 0} ·{" "}
            <span className="text-rose-400">{stats.failedOrders || 0} thất bại</span> ·{" "}
            <span className="text-sky-400">{stats.refundedOrders || 0} hoàn</span>
          </p>
        </div>

        {/* 6. Người Dùng */}
        <div className="p-4 rounded-lg bg-[#162036] border border-[#263554] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono text-[#929BAA] uppercase">
              Thành Viên Hệ Thống
            </span>
            <div className="w-7 h-7 rounded bg-[#1E2B48] border border-[#263554] flex items-center justify-center text-sky-400">
              <Users className="w-3.5 h-3.5" />
            </div>
          </div>
          <p className="text-xl font-semibold text-[#F1F3F6] font-mono">
            {stats.totalUsers || 0} Tài Khoản
          </p>
          <p className="text-[11px] font-mono text-[#929BAA]">
            <span className="text-emerald-400">+{stats.newUsersToday || 0} hôm nay</span> ·{" "}
            +{stats.newUsers7d || 0} 7d ·{" "}
            <span className="text-rose-400">{stats.bannedUsers || 0} bị khóa</span>
          </p>
        </div>

        {/* 7. Tổng Quỹ Ví Users */}
        <div className="p-4 rounded-lg bg-[#162036] border border-[#263554] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono text-[#929BAA] uppercase">
              Tổng Số Dư Ví Users
            </span>
            <div className="w-7 h-7 rounded bg-[#1E2B48] border border-[#263554] flex items-center justify-center text-purple-400">
              <Wallet className="w-3.5 h-3.5" />
            </div>
          </div>
          <p className="text-xl font-semibold text-[#F1F3F6] font-mono">
            {formatVND(wallets.totalBalance || 0)}
          </p>
          <p className="text-[11px] font-mono text-[#929BAA]">
            {stats.totalProducts || 0} sản phẩm đang bán
          </p>
        </div>

        {/* 8. Cảnh Báo An Ninh 24h */}
        <div className="p-4 rounded-lg bg-[#162036] border border-[#263554] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono text-[#929BAA] uppercase">
              An Ninh Đăng Nhập (24h)
            </span>
            <div className="w-7 h-7 rounded bg-[#1E2B48] border border-[#263554] flex items-center justify-center text-rose-400">
              <ShieldAlert className="w-3.5 h-3.5" />
            </div>
          </div>
          <p className="text-xl font-semibold text-[#F1F3F6] font-mono">
            {stats.security?.failedAttempts24h || 0} Lần Thử Sai
          </p>
          <Link
            href="/admin/logs"
            className="text-[11px] font-mono text-[#38BDF8] hover:underline block"
          >
            Kiểm tra nhật ký bảo mật →
          </Link>
        </div>
      </div>

      {/* Biểu Đồ 7 Ngày + Người Đang Online Trực Tiếp */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Biểu đồ 7 ngày */}
        <div className="p-5 rounded-lg bg-[#162036] border border-[#263554] space-y-4">
          <div className="flex items-center justify-between border-b border-[#263554] pb-3">
            <h3 className="text-xs font-semibold text-[#F1F3F6] uppercase tracking-wider flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#38BDF8]" />
              <span>Dòng Tiền 7 Ngày Gần Nhất</span>
            </h3>
            <div className="flex items-center gap-3 text-[10px] font-mono">
              <span className="text-[#38BDF8]">■ Doanh thu đơn</span>
              <span className="text-emerald-400">■ Tổng tiền nạp</span>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-2 items-end h-44 pt-4">
            {chartData.map((item: any) => {
              const revH = Math.max(4, Math.round(((item.revenue || 0) / maxChartVal) * 100));
              const depH = Math.max(4, Math.round(((item.deposits || 0) / maxChartVal) * 100));
              return (
                <div key={item.name} className="flex flex-col items-center gap-2 h-full justify-end">
                  <div className="w-full flex items-end justify-center gap-1 h-32">
                    <div
                      title={`Doanh thu: ${formatVND(item.revenue || 0)}`}
                      style={{ height: `${revH}%` }}
                      className="w-2.5 sm:w-3 rounded-t bg-[#38BDF8]/80 hover:bg-[#38BDF8] transition-all"
                    />
                    <div
                      title={`Tiền nạp: ${formatVND(item.deposits || 0)}`}
                      style={{ height: `${depH}%` }}
                      className="w-2.5 sm:w-3 rounded-t bg-emerald-500/80 hover:bg-emerald-400 transition-all"
                    />
                  </div>
                  <span className="text-[10px] font-mono text-[#929BAA]">{item.name}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Danh sách Người Đang Online Thời Gian Thực */}
        <div className="p-5 rounded-lg bg-[#162036] border border-[#263554] space-y-4">
          <div className="flex items-center justify-between border-b border-[#263554] pb-3">
            <h3 className="text-xs font-semibold text-[#F1F3F6] uppercase tracking-wider flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Đang Truy Cập Trực Tiếp ({onlineVisitors.length})</span>
            </h3>
            <Link
              href="/admin/logs"
              className="text-xs font-mono text-[#38BDF8] hover:underline"
            >
              Chi tiết →
            </Link>
          </div>

          <div className="max-h-48 overflow-y-auto divide-y divide-[#263554] pr-1">
            {onlineVisitors.length === 0 ? (
              <p className="text-xs text-[#626D7D] py-6 text-center font-mono">
                Chưa có kết nối nào trong 3 phút qua.
              </p>
            ) : (
              onlineVisitors.map((v: any) => (
                <div key={v.id} className="py-2.5 flex items-center justify-between text-xs gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-mono ${
                          v.isAdmin
                            ? "bg-purple-500/20 text-purple-300"
                            : v.user
                              ? "bg-sky-500/20 text-sky-300"
                              : "bg-slate-500/20 text-slate-300"
                        }`}
                      >
                        {v.user ? v.user.role : "GUEST"}
                      </span>
                      <span className="font-medium text-[#F1F3F6] truncate">
                        {v.user ? v.user.email : `Khách #${v.sessionKey}`}
                      </span>
                    </div>
                    <p className="text-[10px] font-mono text-[#929BAA] truncate mt-0.5">
                      Trang: <span className="text-[#38BDF8]">{v.path}</span> · IP: {v.ipAddress}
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

      {/* Toàn Bộ Luồng Giao Dịch Gần Đây (Đủ mọi trạng thái) */}
      <div className="p-5 rounded-lg bg-[#162036] border border-[#263554] space-y-4">
        <div className="flex items-center justify-between border-b border-[#263554] pb-3">
          <h3 className="text-xs font-semibold text-[#F1F3F6] uppercase tracking-wider">
            Lịch Sử Giao Dịch Toàn Hệ Thống (Thành Công · Đang Chờ · Thất Bại · Hết Hạn)
          </h3>
          <Link
            href="/admin/logs"
            className="text-xs font-mono text-[#38BDF8] hover:underline"
          >
            Mở Trung Tâm Logs & Lịch Sử →
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#263554] text-[10px] font-mono text-[#929BAA] uppercase">
                <th className="py-2 pr-3">Loại</th>
                <th className="py-2 pr-3">Mã GD</th>
                <th className="py-2 pr-3">Người Dùng</th>
                <th className="py-2 pr-3">Chi Tiết / Lý Do</th>
                <th className="py-2 pr-3 text-right">Số Tiền</th>
                <th className="py-2 pr-3">Trạng Thái</th>
                <th className="py-2 text-right">Thời Gian</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#263554]">
              {unifiedTransactions.map((tx: any) => (
                <tr key={tx.id} className="hover:bg-[#1E2B48]/40">
                  <td className="py-2.5 pr-3 font-mono text-[10px] text-[#38BDF8]">
                    {tx.kind}
                  </td>
                  <td className="py-2.5 pr-3 font-mono text-[#F1F3F6]">{tx.code}</td>
                  <td className="py-2.5 pr-3 text-[#CBD5E1]">{tx.userEmail}</td>
                  <td className="py-2.5 pr-3 text-[#929BAA] max-w-xs truncate">
                    {tx.detail}
                    {tx.note ? ` (${tx.note})` : ""}
                  </td>
                  <td className="py-2.5 pr-3 text-right font-mono font-semibold text-[#F1F3F6]">
                    {formatVND(tx.amount || 0)}
                  </td>
                  <td className="py-2.5 pr-3">
                    <StatusBadge status={tx.status} />
                  </td>
                  <td className="py-2.5 text-right font-mono text-[10px] text-[#626D7D]">
                    {formatDate(tx.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 2 Khối Chi Tiết: Bán Chạy & Nhật Ký Bảo Mật */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-5 rounded-lg bg-[#162036] border border-[#263554] space-y-4">
          <div className="flex items-center justify-between border-b border-[#263554] pb-3">
            <h3 className="text-xs font-semibold text-[#F1F3F6] uppercase tracking-wider">
              Tài Nguyên Bán Chạy Nhất
            </h3>
            <Link
              href="/admin/products"
              className="text-xs font-mono text-[#38BDF8] hover:underline"
            >
              Quản lý sản phẩm →
            </Link>
          </div>
          <div className="divide-y divide-[#263554]">
            {bestSellers.map((item: any) => (
              <div
                key={item.id}
                className="py-3 flex items-center justify-between text-xs"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={
                      item.images?.[0]?.imageUrl ||
                      "https://images.unsplash.com/photo-1542751371-adc38448a05e?w=100"
                    }
                    alt={item.title}
                    className="w-10 h-10 rounded object-cover border border-[#263554] flex-shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="font-medium text-[#F1F3F6] truncate">
                      {item.title}
                    </p>
                    <p className="text-[10px] text-[#929BAA] font-mono">
                      {item.category?.name || "Asset"} · {formatVND(item.price)}
                    </p>
                  </div>
                </div>
                <span className="font-semibold text-emerald-400 font-mono flex-shrink-0">
                  {item.salesCount} đã bán
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="p-5 rounded-lg bg-[#162036] border border-[#263554] space-y-4">
          <div className="flex items-center justify-between border-b border-[#263554] pb-3">
            <h3 className="text-xs font-semibold text-[#F1F3F6] uppercase tracking-wider flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              <span>Sự Kiện Bảo Mật Gần Đây</span>
            </h3>
            <Link
              href="/admin/logs"
              className="text-xs font-mono text-[#38BDF8] hover:underline"
            >
              Xem toàn bộ logs →
            </Link>
          </div>
          <div className="divide-y divide-[#263554]">
            {recentSecurityLogs.length === 0 ? (
              <p className="text-xs text-[#626D7D] py-6 text-center font-mono">
                Chưa có sự kiện bảo mật mới.
              </p>
            ) : (
              recentSecurityLogs.map((log: any) => (
                <div
                  key={log.id}
                  className="py-2.5 flex items-center justify-between text-xs gap-2"
                >
                  <div className="min-w-0">
                    <p className="font-mono text-[#F1F3F6] truncate">
                      {log.eventType} · {log.user?.email}
                    </p>
                    <p className="text-[10px] text-[#929BAA] truncate">
                      {log.details} ({log.ipAddress || "N/A"})
                    </p>
                  </div>
                  <div className="text-right flex-shrink-0 space-y-0.5">
                    <StatusBadge status={log.status} />
                    <p className="text-[10px] font-mono text-[#626D7D]">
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
