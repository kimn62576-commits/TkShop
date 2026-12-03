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
} from "lucide-react";

interface AdminAuthState {
  unlocked: boolean;
  hasAdminPin: boolean;
  email: string;
  role: string;
  displayName: string;
  tokenVersion: number;
  rateLimit?: {
    allowed: boolean;
    remaining: number;
    retryAfterSeconds: number;
    reason?: string;
  };
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [authState, setAuthState] = useState<AdminAuthState | null>(null);
  const [loading, setLoading] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);

  // 2FA Vault Gate state
  const [pinInput, setPinInput] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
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

  const checkAdminAuth = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/auth", { cache: "no-store" });
      if (res.status === 401 || res.status === 403) {
        router.push("/login");
        return;
      }
      const data = await res.json();
      setAuthState(data);
    } catch {
      router.push("/login");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    checkAdminAuth();
  }, [checkAdminAuth]);

  // Lắng nghe sự kiện khóa Vault nếu API trả về 423
  useEffect(() => {
    const onVaultLocked = () => {
      checkAdminAuth();
    };
    window.addEventListener("adminVaultLocked", onVaultLocked);
    return () => window.removeEventListener("adminVaultLocked", onVaultLocked);
  }, [checkAdminAuth]);

  const handleUnlockVault = async (e: React.FormEvent) => {
    e.preventDefault();
    setGateError(null);
    if (!pinInput.trim()) {
      setGateError("Vui lòng nhập Mã PIN Bảo Mật 2FA.");
      return;
    }

    setUnlocking(true);
    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: pinInput.trim() }),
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
      <div className="min-h-screen bg-[#0B111E] flex items-center justify-center text-xs font-mono text-[#929BAA]">
        Đang xác thực quyền hạn & lớp bảo mật Vault 2FA...
      </div>
    );
  }

  // MÀN HÌNH KHÓA BẢO MẬT ADMIN VAULT 2FA (Lớp 2 bắt buộc)
  if (!authState.unlocked) {
    const rateBlocked = authState.rateLimit && !authState.rateLimit.allowed;
    return (
      <div className="min-h-screen bg-[#0B111E] text-[#F1F3F6] flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-xl bg-[#0F172A] border border-[#263554] shadow-2xl p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-[#263554] pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-[#162036] border border-[#38BDF8]/30 flex items-center justify-center text-[#38BDF8]">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-sm font-bold tracking-wide uppercase text-[#F1F3F6]">
                  ADMIN VAULT 2FA
                </h1>
                <p className="text-[11px] font-mono text-[#929BAA]">
                  Xác thực lớp 2 để vào Bảng Quản Trị
                </p>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/30 text-[10px] font-mono text-emerald-400">
              {authState.role}
            </span>
          </div>

          <div className="p-3 rounded-lg bg-[#162036] border border-[#263554] text-xs space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[#929BAA]">Tài khoản phiên hiện tại:</span>
              <span className="font-mono text-[#F1F3F6] font-medium">
                {authState.email}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#929BAA]">Token Version:</span>
              <span className="font-mono text-[#38BDF8]">
                v{authState.tokenVersion} · Rate-Limit Active
              </span>
            </div>
          </div>

          {!authState.hasAdminPin ? (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>
                Tài khoản Admin này chưa được kích hoạt Mã PIN Bảo Mật 2FA trong cơ sở dữ liệu. Vui lòng đăng nhập bằng tài khoản Super Admin gốc.
              </span>
            </div>
          ) : (
            <form onSubmit={handleUnlockVault} className="space-y-4">
              {gateError && (
                <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  <span>{gateError}</span>
                </div>
              )}

              {rateBlocked && (
                <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300">
                  {authState.rateLimit?.reason}
                </div>
              )}

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-[#CBD5E1] flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-[#38BDF8]" />
                    <span>Mã PIN Bảo Mật Admin (Vault PIN)</span>
                  </label>
                  {authState.rateLimit && authState.rateLimit.allowed && (
                    <span className="text-[10px] font-mono text-[#929BAA]">
                      Còn {authState.rateLimit.remaining}/5 lần thử
                    </span>
                  )}
                </div>
                <div className="relative">
                  <input
                    type={showPin ? "text" : "password"}
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value)}
                    placeholder="Nhập mã PIN bảo mật 2FA..."
                    autoFocus
                    disabled={Boolean(rateBlocked) || unlocking}
                    className="w-full px-3.5 py-2.5 pr-10 rounded-lg bg-[#162036] border border-[#263554] text-sm font-mono text-[#F1F3F6] focus:outline-none focus:border-[#38BDF8]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin(!showPin)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#929BAA] hover:text-white"
                  >
                    {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-[11px] text-[#626D7D]">
                  Cookie mở khóa chỉ tồn tại 4 giờ (`HttpOnly`, `SameSite=Strict`) và bị khóa ngay nếu thử sai 5 lần.
                </p>
              </div>

              <button
                type="submit"
                disabled={Boolean(rateBlocked) || unlocking}
                className="w-full py-2.5 rounded-lg bg-[#38BDF8] hover:bg-[#0EA5E9] disabled:opacity-50 text-[#0B111E] font-semibold text-xs uppercase tracking-wider transition-colors flex items-center justify-center gap-2"
              >
                {unlocking ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <ShieldCheck className="w-4 h-4" />
                )}
                <span>{unlocking ? "Đang xác thực..." : "Mở Khóa Bảng Quản Trị"}</span>
              </button>
            </form>
          )}

          <div className="flex items-center justify-between pt-2 border-t border-[#263554] text-xs">
            <Link href="/" className="text-[#929BAA] hover:text-white">
              ← Quay về Trang chủ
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

  const adminNav = [
    { href: "/admin", label: "Tổng Quan & Online", icon: LayoutDashboard },
    { href: "/admin/logs", label: "Nhật Ký & Toàn Bộ GD", icon: History },
    { href: "/admin/products", label: "Quản Lý & Duyệt SP", icon: Package },
    { href: "/admin/sellers", label: "Quản Lý & Cấp Seller", icon: Store },
    { href: "/admin/categories", label: "Danh Mục Tài Nguyên", icon: FolderTree },
    { href: "/admin/orders", label: "Đơn Hàng & Hoàn Tiền", icon: ShoppingBag },
    { href: "/admin/users", label: "Người Dùng & Phân Quyền", icon: Users },
    { href: "/admin/cards", label: "Gạch Thẻ Cào Tự Động", icon: CreditCard },
    { href: "/admin/deposits", label: "Giao Dịch Nạp VietQR", icon: QrCode },
    { href: "/admin/wallet", label: "Điều Chỉnh Số Dư Ví", icon: Wallet },
    { href: "/admin/coupons", label: "Mã Giảm Giá", icon: Tag },
    { href: "/admin/tickets", label: "Hỗ Trợ Khách Hàng", icon: MessageSquare },
    { href: "/admin/settings", label: "Cấu Hình Hệ Thống", icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[#0B111E] text-[#F1F3F6] flex flex-col md:flex-row">
      {/* Admin Sidebar */}
      <aside className="hidden md:flex md:w-64 flex-col bg-[#0F172A] border-r border-[#263554] flex-shrink-0">
        {/* Brand */}
        <div className="h-14 flex items-center gap-2 px-4 border-b border-[#263554]">
          <Link href="/" className="flex items-center gap-2.5 group">
            <img
              src="/tkshop-logo.png"
              alt="TKSHOP.VN"
              className="h-8 w-auto object-contain transition-transform group-hover:scale-105"
            />
            <div>
              <span className="font-bold text-[11px] tracking-wider uppercase text-[#F1F3F6] block">
                TKSHOP.VN
              </span>
              <span className="text-[9px] text-emerald-400 font-mono flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" />
                VAULT 2FA UNLOCKED
              </span>
            </div>
          </Link>
        </div>

        {/* Security Status Card */}
        <div className="mx-2.5 mt-2.5 p-2.5 rounded-lg bg-[#162036] border border-[#263554] text-[11px] space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[#38BDF8] font-semibold">
              {authState.role}
            </span>
            <span className="font-mono text-[10px] text-[#626D7D]">
              Token v{authState.tokenVersion}
            </span>
          </div>
          <p className="text-[#CBD5E1] truncate font-mono text-[10px]">
            {authState.email}
          </p>
          <div className="flex items-center gap-1.5 pt-1">
            <button
              onClick={() => {
                setSecMsg(null);
                setSecurityModalOpen(true);
              }}
              className="flex-1 py-1 px-2 rounded bg-[#1E2B48] hover:bg-[#263554] text-[10px] text-[#38BDF8] font-medium transition-colors"
            >
              Đổi MK / PIN
            </button>
            <button
              onClick={handleLockVault}
              title="Khóa nhanh Admin Vault 2FA"
              className="py-1 px-2 rounded bg-amber-500/10 hover:bg-amber-500/20 text-[10px] text-amber-400 font-medium transition-colors flex items-center gap-1"
            >
              <Lock className="w-3 h-3" />
              <span>Khóa</span>
            </button>
          </div>
        </div>

        {/* Navigation Items */}
        <nav className="flex-1 p-2.5 space-y-0.5 overflow-y-auto">
          {adminNav.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2.5 px-3 py-2 rounded text-xs font-medium transition-colors ${
                  isActive
                    ? "bg-[#162036] text-[#F1F3F6] border border-[#263554]"
                    : "text-[#929BAA] hover:bg-[#162036]/50 hover:text-white"
                }`}
              >
                <Icon
                  className={`w-3.5 h-3.5 ${
                    isActive ? "text-[#38BDF8]" : "text-[#626D7D]"
                  }`}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Footer Link */}
        <div className="p-3 border-t border-[#263554] space-y-1 text-xs">
          <Link
            href="/marketplace"
            className="flex items-center justify-between px-2.5 py-1.5 text-[#929BAA] hover:text-[#F1F3F6] transition-colors"
          >
            <span>Về Cửa Hàng</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 text-rose-400 hover:bg-rose-500/10 rounded transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Đăng Xuất</span>
          </button>
        </div>
      </aside>

      {/* Main Admin Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Header */}
        <div className="md:hidden h-14 bg-[#0F172A] border-b border-[#263554] px-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span className="font-semibold text-xs tracking-wider uppercase text-[#F1F3F6]">
              Admin Vault 2FA
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleLockVault}
              className="p-1.5 rounded bg-amber-500/10 text-amber-400 text-[10px] font-mono"
            >
              Khóa
            </button>
            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className="p-1.5 rounded text-[#929BAA] hover:text-white"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Dropdown */}
        {mobileOpen && (
          <div className="md:hidden bg-[#0F172A] border-b border-[#263554] p-4 space-y-1 text-xs">
            {adminNav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="block py-1.5 text-[#929BAA] hover:text-white"
              >
                {item.label}
              </Link>
            ))}
          </div>
        )}

        {/* Page Content Viewport */}
        <main className="flex-1 p-5 sm:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Modal Quản Lý Bảo Mật Admin 2FA */}
      {securityModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-[#0F172A] border border-[#263554] p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#263554] pb-3">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-[#38BDF8]" />
                <h3 className="text-sm font-semibold text-[#F1F3F6]">
                  Bảo Mật Tài Khoản Admin Cấp Cao
                </h3>
              </div>
              <button
                onClick={() => setSecurityModalOpen(false)}
                className="text-[#929BAA] hover:text-white"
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
                  className={`flex-1 py-1.5 rounded font-medium transition-colors ${
                    securityTab === t.key
                      ? "bg-[#38BDF8] text-[#0B111E]"
                      : "bg-[#162036] text-[#929BAA] hover:text-white"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {secMsg && (
              <div
                className={`p-2.5 rounded text-xs flex items-center gap-2 ${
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
                  <label className="block text-[#929BAA] mb-1">
                    Mật khẩu Admin hiện tại
                  </label>
                  <input
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full px-3 py-2 rounded bg-[#162036] border border-[#263554] text-[#F1F3F6]"
                  />
                </div>
              )}

              <div>
                <label className="block text-[#929BAA] mb-1">
                  Mã PIN 2FA hiện tại
                </label>
                <input
                  type="password"
                  required
                  value={currentPin}
                  onChange={(e) => setCurrentPin(e.target.value)}
                  className="w-full px-3 py-2 rounded bg-[#162036] border border-[#263554] text-[#F1F3F6] font-mono"
                />
              </div>

              {securityTab === "PIN" && (
                <div>
                  <label className="block text-[#929BAA] mb-1">
                    Mã PIN 2FA mới (tối thiểu 6 ký tự)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value)}
                    className="w-full px-3 py-2 rounded bg-[#162036] border border-[#263554] text-[#F1F3F6] font-mono"
                  />
                </div>
              )}

              {securityTab === "PASSWORD" && (
                <div>
                  <label className="block text-[#929BAA] mb-1">
                    Mật khẩu Admin mới (tối thiểu 12 ký tự)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={12}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full px-3 py-2 rounded bg-[#162036] border border-[#263554] text-[#F1F3F6]"
                  />
                </div>
              )}

              {securityTab === "SESSIONS" && (
                <p className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/20 p-2.5 rounded">
                  Thao tác này sẽ tăng Token Version ngay lập tức và đăng xuất toàn bộ các thiết bị / cookie cũ khác của tài khoản Admin này.
                </p>
              )}

              <button
                type="submit"
                disabled={secSaving}
                className="w-full py-2 rounded bg-[#38BDF8] hover:bg-[#0EA5E9] text-[#0B111E] font-semibold transition-colors"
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
