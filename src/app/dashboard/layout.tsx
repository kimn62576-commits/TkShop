"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { 
  Boxes, LayoutDashboard, Library, Wallet, ShoppingBag, ShoppingCart,
  Heart, Settings, Shield, LogOut, ChevronRight, Menu, X, Plus, Store, Gift, Home, Sparkles
} from "lucide-react";
import { SessionUser } from "@/types";
import { formatVND } from "@/lib/utils";
import DepositModal from "@/components/wallet/DepositModal";
import { useCart } from "@/components/cart/CartContext";
import FloatingShopBadge from "@/components/common/FloatingShopBadge";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { count: cartCount, openCart } = useCart();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [depositModalOpen, setDepositModalOpen] = useState(false);

  useEffect(() => {
    fetchSession();
    const handleRefresh = () => fetchSession();
    window.addEventListener("refreshUser", handleRefresh);
    return () => window.removeEventListener("refreshUser", handleRefresh);
  }, []);

  const fetchSession = async () => {
    try {
      const res = await fetch("/api/auth/me");
      const data = await res.json();
      if (!data.user) {
        router.push("/login");
        return;
      }
      setUser(data.user);
    } catch {
      router.push("/login");
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0B111E] flex items-center justify-center text-[#929BAA] text-xs font-mono">
        Đang tải bảng điều khiển tài khoản...
      </div>
    );
  }

  const isSeller =
    user?.role === "SELLER" || user?.role === "ADMIN" || user?.role === "SUPER_ADMIN";

  const navLinks = [
    { href: "/dashboard", label: "Tổng Quan", icon: LayoutDashboard },
    ...(isSeller
      ? [{ href: "/dashboard/seller", label: "Kênh Đăng Bán (Seller)", icon: Store }]
      : []),
    { href: "/dashboard/library", label: "Kho Asset Của Tôi", icon: Library },
    { href: "/dashboard/wallet", label: "Ví Tiền & Nạp QR", icon: Wallet },
    { href: "/dashboard/orders", label: "Lịch Sử Đơn Hàng", icon: ShoppingBag },
    { href: "/gacha", label: "Vòng Quay & Pack Model", icon: Sparkles },
    { href: "/dashboard/affiliate", label: "Mời Bạn (+5% Hoa Hồng)", icon: Gift },
    { href: "/dashboard/wishlist", label: "Sản Phẩm Yêu Thích", icon: Heart },
    { href: "/dashboard/settings", label: "Cài Đặt Tài Khoản", icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[#0B111E] text-[#F1F3F6] flex flex-col md:flex-row">
      
      {/* Sidebar for Desktop */}
      <aside className="hidden md:flex md:w-60 flex-col bg-[#0F172A] border-r border-[#263554] flex-shrink-0">
        
        {/* Brand */}
        <div className="h-14 flex items-center gap-2 px-4 border-b border-[#263554]">
          <Link href="/" className="flex items-center gap-2.5 group">
            <img
              src="/tkshop-logo.png"
              alt="TKSHOP.VN"
              className="h-8 w-auto object-contain transition-transform group-hover:scale-105"
            />
            <div className="flex flex-col">
              <span className="font-bold text-[11px] tracking-wider uppercase text-[#F1F3F6]">
                TKSHOP.VN
              </span>
              <span className="text-[9px] font-mono text-[#38BDF8]">
                BÀN LÀM VIỆC CREATOR
              </span>
            </div>
          </Link>
        </div>

        {/* User Quick Info */}
        <div className="p-3.5 border-b border-[#263554]">
          <div className="flex items-center gap-2.5 p-2 rounded bg-[#162036] border border-[#263554]">
            <div className="w-7 h-7 rounded bg-[#1E2B48] border border-[#263554] flex items-center justify-center text-xs font-semibold text-[#38BDF8]">
              {user?.displayName.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-[#F1F3F6] truncate">{user?.displayName}</p>
              <p className="text-[10px] text-[#626D7D] truncate font-mono">{user?.email}</p>
            </div>
          </div>

          {/* Wallet Balance Widget */}
          <div className="mt-2.5 p-2.5 rounded bg-[#0B111E] border border-[#263554] flex items-center justify-between text-xs">
            <div>
              <span className="text-[10px] text-[#626D7D] font-mono block">SỐ DƯ VÍ</span>
              <strong className="text-xs text-[#F1F3F6] font-mono">{formatVND(user?.walletBalance || 0)}</strong>
            </div>
            <button
              onClick={() => setDepositModalOpen(true)}
              className="p-1 rounded bg-[#38BDF8] hover:bg-[#0EA5E9] text-[#0B111E] transition-colors cursor-pointer"
              title="Nạp tiền vào ví"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Nav Links */}
        <nav className="flex-1 p-2.5 space-y-1">
          {navLinks.map((item) => {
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
                <Icon className={`w-3.5 h-3.5 ${isActive ? "text-[#38BDF8]" : "text-[#626D7D]"}`} />
                <span>{item.label}</span>
              </Link>
            );
          })}

          {(user?.role === "ADMIN" || user?.role === "SUPER_ADMIN") && (
            <div className="pt-2.5 border-t border-[#263554] mt-2.5">
              <Link
                href="/admin"
                className="flex items-center gap-2.5 px-3 py-2 rounded text-xs font-medium text-[#38BDF8] hover:bg-[#162036] transition-colors"
              >
                <Shield className="w-3.5 h-3.5" />
                <span>Trang Quản Trị Admin</span>
              </Link>
            </div>
          )}
        </nav>

        {/* Footer actions */}
        <div className="p-3 border-t border-[#263554] space-y-1 text-xs">
          <Link
            href="/marketplace"
            className="flex items-center justify-between px-2.5 py-1.5 text-[#929BAA] hover:text-[#F1F3F6] transition-colors"
          >
            <span>Quay lại Cửa Hàng</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 text-rose-400 hover:bg-rose-500/10 rounded transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Đăng Xuất</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        
        {/* Mobile Header */}
        <div className="md:hidden h-14 bg-[#0F172A] border-b border-[#263554] px-3 flex items-center justify-between gap-2 sticky top-0 z-30">
          <Link href="/" className="flex items-center gap-2 min-w-0">
            <img
              src="/tkshop-logo.png"
              alt="TKSHOP.VN"
              className="h-7 w-auto object-contain flex-shrink-0"
            />
            <span className="font-bold text-xs tracking-wider uppercase text-[#F1F3F6] truncate">
              TKSHOP.VN
            </span>
          </Link>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            <button
              type="button"
              onClick={() => setDepositModalOpen(true)}
              className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[11px] font-mono font-bold text-emerald-400"
            >
              <span>{formatVND(user?.walletBalance || 0)}</span>
              <Plus className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={openCart}
              aria-label="Mở giỏ hàng"
              className="relative p-1.5 rounded-lg bg-[#162036] border border-[#263554] text-[#CBD5E1]"
            >
              <ShoppingCart className="w-4 h-4" />
              {cartCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-mono font-bold flex items-center justify-center">
                  {cartCount}
                </span>
              )}
            </button>
            <button
              onClick={() => setMobileSidebarOpen(!mobileSidebarOpen)}
              aria-label="Mở menu bảng điều khiển"
              className="p-1.5 rounded-lg bg-[#162036] border border-[#263554] text-[#F1F3F6]"
            >
              {mobileSidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Sidebar Dropdown */}
        {mobileSidebarOpen && (
          <div className="md:hidden bg-[#0F172A] border-b border-[#263554] p-4 space-y-2 text-xs max-h-[calc(100dvh-3.5rem)] overflow-y-auto z-30">
            <div className="p-2.5 rounded-lg bg-[#162036] border border-[#263554] flex items-center justify-between mb-2">
              <div className="min-w-0">
                <p className="font-semibold text-white truncate">{user?.displayName}</p>
                <p className="text-[10px] font-mono text-[#929BAA] truncate">{user?.email}</p>
              </div>
              <button
                onClick={() => {
                  setMobileSidebarOpen(false);
                  setDepositModalOpen(true);
                }}
                className="px-2.5 py-1 rounded bg-[#38BDF8] text-[#0B111E] font-bold text-[11px] flex-shrink-0"
              >
                + Nạp Ví
              </button>
            </div>

            {navLinks.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileSidebarOpen(false)}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-lg font-medium ${
                    isActive
                      ? "bg-[#162036] text-[#38BDF8] border border-[#263554]"
                      : "text-[#CBD5E1] hover:bg-[#162036]/50"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}

            {(user?.role === "ADMIN" || user?.role === "SUPER_ADMIN") && (
              <Link
                href="/admin"
                onClick={() => setMobileSidebarOpen(false)}
                className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-[#38BDF8] font-semibold bg-sky-500/10 border border-sky-500/20"
              >
                <Shield className="w-4 h-4" />
                <span>Trang Quản Trị Admin</span>
              </Link>
            )}

            <div className="pt-2 border-t border-[#263554] flex items-center justify-between gap-2">
              <Link
                href="/marketplace"
                onClick={() => setMobileSidebarOpen(false)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#162036] text-[#CBD5E1]"
              >
                <Home className="w-3.5 h-3.5 text-[#38BDF8]" />
                <span>Về Cửa Hàng</span>
              </Link>
              <button
                onClick={handleLogout}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-rose-500/10 text-rose-400 font-semibold"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Đăng Xuất</span>
              </button>
            </div>
          </div>
        )}

        {/* Main Body Viewport */}
        <main className="flex-1 min-w-0 overflow-x-hidden p-3.5 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Deposit Modal */}
      <DepositModal
        isOpen={depositModalOpen}
        onClose={() => setDepositModalOpen(false)}
        onSuccess={() => {
          fetchSession();
          setDepositModalOpen(false);
        }}
      />
      <FloatingShopBadge />
    </div>
  );
}
