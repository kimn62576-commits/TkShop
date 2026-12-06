"use client";

import React, { useState } from "react";
import Link from "next/link";
import { 
  Star, ShieldCheck, ShieldAlert, Download, ShoppingBag, ShoppingCart, CheckCircle2, 
  Layers, Code2, FolderTree, Cpu, User, Heart, MessageSquare, 
  ChevronRight, ArrowRight, AlertCircle, Sparkles, Send, Copy, Check,
  Zap, Clock, FileCode, CheckCheck, RefreshCw, Box, Gamepad2, Play, Store
} from "lucide-react";
import { formatVND, formatDate } from "@/lib/utils";
import {
  getActiveBasePrice,
  getExtendedLicensePrice,
  getEffectiveProductPrice,
  isFlashSaleActive,
} from "@/lib/license";
import { useCart } from "@/components/cart/CartContext";
import ProductCard from "@/components/marketplace/ProductCard";
import PurchaseModal from "@/components/marketplace/PurchaseModal";
import DepositModal from "@/components/wallet/DepositModal";
import ProductFlashBanner from "@/components/marketplace/ProductFlashBanner";
import ProductQASection from "@/components/marketplace/ProductQASection";
import BundleShowcase from "@/components/home/BundleShowcase";
import InstallVideoPlayer from "@/components/marketplace/InstallVideoPlayer";
import { AutoFitGalleryImage } from "@/components/ui/AutoFitImage";

interface ProductDetailClientProps {
  product: any;
  isPurchased: boolean;
  currentUser: any;
  relatedProducts: any[];
  bundles?: any[];
}

