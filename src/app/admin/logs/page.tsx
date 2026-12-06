"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  History,
  ShieldAlert,
  Globe,
  RefreshCw,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  FileText,
  KeyRound,
  Ban,
  Trash2,
} from "lucide-react";
import { formatVND, formatDate } from "@/lib/utils";
import { useRealtimeSync } from "@/hooks/useRealtimeSync";
import { RealtimeLiveBadge } from "@/components/common/RealtimeLiveBadge";

function LogStatusBadge({ status }: { status: string }) {
  const s = (status || "").toUpperCase();
  if (["COMPLETED", "SUCCESS"].includes(s)) {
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
        ĐANG CHỜ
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
        HOÀN TIỀN
      </span>
    );
  }
  if (s === "INFO") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/10 border border-sky-500/20 text-[10px] font-mono text-sky-400">
        INFO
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

export default function AdminLogsPage() {
  const [tab, setTab] = useState<"TRANSACTIONS" | "LICENSES" | "SECURITY" | "ADMIN" | "ONLINE">("TRANSACTIONS");
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [data, setData] = useState<any>(null);
  const [licensesData, setLicensesData] = useState<any[]>([]);
  const [updatingLicId, setUpdatingLicId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchLogs = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      params.set("t", String(Date.now()));
      const [res, licRes] = await Promise.all([
        fetch(`/api/admin/logs?${params.toString()}`, { cache: "no-store" }),
        fetch(`/api/admin/licenses?q=${encodeURIComponent(q.trim())}&t=${Date.now()}`, { cache: "no-store" }),
      ]);
      if (res.status === 423 || licRes.status === 423) {
        window.dispatchEvent(new Event("adminVaultLocked"));
        return;
      }
      const json = await res.json();
      setData(json);
      if (licRes.ok) {
        const licJson = await licRes.json();
        setLicensesData(licJson.licenses || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [q, statusFilter]);

  useRealtimeSync(() => fetchLogs(true), {
    intervalMs: 6000,
    topics: ["logs", "orders", "deposits", "cards", "wallet", "users"],
  });

  const handleToggleLicense = async (lic: any) => {
    const nextStatus = lic.status === "ACTIVE" ? "REVOKED" : "ACTIVE";
    const reason =
      nextStatus === "REVOKED"
        ? window.prompt("Nhập lý do thu hồi License (VD: Phát hiện leak file):", "Phát hiện leak tài nguyên")
        : null;
    if (nextStatus === "REVOKED" && reason === null) return;
    setUpdatingLicId(lic.id);
    try {
      const res = await fetch("/api/admin/licenses", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          licenseId: lic.id,
          status: nextStatus,
          revokeReason: reason || undefined,
        }),
      });
      if (res.ok) {
        await fetchLogs();
      }
    } finally {
      setUpdatingLicId(null);
    }
  };

  const handleDeleteLicense = async (lic: any) => {
    if (!confirm(`Xác nhận XÓA VĨNH VIỄN License Key "${lic.licenseKey}"?`)) return;
    setUpdatingLicId(lic.id);
    try {
      const res = await fetch("/api/admin/licenses", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: lic.id }),
      });
      const json = await res.json();
      if (!res.ok) {
        alert(json?.error || "Không thể xóa License Key");
        return;
      }
      await fetchLogs(true);
    } finally {
      setUpdatingLicId(null);
    }
  };

  const handleDeleteLogRecord = async (
    type: "SECURITY_LOG" | "LOGIN_ATTEMPT" | "CLEAR_LOGIN_ATTEMPTS",
    id?: string
  ) => {
    const confirmMsg =
      type === "CLEAR_LOGIN_ATTEMPTS"
        ? "Xác nhận dọn sạch toàn bộ lịch sử thử đăng nhập / 2FA PIN?"
        : "Xác nhận xóa bản ghi log này?";
    if (!confirm(confirmMsg)) return;
    try {
      const res = await fetch("/api/admin/logs", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, id }),
      });
      const json = await res.json();
      if (!res.ok) {
        alert(json?.error || "Không thể xóa nhật ký");
        return;
      }
      await fetchLogs(true);
    } catch {
      alert("Lỗi kết nối khi xóa nhật ký");
    }
  };

  useEffect(() => {
    fetchLogs(false);
  }, [fetchLogs]);

  const transactions = data?.unifiedTransactions || [];
  const securityLogs = data?.securityLogs || [];
  const loginAttempts = data?.loginAttempts || [];
  const adminLogs = data?.adminLogs || [];
  const onlineVisitors = data?.onlineVisitors || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-semibold text-[#F1F3F6] tracking-tight">
              Trung Tâm Nhật Ký &amp; Toàn Bộ Lịch Sử Giao Dịch
            </h1>
            <RealtimeLiveBadge label="Live · 6s" onRefresh={() => fetchLogs(true)} />
          </div>
          <p className="text-xs text-[#929BAA] mt-1">
            Kiểm toán đầy đủ giao dịch Thành công / Thất bại / Chờ xử lý / Hết hạn, phiên online và nhật ký đăng nhập bảo mật.
          </p>
        </div>
        <button
          onClick={() => fetchLogs(false)}
          className="px-3 py-1.5 rounded-lg bg-[#162036] border border-[#263554] hover:border-[#38BDF8] text-xs font-mono text-[#CBD5E1] flex items-center gap-1.5 self-start cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Làm mới</span>
        </button>
      </div>

      {/* Bộ lọc & Tìm kiếm */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between bg-[#162036] border border-[#263554] p-3 rounded-lg">
        <div className="flex flex-wrap gap-1.5 text-xs">
          {[
            { key: "TRANSACTIONS", label: `Giao Dịch (${transactions.length})`, icon: History },
            { key: "LICENSES", label: `Chống Leak & Key (${licensesData.length})`, icon: KeyRound },
            { key: "SECURITY", label: `An Ninh & Đăng Nhập (${securityLogs.length})`, icon: ShieldAlert },
            { key: "ONLINE", label: `Đang Online (${onlineVisitors.length})`, icon: Globe },
            { key: "ADMIN", label: `Audit Admin (${adminLogs.length})`, icon: FileText },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                onClick={() => setTab(item.key as any)}
                className={`px-3 py-1.5 rounded font-medium flex items-center gap-1.5 transition-colors ${
                  tab === item.key
                    ? "bg-[#38BDF8] text-[#0B111E]"
                    : "bg-[#0F172A] text-[#929BAA] hover:text-white"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap gap-2 items-center">
          {tab === "TRANSACTIONS" && (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded bg-[#0F172A] border border-[#263554] text-xs text-[#F1F3F6] font-mono"
            >
              <option value="ALL">Tất cả trạng thái</option>
              <option value="SUCCESS_ALL">Chỉ Thành Công</option>
              <option value="PENDING">Đang Chờ</option>
              <option value="FAILED_ALL">Thất Bại / Hết Hạn / Hoàn</option>
              <option value="FAILED">Chỉ Thất Bại</option>
              <option value="EXPIRED">Chỉ Hết Hạn</option>
              <option value="REFUNDED">Đã Hoàn Tiền</option>
            </select>
          )}

          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-[#626D7D] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Tìm email, mã GD, IP, ghi chú..."
              className="w-full pl-8 pr-3 py-1.5 rounded bg-[#0F172A] border border-[#263554] text-xs text-[#F1F3F6]"
            />
          </div>
        </div>
      </div>

      {/* Nội dung theo Tab */}
      <div className="rounded-lg bg-[#162036] border border-[#263554] overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs font-mono text-[#929BAA]">
            Đang tải nhật ký hệ thống...
          </div>
        ) : tab === "TRANSACTIONS" ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-[#0F172A] border-b border-[#263554] text-[10px] font-mono text-[#929BAA] uppercase">
                  <th className="p-3">Kênh</th>
                  <th className="p-3">Mã Tham Chiếu</th>
                  <th className="p-3">Tài Khoản</th>
                  <th className="p-3">Nội Dung</th>
                  <th className="p-3 text-right">Giá Trị</th>
                  <th className="p-3">Trạng Thái</th>
                  <th className="p-3 text-right">Thời Gian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#263554]">
                {transactions.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-[#626D7D] font-mono">
                      Không có giao dịch khớp bộ lọc.
                    </td>
                  </tr>
                ) : (
                  transactions.map((tx: any) => (
                    <tr key={tx.id} className="hover:bg-[#1E2B48]/40">
                      <td className="p-3 font-mono text-[10px] text-[#38BDF8]">{tx.kind}</td>
                      <td className="p-3 font-mono text-[#F1F3F6]">{tx.code}</td>
                      <td className="p-3 text-[#CBD5E1]">{tx.userEmail}</td>
                      <td className="p-3 text-[#929BAA] max-w-md">
                        <p className="text-[#F1F3F6]">{tx.summary}</p>
                        {tx.note && (
                          <p className="text-[10px] font-mono text-[#626D7D]">{tx.note}</p>
                        )}
                      </td>
                      <td className="p-3 text-right font-mono font-semibold text-[#F1F3F6]">
                        {formatVND(tx.amount || 0)}
                      </td>
                      <td className="p-3">
                        <LogStatusBadge status={tx.status} />
                      </td>
                      <td className="p-3 text-right font-mono text-[10px] text-[#626D7D]">
                        {formatDate(tx.createdAt)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : tab === "LICENSES" ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-[#0F172A] border-b border-[#263554] text-[10px] font-mono text-[#929BAA] uppercase">
                  <th className="p-3">License Key / Watermark</th>
                  <th className="p-3">Người Mua</th>
                  <th className="p-3">Sản Phẩm / Đơn</th>
                  <th className="p-3">PlaceId & Verify</th>
                  <th className="p-3">Trạng Thái</th>
                  <th className="p-3 text-right">Thu Hồi / Mở</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#263554]">
                {licensesData.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-[#626D7D] font-mono">
                      Chưa có License DRM nào hoặc không khớp từ khóa tìm kiếm.
                    </td>
                  </tr>
                ) : (
                  licensesData.map((lic: any) => (
                    <tr key={lic.id} className="hover:bg-[#1E2B48]/40">
                      <td className="p-3 font-mono">
                        <div className="text-[#38BDF8] font-bold">{lic.licenseKey}</div>
                        <div className="text-[10px] text-amber-400">WM: {lic.watermarkCode}</div>
                      </td>
                      <td className="p-3 text-[#F1F3F6]">{lic.user?.email}</td>
                      <td className="p-3">
                        <div className="text-[#F1F3F6] font-medium">{lic.product?.title}</div>
                        <div className="text-[10px] font-mono text-[#929BAA]">
                          {lic.order?.orderNumber} · {lic.licenseType} ({lic.maxPlaces} Places)
                        </div>
                      </td>
                      <td className="p-3 font-mono text-[11px] text-[#CBD5E1]">
                        <div>Places: {lic.allowedPlaces}</div>
                        <div className="text-[10px] text-emerald-400">
                          Verify: {lic.verifyCount} lần
                        </div>
                      </td>
                      <td className="p-3">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                            lic.status === "ACTIVE"
                              ? "bg-emerald-500/15 text-emerald-400"
                              : "bg-rose-500/15 text-rose-400"
                          }`}
                        >
                          {lic.status}
                        </span>
                      </td>
                      <td className="p-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={updatingLicId === lic.id}
                            onClick={() => handleToggleLicense(lic)}
                            className={`px-2.5 py-1 rounded text-[11px] font-bold inline-flex items-center gap-1 ${
                              lic.status === "ACTIVE"
                                ? "bg-rose-500/15 hover:bg-rose-500/30 text-rose-400"
                                : "bg-emerald-500/15 hover:bg-emerald-500/30 text-emerald-400"
                            }`}
                          >
                            <Ban className="w-3 h-3" />
                            <span>{lic.status === "ACTIVE" ? "Thu hồi Key" : "Khôi phục"}</span>
                          </button>
                          <button
                            type="button"
                            disabled={updatingLicId === lic.id}
                            onClick={() => handleDeleteLicense(lic)}
                            title="Xóa License Key"
                            className="p-1.5 rounded bg-[#0F172A] hover:bg-rose-500/20 text-rose-400 border border-[#263554]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : tab === "SECURITY" ? (
          <div className="divide-y divide-[#263554]">
            <div className="p-4 bg-[#0F172A] text-[11px] font-mono text-[#929BAA]">
              Nhật ký Bảo Mật Tài Khoản ({securityLogs.length}) & Lịch Sử Thử Đăng Nhập/PIN gần đây ({loginAttempts.length})
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#263554] text-[10px] font-mono text-[#929BAA] uppercase">
                    <th className="p-3">Sự Kiện</th>
                    <th className="p-3">Tài Khoản</th>
                    <th className="p-3">Chi Tiết</th>
                    <th className="p-3">IP / Thiết Bị</th>
                    <th className="p-3">Trạng Thái</th>
                    <th className="p-3 text-right">Thời Gian</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#263554]">
                  {securityLogs.map((log: any) => (
                    <tr key={log.id} className="hover:bg-[#1E2B48]/40">
                      <td className="p-3 font-mono text-[#38BDF8]">{log.eventType}</td>
                      <td className="p-3 text-[#F1F3F6]">{log.user?.email || "N/A"}</td>
                      <td className="p-3 text-[#CBD5E1]">{log.details}</td>
                      <td className="p-3 text-[10px] font-mono text-[#929BAA] max-w-xs truncate">
                        {log.ipAddress || "N/A"} · {log.userAgent || ""}
                      </td>
                      <td className="p-3">
                        <LogStatusBadge status={log.status} />
                      </td>
                      <td className="p-3 text-right font-mono text-[10px] text-[#626D7D]">
                        <div className="inline-flex items-center gap-2">
                          <span>{formatDate(log.createdAt)}</span>
                          <button
                            type="button"
                            onClick={() => handleDeleteLogRecord("SECURITY_LOG", log.id)}
                            title="Xóa bản ghi log"
                            className="p-1 rounded bg-[#0F172A] hover:bg-rose-500/20 text-rose-400 border border-[#263554]"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {loginAttempts.length > 0 && (
              <div className="p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-mono uppercase text-[#929BAA]">
                    Lịch Sử Thử Xác Thực Password / 2FA PIN (Rate Limit Tracker)
                  </h4>
                  <button
                    type="button"
                    onClick={() => handleDeleteLogRecord("CLEAR_LOGIN_ATTEMPTS")}
                    className="px-2.5 py-1 rounded bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 border border-rose-500/30 text-[10px] font-bold inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Dọn sạch tất cả</span>
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {loginAttempts.slice(0, 30).map((att: any) => (
                    <div
                      key={att.id}
                      className="p-2.5 rounded bg-[#0F172A] border border-[#263554] flex items-center justify-between text-[11px]"
                    >
                      <div className="min-w-0">
                        <p className="font-mono text-[#F1F3F6] truncate">
                          [{att.attemptType}] {att.identifier}
                        </p>
                        <p className="text-[10px] font-mono text-[#626D7D]">
                          IP: {att.ipAddress} · {att.reason || "-"}
                        </p>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <LogStatusBadge status={att.success ? "SUCCESS" : "FAILED"} />
                        <p className="text-[10px] font-mono text-[#626D7D] mt-0.5">
                          {formatDate(att.createdAt)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : tab === "ONLINE" ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-[#0F172A] border-b border-[#263554] text-[10px] font-mono text-[#929BAA] uppercase">
                  <th className="p-3">Phiên / Vai Trò</th>
                  <th className="p-3">Tài Khoản</th>
                  <th className="p-3">Đường Dẫn Đang Xem</th>
                  <th className="p-3">Địa Chỉ IP & Thiết Bị</th>
                  <th className="p-3 text-right">Hoạt Động Cuối</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#263554]">
                {onlineVisitors.map((v: any) => (
                  <tr key={v.id} className="hover:bg-[#1E2B48]/40">
                    <td className="p-3 font-mono">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] ${
                          v.isAdmin
                            ? "bg-purple-500/20 text-purple-300"
                            : v.user
                              ? "bg-sky-500/20 text-sky-300"
                              : "bg-slate-500/20 text-slate-300"
                        }`}
                      >
                        {v.user ? v.user.role : `GUEST#${v.sessionKey}`}
                      </span>
                    </td>
                    <td className="p-3 text-[#F1F3F6]">
                      {v.user ? `${v.user.displayName} (${v.user.email})` : "Khách vãng lai"}
                    </td>
                    <td className="p-3 font-mono text-[#38BDF8]">{v.path}</td>
                    <td className="p-3 font-mono text-[10px] text-[#929BAA] max-w-sm truncate">
                      {v.ipAddress} · {v.userAgent}
                    </td>
                    <td className="p-3 text-right font-mono text-emerald-400">
                      {formatDate(v.lastSeenAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-[#0F172A] border-b border-[#263554] text-[10px] font-mono text-[#929BAA] uppercase">
                  <th className="p-3">Quản Trị Viên</th>
                  <th className="p-3">Hành Động</th>
                  <th className="p-3">Đối Tượng</th>
                  <th className="p-3">Chi Tiết</th>
                  <th className="p-3">IP</th>
                  <th className="p-3 text-right">Thời Gian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#263554]">
                {adminLogs.map((l: any) => (
                  <tr key={l.id} className="hover:bg-[#1E2B48]/40">
                    <td className="p-3 text-[#F1F3F6] font-mono">
                      {l.admin?.email || l.adminId}
                    </td>
                    <td className="p-3 font-mono text-[#38BDF8]">{l.action}</td>
                    <td className="p-3 font-mono text-[#CBD5E1]">
                      {l.targetType}
                      {l.targetId ? `:${l.targetId.slice(-6)}` : ""}
                    </td>
                    <td className="p-3 text-[11px] font-mono text-[#929BAA] max-w-md truncate">
                      {l.details}
                    </td>
                    <td className="p-3 font-mono text-[10px] text-[#626D7D]">
                      {l.ipAddress || "N/A"}
                    </td>
                    <td className="p-3 text-right font-mono text-[10px] text-[#626D7D]">
                      {formatDate(l.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
