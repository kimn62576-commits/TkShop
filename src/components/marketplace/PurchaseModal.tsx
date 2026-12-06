"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  X,
  ShoppingBag,
  ShieldCheck,
  ShieldAlert,
  Tag,
  AlertCircle,
  RefreshCw,
  Wallet,
  Download,
  KeyRound,
  QrCode,
  Copy,
  Check,
} from "lucide-react";
import { formatVND } from "@/lib/utils";
import { getEffectiveProductPrice, LicenseTier } from "@/lib/license";

interface PurchaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  product: {
    id: string;
    title: string;
    price: number;
    extendedPrice?: number | null;
    flashSalePrice?: number | null;
    flashSaleEndsAt?: string | Date | null;
    isFree?: boolean;
    fileFormat?: string;
    thumbnail?: string;
  };
  licenseType?: LicenseTier;
  userBalance?: number;
  vip?: {
    tier: string;
    label: string;
    discountPercent: number;
  } | null;
  onOpenDeposit: () => void;
  onSuccess: () => void;
}

export default function PurchaseModal({
  isOpen,
  onClose,
  product,
  licenseType = "STANDARD",
  userBalance = 0,
  vip = null,
  onOpenDeposit,
  onSuccess,
}: PurchaseModalProps) {
  const effectivePrice = getEffectiveProductPrice(product, licenseType);

  const [paymentTab, setPaymentTab] = useState<"WALLET" | "DIRECT_QR">("WALLET");
  const [couponCode, setCouponCode] = useState("");
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [couponApplied, setCouponApplied] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [checkingCoupon, setCheckingCoupon] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successOrder, setSuccessOrder] = useState<string | null>(null);
  const [issuedLicense, setIssuedLicense] = useState<{
    licenseKey: string;
    watermarkCode: string;
  } | null>(null);
  const [agreedToAntiLeak, setAgreedToAntiLeak] = useState(false);

  // Direct VietQR state
  const [qrData, setQrData] = useState<any | null>(null);
  const [creatingQr, setCreatingQr] = useState(false);
  const [checkingQrNow, setCheckingQrNow] = useState(false);
  const [qrNotice, setQrNotice] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [liveBalance, setLiveBalance] = useState<number>(userBalance);

  const afterCoupon = Math.max(0, effectivePrice - couponDiscount);
  const vipDiscount =
    vip && vip.discountPercent > 0 && afterCoupon > 0
      ? Math.round((afterCoupon * vip.discountPercent) / 100)
      : 0;
  const finalPrice = Math.max(0, afterCoupon - vipDiscount);
  const effectiveBalance = liveBalance;
  const isBalanceEnough = effectiveBalance >= finalPrice;

  // Đồng bộ số dư ví thực tế & reset QR khi mở modal
  useEffect(() => {
    if (!isOpen) {
      setQrData(null);
      setQrNotice(null);
      setError(null);
      return;
    }
    setLiveBalance(userBalance);
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (typeof d?.user?.walletBalance === "number") {
          setLiveBalance(d.user.walletBalance);
        }
      })
      .catch(() => null);
  }, [isOpen, userBalance]);

  useEffect(() => {
    setQrData(null);
    setQrNotice(null);
  }, [product.id, licenseType, couponDiscount]);

  const checkDirectQrStatus = useCallback(
    async (manual = false) => {
      if (!qrData?.transactionCode || successOrder) return;
      if (manual) setCheckingQrNow(true);
      try {
        const res = await fetch(
          `/api/orders/qr-checkout?code=${encodeURIComponent(qrData.transactionCode)}`,
          { cache: "no-store" }
        );
        const data = await res.json();
        const t = new Date().toLocaleTimeString("vi-VN", { hour12: false });
        if (data.completed && data.orderNumber) {
          setSuccessOrder(data.orderNumber);
          if (data.license) {
            setIssuedLicense(data.license);
          }
          setQrData(null);
          window.dispatchEvent(new Event("refreshUser"));
          onSuccess();
        } else if (data.status === "EXPIRED") {
          setQrData(null);
          setError("Mã QR đã hết hạn (15 phút). Vui lòng tạo lại mã mới.");
        } else if (manual) {
          setQrNotice(`Đã kiểm tra SePay lúc ${t} — chưa ghi nhận tiền vào.`);
        }
      } catch {
        if (manual) {
          setQrNotice("Không kiểm tra được lúc này, hệ thống sẽ tự thử lại sau vài giây.");
        }
      } finally {
        if (manual) setCheckingQrNow(false);
      }
    },
    [qrData, successOrder, onSuccess]
  );

  useEffect(() => {
    if (!isOpen || paymentTab !== "DIRECT_QR" || !qrData?.transactionCode || successOrder) {
      return;
    }
    const timer = setInterval(() => {
      checkDirectQrStatus(false);
    }, 2500);
    return () => clearInterval(timer);
  }, [isOpen, paymentTab, qrData, successOrder, checkDirectQrStatus]);

  if (!isOpen) return null;

  const copyVal = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleApplyCoupon = async () => {
    if (!couponCode.trim()) return;
    setCouponError(null);
    setCheckingCoupon(true);

    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: couponCode.trim().toUpperCase(),
          subtotal: effectivePrice,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCouponError(data.error || "Mã giảm giá không hợp lệ hoặc đã hết lượt sử dụng.");
      } else {
        setCouponDiscount(data.discountAmount || 0);
        setCouponApplied(true);
      }
    } catch {
      setCouponError("Không kiểm tra được mã giảm giá");
    } finally {
      setCheckingCoupon(false);
    }
  };

  const handleConfirmPurchase = async () => {
    if (!agreedToAntiLeak) {
      setError("Vui lòng tích xác nhận cam kết Không Leak/Bán Lại tài nguyên trước khi thanh toán.");
      return;
    }
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/orders/purchase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          licenseType,
          couponCode: couponApplied ? couponCode.trim().toUpperCase() : undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Lỗi xử lý đơn hàng");
      }

      setSuccessOrder(data.orderNumber);
      if (Array.isArray(data.licenses) && data.licenses[0]) {
        setIssuedLicense({
          licenseKey: data.licenses[0].licenseKey,
          watermarkCode: data.licenses[0].watermarkCode,
        });
      }
      window.dispatchEvent(new Event("refreshUser"));
      onSuccess();
    } catch (err: any) {
      setError(err.message || "Giao dịch không thành công.");
    } finally {
      setLoading(false);
    }
  };

  const handleCreateDirectQr = async () => {
    if (!agreedToAntiLeak) {
      setError("Vui lòng tích xác nhận cam kết Không Leak/Bán Lại tài nguyên trước khi tạo mã QR.");
      return;
    }
    setError(null);
    setQrNotice(null);
    setCreatingQr(true);

    try {
      const res = await fetch("/api/orders/qr-checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          licenseType,
          couponCode: couponApplied ? couponCode.trim().toUpperCase() : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Không tạo được mã QR thanh toán");
      }

      if (data.freePurchase) {
        setSuccessOrder(data.orderNumber);
        if (Array.isArray(data.licenses) && data.licenses[0]) {
          setIssuedLicense({
            licenseKey: data.licenses[0].licenseKey,
            watermarkCode: data.licenses[0].watermarkCode,
          });
        }
        window.dispatchEvent(new Event("refreshUser"));
        onSuccess();
        return;
      }

      setQrData(data.qr);
    } catch (err: any) {
      setError(err.message || "Lỗi tạo mã QR thanh toán.");
    } finally {
      setCreatingQr(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-md bg-white dark:bg-[#0D1528] border border-slate-200 dark:border-[#263554] rounded-xl shadow-dropdown overflow-hidden my-auto max-h-[92dvh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-[#263554] bg-slate-100 dark:bg-[#090E1A] flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded bg-blue-50 dark:bg-sky-500/15 border border-slate-200 dark:border-sky-500/30 flex items-center justify-center text-blue-600 dark:text-sky-400">
              <ShoppingBag className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Thanh Toán Đơn Hàng</h3>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">Chọn Số Dư Ví hoặc Quét Mã QR Đúng Giá</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Nội dung Modal */}
        <div className="p-5 overflow-y-auto">
          {successOrder ? (
            <div className="text-center py-4 space-y-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
                <img src="/gifs/shield-lock.gif" alt="Verified" className="w-10 h-10 object-contain" />
              </div>
              <div>
                <h4 className="text-base font-semibold text-slate-900 dark:text-white">Thanh Toán Thành Công!</h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 font-mono">
                  Mã đơn hàng: <strong className="text-blue-600 dark:text-sky-400">{successOrder}</strong>
                </p>
                {issuedLicense && (
                  <div className="mt-2 p-2.5 rounded-lg bg-slate-50 dark:bg-[#090E1A] border border-emerald-500/30 text-left font-mono text-[11px] space-y-1">
                    <div className="text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>License Key ({licenseType}):</span>
                    </div>
                    <div className="text-slate-900 dark:text-white font-bold break-all">{issuedLicense.licenseKey}</div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">Watermark ID: {issuedLicense.watermarkCode}</div>
                  </div>
                )}
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-2">
                  Giấy phép bản quyền đã được kích hoạt và lưu vào thư viện của bạn.
                </p>
              </div>

              <div className="flex flex-col gap-2 pt-2">
                <Link
                  href="/dashboard/library"
                  onClick={onClose}
                  className="w-full py-2.5 bg-[#38BDF8] hover:bg-[#0EA5E9] text-[#0B111E] text-xs font-semibold rounded-lg flex items-center justify-center gap-2 transition-colors"
                >
                  <Download className="w-4 h-4" />
                  <span>Đến Thư Viện Để Tải File Ngay</span>
                </Link>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full py-1.5 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {error && (
                <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Thông Tin Sản Phẩm */}
              <div className="flex items-center gap-3 p-3 rounded-lg bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-[#263554]">
                <img
                  src={product.thumbnail || "https://images.unsplash.com/photo-1542751371-adc38448a05e?w=100"}
                  alt={product.title}
                  className="w-11 h-11 rounded object-cover border border-slate-200 dark:border-[#263554] flex-shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <h4 className="text-xs font-medium text-slate-900 dark:text-white truncate">{product.title}</h4>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 font-mono">
                    Gói: {licenseType === "EXTENDED" ? "Studio (5 Places)" : "Tiêu Chuẩn (1 Place)"} ·{" "}
                    {product.fileFormat || ".rbxm"}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-xs font-bold text-slate-900 dark:text-white font-mono">
                    {finalPrice === 0 ? "Miễn phí" : formatVND(finalPrice)}
                  </span>
                </div>
              </div>

              {/* Ô Nhập Mã Giảm Giá */}
              {!qrData && (
                <div>
                  <label className="block text-[11px] font-mono text-slate-600 dark:text-slate-400 mb-1.5 uppercase">
                    Mã Giảm Giá (Nếu Có)
                  </label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Tag className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Ví dụ: WELCOME10 hoặc ROBLOXDEV"
                        value={couponCode}
                        onChange={(e) => setCouponCode(e.target.value)}
                        disabled={couponApplied}
                        className="w-full pl-8 pr-3 py-1.5 bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-[#263554] rounded text-xs font-mono uppercase text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-[#38BDF8]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleApplyCoupon}
                      disabled={couponApplied || checkingCoupon || !couponCode.trim()}
                      className="px-3 py-1.5 bg-blue-50 dark:bg-[#162036] hover:bg-blue-100 dark:hover:bg-[#1E2B48] text-slate-900 dark:text-white text-xs font-medium rounded border border-slate-200 dark:border-[#263554] transition-colors disabled:opacity-40 cursor-pointer"
                    >
                      {couponApplied ? "Đã Áp Dụng" : checkingCoupon ? "..." : "Áp Dụng"}
                    </button>
                  </div>
                  {couponError && <p className="text-[11px] text-rose-500 mt-1">{couponError}</p>}
                  {couponApplied && (
                    <p className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-1">
                      ✓ Đã giảm trừ: -{formatVND(couponDiscount)}
                    </p>
                  )}
                </div>
              )}

              {/* Tóm Tắt Chi Phí */}
              <div className="bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-[#263554] rounded-lg p-3 space-y-1.5 text-xs">
                <div className="flex justify-between text-slate-600 dark:text-slate-300">
                  <span>Giá gói {licenseType === "EXTENDED" ? "Studio" : "Tiêu Chuẩn"}:</span>
                  <span className="font-mono">{formatVND(effectivePrice)}</span>
                </div>
                {couponDiscount > 0 && (
                  <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                    <span>Mã giảm giá:</span>
                    <span className="font-mono">-{formatVND(couponDiscount)}</span>
                  </div>
                )}
                {vipDiscount > 0 && vip && (
                  <div className="flex justify-between text-amber-600 dark:text-amber-400 font-semibold">
                    <span>Ưu đãi {vip.label} (-{vip.discountPercent}%):</span>
                    <span className="font-mono">-{formatVND(vipDiscount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-xs font-bold text-slate-900 dark:text-white border-t border-slate-200 dark:border-[#263554] pt-2">
                  <span>Số tiền cần thanh toán:</span>
                  <span className="font-mono text-blue-600 dark:text-sky-400 text-sm">
                    {finalPrice === 0 ? "0đ" : formatVND(finalPrice)}
                  </span>
                </div>
              </div>

              {/* Chọn Phương Thức Thanh Toán: Số Dư Ví | Mã QR Đúng Giá */}
              {finalPrice > 0 && (
                <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-[#090E1A] border border-slate-200 dark:border-[#263554] text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentTab("WALLET");
                      setError(null);
                    }}
                    className={`py-2 px-2 rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      paymentTab === "WALLET"
                        ? "bg-white dark:bg-[#162036] text-slate-900 dark:text-white shadow-sm border border-slate-200 dark:border-[#263554]"
                        : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    <Wallet className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
                    <span>Số Dư Ví</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentTab("DIRECT_QR");
                      setError(null);
                    }}
                    className={`py-2 px-2 rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      paymentTab === "DIRECT_QR"
                        ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm"
                        : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>Quét QR ({formatVND(finalPrice)})</span>
                  </button>
                </div>
              )}

              {paymentTab === "WALLET" || finalPrice === 0 ? (
                <>
                  {/* Kiểm Tra Số Dư Ví */}
                  <div
                    className={`p-3 rounded-lg border flex items-center justify-between gap-2 text-xs ${
                      isBalanceEnough
                        ? "bg-slate-50 dark:bg-[#090E1A] border-slate-200 dark:border-[#263554] text-slate-600 dark:text-slate-300"
                        : "bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Wallet className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400 flex-shrink-0" />
                      <span>
                        Số dư hiện tại:{" "}
                        <strong className="text-slate-900 dark:text-white font-mono">{formatVND(effectiveBalance)}</strong>
                      </span>
                    </div>
                    {!isBalanceEnough && (
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        {finalPrice >= 2000 && (
                          <button
                            type="button"
                            onClick={() => setPaymentTab("DIRECT_QR")}
                            className="px-2.5 py-1 bg-blue-600 text-white text-[11px] font-bold rounded hover:bg-blue-500 cursor-pointer"
                          >
                            Quét QR Ngay
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenDeposit();
                          }}
                          className="px-2.5 py-1 bg-[#38BDF8] text-[#0B111E] text-[11px] font-bold rounded hover:bg-[#0EA5E9] cursor-pointer"
                        >
                          + Nạp (+20%)
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Cam Kết Chống Leak */}
                  <div className="rounded-lg bg-slate-100 dark:bg-[#090E1A] border border-amber-500/30 p-3.5 space-y-2">
                    <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
                      <ShieldAlert className="w-4 h-4 flex-shrink-0" />
                      <span className="text-xs font-semibold tracking-wide uppercase">
                        Cam Kết Bản Quyền &amp; Chống Leak
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                      Tài nguyên được mã hóa <strong className="text-slate-900 dark:text-white">Watermark + License Key</strong> theo User ID. Mọi hành vi leak hoặc bán lại trái phép sẽ bị khóa tài khoản vĩnh viễn.
                    </p>
                    <label className="flex items-start gap-2 pt-2 border-t border-slate-200 dark:border-[#263554] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={agreedToAntiLeak}
                        onChange={(e) => setAgreedToAntiLeak(e.target.checked)}
                        className="mt-0.5 w-4 h-4 rounded cursor-pointer"
                      />
                      <span className="text-xs text-slate-900 dark:text-slate-100 font-medium">
                        Tôi cam kết KHÔNG LEAK, KHÔNG BÁN LẠI tài nguyên này.
                      </span>
                    </label>
                  </div>

                  <button
                    type="button"
                    disabled={loading || !isBalanceEnough || !agreedToAntiLeak}
                    onClick={handleConfirmPurchase}
                    className="w-full py-2.5 bg-[#38BDF8] hover:bg-[#0EA5E9] text-[#0B111E] text-xs font-bold rounded-lg transition-colors flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                  >
                    {loading ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <>
                        <ShieldCheck className="w-4 h-4" />
                        <span>
                          {finalPrice === 0
                            ? "Nhận Asset Miễn Phí"
                            : `Thanh Toán Bằng Số Dư (${formatVND(finalPrice)})`}
                        </span>
                      </>
                    )}
                  </button>
                </>
              ) : !qrData ? (
                <>
                  <div className="rounded-lg bg-slate-100 dark:bg-[#090E1A] border border-amber-500/30 p-3.5 space-y-2">
                    <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
                      <ShieldAlert className="w-4 h-4 flex-shrink-0" />
                      <span className="text-xs font-semibold tracking-wide uppercase">
                        Thanh Toán QR Đúng Giá Sản Phẩm
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                      Hệ thống tạo mã VietQR điền sẵn đúng <strong>{formatVND(finalPrice)}</strong>. Ngay khi ngân hàng nhận tiền (3–10 giây), đơn hàng tự động mở khóa và cấp License Key cho bạn.
                    </p>
                    <label className="flex items-start gap-2 pt-2 border-t border-slate-200 dark:border-[#263554] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={agreedToAntiLeak}
                        onChange={(e) => setAgreedToAntiLeak(e.target.checked)}
                        className="mt-0.5 w-4 h-4 rounded cursor-pointer"
                      />
                      <span className="text-xs text-slate-900 dark:text-slate-100 font-medium">
                        Tôi cam kết KHÔNG LEAK, KHÔNG BÁN LẠI tài nguyên này.
                      </span>
                    </label>
                  </div>

                  <button
                    type="button"
                    disabled={creatingQr || !agreedToAntiLeak}
                    onClick={handleCreateDirectQr}
                    className="w-full py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold rounded-lg shadow transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                  >
                    {creatingQr ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <QrCode className="w-4 h-4" />
                    )}
                    <span>
                      {creatingQr
                        ? "Đang tạo mã VietQR..."
                        : `Tạo Mã QR Thanh Toán (${formatVND(finalPrice)})`}
                    </span>
                  </button>
                </>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-col items-center p-3 rounded-xl bg-white border border-slate-200">
                    <img src={qrData.qrUrl} alt="VietQR Mua Ngay" className="w-52 h-auto rounded" />
                    <span className="text-[11px] text-slate-500 mt-1.5">
                      Quét QR bằng app Ngân hàng hoặc MoMo (đã điền sẵn số tiền)
                    </span>
                  </div>

                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-[#263554] space-y-1.5 text-xs">
                    <div className="flex justify-between items-center">
                      <span className="text-slate-500 dark:text-slate-400">Ngân hàng:</span>
                      <span className="font-bold text-slate-900 dark:text-white">{qrData.bankName}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-500 dark:text-slate-400">Chủ TK:</span>
                      <span className="font-bold text-slate-900 dark:text-white uppercase">{qrData.bankAccountName}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-500 dark:text-slate-400">Số TK:</span>
                      <div className="flex items-center gap-1">
                        <span className="font-mono font-bold text-blue-600 dark:text-sky-400">{qrData.bankAccountNumber}</span>
                        <button
                          type="button"
                          onClick={() => copyVal(qrData.bankAccountNumber, "acc")}
                          className="p-1 hover:bg-slate-200 dark:hover:bg-[#162036] rounded cursor-pointer"
                        >
                          {copiedKey === "acc" ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3 text-slate-500 dark:text-slate-400" />}
                        </button>
                      </div>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-500 dark:text-slate-400">Số tiền đúng:</span>
                      <span className="font-mono font-black text-rose-600 dark:text-rose-400">{formatVND(qrData.amount)}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-500 dark:text-slate-400">Nội dung CK:</span>
                      <div className="flex items-center gap-1">
                        <span className="font-mono font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/15 px-2 py-0.5 rounded border border-amber-200 dark:border-amber-500/30">
                          {qrData.transferContent}
                        </span>
                        <button
                          type="button"
                          onClick={() => copyVal(qrData.transferContent, "code")}
                          className="p-1 hover:bg-slate-200 dark:hover:bg-[#162036] rounded cursor-pointer"
                        >
                          {copiedKey === "code" ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3 text-slate-500 dark:text-slate-400" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/25 text-center space-y-1">
                    <div className="flex items-center justify-center gap-2 text-amber-800 dark:text-amber-300 text-[11px] font-medium">
                      <span className="relative flex h-2 w-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
                      </span>
                      <span>Đang tự động chờ tiền vào (tự mở khóa ngay khi nhận)...</span>
                    </div>
                    {qrNotice && <p className="text-[10px] font-mono text-slate-600 dark:text-slate-300">{qrNotice}</p>}
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setQrData(null)}
                      className="text-xs text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white font-semibold cursor-pointer"
                    >
                      ← Tạo lại / Đổi cách
                    </button>
                    <button
                      type="button"
                      disabled={checkingQrNow}
                      onClick={() => checkDirectQrStatus(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${checkingQrNow ? "animate-spin" : ""}`} />
                      <span>{checkingQrNow ? "Đang kiểm tra..." : "Đã chuyển? Kiểm tra ngay"}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
