"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Shield,
  ShieldCheck,
  ShieldAlert,
  LayoutDashboard,
  Package,
  FolderTree,
  ShoppingBag,
  Users,
  QrCode,
  Wallet,
  Tag,
  MessageSquare,
  History,
  Settings,
  LogOut,
  ChevronRight,
  Menu,
  X,
  CreditCard,
  Lock,
  KeyRound,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Store,
  Radio,
  ExternalLink,
  Cpu,
  Mail,
  Send,
  Newspaper,
  Image as ImageIcon,
  Layers,
  Sparkles,
  Handshake,
  Gift,
} from "lucide-react";

interface AdminAuthState {
  unlocked: boolean;
  hasAdminPin: boolean;
  email: string;
  role: string;
  displayName: string;
  tokenVersion: number;
  twoFaEmailMasked?: string;
  emailMailConfigured?: boolean;
  rateLimit?: {
    allowed: boolean;
    remaining: number;
    retryAfterSeconds: number;
    reason?: string;
  };
}

const ROUTE_TITLES: Record<string, string> = {
  "/admin": "Trung Tâm Điều Hành",
  "/admin/logs": "Nhật Ký & Toàn Bộ Giao Dịch",
  "/admin/products": "Quản Lý & Kiểm Duyệt Sản Phẩm",
  "/admin/sellers": "Quản Lý Seller & Chi Trả 80/20",
  "/admin/categories": "Danh Mục Tài Nguyên",
  "/admin/bundles": "Combo Mua Gói (Bundle)",
  "/admin/gacha": "Custom Vòng Quay & Pack Model",
  "/admin/banners": "Quản Lý Banner Quảng Cáo",
  "/admin/partners": "Đối Tác & Hợp Tác",
  "/admin/news": "Tin Tức & Changelog CMS",
  "/admin/orders": "Đơn Hàng & Hoàn Tiền",
  "/admin/users": "Người Dùng & Phân Quyền RBAC",
  "/admin/cards": "Gạch Thẻ Cào Tự Động",
  "/admin/deposits": "Giao Dịch Nạp VietQR",
  "/admin/wallet": "Điều Chỉnh Số Dư Ví",
  "/admin/coupons": "Mã Giảm Giá",
  "/admin/giftcodes": "Giftcode Sự Kiện",
  "/admin/tickets": "Hỗ Trợ Khách Hàng",
  "/admin/settings": "Cấu Hình Hệ Thống",
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/admin";
  const router = useRouter();
  const [authState, setAuthState] = useState<AdminAuthState | null>(null);
  const [loading, setLoading] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [clockText, setClockText] = useState<string>("");

  // 2FA Vault Gate state (mặc định dùng Mã Code cố định lớp 2, không cần gửi email)
  const [vaultMode, setVaultMode] = useState<"PIN" | "EMAIL_OTP">("PIN");
  const [pinInput, setPinInput] = useState("");
  const [otpInput, setOtpInput] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [otpNotice, setOtpNotice] = useState<string | null>(null);
  const [gateError, setGateError] = useState<string | null>(null);

  // Admin Security Modal state
  const [securityModalOpen, setSecurityModalOpen] = useState(false);
  const [securityTab, setSecurityTab] = useState<"PASSWORD" | "PIN" | "SESSIONS">("PIN");
  const [currentPassword, setCurrentPassword] = useState("");
  const [currentPin, setCurrentPin] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newPin, setNewPin] = useState("");
  const [secSaving, setSecSaving] = useState(false);
  const [secMsg, setSecMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    const updateClock = () => {
      setClockText(
        new Date().toLocaleTimeString("vi-VN", {
          hour12: false,
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      );
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, []);

  const checkAdminAuth = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/auth", { cache: "no-store" });
      if (res.status === 401 || res.status === 403) {
        router.push("/login");
        return;
      }
      const data = await res.json();
      setAuthState(data);
      if (!data.emailMailConfigured) {
        setVaultMode("PIN");
      }
    } catch {
      router.push("/login");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    checkAdminAuth();
  }, [checkAdminAuth]);

  useEffect(() => {
    const onVaultLocked = () => {
      checkAdminAuth();
    };
    window.addEventListener("adminVaultLocked", onVaultLocked);
    return () => window.removeEventListener("adminVaultLocked", onVaultLocked);
  }, [checkAdminAuth]);

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const t = setTimeout(() => setOtpCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [otpCooldown]);

  const handleSendEmailOtp = async () => {
    setGateError(null);
    setOtpNotice(null);
    setSendingOtp(true);
    try {
      const res = await fetch("/api/admin/auth/email-otp", {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.retryAfterSeconds) {
          setOtpCooldown(Number(data.retryAfterSeconds));
        }
        setGateError(data.error || "Không thể gửi mã OTP về email");
        return;
      }
      setOtpCooldown(Number(data.cooldownSeconds || 45));
      setOtpNotice(
        data.message || `Đã gửi mã OTP 6 số tới ${data.targetEmailMasked || "Email Admin"}!`
      );
    } catch {
      setGateError("Không kết nối được máy chủ gửi email.");
    } finally {
      setSendingOtp(false);
    }
  };

  const handleUnlockVault = async (e: React.FormEvent) => {
    e.preventDefault();
    setGateError(null);
    if (vaultMode === "EMAIL_OTP") {
      const cleanOtp = otpInput.replace(/\s+/g, "");
      if (!/^\d{6}$/.test(cleanOtp)) {
        setGateError("Vui lòng nhập đủ 6 chữ số mã OTP gửi về Email.");
        return;
      }
      setUnlocking(true);
      try {
        const res = await fetch("/api/admin/auth", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode: "EMAIL_OTP", otp: cleanOtp }),
        });
        const data = await res.json();
        if (!res.ok) {
          setGateError(data.error || "Xác thực OTP thất bại");
          await checkAdminAuth();
          return;
        }
        setOtpInput("");
        setOtpNotice(null);
        await checkAdminAuth();
      } catch {
        setGateError("Không thể kết nối máy chủ xác thực.");
      } finally {
        setUnlocking(false);
      }
      return;
    }

    if (!pinInput.trim()) {
      setGateError("Vui lòng nhập Mã PIN Bảo Mật 2FA.");
      return;
    }

    setUnlocking(true);
    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "PIN", pin: pinInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setGateError(data.error || "Xác thực PIN thất bại");
        await checkAdminAuth();
        return;
      }
      setPinInput("");
      await checkAdminAuth();
    } catch {
      setGateError("Không thể kết nối máy chủ xác thực.");
    } finally {
      setUnlocking(false);
    }
  };

  const handleLockVault = async () => {
    await fetch("/api/admin/auth", { method: "DELETE" });
    await checkAdminAuth();
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  };

  const handleSecurityUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSecMsg(null);
    setSecSaving(true);
    try {
      const payload =
        securityTab === "SESSIONS"
          ? { action: "REVOKE_SESSIONS", currentPin }
          : securityTab === "PIN"
            ? {
                action: "CHANGE_PIN",
                currentPassword,
                currentPin,
                newPin,
              }
            : {
                action: "CHANGE_PASSWORD",
                currentPassword,
                currentPin,
                newPassword,
              };

      const res = await fetch("/api/admin/auth", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setSecMsg({ type: "err", text: data.error || "Cập nhật thất bại" });
        return;
      }
      setSecMsg({ type: "ok", text: data.message || "Thành công!" });
      setCurrentPassword("");
      setCurrentPin("");
      setNewPassword("");
      setNewPin("");
      await checkAdminAuth();
    } catch {
      setSecMsg({ type: "err", text: "Lỗi kết nối máy chủ" });
    } finally {
      setSecSaving(false);
    }
  };

  if (loading || !authState) {
    return (
      <div className="min-h-screen bg-[#050912] flex flex-col items-center justify-center gap-3 text-xs font-mono text-sky-400">
        <div className="w-10 h-10 rounded-xl bg-sky-500/10 border border-sky-500/30 flex items-center justify-center animate-pulse">
          <Cpu className="w-5 h-5" />
        </div>
        <span>ĐANG KHỞI TẠO PHIÊN BẢO MẬT ADMIN COMMAND...</span>
      </div>
    );
  }

  // MÀN HÌNH KHÓA BẢO MẬT ADMIN VAULT 2FA (CYBER CLEARANCE GATE)
  if (!authState.unlocked) {
    const rateBlocked = authState.rateLimit && !authState.rateLimit.allowed;
    return (
      <div className="min-h-screen bg-[#050912] text-[#F1F3F6] flex items-center justify-center p-4 relative overflow-hidden">
        <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_top,_rgba(56,189,248,0.14),_transparent_50%),radial-gradient(circle_at_bottom_right,_rgba(99,102,241,0.14),_transparent_50%)]" />
        <div className="relative w-full max-w-md rounded-2xl bg-[#0A1120]/90 backdrop-blur-2xl border border-sky-500/25 shadow-[0_0_60px_rgba(14,165,233,0.16)] p-6 sm:p-7 space-y-5">
          <div className="h-1 absolute top-0 left-6 right-6 rounded-b bg-gradient-to-r from-sky-400 via-cyan-300 to-indigo-500" />

          <div className="flex items-center justify-between border-b border-slate-800/80 pb-4 pt-1">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-sky-500/20 to-indigo-500/20 border border-sky-400/40 flex items-center justify-center text-sky-400 shadow-[0_0_20px_rgba(56,189,248,0.2)]">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-sm font-bold tracking-widest uppercase text-white">
                  TKSHOP VAULT 2FA
                </h1>
                <p className="text-[11px] font-mono text-sky-400/90">
                  LỚP XÁC THỰC BẢO MẬT TỐI CAO
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-[10px] font-mono font-bold text-emerald-400">
              {authState.role}
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-[#0F192D] border border-slate-800 text-xs space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Quản trị viên:</span>
              <span className="font-mono text-white font-semibold">{authState.email}</span>
            </div>
            {authState.emailMailConfigured && (
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Email nhận mã lớp 2:</span>
                <span className="font-mono text-emerald-400 font-semibold">
                  {authState.twoFaEmailMasked || "kim***76@gmail.com"}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Phiên xác thực:</span>
              <span className="font-mono text-sky-400">
                Token v{authState.tokenVersion} · Anti-BruteForce
              </span>
            </div>
          </div>

          {/* Chỉ hiện lựa chọn OTP Email khi đã cấu hình Mail Server; mặc định vào thẳng bằng Mã Code lớp 2 */}
          {authState.emailMailConfigured && (
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#050912] border border-slate-800 text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  setVaultMode("PIN");
                  setGateError(null);
                }}
                className={`py-2 px-2.5 rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  vaultMode === "PIN"
                    ? "bg-sky-500 text-slate-950 font-bold shadow"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Mã Code Lớp 2</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setVaultMode("EMAIL_OTP");
                  setGateError(null);
                }}
                className={`py-2 px-2.5 rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  vaultMode === "EMAIL_OTP"
                    ? "bg-sky-500 text-slate-950 font-bold shadow"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <Mail className="w-3.5 h-3.5" />
                <span>OTP Qua Email</span>
              </button>
            </div>
          )}

          {vaultMode === "PIN" && !authState.hasAdminPin ? (
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>
                Tài khoản này chưa được cấp Mã Code Lớp 2 (Admin Vault).
              </span>
            </div>
          ) : (
            <form onSubmit={handleUnlockVault} className="space-y-4">
              {gateError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  <span>{gateError}</span>
                </div>
              )}

              {otpNotice && (
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  <span>{otpNotice}</span>
                </div>
              )}

              {rateBlocked && (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300">
                  {authState.rateLimit?.reason}
                </div>
              )}

              {vaultMode === "EMAIL_OTP" && authState.emailMailConfigured ? (
                <div className="space-y-3">
                  <button
                    type="button"
                    disabled={sendingOtp || otpCooldown > 0}
                    onClick={handleSendEmailOtp}
                    className="w-full py-2.5 px-3 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/40 text-sky-200 font-bold text-xs flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {sendingOtp ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {sendingOtp
                        ? "Đang gửi mã về email..."
                        : otpCooldown > 0
                          ? `Gửi lại mã sau ${otpCooldown}s`
                          : `Gửi Mã Lớp 2 Về ${authState.twoFaEmailMasked || "Email Admin"}`}
                    </span>
                  </button>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-medium text-slate-200 flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-sky-400" />
                        <span>Nhập Mã OTP 6 Số Từ Email</span>
                      </label>
                      {authState.rateLimit && authState.rateLimit.allowed && (
                        <span className="text-[10px] font-mono text-slate-400">
                          Còn {authState.rateLimit.remaining}/5 lượt thử
                        </span>
                      )}
                    </div>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={otpInput}
                      onChange={(e) => setOtpInput(e.target.value.replace(/[^0-9]/g, ""))}
                      placeholder="Nhập 6 số OTP..."
                      disabled={Boolean(rateBlocked) || unlocking}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#050912] border border-slate-700 text-base font-mono tracking-[0.4em] text-center text-sky-300 focus:outline-none focus:border-sky-400 focus:ring-1 focus:ring-sky-400/50"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-slate-200 flex items-center gap-1.5">
                      <KeyRound className="w-3.5 h-3.5 text-sky-400" />
                      <span>Nhập Mã Code Lớp 2 (Admin Vault)</span>
                    </label>
                    {authState.rateLimit && authState.rateLimit.allowed && (
                      <span className="text-[10px] font-mono text-slate-400">
                        Còn {authState.rateLimit.remaining}/5 lượt thử
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      type={showPin ? "text" : "password"}
                      value={pinInput}
                      onChange={(e) => setPinInput(e.target.value)}
                      placeholder="Nhập mã code lớp 2..."
                      autoFocus
                      disabled={Boolean(rateBlocked) || unlocking}
                      className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-[#050912] border border-slate-700 text-sm font-mono tracking-wider text-white focus:outline-none focus:border-sky-400 focus:ring-1 focus:ring-sky-400/50"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPin(!showPin)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                    >
                      {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Mở khóa trực tiếp bằng Code cố định (không cần gửi email) · Tự khóa sau 5 lần sai.
                  </p>
                </div>
              )}

              <button
                type="submit"
                disabled={Boolean(rateBlocked) || unlocking}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-sky-400 to-cyan-400 hover:from-sky-300 hover:to-cyan-300 disabled:opacity-50 text-slate-950 font-bold text-xs uppercase tracking-wider transition-all shadow-[0_0_25px_rgba(56,189,248,0.35)] flex items-center justify-center gap-2 cursor-pointer"
              >
                {unlocking ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <ShieldCheck className="w-4 h-4" />
                )}
                <span>{unlocking ? "Đang giải mã phiên..." : "Mở Khóa Command Center"}</span>
              </button>
            </form>
          )}

          <div className="flex items-center justify-between pt-3 border-t border-slate-800/80 text-xs">
            <Link href="/" className="text-slate-400 hover:text-white transition-colors">
              ← Về Trang Chủ
            </Link>
            <button
              onClick={handleLogout}
              className="text-rose-400 hover:text-rose-300 flex items-center gap-1"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Đăng xuất</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const navGroups = [
    {
      label: "ĐIỀU HÀNH",
      items: [
        { href: "/admin", label: "Tổng Quan Live", icon: LayoutDashboard },
        { href: "/admin/logs", label: "Nhật Ký & Toàn Bộ GD", icon: History },
      ],
    },
    {
      label: "KINH DOANH & NỘI DUNG",
      items: [
        { href: "/admin/products", label: "Sản Phẩm & Duyệt Bài", icon: Package },
        { href: "/admin/bundles", label: "Combo Mua Gói (Bundle)", icon: Layers },
        { href: "/admin/gacha", label: "Vòng Quay & Pack Model", icon: Sparkles },
        { href: "/admin/sellers", label: "Seller & Chi Trả 80/20", icon: Store },
        { href: "/admin/categories", label: "Danh Mục Tài Nguyên", icon: FolderTree },
        { href: "/admin/banners", label: "Quản Lý Banner", icon: ImageIcon },
        { href: "/admin/partners", label: "Đối Tác & Hợp Tác", icon: Handshake },
        { href: "/admin/news", label: "Tin Tức & Changelog", icon: Newspaper },
        { href: "/admin/orders", label: "Đơn Hàng & Hoàn Tiền", icon: ShoppingBag },
      ],
    },
    {
      label: "CỔNG NẠP & TÀI CHÍNH",
      items: [
        { href: "/admin/cards", label: "Gạch Thẻ Cào", icon: CreditCard },
        { href: "/admin/deposits", label: "Nạp VietQR SePay", icon: QrCode },
        { href: "/admin/wallet", label: "Điều Chỉnh Số Dư Ví", icon: Wallet },
        { href: "/admin/coupons", label: "Mã Giảm Giá", icon: Tag },
        { href: "/admin/giftcodes", label: "Giftcode Sự Kiện", icon: Gift },
      ],
    },
    {
      label: "AN NINH & HỆ THỐNG",
      items: [
        { href: "/admin/tickets", label: "Hỗ Trợ Khách Hàng", icon: MessageSquare },
        { href: "/admin/users", label: "Người Dùng RBAC", icon: Users },
        { href: "/admin/settings", label: "Cấu Hình Hệ Thống", icon: Settings },
      ],
    },
  ];

  const allNavItems = navGroups.flatMap((g) => g.items);
  const pageTitle = ROUTE_TITLES[pathname] || "Admin Command Center";

  return (
    <div className="min-h-screen bg-[#050912] text-[#F1F3F6] flex flex-col md:flex-row relative">
      {/* Ambient Cyber Glow Backdrop */}
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(56,189,248,0.06),_transparent_55%),radial-gradient(ellipse_at_bottom_left,_rgba(99,102,241,0.06),_transparent_55%)]" />

      {/* Sidebar Desktop */}
      <aside className="hidden md:flex md:w-64 flex-col bg-[#080E1B]/95 backdrop-blur-xl border-r border-slate-800/80 flex-shrink-0 relative z-10">
        {/* Brand Header */}
        <div className="h-16 flex items-center justify-between px-4 border-b border-slate-800/80">
          <Link href="/admin" className="flex items-center gap-2.5 group">
            <div className="p-1.5 rounded-lg bg-[#0F192D] border border-sky-500/30 shadow-[0_0_15px_rgba(56,189,248,0.15)]">
              <img
                src="/tkshop-logo.png"
                alt="TKSHOP.VN"
                className="h-6 w-auto object-contain transition-transform group-hover:scale-105"
              />
            </div>
            <div>
              <span className="font-bold text-xs tracking-wider uppercase text-white block">
                TKSHOP COMMAND
              </span>
              <span className="text-[9px] text-emerald-400 font-mono flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                VAULT 2FA ACTIVE
              </span>
            </div>
          </Link>
        </div>

        {/* Admin Identity Panel */}
        <div className="mx-3 mt-3 p-3 rounded-xl bg-gradient-to-br from-[#0F182B] to-[#0A1120] border border-slate-800 space-y-2 shadow-inner">
          <div className="flex items-center justify-between">
            <span className="px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/30 font-mono text-[10px] font-bold text-sky-400">
              {authState.role}
            </span>
            <span className="font-mono text-[10px] text-slate-500">
              Token v{authState.tokenVersion}
            </span>
          </div>
          <p className="text-slate-200 truncate font-mono text-[11px]">{authState.email}</p>
          <div className="grid grid-cols-2 gap-1.5 pt-1">
            <button
              onClick={() => {
                setSecMsg(null);
                setSecurityModalOpen(true);
              }}
              className="py-1.5 px-2 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-[10px] text-sky-300 font-medium transition-colors"
            >
              Đổi MK / PIN
            </button>
            <button
              onClick={handleLockVault}
              title="Khóa nhanh Admin Vault 2FA"
              className="py-1.5 px-2 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/20 text-[10px] text-amber-300 font-medium transition-colors flex items-center justify-center gap-1"
            >
              <Lock className="w-3 h-3" />
              <span>Khóa Vault</span>
            </button>
          </div>
        </div>

        {/* Grouped Navigation */}
        <nav className="flex-1 px-3 py-3 space-y-4 overflow-y-auto">
          {navGroups.map((group) => (
            <div key={group.label} className="space-y-1">
              <div className="px-2.5 text-[9px] font-mono font-bold tracking-widest text-slate-500 uppercase">
                {group.label}
              </div>
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-all ${
                      isActive
                        ? "bg-gradient-to-r from-sky-500/20 to-indigo-500/10 text-white border border-sky-500/40 shadow-[0_0_20px_rgba(56,189,248,0.12)]"
                        : "text-slate-400 hover:bg-slate-800/50 hover:text-slate-100 border border-transparent"
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 ${
                        isActive ? "text-sky-400" : "text-slate-500"
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Sidebar Footer */}
        <div className="p-3 border-t border-slate-800/80 space-y-1 text-xs">
          <Link
            href="/marketplace"
            className="flex items-center justify-between px-3 py-2 rounded-xl text-slate-400 hover:bg-slate-800/50 hover:text-white transition-colors"
          >
            <span>Xem Cửa Hàng</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-3 py-2 text-rose-400 hover:bg-rose-500/10 rounded-xl transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Đăng Xuất</span>
          </button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0 relative z-10">
        {/* Desktop Top Command Bar */}
        <header className="hidden md:flex h-16 bg-[#080E1B]/80 backdrop-blur-xl border-b border-slate-800/80 px-6 items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <span className="px-2 py-0.5 rounded bg-sky-500/10 border border-sky-500/25 text-[10px] font-mono text-sky-400">
              NOC CONSOLE
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-600" />
            <span className="text-xs font-semibold text-white">{pageTitle}</span>
          </div>

          <div className="flex items-center gap-3 text-[11px] font-mono">
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-400">
              <Radio className="w-3.5 h-3.5 animate-pulse" />
              <span>ENCRYPTED 2FA</span>
            </div>
            {clockText && (
              <div className="px-2.5 py-1 rounded-lg bg-[#0F182B] border border-slate-800 text-slate-300">
                {clockText} ICT
              </div>
            )}
            <Link
              href="/"
              target="_blank"
              className="px-2.5 py-1 rounded-lg bg-[#0F182B] hover:bg-slate-800 border border-slate-700 text-slate-200 flex items-center gap-1 transition-colors"
            >
              <span>Shop Live</span>
              <ExternalLink className="w-3 h-3 text-sky-400" />
            </Link>
          </div>
        </header>

        {/* Mobile Header */}
        <div className="md:hidden h-14 bg-[#080E1B] border-b border-slate-800 px-3 flex items-center justify-between sticky top-0 z-30 gap-2">
          <Link href="/admin" className="flex items-center gap-2 min-w-0">
            <ShieldCheck className="w-4 h-4 text-emerald-400 flex-shrink-0" />
            <span className="font-semibold text-xs tracking-wider uppercase text-white truncate">
              TKSHOP ADMIN
            </span>
          </Link>
          <div className="flex items-center gap-1.5 flex-shrink-0">
            <Link
              href="/"
              className="px-2 py-1 rounded bg-[#0F192D] border border-slate-700 text-sky-300 text-[10px] font-mono"
            >
              Shop
            </Link>
            <button
              onClick={handleLockVault}
              className="px-2 py-1 rounded bg-amber-500/10 border border-amber-500/20 text-amber-300 text-[10px] font-mono"
            >
              Khóa
            </button>
            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label="Mở menu Admin"
              className="p-1.5 rounded-lg bg-[#0F192D] border border-slate-700 text-slate-200"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Dropdown */}
        {mobileOpen && (
          <div className="md:hidden bg-[#080E1B] border-b border-slate-800 p-4 space-y-1.5 text-xs z-30 max-h-[calc(100dvh-3.5rem)] overflow-y-auto">
            {allNavItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`block px-3 py-2 rounded-lg ${
                  pathname === item.href
                    ? "bg-sky-500/15 text-sky-300 font-semibold"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                {item.label}
              </Link>
            ))}
            <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2">
              <button
                onClick={() => {
                  setMobileOpen(false);
                  setSecMsg(null);
                  setSecurityModalOpen(true);
                }}
                className="px-3 py-2 rounded-lg bg-slate-800 text-sky-300 font-semibold"
              >
                Đổi MK / PIN
              </button>
              <button
                onClick={handleLogout}
                className="px-3 py-2 rounded-lg bg-rose-500/10 text-rose-400 font-semibold"
              >
                Đăng Xuất
              </button>
            </div>
          </div>
        )}

        {/* Viewport */}
        <main className="flex-1 min-w-0 overflow-x-hidden p-3 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Modal Bảo Mật Admin 2FA */}
      {securityModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#0A1120] border border-sky-500/30 p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-sky-400" />
                <h3 className="text-sm font-semibold text-white">
                  Bảo Mật Tài Khoản Super Admin
                </h3>
              </div>
              <button
                onClick={() => setSecurityModalOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex gap-1.5 text-[11px]">
              {[
                { key: "PIN", label: "Đổi PIN 2FA" },
                { key: "PASSWORD", label: "Đổi Mật Khẩu" },
                { key: "SESSIONS", label: "Thu Hồi Phiên" },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => {
                    setSecurityTab(t.key as any);
                    setSecMsg(null);
                  }}
                  className={`flex-1 py-1.5 rounded-lg font-medium transition-colors ${
                    securityTab === t.key
                      ? "bg-sky-400 text-slate-950 font-bold"
                      : "bg-[#0F192D] text-slate-300 hover:text-white"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {secMsg && (
              <div
                className={`p-2.5 rounded-xl text-xs flex items-center gap-2 ${
                  secMsg.type === "ok"
                    ? "bg-emerald-500/10 border border-emerald-500/30 text-emerald-400"
                    : "bg-rose-500/10 border border-rose-500/30 text-rose-400"
                }`}
              >
                {secMsg.type === "ok" ? (
                  <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                )}
                <span>{secMsg.text}</span>
              </div>
            )}

            <form onSubmit={handleSecurityUpdate} className="space-y-3 text-xs">
              {securityTab !== "SESSIONS" && (
                <div>
                  <label className="block text-slate-300 mb-1">
                    Mật khẩu Admin hiện tại
                  </label>
                  <input
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#050912] border border-slate-700 text-white"
                  />
                </div>
              )}

              <div>
                <label className="block text-slate-300 mb-1">
                  Mã PIN 2FA hiện tại
                </label>
                <input
                  type="password"
                  required
                  value={currentPin}
                  onChange={(e) => setCurrentPin(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#050912] border border-slate-700 text-white font-mono"
                />
              </div>

              {securityTab === "PIN" && (
                <div>
                  <label className="block text-slate-300 mb-1">
                    Mã PIN 2FA mới (tối thiểu 6 ký tự)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#050912] border border-slate-700 text-white font-mono"
                  />
                </div>
              )}

              {securityTab === "PASSWORD" && (
                <div>
                  <label className="block text-slate-300 mb-1">
                    Mật khẩu Admin mới (tối thiểu 12 ký tự)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={12}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#050912] border border-slate-700 text-white"
                  />
                </div>
              )}

              {securityTab === "SESSIONS" && (
                <p className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/20 p-2.5 rounded-lg">
                  Tăng Token Version ngay lập tức và đăng xuất toàn bộ các phiên / thiết bị Admin cũ khác.
                </p>
              )}

              <button
                type="submit"
                disabled={secSaving}
                className="w-full py-2.5 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-bold transition-colors"
              >
                {secSaving ? "Đang xử lý..." : "Xác Nhận & Thu Hồi Phiên Cũ"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
