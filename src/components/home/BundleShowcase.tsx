"use client";

import React from "react";
import Link from "next/link";
import { Layers, ShoppingCart, Sparkles, ArrowRight } from "lucide-react";
import { formatVND } from "@/lib/utils";
import { useCart } from "@/components/cart/CartContext";
import { AdaptiveAspectImage } from "@/components/ui/AutoFitImage";

export interface BundleCardData {
  id: string;
  title: string;
  slug: string;
  description?: string | null;
  badgeText?: string | null;
  discountPercent: number;
  originalTotal: number;
  bundlePrice: number;
  savings: number;
  products: Array<{
    id: string;
    title: string;
    slug: string;
    price: number;
    extendedPrice?: number | null;
    flashSalePrice?: number | null;
    flashSaleEndsAt?: string | null;
    isFree?: boolean;
    fileFormat?: string;
    thumbnail?: string | null;
  }>;
}

export default function BundleShowcase({
  bundles,
  compact = false,
}: {
  bundles: BundleCardData[];
  compact?: boolean;
}) {
  const { addItem, openCart } = useCart();

  if (!bundles || bundles.length === 0) return null;

  const handleAddBundleToCart = (bundle: BundleCardData) => {
    for (const p of bundle.products) {
      addItem({
        productId: p.id,
        slug: p.slug,
        title: p.title,
        price: p.price,
        extendedPrice: p.extendedPrice,
        flashSalePrice: p.flashSalePrice,
        flashSaleEndsAt: p.flashSaleEndsAt || null,
        isFree: p.isFree,
        fileFormat: p.fileFormat,
        thumbnail: p.thumbnail || undefined,
        licenseType: "STANDARD",
      });
    }
    openCart();
  };

  return (
    <section className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-200 dark:border-white/10 pb-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 border border-indigo-500/25 text-[10px] font-bold uppercase tracking-wider mb-1.5">
            <Layers className="w-3.5 h-3.5" />
            <span>COMBO MUA GÓI SIÊU TIẾT KIỆM</span>
          </div>
          <h2 className={compact ? "text-lg sm:text-xl font-bold text-slate-900" : "text-xl sm:text-3xl font-black text-slate-900 dark:text-white uppercase tracking-tight"}>
            MUA TRỌN BỘ COMBO ASSET
          </h2>
        </div>
        <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
          Tự động trừ tiền Combo trong Giỏ Hàng · Tặng kèm License riêng từng file
        </span>
      </div>

      <div className={`grid gap-5 ${bundles.length === 1 || compact ? "grid-cols-1" : "grid-cols-1 lg:grid-cols-2"}`}>
        {bundles.slice(0, compact ? 2 : 4).map((bundle) => (
          <div
            key={bundle.id}
            className="rounded-3xl bg-white dark:bg-[#0D1528] border border-slate-200 dark:border-indigo-500/30 p-5 sm:p-6 shadow-md hover:shadow-xl transition-all flex flex-col justify-between gap-5"
          >
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    {bundle.badgeText && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black text-[10px] uppercase">
                        <Sparkles className="w-3 h-3" />
                        {bundle.badgeText}
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded-full bg-indigo-500/15 border border-indigo-500/30 text-indigo-600 dark:text-indigo-300 font-mono font-bold text-[10px]">
                      -{bundle.discountPercent}% COMBO
                    </span>
                  </div>
                  <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                    {bundle.title}
                  </h3>
                  {bundle.description && (
                    <p className="text-xs text-slate-600 dark:text-slate-400">{bundle.description}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {bundle.products.map((p) => (
                  <Link
                    key={p.id}
                    href={`/product/${p.slug}`}
                    className="group flex items-center sm:flex-col sm:items-stretch gap-2.5 p-2 rounded-2xl bg-slate-50 dark:bg-[#131C34] border border-slate-200 dark:border-slate-800 hover:border-indigo-400 transition-colors"
                  >
                    <div className="w-20 sm:w-full flex-shrink-0 rounded-xl overflow-hidden">
                      <AdaptiveAspectImage
                        src={p.thumbnail || "https://images.unsplash.com/photo-1542751371-adc38448a05e?w=400"}
                        alt={p.title}
                        defaultRatio={16 / 9}
                        minRatio={1.05}
                        maxRatio={2.05}
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="text-[11px] font-bold text-slate-900 dark:text-white group-hover:text-indigo-500 line-clamp-1">
                        {p.title}
                      </p>
                      <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                        {p.isFree ? "Miễn phí" : formatVND(p.price)}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-baseline gap-2">
                  <span className="text-xl font-black font-mono text-emerald-600 dark:text-emerald-400">
                    {formatVND(bundle.bundlePrice)}
                  </span>
                  <span className="text-xs font-mono text-slate-400 line-through">
                    {formatVND(bundle.originalTotal)}
                  </span>
                </div>
                <span className="text-[11px] font-mono text-amber-600 dark:text-amber-400">
                  Tiết kiệm ngay {formatVND(bundle.savings)} khi mua cả bộ
                </span>
              </div>

              <button
                type="button"
                onClick={() => handleAddBundleToCart(bundle)}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white text-xs font-black flex items-center gap-2 shadow-md transition-all cursor-pointer"
              >
                <ShoppingCart className="w-4 h-4" />
                <span>Mua Trọn Combo ({bundle.products.length} File)</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
