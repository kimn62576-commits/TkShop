"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Activity,
  Check,
  Coins,
  Copy,
  CreditCard,
  Dices,
  Download,
  Eye,
  EyeOff,
  History,
  KeyRound,
  LogOut,
  Minus,
  Plus,
  RefreshCw,
  Shield,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
  Ticket,
  UserCheck,
  Wallet,
  X,
} from "lucide-react";
import { formatDate, formatVND } from "@/lib/utils";
import { emitRealtimeEvent, useRealtimeSync } from "@/hooks/useRealtimeSync";

export type InspectTab = "overview" | "wallet" | "transactions" | "activity";

interface AdminUserInspectModalProps {
  userId: string | null;
  initialTab?: InspectTab;
  onClose: () => void;
  onUpdated: () => void;
  onOpenRoleModal?: (userSummary: any) => void;
}

function generateStrongTempPassword(): string {
  const digits = String(Math.floor(100000 + Math.random() * 900000));
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const c1 = letters[Math.floor(Math.random() * letters.length)];
  const c2 = letters[Math.floor(Math.random() * letters.length)];
  return `Tks@${c1}${c2}${digits}`;
}

export default function AdminUserInspectModal({
  userId,
  initialTab = "overview",
  onClose,
  onUpdated,
  onOpenRoleModal,
}: AdminUserInspectModalProps) {
  const [activeTab, setActiveTab] = useState<InspectTab>(initialTab);
  const [txSubTab, setTxSubTab] = useState<"wallet" | "orders" | "deposits" | "cards">("wallet");
  const [actSubTab, setActSubTab] = useState<"security" | "gacha" | "downloads" | "admin">("security");

  const [data, setData] = useState<any>(null);
  const [canModifySensitive, setCanModifySensitive] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null);
  const [copiedVal, setCopiedVal] = useState<string | null>(null);

  // Password reset state
  const [newPassword, setNewPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [revokeSessions, setRevokeSessions] = useState(true);
  const [passBusy, setPassBusy] = useState(false);

  // Wallet adjustment state
  const [walletMode, setWalletMode] = useState<"CREDIT" | "DEBIT" | "SET">("CREDIT");
  const [walletAmountInput, setWalletAmountInput] = useState("50000");
  const [walletReason, setWalletReason] = useState("");
  const [walletBusy, setWalletBusy] = useState(false);

  // Spin tickets state
  const [ticketDelta, setTicketDelta] = useState(1);
  const [ticketBusy, setTicketBusy] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab, userId]);

  const showNotice = (ok: boolean, text: string) => {
    setToast({ ok, text });
    setTimeout(() => setToast(null), 5000);
  };

  const handleCopy = (val: string) => {
    if (!val) return;
    navigator.clipboard.writeText(val);
    setCopiedVal(val);
    setTimeout(() => setCopiedVal(null), 1600);
  };

  const fetchInspect = useCallback(async (silent = false) => {
    if (!userId) return;
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(userId)}?t=${Date.now()}`, {
        cache: "no-store",
      });
      if (res.status === 423) {
        window.dispatchEvent(new Event("adminVaultLocked"));
        onClose();
        return;
      }
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Không thể tải thông tin tài khoản");
      setData(json.user);
      setCanModifySensitive(Boolean(json.canModifySensitive));
    } catch (e: any) {
      if (!silent) setError(e.message || "Lỗi tải dữ liệu");
    } finally {
      if (!silent) setLoading(false);
    }
  }, [userId, onClose]);

  useEffect(() => {
    if (userId) {
      setNewPassword("");
      setWalletReason("");
      fetchInspect(false);
    } else {
      setData(null);
    }
  }, [userId, fetchInspect]);

  useRealtimeSync(() => fetchInspect(true), {
    intervalMs: 5000,
    enabled: Boolean(userId),
    topics: ["users", "wallet", "orders", "tickets"],
  });

  if (!userId) return null;

  const currentBalance = Number(data?.wallet?.balance || 0);
  const parsedWalletNum = Number(String(walletAmountInput).replace(/[^\d]/g, "")) || 0;
  const previewNextBalance =
    walletMode === "CREDIT"
      ? currentBalance + parsedWalletNum
      : walletMode === "DEBIT"
        ? Math.max(0, currentBalance - parsedWalletNum)
        : parsedWalletNum;

  const handleSetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data || passBusy) return;
    if (newPassword.length < 6) {
      showNotice(false, "Mật khẩu mới phải có ít nhất 6 ký tự.");
      return;
    }
    setPassBusy(true);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(data.id)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SET_PASSWORD",
          newPassword,
          revokeSessions,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Đặt mật khẩu thất bại");
      showNotice(true, `${json.message} Bạn có thể bấm Copy mật khẩu mới ngay bên trên.`);
      await fetchInspect(true);
      onUpdated();
      emitRealtimeEvent("users");
    } catch (err: any) {
      showNotice(false, err.message);
    } finally {
      setPassBusy(false);
    }
  };

  const handleRevokeSessions = async () => {
    if (!data || passBusy) return;
    if (!confirm(`Đăng xuất toàn bộ thiết bị đang đăng nhập của ${data.email}?`)) return;
    setPassBusy(true);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(data.id)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "REVOKE_SESSIONS" }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Thất bại");
      showNotice(true, json.message);
      await fetchInspect();
    } catch (err: any) {
      showNotice(false, err.message);
    } finally {
      setPassBusy(false);
    }
  };

  const handleWalletSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data || walletBusy) return;
    const rawClean = String(walletAmountInput).trim();
    const numeric = rawClean === "" ? NaN : Number(rawClean.replace(/[^\d]/g, ""));

    if (!Number.isFinite(numeric) || (walletMode === "SET" ? numeric < 0 : numeric <= 0)) {
      showNotice(
        false,
        walletMode === "SET"
          ? "Vui lòng nhập số dư cần đặt (>= 0)."
          : "Vui lòng nhập số tiền lớn hơn 0."
      );
      return;
    }

    const actionWord =
      walletMode === "SET"
        ? `ĐẶT SỐ DƯ VÍ THÀNH ${formatVND(numeric)}`
        : walletMode === "CREDIT"
          ? `CỘNG +${formatVND(numeric)}`
          : `TRỪ -${formatVND(numeric)}`;

    if (!confirm(`Xác nhận ${actionWord} cho ${data.email}?`)) return;

    setWalletBusy(true);
    try {
      const res = await fetch("/api/admin/wallet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: data.id,
          type: walletMode,
          amount: numeric,
          reason: walletReason.trim() || "Admin điều chỉnh trực tiếp từ Quản Lý Người Dùng",
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Cập nhật ví thất bại");
      showNotice(true, `Đã cập nhật ví! Số dư mới: ${formatVND(json.newBalance)}`);
      setWalletReason("");
      await fetchInspect(true);
      onUpdated();
      emitRealtimeEvent("users");
      emitRealtimeEvent("wallet");
      emitRealtimeEvent("notifications");
    } catch (err: any) {
      showNotice(false, err.message);
    } finally {
      setWalletBusy(false);
    }
  };

  const handleGrantTickets = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data || ticketBusy || !ticketDelta) return;
    setTicketBusy(true);
    try {
      const res = await fetch("/api/admin/gacha", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "GRANT_TICKETS",
          email: data.email,
          tickets: ticketDelta,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Cấp vé thất bại");
      showNotice(true, json.message);
      await fetchInspect();
      onUpdated();
    } catch (err: any) {
      showNotice(false, err.message);
    } finally {
      setTicketBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-5 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-5xl max-h-[92vh] flex flex-col rounded-2xl border border-slate-700 bg-[#0B1120] shadow-2xl overflow-hidden text-xs"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top User Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-[#0F172A] px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white flex items-center justify-center font-black text-base shrink-0">
              {(data?.profile?.displayName || data?.email || "U").charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm sm:text-base font-black text-white truncate">
                  {data?.profile?.displayName || "Đang tải tài khoản..."}
                </h3>
                {data && (
                  <>
                    <span className="px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/30 text-sky-300 font-bold text-[10px]">
                      {data.role}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded font-bold text-[10px] border ${
                        data.isBanned
                          ? "bg-rose-500/15 border-rose-500/30 text-rose-300"
                          : "bg-emerald-500/15 border-emerald-500/30 text-emerald-300"
                      }`}
                    >
                      {data.isBanned ? "Bị Khóa" : "Hoạt Động"}
                    </span>
                  </>
                )}
              </div>
              {data && (
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400 mt-0.5">
                  <button
                    type="button"
                    onClick={() => handleCopy(data.email)}
                    className="inline-flex items-center gap-1 text-slate-300 hover:text-sky-300 cursor-pointer"
                    title="Copy Email"
                  >
                    <span>{data.email}</span>
                    {copiedVal === data.email ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                  </button>
                  <span>•</span>
                  <span className="font-mono text-emerald-300 font-bold">
                    Ví: {formatVND(currentBalance)}
                  </span>
                  <span>•</span>
                  <span className="font-mono text-amber-300 font-bold">
                    Vé quay: {data.wallet?.spinTickets || 0}
                  </span>
                  {data.lastIp && (
                    <>
                      <span>•</span>
                      <span className="font-mono text-slate-400">IP: {data.lastIp}</span>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {data && onOpenRoleModal && (
              <button
                type="button"
                onClick={() => {
                  onOpenRoleModal({
                    id: data.id,
                    email: data.email,
                    displayName: data.profile?.displayName || data.email,
                    role: data.role,
                    isBanned: data.isBanned,
                    banReason: data.banReason,
                  });
                }}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Shield className="w-3.5 h-3.5 text-purple-400" />
                <span>Sửa Quyền / Ban</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => fetchInspect(false)}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              title="Làm mới dữ liệu"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-800 bg-[#0D1426] px-5 py-2.5">
          {[
            { id: "overview" as InspectTab, label: "Tài Khoản & Mật Khẩu", icon: KeyRound },
            { id: "wallet" as InspectTab, label: "Cộng / Set Tiền Ví", icon: Wallet },
            {
              id: "transactions" as InspectTab,
              label: `Lịch Sử GD (${(data?.wallet?.transactions?.length || 0) + (data?.orders?.length || 0)})`,
              icon: CreditCard,
            },
            {
              id: "activity" as InspectTab,
              label: `Hoạt Động & Bảo Mật (${(data?.securityLogs?.length || 0) + (data?.gachaPlays?.length || 0)})`,
              icon: Activity,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2 rounded-xl font-bold flex items-center gap-1.5 whitespace-nowrap transition cursor-pointer ${
                  active
                    ? "bg-sky-500 text-slate-950 shadow"
                    : "bg-slate-900/80 text-slate-300 hover:bg-slate-800"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Toast Banner */}
        {toast && (
          <div
            className={`mx-5 mt-3 p-3 rounded-xl border font-semibold flex items-center gap-2 ${
              toast.ok
                ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                : "bg-rose-500/15 border-rose-500/40 text-rose-300"
            }`}
          >
            <span>{toast.text}</span>
          </div>
        )}

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {loading && !data ? (
            <div className="py-16 text-center text-slate-400 font-mono">
              Đang inspect hồ sơ, lịch sử giao dịch và hoạt động...
            </div>
          ) : error ? (
            <div className="p-4 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300">
              {error}
            </div>
          ) : (
            data && (
              <>
                {/* TAB 1: TÀI KHOẢN & MẬT KHẨU */}
                {activeTab === "overview" && (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                    {/* Left: Credentials & Profile */}
                    <div className="lg:col-span-6 space-y-4">
                      <div className="rounded-2xl border border-slate-800 bg-[#0F172A] p-4 space-y-3">
                        <h4 className="font-black text-sm text-white flex items-center gap-2">
                          <UserCheck className="w-4 h-4 text-sky-400" />
                          <span>Thông Tin Tài Khoản &amp; Đăng Nhập</span>
                        </h4>

                        <div className="space-y-2 text-[11px]">
                          {[
                            { label: "User ID", value: data.id, copy: true },
                            { label: "Email đăng nhập", value: data.email, copy: true },
                            {
                              label: "Tên hiển thị",
                              value: data.profile?.displayName || "—",
                            },
                            {
                              label: "Roblox Username",
                              value: data.profile?.robloxUsername || "—",
                            },
                            { label: "Discord Tag", value: data.profile?.discordTag || "—" },
                            { label: "Mã giới thiệu", value: data.referralCode || "—" },
                            { label: "Token Version", value: `v${data.tokenVersion}` },
                            { label: "IP gần nhất", value: data.lastIp || "Chưa ghi nhận" },
                            {
                              label: "Đăng nhập cuối",
                              value: data.lastLoginAt
                                ? formatDate(data.lastLoginAt)
                                : "Chưa ghi nhận",
                            },
                            {
                              label: "Hoạt động cuối",
                              value: data.lastSeenAt
                                ? formatDate(data.lastSeenAt)
                                : "Chưa ghi nhận",
                            },
                            { label: "Ngày tạo TK", value: formatDate(data.createdAt) },
                          ].map((row) => (
                            <div
                              key={row.label}
                              className="flex items-center justify-between gap-2 py-1.5 border-b border-slate-800/80 last:border-none"
                            >
                              <span className="text-slate-400">{row.label}:</span>
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="font-mono font-semibold text-white truncate max-w-[230px]">
                                  {row.value}
                                </span>
                                {row.copy && (
                                  <button
                                    type="button"
                                    onClick={() => handleCopy(row.value)}
                                    className="text-slate-400 hover:text-sky-400 cursor-pointer"
                                  >
                                    {copiedVal === row.value ? (
                                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                                    ) : (
                                      <Copy className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="rounded-2xl border border-slate-800 bg-[#0F172A] p-4 space-y-2.5">
                        <h4 className="font-black text-sm text-white">
                          Liên Kết OAuth 1-Click ({data.accounts?.length || 0})
                        </h4>
                        {!data.accounts || data.accounts.length === 0 ? (
                          <p className="text-[11px] text-slate-400">
                            Chưa liên kết Google / Discord / Facebook nào.
                          </p>
                        ) : (
                          <div className="space-y-2">
                            {data.accounts.map((acc: any) => (
                              <div
                                key={acc.id}
                                className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-[11px]"
                              >
                                <span className="px-2 py-0.5 rounded bg-sky-500/15 text-sky-300 font-black uppercase">
                                  {acc.provider}
                                </span>
                                <span className="font-mono text-slate-300 truncate max-w-[180px]">
                                  UID: {acc.providerAccountId}
                                </span>
                                <span className="text-slate-500">{formatDate(acc.createdAt)}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Right: Password Inspect & Reset */}
                    <div className="lg:col-span-6 space-y-4">
                      <div className="rounded-2xl border border-amber-500/30 bg-[#0F172A] p-4 space-y-4">
                        <div className="flex items-center justify-between">
                          <h4 className="font-black text-sm text-white flex items-center gap-2">
                            <KeyRound className="w-4 h-4 text-amber-400" />
                            <span>Inspect Mật Khẩu &amp; Cấp Lại Mật Khẩu</span>
                          </h4>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                              data.hasPassword
                                ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-300"
                                : "bg-amber-500/15 border-amber-500/30 text-amber-300"
                            }`}
                          >
                            {data.hasPassword ? "Có Mật Khẩu" : "Chỉ OAuth / Chưa Đặt"}
                          </span>
                        </div>

                        <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5 text-[11px]">
                          <div className="flex items-center justify-between">
                            <span className="text-slate-400">Mã băm lưu trong DB:</span>
                            <span className="font-mono text-sky-300">
                              {data.passwordHashMasked || "NULL (chưa thiết lập passwordHash)"}
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-400 leading-relaxed">
                            Hệ thống dùng chuẩn băm một chiều <strong className="text-slate-200">bcrypt</strong> để bảo vệ mật khẩu nên không giải mã ngược được mật khẩu cũ. Nếu khách quên mật khẩu hoặc muốn tạo mật khẩu đăng nhập cho tài khoản OAuth, Admin đặt mật khẩu mới ngay bên dưới.
                          </p>
                        </div>

                        {!canModifySensitive ? (
                          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-[11px] flex items-center gap-2">
                            <ShieldAlert className="w-4 h-4 shrink-0" />
                            <span>
                              Tài khoản này là <strong>SUPER_ADMIN</strong>. Chỉ Super Admin mới có quyền đổi mật khẩu hoặc điều chỉnh ví.
                            </span>
                          </div>
                        ) : (
                          <form onSubmit={handleSetPassword} className="space-y-3">
                            <div>
                              <label className="block font-semibold text-slate-300 mb-1">
                                MẬT KHẨU MỚI (TỐI THIỂU 6 KÝ TỰ)
                              </label>
                              <div className="flex items-center gap-1.5">
                                <div className="relative flex-1">
                                  <input
                                    type={showPass ? "text" : "password"}
                                    value={newPassword}
                                    onChange={(e) => setNewPassword(e.target.value)}
                                    placeholder="Nhập mật khẩu mới hoặc bấm Tạo ngẫu nhiên..."
                                    className="w-full pl-3 pr-9 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white font-mono"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => setShowPass(!showPass)}
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                                  >
                                    {showPass ? (
                                      <EyeOff className="w-4 h-4" />
                                    ) : (
                                      <Eye className="w-4 h-4" />
                                    )}
                                  </button>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setNewPassword(generateStrongTempPassword());
                                    setShowPass(true);
                                  }}
                                  className="px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300 font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                                >
                                  <Dices className="w-3.5 h-3.5" />
                                  <span>Ngẫu nhiên</span>
                                </button>
                                {newPassword && (
                                  <button
                                    type="button"
                                    onClick={() => handleCopy(newPassword)}
                                    className="px-2.5 py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-300 font-bold cursor-pointer"
                                    title="Copy mật khẩu"
                                  >
                                    {copiedVal === newPassword ? (
                                      <Check className="w-4 h-4 text-emerald-400" />
                                    ) : (
                                      <Copy className="w-4 h-4" />
                                    )}
                                  </button>
                                )}
                              </div>
                            </div>

                            <label className="inline-flex items-center gap-2 cursor-pointer text-slate-300">
                              <input
                                type="checkbox"
                                checked={revokeSessions}
                                onChange={(e) => setRevokeSessions(e.target.checked)}
                                className="rounded accent-amber-500"
                              />
                              <span>Đăng xuất tất cả thiết bị cũ sau khi đổi mật khẩu</span>
                            </label>

                            <div className="flex flex-wrap gap-2 pt-1">
                              <button
                                type="submit"
                                disabled={passBusy || newPassword.length < 6}
                                className="flex-1 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-slate-950 font-black cursor-pointer"
                              >
                                {passBusy ? "Đang lưu..." : "Lưu Mật Khẩu Mới"}
                              </button>
                              <button
                                type="button"
                                disabled={passBusy}
                                onClick={handleRevokeSessions}
                                className="px-3.5 py-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-300 font-bold flex items-center gap-1.5 cursor-pointer"
                              >
                                <LogOut className="w-3.5 h-3.5" />
                                <span>Ép Đăng Xuất Hết</span>
                              </button>
                            </div>
                          </form>
                        )}
                      </div>

                      {/* Thống kê tổng quan nhanh */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        {[
                          { label: "Đơn hàng", val: data.counts?.orders || 0 },
                          { label: "Nạp VietQR", val: data.counts?.deposits || 0 },
                          { label: "Nạp Thẻ", val: data.counts?.cardDeposits || 0 },
                          { label: "Lượt Gacha", val: data.counts?.gachaPlays || 0 },
                          { label: "Tải file", val: data.counts?.downloadLogs || 0 },
                          { label: "License", val: data.licenses?.length || 0 },
                          { label: "Ticket", val: data.counts?.supportTickets || 0 },
                          { label: "F1 Giới thiệu", val: data.counts?.referrals || 0 },
                        ].map((stat) => (
                          <div
                            key={stat.label}
                            className="p-3 rounded-xl bg-[#0F172A] border border-slate-800 text-center"
                          >
                            <p className="text-[10px] text-slate-400">{stat.label}</p>
                            <p className="text-base font-black font-mono text-white mt-0.5">
                              {stat.val}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 2: CỘNG / SET TIỀN VÍ & VÉ QUAY */}
                {activeTab === "wallet" && (
                  <div className="space-y-5">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30">
                        <span className="text-[10px] font-bold text-emerald-300 uppercase">
                          Số dư ví hiện tại
                        </span>
                        <p className="text-lg sm:text-xl font-black font-mono text-white mt-1">
                          {formatVND(currentBalance)}
                        </p>
                      </div>
                      <div className="p-4 rounded-2xl bg-[#0F172A] border border-slate-800">
                        <span className="text-[10px] text-slate-400 uppercase">Tổng đã nạp</span>
                        <p className="text-base font-black font-mono text-sky-300 mt-1">
                          {formatVND(data.wallet?.totalDeposited || 0)}
                        </p>
                      </div>
                      <div className="p-4 rounded-2xl bg-[#0F172A] border border-slate-800">
                        <span className="text-[10px] text-slate-400 uppercase">Tổng đã tiêu</span>
                        <p className="text-base font-black font-mono text-rose-300 mt-1">
                          {formatVND(data.wallet?.totalSpent || 0)}
                        </p>
                      </div>
                      <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30">
                        <span className="text-[10px] font-bold text-amber-300 uppercase">
                          Vé quay Gacha
                        </span>
                        <p className="text-lg font-black font-mono text-white mt-1">
                          {data.wallet?.spinTickets || 0} vé
                        </p>
                      </div>
                    </div>

                    {!canModifySensitive ? (
                      <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300">
                        Chỉ Super Admin mới có quyền chỉnh ví của tài khoản Super Admin.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                        <form
                          noValidate
                          onSubmit={handleWalletSubmit}
                          className="lg:col-span-8 rounded-2xl border border-slate-800 bg-[#0F172A] p-5 space-y-4"
                        >
                          <h4 className="font-black text-sm text-white flex items-center gap-2">
                            <Coins className="w-4 h-4 text-emerald-400" />
                            <span>Cộng Tiền / Trừ Tiền / Set Số Dư Trực Tiếp</span>
                          </h4>

                          <div className="grid grid-cols-3 gap-2">
                            <button
                              type="button"
                              onClick={() => setWalletMode("CREDIT")}
                              className={`py-2.5 px-3 rounded-xl font-black border flex items-center justify-center gap-1.5 cursor-pointer ${
                                walletMode === "CREDIT"
                                  ? "bg-emerald-600 border-emerald-400 text-white"
                                  : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white"
                              }`}
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Cộng Tiền (+)</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setWalletMode("DEBIT")}
                              className={`py-2.5 px-3 rounded-xl font-black border flex items-center justify-center gap-1.5 cursor-pointer ${
                                walletMode === "DEBIT"
                                  ? "bg-rose-600 border-rose-400 text-white"
                                  : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white"
                              }`}
                            >
                              <Minus className="w-3.5 h-3.5" />
                              <span>Trừ Tiền (-)</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setWalletMode("SET")}
                              className={`py-2.5 px-3 rounded-xl font-black border flex items-center justify-center gap-1.5 cursor-pointer ${
                                walletMode === "SET"
                                  ? "bg-sky-500 border-sky-300 text-slate-950"
                                  : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white"
                              }`}
                            >
                              <Wallet className="w-3.5 h-3.5" />
                              <span>Set Số Dư (=)</span>
                            </button>
                          </div>

                          <div>
                            <label className="block font-semibold text-slate-300 mb-1">
                              {walletMode === "SET"
                                ? "ĐẶT SỐ DƯ MỚI THÀNH (VNĐ — CÓ THỂ NHẬP 0)"
                                : "NHẬP SỐ TIỀN BẤT KỲ (VNĐ)"}
                            </label>
                            <input
                              type="text"
                              inputMode="numeric"
                              value={walletAmountInput}
                              onChange={(e) =>
                                setWalletAmountInput(e.target.value.replace(/[^\d]/g, ""))
                              }
                              placeholder="Nhập số tiền bất kỳ (VD: 500, 12345, 50000...)"
                              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white font-mono text-sm"
                            />
                            <div className="flex flex-wrap gap-1.5 mt-2">
                              {(walletMode === "SET"
                                ? [0, 10000, 50000, 100000, 500000, 1000000]
                                : [1000, 5000, 10000, 50000, 100000, 500000]
                              ).map((preset) => (
                                <button
                                  key={preset}
                                  type="button"
                                  onClick={() => setWalletAmountInput(String(preset))}
                                  className="px-2.5 py-1 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-[11px] font-mono text-slate-300 cursor-pointer"
                                >
                                  {formatVND(preset)}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <span className="text-slate-400">Xem trước số dư sau khi lưu:</span>
                            <span className="font-mono font-bold text-white">
                              {formatVND(currentBalance)}{" "}
                              <span className="text-slate-500">→</span>{" "}
                              <span className="text-emerald-300">{formatVND(previewNextBalance)}</span>
                            </span>
                          </div>

                          <div>
                            <label className="block font-semibold text-slate-300 mb-1">
                              LÝ DO (TÙY CHỌN)
                            </label>
                            <input
                              type="text"
                              value={walletReason}
                              onChange={(e) => setWalletReason(e.target.value)}
                              placeholder="Ví dụ: Tặng quà sự kiện, test hệ thống, set lại số dư..."
                              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                            />
                          </div>

                          <button
                            type="submit"
                            disabled={walletBusy}
                            className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black cursor-pointer disabled:opacity-50"
                          >
                            {walletBusy
                              ? "Đang cập nhật..."
                              : walletMode === "SET"
                                ? `Đặt Số Dư Thành ${formatVND(parsedWalletNum)}`
                                : walletMode === "CREDIT"
                                  ? `Cộng +${formatVND(parsedWalletNum)} Vào Ví`
                                  : `Trừ -${formatVND(parsedWalletNum)} Khỏi Ví`}
                          </button>
                        </form>

                        {/* Cấp vé quay nhanh */}
                        <form
                          onSubmit={handleGrantTickets}
                          className="lg:col-span-4 rounded-2xl border border-slate-800 bg-[#0F172A] p-5 space-y-3 h-fit"
                        >
                          <h4 className="font-black text-sm text-white flex items-center gap-2">
                            <Ticket className="w-4 h-4 text-amber-400" />
                            <span>Tặng / Trừ Vé Quay Gacha</span>
                          </h4>
                          <p className="text-[11px] text-slate-400">
                            Hiện có: <strong className="text-amber-300">{data.wallet?.spinTickets || 0} vé</strong>
                          </p>
                          <input
                            type="number"
                            value={ticketDelta}
                            onChange={(e) => setTicketDelta(Number(e.target.value))}
                            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-amber-300 font-mono"
                            placeholder="Nhập +5 hoặc -2"
                          />
                          <div className="flex flex-wrap gap-1.5">
                            {[1, 5, 10, -1].map((n) => (
                              <button
                                key={n}
                                type="button"
                                onClick={() => setTicketDelta(n)}
                                className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-slate-300 font-mono cursor-pointer hover:bg-slate-800"
                              >
                                {n > 0 ? `+${n}` : n} vé
                              </button>
                            ))}
                          </div>
                          <button
                            type="submit"
                            disabled={ticketBusy || !ticketDelta}
                            className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black cursor-pointer disabled:opacity-50"
                          >
                            {ticketBusy ? "Đang cấp..." : "Cập Nhật Vé Quay"}
                          </button>
                        </form>
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 3: LỊCH SỬ GIAO DỊCH */}
                {activeTab === "transactions" && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap gap-2">
                      {[
                        {
                          id: "wallet" as const,
                          label: `Biến Động Ví (${data.wallet?.transactions?.length || 0})`,
                        },
                        { id: "orders" as const, label: `Đơn Hàng (${data.orders?.length || 0})` },
                        {
                          id: "deposits" as const,
                          label: `Nạp VietQR (${data.deposits?.length || 0})`,
                        },
                        {
                          id: "cards" as const,
                          label: `Thẻ Cào (${data.cardDeposits?.length || 0})`,
                        },
                      ].map((sub) => (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => setTxSubTab(sub.id)}
                          className={`px-3 py-1.5 rounded-xl font-bold cursor-pointer ${
                            txSubTab === sub.id
                              ? "bg-emerald-500 text-slate-950"
                              : "bg-[#0F172A] border border-slate-800 text-slate-300"
                          }`}
                        >
                          {sub.label}
                        </button>
                      ))}
                    </div>

                    {txSubTab === "wallet" && (
                      <div className="rounded-2xl border border-slate-800 bg-[#0F172A] overflow-x-auto">
                        <table className="w-full text-left text-[11px]">
                          <thead className="bg-slate-950 text-slate-400 uppercase font-mono">
                            <tr>
                              <th className="p-3">Loại</th>
                              <th className="p-3">Biến động</th>
                              <th className="p-3">Trước → Sau</th>
                              <th className="p-3">Mô tả / Mã</th>
                              <th className="p-3 text-right">Thời gian</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800">
                            {(!data.wallet?.transactions || data.wallet.transactions.length === 0) ? (
                              <tr>
                                <td colSpan={5} className="p-6 text-center text-slate-400">
                                  Chưa có biến động số dư nào.
                                </td>
                              </tr>
                            ) : (
                              data.wallet.transactions.map((t: any) => (
                                <tr key={t.id} className="hover:bg-slate-900/50">
                                  <td className="p-3 font-mono font-bold text-sky-300">{t.type}</td>
                                  <td
                                    className={`p-3 font-mono font-black ${
                                      t.amount >= 0 ? "text-emerald-400" : "text-rose-400"
                                    }`}
                                  >
                                    {t.amount >= 0 ? "+" : ""}
                                    {formatVND(t.amount)}
                                  </td>
                                  <td className="p-3 font-mono text-slate-300">
                                    {formatVND(t.balanceBefore)} → {formatVND(t.balanceAfter)}
                                  </td>
                                  <td className="p-3 text-slate-300">
                                    <p>{t.description}</p>
                                    {t.referenceId && (
                                      <span className="text-[10px] font-mono text-slate-500">
                                        Ref: {t.referenceId}
                                      </span>
                                    )}
                                  </td>
                                  <td className="p-3 text-right font-mono text-slate-400 whitespace-nowrap">
                                    {formatDate(t.createdAt)}
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {txSubTab === "orders" && (
                      <div className="rounded-2xl border border-slate-800 bg-[#0F172A] overflow-x-auto">
                        <table className="w-full text-left text-[11px]">
                          <thead className="bg-slate-950 text-slate-400 uppercase font-mono">
                            <tr>
                              <th className="p-3">Mã Đơn</th>
                              <th className="p-3">Sản Phẩm</th>
                              <th className="p-3">Thanh Toán</th>
                              <th className="p-3">Trạng Thái</th>
                              <th className="p-3 text-right">Thời Gian</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800">
                            {(!data.orders || data.orders.length === 0) ? (
                              <tr>
                                <td colSpan={5} className="p-6 text-center text-slate-400">
                                  Chưa có đơn hàng nào.
                                </td>
                              </tr>
                            ) : (
                              data.orders.map((o: any) => (
                                <tr key={o.id} className="hover:bg-slate-900/50">
                                  <td className="p-3 font-mono font-bold text-sky-300">
                                    {o.orderNumber}
                                  </td>
                                  <td className="p-3 text-white">
                                    {o.items?.map((it: any) => it.product?.title).join(", ") || "—"}
                                  </td>
                                  <td className="p-3 font-mono text-amber-300">
                                    {formatVND(o.totalAmount)} ({o.paymentMethod})
                                  </td>
                                  <td className="p-3 font-bold text-emerald-400">{o.status}</td>
                                  <td className="p-3 text-right font-mono text-slate-400">
                                    {formatDate(o.createdAt)}
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {txSubTab === "deposits" && (
                      <div className="rounded-2xl border border-slate-800 bg-[#0F172A] overflow-x-auto">
                        <table className="w-full text-left text-[11px]">
                          <thead className="bg-slate-950 text-slate-400 uppercase font-mono">
                            <tr>
                              <th className="p-3">Mã Nạp</th>
                              <th className="p-3">Số Tiền</th>
                              <th className="p-3">Ngân Hàng / Cổng</th>
                              <th className="p-3">Trạng Thái</th>
                              <th className="p-3 text-right">Thời Gian</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800">
                            {(!data.deposits || data.deposits.length === 0) ? (
                              <tr>
                                <td colSpan={5} className="p-6 text-center text-slate-400">
                                  Chưa có lệnh nạp VietQR nào.
                                </td>
                              </tr>
                            ) : (
                              data.deposits.map((d: any) => (
                                <tr key={d.id} className="hover:bg-slate-900/50">
                                  <td className="p-3 font-mono font-bold text-sky-300">
                                    {d.transactionCode}
                                  </td>
                                  <td className="p-3 font-mono text-emerald-300 font-bold">
                                    {formatVND(d.amount)}
                                  </td>
                                  <td className="p-3 text-slate-300">
                                    {d.bankName || d.provider}
                                  </td>
                                  <td className="p-3 font-bold text-amber-300">{d.status}</td>
                                  <td className="p-3 text-right font-mono text-slate-400">
                                    {formatDate(d.createdAt)}
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {txSubTab === "cards" && (
                      <div className="rounded-2xl border border-slate-800 bg-[#0F172A] overflow-x-auto">
                        <table className="w-full text-left text-[11px]">
                          <thead className="bg-slate-950 text-slate-400 uppercase font-mono">
                            <tr>
                              <th className="p-3">Nhà Mạng</th>
                              <th className="p-3">Mệnh Giá / Nhận</th>
                              <th className="p-3">Serial / PIN</th>
                              <th className="p-3">Trạng Thái</th>
                              <th className="p-3 text-right">Thời Gian</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800">
                            {(!data.cardDeposits || data.cardDeposits.length === 0) ? (
                              <tr>
                                <td colSpan={5} className="p-6 text-center text-slate-400">
                                  Chưa có giao dịch nạp thẻ cào nào.
                                </td>
                              </tr>
                            ) : (
                              data.cardDeposits.map((c: any) => (
                                <tr key={c.id} className="hover:bg-slate-900/50">
                                  <td className="p-3 font-bold text-white">{c.telco}</td>
                                  <td className="p-3 font-mono text-emerald-300">
                                    {formatVND(c.declaredAmount)} → {formatVND(c.receivedAmount)}
                                  </td>
                                  <td className="p-3 font-mono text-slate-300">
                                    S: {c.serial} / P: {c.pin}
                                  </td>
                                  <td className="p-3 font-bold text-amber-300">
                                    {c.status} {c.note ? `(${c.note})` : ""}
                                  </td>
                                  <td className="p-3 text-right font-mono text-slate-400">
                                    {formatDate(c.createdAt)}
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 4: HOẠT ĐỘNG & BẢO MẬT */}
                {activeTab === "activity" && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap gap-2">
                      {[
                        {
                          id: "security" as const,
                          label: `Bảo Mật & Login (${(data.securityLogs?.length || 0) + (data.loginAttempts?.length || 0)})`,
                        },
                        {
                          id: "gacha" as const,
                          label: `Vòng Quay & Pack (${data.gachaPlays?.length || 0})`,
                        },
                        {
                          id: "downloads" as const,
                          label: `Tải File & License (${(data.downloadLogs?.length || 0) + (data.licenses?.length || 0)})`,
                        },
                        {
                          id: "admin" as const,
                          label: `Ticket & Admin Logs (${(data.supportTickets?.length || 0) + (data.adminAuditLogs?.length || 0)})`,
                        },
                      ].map((sub) => (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => setActSubTab(sub.id)}
                          className={`px-3 py-1.5 rounded-xl font-bold cursor-pointer ${
                            actSubTab === sub.id
                              ? "bg-amber-400 text-slate-950"
                              : "bg-[#0F172A] border border-slate-800 text-slate-300"
                          }`}
                        >
                          {sub.label}
                        </button>
                      ))}
                    </div>

                    {actSubTab === "security" && (
                      <div className="space-y-4">
                        <div className="rounded-2xl border border-slate-800 bg-[#0F172A] overflow-x-auto">
                          <div className="px-4 py-2.5 border-b border-slate-800 font-bold text-white">
                            Nhật Ký Bảo Mật Tài Khoản
                          </div>
                          <table className="w-full text-left text-[11px]">
                            <thead className="bg-slate-950 text-slate-400 uppercase font-mono">
                              <tr>
                                <th className="p-3">Sự Kiện</th>
                                <th className="p-3">Trạng Thái</th>
                                <th className="p-3">Chi Tiết</th>
                                <th className="p-3">IP</th>
                                <th className="p-3 text-right">Thời Gian</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800">
                              {(!data.securityLogs || data.securityLogs.length === 0) ? (
                                <tr>
                                  <td colSpan={5} className="p-5 text-center text-slate-400">
                                    Chưa có log bảo mật.
                                  </td>
                                </tr>
                              ) : (
                                data.securityLogs.map((s: any) => (
                                  <tr key={s.id} className="hover:bg-slate-900/50">
                                    <td className="p-3 font-mono font-bold text-sky-300">
                                      {s.eventType}
                                    </td>
                                    <td className="p-3 font-bold text-emerald-300">{s.status}</td>
                                    <td className="p-3 text-slate-300">{s.details || "—"}</td>
                                    <td className="p-3 font-mono text-slate-400">
                                      {s.ipAddress || "—"}
                                    </td>
                                    <td className="p-3 text-right font-mono text-slate-400">
                                      {formatDate(s.createdAt)}
                                    </td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </div>

                        <div className="rounded-2xl border border-slate-800 bg-[#0F172A] overflow-x-auto">
                          <div className="px-4 py-2.5 border-b border-slate-800 font-bold text-white">
                            Lịch Sử Thử Đăng Nhập Gần Nhất ({data.loginAttempts?.length || 0})
                          </div>
                          <table className="w-full text-left text-[11px]">
                            <thead className="bg-slate-950 text-slate-400 uppercase font-mono">
                              <tr>
                                <th className="p-3">Loại</th>
                                <th className="p-3">Kết Quả</th>
                                <th className="p-3">IP / Thiết Bị</th>
                                <th className="p-3 text-right">Thời Gian</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800">
                              {(!data.loginAttempts || data.loginAttempts.length === 0) ? (
                                <tr>
                                  <td colSpan={4} className="p-5 text-center text-slate-400">
                                    Chưa ghi nhận lần thử đăng nhập nào.
                                  </td>
                                </tr>
                              ) : (
                                data.loginAttempts.map((la: any) => (
                                  <tr key={la.id} className="hover:bg-slate-900/50">
                                    <td className="p-3 font-mono text-sky-300">{la.attemptType}</td>
                                    <td
                                      className={`p-3 font-bold ${
                                        la.success ? "text-emerald-400" : "text-rose-400"
                                      }`}
                                    >
                                      {la.success ? "Thành công" : `Thất bại (${la.reason || ""})`}
                                    </td>
                                    <td className="p-3 font-mono text-slate-400 truncate max-w-[260px]">
                                      {la.ipAddress || "—"} · {la.userAgent || ""}
                                    </td>
                                    <td className="p-3 text-right font-mono text-slate-400">
                                      {formatDate(la.createdAt)}
                                    </td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}

                    {actSubTab === "gacha" && (
                      <div className="rounded-2xl border border-slate-800 bg-[#0F172A] overflow-x-auto">
                        <table className="w-full text-left text-[11px]">
                          <thead className="bg-slate-950 text-slate-400 uppercase font-mono">
                            <tr>
                              <th className="p-3">Loại</th>
                              <th className="p-3">Chi Phí</th>
                              <th className="p-3">Phần Thưởng Trúng</th>
                              <th className="p-3">Key / Voucher</th>
                              <th className="p-3 text-right">Thời Gian</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800">
                            {(!data.gachaPlays || data.gachaPlays.length === 0) ? (
                              <tr>
                                <td colSpan={5} className="p-5 text-center text-slate-400">
                                  Chưa quay vòng quay hoặc mở Pack nào.
                                </td>
                              </tr>
                            ) : (
                              data.gachaPlays.map((g: any) => (
                                <tr key={g.id} className="hover:bg-slate-900/50">
                                  <td className="p-3 font-mono text-sky-300">
                                    {g.playType === "WHEEL" ? "🎡 Vòng Quay" : `📦 ${g.packName}`}
                                  </td>
                                  <td className="p-3 font-mono text-amber-300">
                                    {g.usedTicket ? "Vé Quay" : formatVND(g.costAmount)}
                                  </td>
                                  <td className="p-3 font-bold text-emerald-300">
                                    {g.rewardLabel} [{g.rarity}]
                                  </td>
                                  <td className="p-3 font-mono text-slate-300">
                                    {g.licenseKey || g.couponCode || "—"}
                                  </td>
                                  <td className="p-3 text-right font-mono text-slate-400">
                                    {formatDate(g.createdAt)}
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {actSubTab === "downloads" && (
                      <div className="space-y-4">
                        <div className="rounded-2xl border border-slate-800 bg-[#0F172A] overflow-x-auto">
                          <div className="px-4 py-2.5 border-b border-slate-800 font-bold text-white flex items-center gap-2">
                            <Download className="w-4 h-4 text-sky-400" />
                            <span>Lịch Sử Tải File Asset ({data.downloadLogs?.length || 0})</span>
                          </div>
                          <table className="w-full text-left text-[11px]">
                            <thead className="bg-slate-950 text-slate-400 uppercase font-mono">
                              <tr>
                                <th className="p-3">Sản Phẩm / File</th>
                                <th className="p-3">Watermark / Key</th>
                                <th className="p-3">IP</th>
                                <th className="p-3 text-right">Thời Gian</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800">
                              {(!data.downloadLogs || data.downloadLogs.length === 0) ? (
                                <tr>
                                  <td colSpan={4} className="p-5 text-center text-slate-400">
                                    Chưa có lượt tải file nào.
                                  </td>
                                </tr>
                              ) : (
                                data.downloadLogs.map((dl: any) => (
                                  <tr key={dl.id} className="hover:bg-slate-900/50">
                                    <td className="p-3 text-white font-semibold">
                                      {dl.product?.title || dl.fileName}
                                    </td>
                                    <td className="p-3 font-mono text-amber-300">
                                      {dl.watermarkCode || dl.licenseKey || "—"}
                                    </td>
                                    <td className="p-3 font-mono text-slate-400">
                                      {dl.ipAddress || "—"}
                                    </td>
                                    <td className="p-3 text-right font-mono text-slate-400">
                                      {formatDate(dl.downloadedAt)}
                                    </td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </div>

                        <div className="rounded-2xl border border-slate-800 bg-[#0F172A] overflow-x-auto">
                          <div className="px-4 py-2.5 border-b border-slate-800 font-bold text-white">
                            Danh Sách License Key Đang Sở Hữu ({data.licenses?.length || 0})
                          </div>
                          <table className="w-full text-left text-[11px]">
                            <thead className="bg-slate-950 text-slate-400 uppercase font-mono">
                              <tr>
                                <th className="p-3">License Key</th>
                                <th className="p-3">Sản Phẩm</th>
                                <th className="p-3">Trạng Thái</th>
                                <th className="p-3 text-right">Xác Thực</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800">
                              {(!data.licenses || data.licenses.length === 0) ? (
                                <tr>
                                  <td colSpan={4} className="p-5 text-center text-slate-400">
                                    Chưa có license nào.
                                  </td>
                                </tr>
                              ) : (
                                data.licenses.map((lic: any) => (
                                  <tr key={lic.id} className="hover:bg-slate-900/50">
                                    <td className="p-3 font-mono text-sky-300 font-bold">
                                      {lic.licenseKey}
                                    </td>
                                    <td className="p-3 text-white">{lic.product?.title || "—"}</td>
                                    <td className="p-3 font-bold text-emerald-400">{lic.status}</td>
                                    <td className="p-3 text-right font-mono text-slate-400">
                                      {lic.verifyCount} lần
                                    </td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}

                    {actSubTab === "admin" && (
                      <div className="space-y-4">
                        <div className="rounded-2xl border border-slate-800 bg-[#0F172A] overflow-x-auto">
                          <div className="px-4 py-2.5 border-b border-slate-800 font-bold text-white flex items-center gap-2">
                            <History className="w-4 h-4 text-purple-400" />
                            <span>
                              Tác Động Của Admin Lên Tài Khoản Này ({data.adminAuditLogs?.length || 0})
                            </span>
                          </div>
                          <table className="w-full text-left text-[11px]">
                            <thead className="bg-slate-950 text-slate-400 uppercase font-mono">
                              <tr>
                                <th className="p-3">Admin Thực Hiện</th>
                                <th className="p-3">Hành Động</th>
                                <th className="p-3">Chi Tiết</th>
                                <th className="p-3 text-right">Thời Gian</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800">
                              {(!data.adminAuditLogs || data.adminAuditLogs.length === 0) ? (
                                <tr>
                                  <td colSpan={4} className="p-5 text-center text-slate-400">
                                    Chưa có tác động nào từ Admin.
                                  </td>
                                </tr>
                              ) : (
                                data.adminAuditLogs.map((al: any) => (
                                  <tr key={al.id} className="hover:bg-slate-900/50">
                                    <td className="p-3 text-white font-semibold">
                                      {al.admin?.profile?.displayName || al.admin?.email}
                                    </td>
                                    <td className="p-3 font-mono text-amber-300 font-bold">
                                      {al.action}
                                    </td>
                                    <td className="p-3 font-mono text-slate-300 break-all max-w-xs">
                                      {al.details}
                                    </td>
                                    <td className="p-3 text-right font-mono text-slate-400">
                                      {formatDate(al.createdAt)}
                                    </td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </>
            )
          )}
        </div>
      </div>
    </div>
  );
}
