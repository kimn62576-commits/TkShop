"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  X,
  ShoppingCart,
  Trash2,
  Tag,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  Download,
  AlertCircle,
  RefreshCw,
  Wallet,
  KeyRound,
  Plus,
} from "lucide-react";
import { useCart } from "./CartContext";
import {
  getEffectiveProductPrice,
  isFlashSaleActive,
} from "@/lib/license";
import {
  computeAutoComboDiscount,
  DEFAULT_AUTO_COMBO_CONFIG,
  getNextAutoComboTier,
  type AutoComboConfig,
} from "@/lib/combo-shared";
import { getVipStatus } from "@/lib/vip";
import { formatVND } from "@/lib/utils";

export default function CartDrawer() {
  const { items, isOpen, closeCart, addItem, removeItem, updateLicenseType, clearCart } = useCart();

  const [user, setUser] = useState<any>(null);
  const [totalDeposited, setTotalDeposited] = useState(0);
  const [activeBundles, setActiveBundles] = useState<any[]>([]);
  const [autoComboConfig, setAutoComboConfig] = useState<AutoComboConfig>(
    DEFAULT_AUTO_COMBO_CONFIG
  );
  const [suggestedProducts, setSuggestedProducts] = useState<any[]>([]);
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountAmount: number;
  } | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [validatingCoupon, setValidatingCoupon] = useState(false);

  const [agreedAntiLeak, setAgreedAntiLeak] = useState(true);
  const [checkingOut, setCheckingOut] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [checkoutSuccess, setCheckoutSuccess] = useState<{
    orderNumber: string;
    licenses: Array<{
      productTitle: string;
      licenseKey: string;
      watermarkCode: string;
      licenseType: string;
    }>;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setCheckoutError(null);
    const loadSession = async () => {
      try {
        const [meRes, bundlesRes, prodRes] = await Promise.all([
          fetch("/api/auth/me"),
          fetch("/api/bundles", { cache: "no-store" }),
          fetch("/api/products?limit=6&isFree=false&sort=popular", { cache: "no-store" }),
        ]);
        const data = await meRes.json();
        setUser(data.user || null);
        if (bundlesRes.ok) {
          const bData = await bundlesRes.json();
          if (Array.isArray(bData.bundles)) setActiveBundles(bData.bundles);
          if (bData.autoComboConfig) setAutoComboConfig(bData.autoComboConfig);
        }
        if (prodRes.ok) {
          const pData = await prodRes.json();
          if (Array.isArray(pData.products)) setSuggestedProducts(pData.products);
        }
        if (data.user) {
          const rw = await fetch("/api/rewards");
          if (rw.ok) {
            const rwData = await rw.json();
            if (rwData?.vip) {
              setTotalDeposited(rwData.vip.totalDeposited || 0);
            }
          }
        }
      } catch {
        setUser(null);
      }
    };
    loadSession();
  }, [isOpen]);

  if (!isOpen) return null;

  const linePrices = items.map((item) => ({
    item,
    unitPrice: getEffectiveProductPrice(item, item.licenseType),
    flashActive: isFlashSaleActive(item),
  }));

  const subtotal = linePrices.reduce((sum, l) => sum + l.unitPrice, 0);
  const paidCount = linePrices.filter((l) => l.unitPrice > 0).length;
  const tierCombo = computeAutoComboDiscount(paidCount, subtotal, autoComboConfig);
  const nextComboTier = getNextAutoComboTier(paidCount, autoComboConfig);
  const maxTierMinItems =
    autoComboConfig.tiers.reduce((m, t) => Math.max(m, t.minItems), 2) || 3;
  const comboProgressPct = Math.min(100, Math.round((paidCount / maxTierMinItems) * 100));

  // Kiểm tra khớp Combo niêm yết
  const priceMap = new Map(linePrices.map((l) => [l.item.productId, l.unitPrice]));
  let matchedBundle: { title: string; discountPercent: number; discountAmount: number } | null = null;
  for (const b of activeBundles) {
    const pids: string[] = (b.products || []).map((p: any) => p.id);
    if (pids.length >= 2 && pids.every((id) => priceMap.has(id))) {
      const sum = pids.reduce((s, id) => s + (priceMap.get(id) || 0), 0);
      const amt = Math.round((sum * Math.min(80, Math.max(1, Number(b.discountPercent || 0)))) / 100);
      if (!matchedBundle || amt > matchedBundle.discountAmount) {
        matchedBundle = {
          title: b.title,
          discountPercent: b.discountPercent,
          discountAmount: amt,
        };
      }
    }
  }
  const usingBundle = Boolean(matchedBundle && matchedBundle.discountAmount > tierCombo.discountAmount);
  const comboDiscount = usingBundle ? matchedBundle!.discountAmount : tierCombo.discountAmount;
  const comboRate = usingBundle ? matchedBundle!.discountPercent : tierCombo.discountPercent;
  const effectiveComboLabel = usingBundle
    ? `${matchedBundle!.title} (-${matchedBundle!.discountPercent}%)`
    : `${tierCombo.tierLabel || "Giảm giá Combo"} (-${tierCombo.discountPercent}%)`;
  const afterCombo = Math.max(0, subtotal - comboDiscount);

  const quickAddList = suggestedProducts
    .filter(
      (p) =>
        p &&
        !p.isFree &&
        Number(p.price || 0) > 0 &&
        !items.some((it) => it.productId === p.id)
    )
    .slice(0, 3);

  const couponDiscount = appliedCoupon ? Math.min(afterCombo, appliedCoupon.discountAmount) : 0;
  const afterCoupon = Math.max(0, afterCombo - couponDiscount);

  const vip = getVipStatus(totalDeposited);
  const vipDiscount =
    vip.discountPercent > 0 && afterCoupon > 0
      ? Math.round((afterCoupon * vip.discountPercent) / 100)
      : 0;
  const finalTotal = Math.max(0, afterCoupon - vipDiscount);
  const walletBalance = user?.walletBalance || 0;
  const enoughBalance = walletBalance >= finalTotal;

  const handleApplyCoupon = async () => {
    if (!couponInput.trim()) return;
    setCouponError(null);
    setValidatingCoupon(true);
    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: couponInput.trim(), subtotal: afterCombo }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAppliedCoupon(null);
        setCouponError(data.error || "Mã giảm giá không hợp lệ");
      } else {
        setAppliedCoupon({
          code: data.code,
          discountAmount: data.discountAmount,
        });
      }
    } catch {
      setCouponError("Không kiểm tra được mã giảm giá");
    } finally {
      setValidatingCoupon(false);
    }
  };

  const handleCheckout = async () => {
    if (!user) {
      closeCart();
      window.location.href = "/login";
      return;
    }
    if (!agreedAntiLeak) {
      setCheckoutError("Vui lòng tích cam kết Không Leak / Bán lại sản phẩm.");
      return;
    }
    setCheckoutError(null);
    setCheckingOut(true);

    try {
      const res = await fetch("/api/orders/cart-checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: items.map((it) => ({
            productId: it.productId,
            licenseType: it.licenseType,
          })),
          couponCode: appliedCoupon?.code,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Không thể thanh toán giỏ hàng");
      }

      setCheckoutSuccess({
        orderNumber: data.orderNumber,
        licenses: data.licenses || [],
      });
      clearCart();
      setAppliedCoupon(null);
      setCouponInput("");
      window.dispatchEvent(new Event("refreshUser"));
    } catch (err: any) {
      setCheckoutError(err.message || "Lỗi xử lý thanh toán");
    } finally {
      setCheckingOut(false);
    }
  };

  const handleResetAndClose = () => {
    setCheckoutSuccess(null);
    closeCart();
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="absolute inset-0" onClick={handleResetAndClose} />

      <div className="relative w-full max-w-md bg-white dark:bg-[#0B111E] border-l border-slate-200 dark:border-[#1E2E4E] h-[100dvh] flex flex-col shadow-2xl z-10 pb-[env(safe-area-inset-bottom)]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-[#1E2E4E] bg-slate-50 dark:bg-[#0F172A]">
          <div className="flex items-center gap-3">
            <img src="/gifs/gift-cart.gif" alt="Cart" className="w-9 h-9 object-contain" />
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <span>Giỏ Hàng Combo</span>
                <span className="px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-400 text-[10px] font-mono">
                  {items.length} món
                </span>
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {autoComboConfig.enabled && autoComboConfig.tiers.length > 0
                  ? autoComboConfig.tiers
                      .map((t) => `${t.minItems}+ món -${t.discountPercent}%`)
                      .join(" · ")
                  : "Thanh toán nhanh kèm License Key"}
              </p>
            </div>
          </div>

          <button
            onClick={handleResetAndClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-[#1E2B48] transition-colors"
            aria-label="Đóng giỏ hàng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Combo Progress Bar */}
        {!checkoutSuccess && items.length > 0 && autoComboConfig.enabled && (
          <div className="px-5 py-2.5 bg-gradient-to-r from-sky-500/10 via-indigo-500/10 to-amber-500/10 border-b border-slate-200 dark:border-[#1E2E4E] text-[11px] space-y-1.5">
            <div className="flex items-center justify-between font-bold gap-2">
              <span className="text-sky-700 dark:text-sky-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span>
                  {!nextComboTier && comboRate > 0
                    ? `Đã mở khóa mức giảm tối đa -${comboRate}% Combo!`
                    : nextComboTier && comboRate > 0
                      ? `Đang giảm -${comboRate}%! Thêm ${nextComboTier.minItems - paidCount} món nữa để lên -${nextComboTier.discountPercent}%`
                      : nextComboTier
                        ? `Thêm ${Math.max(1, nextComboTier.minItems - paidCount)} sản phẩm có phí nữa để giảm ngay -${nextComboTier.discountPercent}%!`
                        : "Đã sẵn sàng thanh toán"}
                </span>
              </span>
              <span className="font-mono text-amber-600 dark:text-amber-400 shrink-0">
                {comboRate > 0 ? `-${comboRate}%` : `${paidCount}/${nextComboTier?.minItems || 2}`}
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-sky-500 via-indigo-500 to-amber-400 transition-all duration-300"
                style={{ width: `${comboProgressPct}%` }}
              />
            </div>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {checkoutSuccess ? (
            <div className="py-6 text-center space-y-4">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center">
                <img src="/gifs/shield-lock.gif" alt="Verified" className="w-12 h-12 object-contain" />
              </div>
              <div>
                <h4 className="text-base font-black text-slate-900 dark:text-white">
                  Thanh Toán & Cấp License Thành Công!
                </h4>
                <p className="text-xs font-mono text-sky-600 dark:text-sky-400 mt-1">
                  Đơn hàng: {checkoutSuccess.orderNumber}
                </p>
              </div>

              {checkoutSuccess.licenses.length > 0 && (
                <div className="text-left space-y-2 bg-slate-50 dark:bg-[#162036] border border-slate-200 dark:border-[#263554] rounded-xl p-3.5">
                  <div className="text-[10px] font-mono uppercase text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>License Key Chống Leak Đã Cấp</span>
                  </div>
                  {checkoutSuccess.licenses.map((lic, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-lg bg-white dark:bg-[#0B111E] border border-slate-200 dark:border-[#263554] text-[11px] space-y-1"
                    >
                      <div className="font-bold text-slate-900 dark:text-white truncate">
                        {lic.productTitle}
                      </div>
                      <div className="font-mono text-sky-600 dark:text-sky-400 break-all">
                        Key: <strong>{lic.licenseKey}</strong>
                      </div>
                      <div className="font-mono text-[10px] text-slate-500">
                        Gói: {lic.licenseType} · Watermark: {lic.watermarkCode}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <Link
                href="/dashboard/library"
                onClick={handleResetAndClose}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg"
              >
                <Download className="w-4 h-4" />
                <span>Mở Thư Viện Tải File & Quản Lý License</span>
              </Link>
            </div>
          ) : items.length === 0 ? (
            <div className="py-14 text-center space-y-3">
              <img
                src="/gifs/cyber-mascot.gif"
                alt="Empty Cart Mascot"
                className="w-20 h-20 mx-auto object-contain"
              />
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                Giỏ hàng đang trống trơn nè!
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
                {autoComboConfig.enabled && autoComboConfig.tiers.length > 0
                  ? `Thêm từ ${autoComboConfig.tiers[0].minItems} model trở lên vào giỏ để tự động được giảm thêm tới ${Math.max(...autoComboConfig.tiers.map((t) => t.discountPercent))}% tổng đơn hàng.`
                  : "Chọn ngay tài nguyên Roblox Studio chất lượng cao để thanh toán nhanh kèm License Key."}
              </p>
              <Link
                href="/marketplace"
                onClick={closeCart}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-white font-bold text-xs transition-colors"
              >
                <ShoppingCart className="w-3.5 h-3.5" />
                <span>Khám Phá Cửa Hàng</span>
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {linePrices.map(({ item, unitPrice, flashActive }) => (
                <div
                  key={item.productId}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-[#162036] border border-slate-200 dark:border-[#263554] space-y-2.5"
                >
                  <div className="flex gap-3">
                    <img
                      src={
                        item.thumbnail ||
                        "https://images.unsplash.com/photo-1542751371-adc38448a05e?w=200"
                      }
                      alt={item.title}
                      className="w-16 h-12 rounded-lg object-cover border border-slate-200 dark:border-[#263554] flex-shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <Link
                        href={`/product/${item.slug}`}
                        onClick={closeCart}
                        className="text-xs font-bold text-slate-900 dark:text-white hover:text-sky-500 line-clamp-1"
                      >
                        {item.title}
                      </Link>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-xs font-mono font-black text-sky-600 dark:text-sky-400">
                          {unitPrice === 0 ? "Miễn phí" : formatVND(unitPrice)}
                        </span>
                        {flashActive && (
                          <span className="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-500 text-[9px] font-bold">
                            FLASH SALE
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={() => removeItem(item.productId)}
                      className="text-slate-400 hover:text-rose-500 p-1 self-start"
                      title="Xóa khỏi giỏ"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {!item.isFree && item.price > 0 && (
                    <div className="grid grid-cols-2 gap-1.5 text-[10px] font-mono">
                      <button
                        type="button"
                        onClick={() => updateLicenseType(item.productId, "STANDARD")}
                        className={`py-1 px-2 rounded-lg border font-bold transition-colors ${
                          item.licenseType === "STANDARD"
                            ? "border-sky-500 bg-sky-500/15 text-sky-600 dark:text-sky-300"
                            : "border-slate-200 dark:border-[#263554] text-slate-500 dark:text-slate-400"
                        }`}
                      >
                        Tiêu Chuẩn (1 Place)
                      </button>
                      <button
                        type="button"
                        onClick={() => updateLicenseType(item.productId, "EXTENDED")}
                        className={`py-1 px-2 rounded-lg border font-bold transition-colors ${
                          item.licenseType === "EXTENDED"
                            ? "border-amber-500 bg-amber-500/15 text-amber-600 dark:text-amber-300"
                            : "border-slate-200 dark:border-[#263554] text-slate-500 dark:text-slate-400"
                        }`}
                      >
                        Studio (5 Places)
                      </button>
                    </div>
                  )}
                </div>
              ))}

              {autoComboConfig.enabled && nextComboTier && quickAddList.length > 0 && (
                <div className="pt-2 border-t border-slate-200 dark:border-[#1E2E4E] space-y-2">
                  <p className="text-[11px] font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                    <span>Gợi ý thêm nhanh để đạt giảm -{nextComboTier.discountPercent}%:</span>
                  </p>
                  <div className="space-y-1.5">
                    {quickAddList.map((qp) => {
                      const qpThumb =
                        qp.images?.[0]?.imageUrl ||
                        qp.thumbnail ||
                        "https://images.unsplash.com/photo-1542751371-adc38448a05e?w=200";
                      const qpPrice = getEffectiveProductPrice(qp, "STANDARD");
                      return (
                        <div
                          key={qp.id}
                          className="p-2 rounded-xl bg-slate-50 dark:bg-[#131C31] border border-slate-200 dark:border-[#263554] flex items-center gap-2.5"
                        >
                          <img
                            src={qpThumb}
                            alt={qp.title}
                            className="w-10 h-8 rounded object-cover shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <p className="text-[11px] font-bold text-slate-900 dark:text-white truncate">
                              {qp.title}
                            </p>
                            <p className="text-[10px] font-mono text-sky-600 dark:text-sky-400">
                              {formatVND(qpPrice)}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              addItem({
                                productId: qp.id,
                                slug: qp.slug,
                                title: qp.title,
                                price: qp.price,
                                extendedPrice: qp.extendedPrice,
                                flashSalePrice: qp.flashSalePrice,
                                flashSaleEndsAt: qp.flashSaleEndsAt || null,
                                isFree: qp.isFree,
                                fileFormat: qp.fileFormat,
                                thumbnail: qpThumb,
                              })
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500 hover:text-white text-sky-600 dark:text-sky-300 border border-sky-500/30 text-[10px] font-black inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                          >
                            <Plus className="w-3 h-3" />
                            <span>Thêm</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Checkout Summary */}
        {!checkoutSuccess && items.length > 0 && (
          <div className="border-t border-slate-200 dark:border-[#1E2E4E] bg-slate-50 dark:bg-[#0F172A] p-5 space-y-3">
            {/* Coupon Input */}
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Tag className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Mã giảm giá (nếu có)..."
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 bg-white dark:bg-[#0B111E] border border-slate-200 dark:border-[#263554] rounded-xl text-xs text-slate-900 dark:text-white uppercase font-mono focus:outline-none focus:border-sky-500"
                />
              </div>
              <button
                type="button"
                disabled={validatingCoupon}
                onClick={handleApplyCoupon}
                className="px-3.5 py-2 rounded-xl bg-slate-800 dark:bg-[#1E2B48] hover:bg-slate-700 text-white text-xs font-bold"
              >
                {validatingCoupon ? "..." : "Áp dụng"}
              </button>
            </div>
            {couponError && <p className="text-[11px] text-rose-500">{couponError}</p>}
            {appliedCoupon && (
              <p className="text-[11px] text-emerald-500 font-medium flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Đã áp dụng mã {appliedCoupon.code} (-{formatVND(couponDiscount)})
              </p>
            )}

            {/* Breakdown */}
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-500 dark:text-slate-400">
                <span>Tạm tính ({items.length} sản phẩm)</span>
                <span className="font-mono">{formatVND(subtotal)}</span>
              </div>
              {comboDiscount > 0 && (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-semibold">
                  <span className="truncate pr-2">{effectiveComboLabel}</span>
                  <span className="font-mono flex-shrink-0">-{formatVND(comboDiscount)}</span>
                </div>
              )}
              {couponDiscount > 0 && (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-semibold">
                  <span>Coupon ({appliedCoupon?.code})</span>
                  <span className="font-mono">-{formatVND(couponDiscount)}</span>
                </div>
              )}
              {vipDiscount > 0 && (
                <div className="flex justify-between text-amber-600 dark:text-amber-400 font-semibold">
                  <span>Ưu đãi {vip.label} (-{vip.discountPercent}%)</span>
                  <span className="font-mono">-{formatVND(vipDiscount)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-black text-slate-900 dark:text-white pt-1.5 border-t border-slate-200 dark:border-[#263554]">
                <span>Tổng thanh toán</span>
                <span className="font-mono text-sky-600 dark:text-sky-400">{formatVND(finalTotal)}</span>
              </div>
              {user && (
                <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                  <span>Số dư ví hiện tại:</span>
                  <span className={enoughBalance ? "text-emerald-500 font-bold" : "text-rose-500 font-bold"}>
                    {formatVND(walletBalance)}
                  </span>
                </div>
              )}
            </div>

            <label className="flex items-start gap-2 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={agreedAntiLeak}
                onChange={(e) => setAgreedAntiLeak(e.target.checked)}
                className="mt-0.5 rounded"
              />
              <span>
                Tôi cam kết không leak/bán lại file. Mỗi sản phẩm được cấp{" "}
                <strong className="text-emerald-500">License Key & Watermark</strong> riêng.
              </span>
            </label>

            {checkoutError && (
              <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-[11px] text-rose-500 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{checkoutError}</span>
              </div>
            )}

            {user && !enoughBalance ? (
              <button
                type="button"
                onClick={() => {
                  closeCart();
                  window.dispatchEvent(new Event("openDepositModal"));
                }}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black text-xs flex items-center justify-center gap-2 shadow-lg cursor-pointer"
              >
                <Wallet className="w-4 h-4" />
                <span>Nạp Thêm Tiền Vào Ví (+20% Khuyến Mãi)</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={checkingOut}
                onClick={handleCheckout}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 hover:from-sky-400 hover:to-blue-500 text-white font-black text-xs flex items-center justify-center gap-2 shadow-lg cursor-pointer disabled:opacity-60"
              >
                {checkingOut ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Đang xử lý & cấp License...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>
                      {user ? `Thanh Toán Ngay (${formatVND(finalTotal)})` : "Đăng Nhập Để Thanh Toán"}
                    </span>
                  </>
                )}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