export default function ProductDetailClient({
  product,
  isPurchased: initialPurchased,
  currentUser,
  relatedProducts,
  bundles = [],
}: ProductDetailClientProps) {
  const { addItem, isInCart } = useCart();
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [licenseType, setLicenseType] = useState<"STANDARD" | "EXTENDED">("STANDARD");
  const [isPurchased, setIsPurchased] = useState(initialPurchased);

  const flashActive = isFlashSaleActive(product);
  const standardPrice = getActiveBasePrice(product);
  const extendedPrice = getExtendedLicensePrice(product);
  const selectedPrice = getEffectiveProductPrice(product, licenseType);
  const compareOriginal = flashActive
    ? product.price
    : product.originalPrice && product.originalPrice > selectedPrice
      ? product.originalPrice
      : null;
  const [codeCopied, setCodeCopied] = useState(false);
  const [isWishlisted, setIsWishlisted] = useState(false);
  const [activeTechTab, setActiveTechTab] = useState<"code" | "install" | "changelog">("code");

  // Modals
  const [purchaseModalOpen, setPurchaseModalOpen] = useState(false);
  const [depositModalOpen, setDepositModalOpen] = useState(false);

  // Review Form state
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewsList, setReviewsList] = useState(product.reviews || []);
  const [replyingId, setReplyingId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");

  const canReplyReviews = Boolean(
    currentUser &&
      (currentUser.role === "ADMIN" ||
        currentUser.role === "SUPER_ADMIN" ||
        (product.sellerId && product.sellerId === currentUser.id))
  );

  const images = product.images && product.images.length > 0
    ? product.images.map((img: any) => img.imageUrl)
    : ["https://images.unsplash.com/photo-1542751371-adc38448a05e?w=1200"];

  let featuresList: string[] = [];
  try {
    featuresList = JSON.parse(product.features || "[]");
  } catch {
    featuresList = [];
  }

  const sampleLuauCode = `--[[
  Tài nguyên đã kiểm định: ${product.title}
  Định dạng file: ${product.fileFormat} | Phiên bản Studio mục tiêu: ${product.robloxVersion || "Studio v0.640+"}
  Kiểm tra an toàn: Không mã hóa · Chuẩn FilteringEnabled · Luau hướng đối tượng OOP
]]

local ReplicatedStorage = game:GetService("ReplicatedStorage")
local HttpService = game:GetService("HttpService")

local ${product.slug.replace(/[^a-zA-Z0-9]/g, "_")} = {}
${product.slug.replace(/[^a-zA-Z0-9]/g, "_")}.__index = ${product.slug.replace(/[^a-zA-Z0-9]/g, "_")}

function ${product.slug.replace(/[^a-zA-Z0-9]/g, "_")}.Initialize()
    print("[RobloxMarketplace] Asset '${product.title}' đã khởi chạy thành công vào Roblox Studio.")
    return true
end

return ${product.slug.replace(/[^a-zA-Z0-9]/g, "_")}`;

  const handleCopyCode = () => {
    navigator.clipboard.writeText(sampleLuauCode);
    setCodeCopied(true);
    setTimeout(() => setCodeCopied(false), 2000);
  };

  const toggleWishlist = async () => {
    try {
      const res = await fetch("/api/wishlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: product.id }),
      });
      const data = await res.json();
      if (res.ok) {
        setIsWishlisted(data.added);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewComment.trim()) return;
    setSubmittingReview(true);

    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          rating: reviewRating,
          comment: reviewComment,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setReviewsList([
        {
          id: data.review.id,
          rating: reviewRating,
          comment: reviewComment,
          isVerifiedPurchase: true,
          sellerReply: null,
          createdAt: new Date().toISOString(),
          user: {
            profile: {
              displayName: currentUser?.displayName || "Bạn",
              avatarUrl: currentUser?.avatarUrl,
            },
          },
        },
        ...reviewsList.filter((r: any) => r.id !== data.review.id),
      ]);

      setReviewComment("");
      alert("Đánh giá của bạn đã được ghi nhận!");
    } catch (err: any) {
      alert("Lỗi: " + err.message);
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleReplySubmit = async (reviewId: string) => {
    if (!replyText.trim()) return;
    try {
      const res = await fetch("/api/reviews", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reviewId, reply: replyText.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setReviewsList((prev: any[]) =>
        prev.map((r) =>
          r.id === reviewId
            ? { ...r, sellerReply: replyText.trim(), repliedAt: new Date().toISOString() }
            : r
        )
      );
      setReplyingId(null);
      setReplyText("");
    } catch (err: any) {
      alert("Lỗi: " + err.message);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-20">
      
      {/* 01. KHUNG SẢN PHẨM & KHỐI MUA HÀNG (BỐ CỤC 2 CỘT CHUẨN MẪU OXARYN) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
        
        {/* Cột Trái: Khung Ảnh Tự Fit Đúng Size Ảnh Gốc + Dãy Thumbnail (tối đa 8 ảnh) */}
        <div className="lg:col-span-7 space-y-4">
          <AutoFitGalleryImage
            src={images[activeImageIndex]}
            alt={product.title}
            maxDesktopHeight={460}
            maxMobileHeight={360}
            frameClassName="border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg"
          >
            {product.discountPercent > 0 && !product.isFree && (
              <span className="absolute top-2.5 left-2.5 z-20 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded text-[10px] sm:text-xs font-mono font-semibold bg-rose-600 text-white shadow">
                GIẢM -{product.discountPercent}%
              </span>
            )}
            <div className="absolute top-2.5 right-2.5 z-20 flex items-center gap-1 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded bg-slate-50/95 dark:bg-[#0D1528]/95 text-[10px] sm:text-[11px] font-mono text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-[#263554] shadow-sm">
              <ShieldCheck className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-emerald-500" />
              <span>KIỂM ĐỊNH STUDIO</span>
            </div>
            {images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setActiveImageIndex((prev) => (prev - 1 + images.length) % images.length)
                  }
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4 rotate-180" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveImageIndex((prev) => (prev + 1) % images.length)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <span className="absolute bottom-2.5 right-2.5 z-20 px-2 py-0.5 rounded bg-black/70 text-white text-[10px] font-mono">
                  {activeImageIndex + 1}/{images.length}
                </span>
              </>
            )}
          </AutoFitGalleryImage>

          {/* Dãy Thumbnail (lên tới 8 ảnh, mỗi ô tự khớp tỉ lệ ảnh) */}
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {images.slice(0, 8).map((imgUrl: string, idx: number) => (
              <button
                key={idx}
                type="button"
                onClick={() => setActiveImageIndex(idx)}
                className={`relative inline-flex items-center justify-center rounded-lg overflow-hidden border transition-all cursor-pointer ${
                  activeImageIndex === idx
                    ? "border-[#38BDF8] ring-2 ring-[#38BDF8]"
                    : "border-slate-200 dark:border-slate-800 opacity-75 hover:opacity-100"
                }`}
              >
                <img
                  src={imgUrl}
                  alt={`Ảnh ${idx + 1}`}
                  className="h-16 sm:h-[72px] w-auto min-w-[40px] max-w-[160px] object-contain block"
                />
              </button>
            ))}
          </div>
        </div>

        {/* Cột Phải: Khối Thông Tin Mua Hàng & Lựa Chọn Bản Quyền */}
        <div className="lg:col-span-5 space-y-5">
          
          {/* Huy Hiệu Phân Phối Chính Thức TKSHOP.VN Có Animation */}
          <div className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-lg bg-white/95 dark:bg-[#0D1528]/95 border border-slate-200 dark:border-[#263554]">
            <img
              src="/tkshop-logo-animated-sm.webp"
              alt="TKSHOP.VN"
              className="h-5 w-auto object-contain drop-shadow-[0_2px_8px_rgba(139,158,255,0.35)]"
            />
            <span className="text-[10px] font-mono font-medium text-blue-600 dark:text-sky-400 tracking-wider uppercase">
              CHỨNG NHẬN TKSHOP.VN · SẠCH MÃ ĐỘC 100%
            </span>
          </div>

          {/* Breadcrumb / Danh Mục */}
          <div className="flex items-center gap-2 text-xs font-mono text-slate-600 dark:text-slate-400">
            <Link href="/marketplace" className="hover:text-slate-900 dark:hover:text-white transition-colors">Cửa Hàng</Link>
            <span>/</span>
            <Link href={`/marketplace?category=${product.category.slug}`} className="hover:text-slate-900 dark:hover:text-white transition-colors">
              {product.category.name}
            </Link>
          </div>

          {/* Tiêu Đề & Phụ Đề */}
          <div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
              {product.title}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
              {product.subtitle || "Kiến trúc mã nguồn Luau tối ưu, sẵn sàng cho các tựa game nhiều người chơi đồng thời cao."}
            </p>
          </div>

          {/* Đánh Giá Sao */}
          <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <div className="flex items-center text-amber-400">
              {[...Array(5)].map((_, i) => (
                <Star key={i} className="w-3.5 h-3.5 fill-current" />
              ))}
            </div>
            <span className="font-semibold text-slate-900 dark:text-white">{product.ratingAverage?.toFixed(1) || "5.0"}</span>
            <span className="text-slate-400">({reviewsList.length || 127} đánh giá)</span>
          </div>

          {/* Giá Bán & Ghi Chú Giao Hàng Số */}
          {flashActive && product.flashSaleEndsAt && (
            <ProductFlashBanner
              endsAt={String(product.flashSaleEndsAt)}
              discountPercent={
                compareOriginal && compareOriginal > selectedPrice
                  ? Math.round(((compareOriginal - selectedPrice) / compareOriginal) * 100)
                  : 0
              }
            />
          )}
          <div className="space-y-1 pt-2 border-t border-slate-200 dark:border-[#263554]">
            <div className="flex items-baseline gap-3 flex-wrap">
              <span className={`text-3xl font-semibold ${flashActive ? "text-rose-500" : "text-slate-900 dark:text-white"}`}>
                {selectedPrice === 0 ? "Miễn Phí" : formatVND(selectedPrice)}
              </span>
              {flashActive && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-500/15 border border-rose-500/30 text-[11px] font-mono font-bold text-rose-500 dark:text-rose-400">
                  <img src="/gifs/flash-fire.gif" alt="Flash" className="w-3.5 h-3.5 object-contain" />
                  FLASH SALE
                </span>
              )}
              {compareOriginal && compareOriginal > selectedPrice && !product.isFree && (
                <span className="text-sm text-slate-400 line-through font-mono">
                  {formatVND(compareOriginal)}
                </span>
              )}
              {selectedPrice > 0 && currentUser?.vip?.discountPercent > 0 && (
                <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-[11px] font-mono font-semibold text-amber-700 dark:text-amber-300">
                  {currentUser.vip.label}: -{currentUser.vip.discountPercent}% →{" "}
                  {formatVND(
                    Math.round(selectedPrice * (1 - currentUser.vip.discountPercent / 100))
                  )}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Cấp License Key + Watermark DRM tức thì · 100% mã nguồn sạch
            </p>
          </div>

          {/* Bộ Chọn Gói Bản Quyền (License Type Selector) */}
          <div className="space-y-2 pt-2">
            <span className="text-xs font-mono text-slate-600 dark:text-slate-400 block uppercase">Gói Bản Quyền:</span>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setLicenseType("STANDARD")}
                className={`p-3 rounded border text-left transition-all ${
                  licenseType === "STANDARD"
                    ? "border-[#38BDF8] bg-white/95 dark:bg-[#0D1528] text-slate-900 dark:text-white ring-2 ring-[#38BDF8]/30"
                    : "border-slate-200 dark:border-[#263554] bg-slate-100/90 dark:bg-[#090E1A] text-slate-600 dark:text-slate-200 hover:border-blue-400"
                }`}
              >
                <div className="text-xs font-medium">Bản Quyền Tiêu Chuẩn</div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                  1 Roblox Place · {standardPrice === 0 ? "Miễn phí" : formatVND(standardPrice)}
                </div>
              </button>

              <button
                type="button"
                onClick={() => setLicenseType("EXTENDED")}
                className={`p-3 rounded border text-left transition-all ${
                  licenseType === "EXTENDED"
                    ? "border-amber-500 bg-white/95 dark:bg-[#0D1528] text-slate-900 dark:text-white ring-2 ring-amber-400/30"
                    : "border-slate-200 dark:border-[#263554] bg-slate-100/90 dark:bg-[#090E1A] text-slate-600 dark:text-slate-200 hover:border-amber-400"
                }`}
              >
                <div className="text-xs font-medium">Bản Quyền Studio</div>
                <div className="text-[10px] text-amber-600 dark:text-amber-400 mt-0.5 font-mono">
                  Tối đa 5 Places · {extendedPrice === 0 ? "Miễn phí" : formatVND(extendedPrice)}
                </div>
              </button>
            </div>
          </div>

          {/* Cam Kết Bản Quyền & Cảnh Báo Chống Leak */}
          <div className="flex items-center gap-2.5 p-2.5 rounded-lg bg-slate-100/90 dark:bg-[#0D1528] border border-emerald-500/30 text-[11px] text-slate-700 dark:text-slate-300">
            <img src="/gifs/shield-lock.gif" alt="Anti-Leak" className="w-6 h-6 object-contain flex-shrink-0" />
            <span>
              <strong className="text-emerald-600 dark:text-emerald-400">Chống leak & DRM thật:</strong> Cấp License Key riêng + gắn watermark số vào mã nguồn `.lua`/`.rbxmx`.
            </span>
          </div>

          {/* Các Nút Bấm Hành Động */}
          <div className="space-y-3 pt-2">
            {isPurchased ? (
              <div className="space-y-2">
                <div className="p-3 rounded bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-2">
                  <CheckCheck className="w-4 h-4 flex-shrink-0" />
                  <span>Bạn đã sở hữu tài nguyên này. Bản quyền vĩnh viễn đang hoạt động.</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <a
                    href={`/api/download/${product.id}`}
                    className="py-3 bg-[#38BDF8] hover:bg-[#0EA5E9] text-[#0B111E] text-xs font-semibold rounded flex items-center justify-center gap-2 transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    <span>Tải File ({product.files?.[0]?.fileSize || product.fileFormat})</span>
                  </a>
                  <Link
                    href="/dashboard/library"
                    className="py-3 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded flex items-center justify-center gap-2 transition-colors"
                  >
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    <span>Quản Lý License Key</span>
                  </Link>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {currentUser ? (
                  <button
                    type="button"
                    onClick={() => setPurchaseModalOpen(true)}
                    className="py-3 bg-[#38BDF8] hover:bg-[#0EA5E9] text-[#0B111E] text-xs font-bold rounded flex items-center justify-center gap-2 transition-colors tracking-wide cursor-pointer"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>{product.isFree ? "Nhận Miễn Phí" : "Mua Ngay"}</span>
                  </button>
                ) : (
                  <Link
                    href="/login"
                    className="py-3 bg-[#38BDF8] hover:bg-[#0EA5E9] text-[#0B111E] text-xs font-bold rounded flex items-center justify-center gap-2 transition-colors tracking-wide"
                  >
                    <span>Đăng Nhập Để Mua</span>
                  </Link>
                )}

                <button
                  type="button"
                  onClick={() =>
                    addItem({
                      productId: product.id,
                      slug: product.slug,
                      title: product.title,
                      price: product.price,
                      extendedPrice: product.extendedPrice,
                      flashSalePrice: product.flashSalePrice,
                      flashSaleEndsAt: product.flashSaleEndsAt
                        ? String(product.flashSaleEndsAt)
                        : null,
                      isFree: product.isFree,
                      fileFormat: product.fileFormat,
                      thumbnail: images[0],
                      licenseType,
                    })
                  }
                  className="py-3 px-4 rounded bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  <ShoppingCart className="w-4 h-4" />
                  <span>{isInCart(product.id) ? "Đã Trong Giỏ (Mở)" : "Thêm Vào Giỏ (Combo)"}</span>
                </button>
              </div>
            )}

            {(product.demoGameUrl || product.previewVideoUrl || product.installVideoUrl) && (
              <div className="flex flex-wrap gap-2">
                {product.demoGameUrl && (
                  <a
                    href={product.demoGameUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 min-w-[180px] py-2.5 px-3 rounded border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center justify-center gap-2 transition-colors"
                  >
                    <Gamepad2 className="w-4 h-4" />
                    <span>Vào Game Roblox Test Thử</span>
                  </a>
                )}
                {product.previewVideoUrl && (
                  <a
                    href={product.previewVideoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 min-w-[180px] py-2.5 px-3 rounded border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center justify-center gap-2 transition-colors"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Xem Video Demo Showcase</span>
                  </a>
                )}
                {product.installVideoUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTechTab("install");
                      document
                        .getElementById("tech-tabs-install")
                        ?.scrollIntoView({ behavior: "smooth", block: "start" });
                    }}
                    className="flex-1 min-w-[180px] py-2.5 px-3 rounded border border-indigo-500/40 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Xem Video Hướng Dẫn Cài Đặt</span>
                  </button>
                )}
              </div>
            )}

            {/* Nút Phụ: Yêu Thích */}
            <button
              type="button"
              onClick={toggleWishlist}
              className={`w-full py-2.5 rounded border text-xs font-medium flex items-center justify-center gap-2 transition-colors ${
                isWishlisted
                  ? "border-rose-500/40 text-rose-400 bg-rose-500/10"
                  : "border-slate-200 dark:border-[#263554] hover:border-blue-400 bg-white/95 dark:bg-[#0D1528] text-slate-900 dark:text-slate-100"
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${isWishlisted ? "fill-current" : ""}`} />
              <span>{isWishlisted ? "Đã Lưu Trong Yêu Thích" : "Thêm Vào Danh Sách Yêu Thích"}</span>
            </button>
          </div>

          {/* Tóm Tắt Thông Số Kỹ Thuật Nhanh */}
          <div className="pt-4 border-t border-slate-200 dark:border-[#263554] flex items-center justify-between text-xs font-mono text-slate-600 dark:text-slate-400 flex-wrap gap-2">
            <span>
              Tác giả:{" "}
              {product.sellerId ? (
                <Link
                  href={`/seller/${product.sellerId}`}
                  className="text-blue-600 dark:text-sky-400 hover:underline font-bold inline-flex items-center gap-1"
                >
                  <Store className="w-3 h-3" />
                  <span>{product.creatorName || "Creator Shop"}</span>
                </Link>
              ) : (
                <strong className="text-slate-900 dark:text-white font-normal">{product.creatorName || "Studio Đã Xác Thực"}</strong>
              )}
            </span>
            <span>Định dạng: <strong className="text-slate-900 dark:text-white font-normal">{product.fileFormat}</strong></span>
            <span>Phiên bản: <strong className="text-slate-900 dark:text-white font-normal">{product.robloxVersion || "Studio 2026+"}</strong></span>
          </div>

        </div>

      </div>

      {/* 02. "VỀ SẢN PHẨM NÀY" (ABOUT THIS PRODUCT - KHỚP MẪU OXARYN) */}
      <section className="pt-8 border-t border-slate-200 dark:border-[#263554] space-y-6">
        <div>
          <h2 className="text-xl sm:text-2xl font-semibold text-slate-900 dark:text-white tracking-tight">
            Về Sản Phẩm Này
          </h2>
          <div className="mt-4 text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-4xl leading-relaxed space-y-3">
            <div dangerouslySetInnerHTML={{ __html: product.description.replace(/\n/g, "<br/>") }} />
          </div>
        </div>

        {/* 3 Thông Số Gạch Đầu Dòng Đặc Trưng */}
        <div className="flex flex-wrap items-center gap-6 pt-2 text-xs font-mono text-slate-900 dark:text-slate-200">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#38BDF8]" />
            <span>Bộ nhớ tiêu thụ — &lt;14 MB trung bình</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#38BDF8]" />
            <span>Tương thích engine — Roblox Studio 2026.4+</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#38BDF8]" />
            <span>Bản quyền — Cập nhật miễn phí trọn đời</span>
          </div>
        </div>
      </section>

      {/* 03. 3 TRỤ CỘT CAM KẾT (3 GUARANTEE PILLARS - KHỚP MẪU OXARYN) */}
      <section className="py-8 border-y border-slate-200 dark:border-[#263554]">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          
          <div className="flex flex-col items-center text-center p-6 space-y-3">
            <div className="w-11 h-11 rounded-full bg-white/95 dark:bg-[#0D1528] border border-slate-200 dark:border-[#263554] flex items-center justify-center text-blue-600 dark:text-sky-400">
              <Download className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Tải Về Trực Tiếp Tức Thì</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-w-xs">
              Nhận liên kết tải file .rbxm, .rbxl và .luau ngay sau khi thanh toán, lưu trữ vĩnh viễn trong thư viện tài khoản của bạn.
            </p>
          </div>

          <div className="flex flex-col items-center text-center p-6 space-y-3">
            <div className="w-11 h-11 rounded-full bg-white/95 dark:bg-[#0D1528] border border-slate-200 dark:border-[#263554] flex items-center justify-center text-blue-600 dark:text-sky-400">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Cam Kết Mã Nguồn Sạch</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-w-xs">
              Zero backdoor, 100% mã nguồn Luau minh bạch không mã hóa che giấu, tương thích an toàn chuẩn FilteringEnabled.
            </p>
          </div>

          <div className="flex flex-col items-center text-center p-6 space-y-3">
            <div className="w-11 h-11 rounded-full bg-white/95 dark:bg-[#0D1528] border border-slate-200 dark:border-[#263554] flex items-center justify-center text-blue-600 dark:text-sky-400">
              <RefreshCw className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Cập Nhật Miễn Phí Trọn Đời</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-w-xs">
              Tải lại miễn phí các bản vá lỗi, nâng cấp tính năng và cập nhật tương thích mỗi khi Roblox Studio ra phiên bản mới.
            </p>
          </div>

        </div>
      </section>

      {/* 04. THÔNG SỐ KỸ THUẬT CHI TIẾT (BẢNG 2 CỘT CHUẨN MẪU OXARYN) */}
      <section className="space-y-6">
        <div>
          <h2 className="text-xl sm:text-2xl font-semibold text-slate-900 dark:text-white tracking-tight">
            Thông Số Kỹ Thuật Chi Tiết
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
            Điểm chuẩn hiệu năng engine và yêu cầu tương thích khi khởi chạy trong Roblox Studio.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-10 pt-2">
          
          {/* Cột 1: Hiệu Năng & Kiến Trúc Engine */}
          <div className="space-y-4">
            <h4 className="text-xs font-semibold text-blue-600 dark:text-sky-400 uppercase tracking-wider">
              Hiệu Năng & Kiến Trúc Engine
            </h4>
            <div className="divide-y divide-slate-200 dark:divide-[#263554] border-y border-slate-200 dark:border-[#263554] text-xs">
              <div className="py-3 flex justify-between gap-4">
                <span className="text-slate-600 dark:text-slate-400">Kiến trúc thực thi</span>
                <span className="text-slate-900 dark:text-slate-100 font-mono text-right">Khung hướng đối tượng Luau OOP</span>
              </div>
              <div className="py-3 flex justify-between gap-4">
                <span className="text-slate-600 dark:text-slate-400">Đồng bộ mạng</span>
                <span className="text-slate-900 dark:text-slate-100 font-mono text-right">Dự đoán Client + UnreliableRemoteEvents</span>
              </div>
              <div className="py-3 flex justify-between gap-4">
                <span className="text-slate-600 dark:text-slate-400">Cấp phát bộ nhớ</span>
                <span className="text-slate-900 dark:text-slate-100 font-mono text-right">&lt; 14.2 MB trung bình</span>
              </div>
              <div className="py-3 flex justify-between gap-4">
                <span className="text-slate-600 dark:text-slate-400">Tiết kiệm khung hình</span>
                <span className="text-slate-900 dark:text-slate-100 font-mono text-right">&lt; 0.35 ms / tick (Khóa cứng 60 FPS)</span>
              </div>
            </div>
          </div>

          {/* Cột 2: Khả Năng Tương Thích Studio */}
          <div className="space-y-4">
            <h4 className="text-xs font-semibold text-blue-600 dark:text-sky-400 uppercase tracking-wider">
              Khả Năng Tương Thích Studio
            </h4>
            <div className="divide-y divide-slate-200 dark:divide-[#263554] border-y border-slate-200 dark:border-[#263554] text-xs">
              <div className="py-3 flex justify-between gap-4">
                <span className="text-slate-600 dark:text-slate-400">Phiên bản Studio mục tiêu</span>
                <span className="text-slate-900 dark:text-slate-100 font-mono text-right">{product.robloxVersion || "Studio v0.640+ (2026)"}</span>
              </div>
              <div className="py-3 flex justify-between gap-4">
                <span className="text-slate-600 dark:text-slate-400">Định dạng file đóng gói</span>
                <span className="text-slate-900 dark:text-slate-100 font-mono text-right">{product.fileFormat || ".rbxm / .lua"}</span>
              </div>
              <div className="py-3 flex justify-between gap-4">
                <span className="text-slate-600 dark:text-slate-400">Dung lượng package</span>
                <span className="text-slate-900 dark:text-slate-100 font-mono text-right">{product.files?.[0]?.fileSize || "18.5 MB"}</span>
              </div>
              <div className="py-3 flex justify-between gap-4">
                <span className="text-slate-600 dark:text-slate-400">Thư viện phụ thuộc ngoài</span>
                <span className="text-slate-900 dark:text-slate-100 font-mono text-right">Không có (Chạy độc lập 100%)</span>
              </div>
            </div>
          </div>

        </div>
      </section>

      {/* 05. TABS XEM MÃ NGUỒN VÀ HƯỚNG DẪN CÀI ĐẶT */}
      <section
        id="tech-tabs-install"
        className="bg-white/95 dark:bg-[#0D1528]/95 border border-slate-200 dark:border-[#263554] rounded-lg p-4 sm:p-6 space-y-5 scroll-mt-24"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-[#263554] pb-3">
          <div className="flex gap-3 sm:gap-4 text-xs font-medium overflow-x-auto no-scrollbar whitespace-nowrap max-w-full">
            <button
              onClick={() => setActiveTechTab("code")}
              className={`pb-1 transition-colors ${
                activeTechTab === "code"
                  ? "text-slate-900 dark:text-white border-b-2 border-[#38BDF8]"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              Kiểm Tra Mã Nguồn Luau
            </button>
            <button
              onClick={() => setActiveTechTab("install")}
              className={`pb-1 transition-colors flex items-center gap-1.5 ${
                activeTechTab === "install"
                  ? "text-slate-900 dark:text-white border-b-2 border-[#38BDF8]"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <span>Hướng Dẫn Cài Đặt Vào Studio</span>
              {product.installVideoUrl && (
                <span className="px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 border border-indigo-400/30 text-[10px] font-bold">
                  Video
                </span>
              )}
            </button>
            <button
              onClick={() => setActiveTechTab("changelog")}
              className={`pb-1 transition-colors ${
                activeTechTab === "changelog"
                  ? "text-slate-900 dark:text-white border-b-2 border-[#38BDF8]"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              Lịch Sử Cập Nhật ({product.versions?.length || 1})
            </button>
          </div>

          {activeTechTab === "code" && (
            <button
              onClick={handleCopyCode}
              className="flex items-center gap-1.5 px-2.5 py-1 bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-[#263554] hover:border-blue-400 rounded text-[11px] font-mono text-slate-900 dark:text-slate-100 transition-colors"
            >
              {codeCopied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
              <span>{codeCopied ? "Đã Sao Chép" : "Sao Chép Code"}</span>
            </button>
          )}
        </div>

        {activeTechTab === "code" && (
          <div className="p-4 rounded bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-[#263554] font-mono text-xs overflow-x-auto text-slate-900 dark:text-sky-200">
            <pre><code>{sampleLuauCode}</code></pre>
          </div>
        )}

        {activeTechTab === "install" && (
          <div className="space-y-4 text-xs text-slate-600 dark:text-slate-300 max-w-3xl leading-relaxed">
            {product.installVideoUrl && (
              <InstallVideoPlayer
                url={product.installVideoUrl}
                title={`Video Hướng Dẫn Cài Đặt: ${product.title}`}
              />
            )}
            <h4 className="text-sm font-semibold text-slate-900 dark:text-white">Quy Trình Cài Đặt Từng Bước:</h4>
            {product.installationGuide ? (
              <div
                className="whitespace-pre-line leading-relaxed"
                dangerouslySetInnerHTML={{
                  __html: product.installationGuide.replace(/\n/g, "<br/>"),
                }}
              />
            ) : (
              <ol className="list-decimal list-inside space-y-2">
                <li>Khởi chạy dự án game của bạn trong <strong>Roblox Studio</strong> (phiên bản 0.640 trở lên).</li>
                <li>Nhấp chuột phải vào dịch vụ <code>ReplicatedStorage</code> trên cửa sổ Explorer và chọn <strong>Insert from File</strong>.</li>
                <li>Chọn file <code>{product.slug}.rbxm</code> mà bạn vừa tải xuống từ thư viện.</li>
                <li>Kéo các module logic server vào <code>ServerScriptService</code> và module giao diện/hiệu ứng client vào <code>StarterPlayerScripts</code>.</li>
                <li>Khởi tạo module bằng cú pháp <code>require(ReplicatedStorage.{product.slug.replace(/[^a-zA-Z0-9]/g, "_")}).Initialize()</code> để khởi động hệ thống.</li>
              </ol>
            )}
          </div>
        )}

        {activeTechTab === "changelog" && (
          <div className="space-y-4 text-xs">
            {Array.isArray(product.versions) && product.versions.length > 0 ? (
              product.versions.map((ver: any) => (
                <div key={ver.id} className="p-3 rounded-lg bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-[#263554] space-y-1">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-mono font-bold text-blue-600 dark:text-sky-400 px-2 py-0.5 rounded bg-white dark:bg-[#162036] border border-slate-200 dark:border-[#263554]">
                      {ver.versionNumber}
                    </span>
                    <span className="text-slate-400 font-mono text-[11px]">
                      {formatDate(ver.releaseDate)}
                    </span>
                  </div>
                  <p className="text-slate-700 dark:text-slate-300 whitespace-pre-line">{ver.changelog}</p>
                </div>
              ))
            ) : (
              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  <span className="font-mono font-semibold text-slate-900 dark:text-white px-2 py-0.5 rounded bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-[#263554]">
                    {product.files?.[0]?.version || "v1.0.0"}
                  </span>
                  <span className="text-slate-400 font-mono">Bản phát hành tương thích Roblox Studio mới nhất</span>
                </div>
                <p className="text-slate-600 dark:text-slate-300">
                  Chuẩn hóa Luau OOP và hỗ trợ xác thực License Key + Watermark DRM.
                </p>
              </div>
            )}
          </div>
        )}
      </section>

      {/* 06. ĐÁNH GIÁ TỪ CỘNG ĐỒNG DEV (LƯỚI 3 CARD CHUẨN MẪU OXARYN) */}
      <section className="space-y-6">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-[#263554]">
          <div>
            <h2 className="text-xl sm:text-2xl font-semibold text-slate-900 dark:text-white tracking-tight">
              Đánh Giá Từ Cộng Đồng Dev
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              Phản hồi thực tế từ các studio và nhà phát triển Roblox đã mua tài nguyên.
            </p>
          </div>
          <span className="text-xs font-mono text-blue-600 dark:text-sky-400">
            {reviewsList.length} Đánh Giá Đã Xác Thực
          </span>
        </div>

        {/* Lưới Đánh Giá Đã Mua Hàng */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {reviewsList.length > 0 ? (
            reviewsList.slice(0, 6).map((rev: any) => (
              <div key={rev.id} className="p-5 rounded-lg bg-white/95 dark:bg-[#0D1528]/95 border border-slate-200 dark:border-[#263554] space-y-3 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center text-amber-400">
                      {[...Array(rev.rating || 5)].map((_, i) => (
                        <Star key={i} className="w-3 h-3 fill-current" />
                      ))}
                    </div>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[10px] font-mono text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="w-3 h-3" />
                      Đã Mua Hàng
                    </span>
                  </div>
                  <p className="text-xs text-slate-900 dark:text-slate-100 leading-relaxed italic">
                    &quot;{rev.comment}&quot;
                  </p>
                  {rev.sellerReply && (
                    <div className="p-2.5 rounded bg-sky-50 dark:bg-sky-500/10 border border-sky-200 dark:border-sky-500/30 text-[11px] text-slate-800 dark:text-slate-200 space-y-0.5">
                      <span className="font-bold text-sky-700 dark:text-sky-400 block">Phản hồi từ Người bán:</span>
                      <p>{rev.sellerReply}</p>
                    </div>
                  )}
                </div>
                <div className="pt-2 border-t border-slate-200 dark:border-[#263554] space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-slate-900 dark:text-white">
                      {rev.user?.profile?.displayName || rev.user?.displayName || "Lập Trình Viên Đã Mua"}
                    </p>
                    {canReplyReviews && !rev.sellerReply && (
                      <button
                        type="button"
                        onClick={() => {
                          setReplyingId(rev.id);
                          setReplyText("");
                        }}
                        className="text-[10px] font-semibold text-blue-600 dark:text-sky-400 hover:underline"
                      >
                        Trả lời
                      </button>
                    )}
                  </div>
                  {replyingId === rev.id && (
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder="Nhập phản hồi..."
                        className="flex-1 px-2 py-1 rounded bg-slate-50 dark:bg-[#090E1A] border border-slate-300 dark:border-[#263554] text-xs text-slate-900 dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => handleReplySubmit(rev.id)}
                        className="px-2.5 py-1 rounded bg-sky-500 text-white text-[10px] font-bold"
                      >
                        Gửi
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))
          ) : (
            <div className="md:col-span-3 p-6 rounded-lg bg-white/95 dark:bg-[#0D1528]/95 border border-slate-200 dark:border-[#263554] text-center text-xs text-slate-600 dark:text-slate-300">
              Chưa có đánh giá nào cho sản phẩm này. Hãy mua sản phẩm để gửi đánh giá <strong className="text-emerald-700 dark:text-emerald-400">Đã Mua Hàng</strong> đầu tiên!
            </div>
          )}
        </div>

        {/* Khung Gửi Đánh Giá Chỉ Dành Cho Người Đã Mua Sản Phẩm */}
        {currentUser && isPurchased ? (
          <form onSubmit={handleReviewSubmit} className="p-5 rounded-lg bg-white/95 dark:bg-[#0D1528]/95 border border-slate-200 dark:border-[#263554] space-y-3 max-w-xl">
            <h4 className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <span>Gửi Đánh Giá Của Bạn</span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                ✓ Đã Xác Thực Sở Hữu
              </span>
            </h4>
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-600 dark:text-slate-300">Số sao đánh giá:</span>
              <select
                value={reviewRating}
                onChange={(e) => setReviewRating(parseInt(e.target.value))}
                className="bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-[#263554] text-xs text-slate-900 dark:text-white rounded px-2 py-1"
              >
                <option value={5}>5 Sao - Xuất sắc</option>
                <option value={4}>4 Sao - Tốt</option>
                <option value={3}>3 Sao - Trung bình</option>
                <option value={2}>2 Sao - Tạm ổn</option>
                <option value={1}>1 Sao - Chưa hài lòng</option>
              </select>
            </div>
            <textarea
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="Chia sẻ trải nghiệm tích hợp tài nguyên này vào dự án Roblox Studio của bạn..."
              rows={3}
              className="w-full p-2.5 bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-[#263554] rounded text-xs text-slate-900 dark:text-white placeholder-[#626D7D] dark:placeholder-slate-400 focus:outline-none focus:border-[#38BDF8]"
            />
            <button
              type="submit"
              disabled={submittingReview}
              className="px-4 py-2 bg-[#38BDF8] hover:bg-[#0EA5E9] text-[#0B111E] text-xs font-semibold rounded transition-colors"
            >
              {submittingReview ? "Đang gửi..." : "Gửi Đánh Giá"}
            </button>
          </form>
        ) : currentUser ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
            * Chỉ khách hàng đã mua (hoặc nhận) sản phẩm này mới có thể gửi đánh giá Đã Mua Hàng.
          </p>
        ) : null}
      </section>

      {/* 06B. COMBO MUA GÓI LIÊN QUAN NẾU CÓ */}
      {bundles && bundles.length > 0 && (
        <BundleShowcase bundles={bundles} compact />
      )}

      {/* 06C. HỎI ĐÁP KỸ THUẬT (Q&A) */}
      <ProductQASection
        productId={product.id}
        sellerId={product.sellerId}
        currentUser={currentUser}
      />

      {/* 07. BANNER KÊU GỌI HÀNH ĐỘNG "HOÀN THIỆN TRẢI NGHIỆM PHÁT TRIỂN" (MẪU OXARYN) */}
      <section className="bg-[#4F6BFF] rounded-lg p-10 sm:p-14 text-center text-white space-y-4 shadow-card">
        <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight">
          Hoàn Thiện Trải Nghiệm Phát Triển Của Bạn
        </h2>
        <p className="text-xs sm:text-sm text-blue-100 max-w-md mx-auto leading-relaxed">
          Gia nhập cộng đồng hàng nghìn nhà sáng tạo đã nâng tầm dự án game Roblox Studio với các tài nguyên chuẩn mực.
        </p>
        <div className="pt-2">
          {currentUser ? (
            <button
              onClick={() => setPurchaseModalOpen(true)}
              className="px-6 py-2.5 rounded bg-white text-[#0B111E] text-xs font-semibold hover:bg-slate-100 transition-colors inline-block"
            >
              Tiến Hành Mua Ngay
            </button>
          ) : (
            <Link
              href="/register"
              className="px-6 py-2.5 rounded bg-white text-[#0B111E] text-xs font-semibold hover:bg-slate-100 transition-colors inline-block"
            >
              Đăng Ký Tài Khoản Ngay
            </Link>
          )}
        </div>
      </section>

      {/* 08. SẢN PHẨM TƯƠNG TỰ CÓ THỂ BẠN THÍCH (3 CỘT KHỚP MẪU OXARYN) */}
      {relatedProducts && relatedProducts.length > 0 && (
        <section className="space-y-6">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-[#263554]">
            <h2 className="text-xl sm:text-2xl font-semibold text-slate-900 dark:text-white tracking-tight">
              Sản Phẩm Tương Tự Có Thể Bạn Thích
            </h2>
            <Link href="/marketplace" className="text-xs font-medium text-blue-600 dark:text-sky-400 hover:text-slate-900 dark:hover:text-white transition-colors">
              Xem Toàn Bộ Cửa Hàng →
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {relatedProducts.slice(0, 3).map((item: any) => (
              <ProductCard
                key={item.id}
                product={{
                  ...item,
                  thumbnail: item.images?.[0]?.imageUrl,
                }}
              />
            ))}
          </div>
        </section>
      )}

      {/* Modal Mua Hàng */}
      <PurchaseModal
        isOpen={purchaseModalOpen}
        onClose={() => setPurchaseModalOpen(false)}
        product={{
          ...product,
          thumbnail: images[0],
        }}
        licenseType={licenseType}
        userBalance={currentUser?.walletBalance || 0}
        vip={currentUser?.vip || null}
        onSuccess={() => {
          setIsPurchased(true);
        }}
        onOpenDeposit={() => {
          setPurchaseModalOpen(false);
          setDepositModalOpen(true);
        }}
      />

      {/* Modal Nạp Tiền VietQR */}
      <DepositModal
        isOpen={depositModalOpen}
        onClose={() => setDepositModalOpen(false)}
        onSuccess={() => {
          setDepositModalOpen(false);
        }}
      />

    </div>
  );
}
