"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { ShoppingCart, Zap, ArrowRight, Flame } from "lucide-react";
import { formatVND } from "@/lib/utils";
import { useCart } from "@/components/cart/CartContext";

interface FlashSaleProduct {
  id: string;
  title: string;
  slug: string;
  price: number;
  extendedPrice?: number | null;
  flashSalePrice?: number | null;
  flashSaleEndsAt?: string | Date | null;
  salesCount: number;
  fileFormat?: string;
  category?: { name: string };
  images?: { imageUrl: string; isThumbnail?: boolean }[];
}

export default function FlashSaleSection({ products }: { products: FlashSaleProduct[] }) {
  const { addItem } = useCart();
  const [timeLeft, setTimeLeft] = useState({ h: "00", m: "00", s: "00", expired: false });

  // Chọn mốc kết thúc sớm nhất từ danh sách flash sale
  const earliestEnd = products.reduce<number | null>((min, p) => {
    if (!p.flashSaleEndsAt) return min;
    const ms = new Date(p.flashSaleEndsAt).getTime();
    if (Number.isNaN(ms)) return min;
    return min === null ? ms : Math.min(min, ms);
  }, null);

  useEffect(() => {
    if (!earliestEnd) return;
    const tick = () => {
      const diff = earliestEnd - Date.now();
      if (diff <= 0) {
        setTimeLeft({ h: "00", m: "00", s: "00", expired: true });
        return;
      }
      const totalSec = Math.floor(diff / 1000);
      const h = String(Math.floor(totalSec / 3600)).padStart(2, "0");
      const m = String(Math.floor((totalSec % 3600) / 60)).padStart(2, "0");
      const s = String(totalSec % 60).padStart(2, "0");
      setTimeLeft({ h, m, s, expired: false });
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [earliestEnd]);

  if (!products || products.length === 0 || timeLeft.expired) return null;

  return (
    <section className="relative rounded-3xl p-[1.5px] bg-gradient-to-r from-rose-500 via-amber-500 to-orange-500 shadow-[0_0_35px_rgba(244,63,94,0.2)]">
      <div className="bg-white dark:bg-[#0B111E] rounded-[23px] p-5 sm:p-6 space-y-5">
        {/* Header with Flash Fire GIF + Countdown */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-rose-500/20 pb-4">
          <div className="flex items-center gap-3">
            <img
              src="/gifs/flash-fire.gif"
              alt="Flash Sale"
              className="w-11 h-11 object-contain flex-shrink-0"
            />
            <div>
              <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-rose-500/15 border border-rose-500/30 text-[10px] font-mono font-black text-rose-500 uppercase">
                <Flame className="w-3 h-3 fill-current" />
                <span>Giờ Vàng Săn Asset Giá Sốc</span>
              </div>
              <h2 className="text-lg sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight uppercase mt-0.5">
                FLASH SALE ĐANG DIỄN RA
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
              Kết thúc sau:
            </span>
            <div className="flex items-center gap-1.5 font-mono font-black text-sm">
              {[timeLeft.h, timeLeft.m, timeLeft.s].map((unit, idx) => (
                <React.Fragment key={idx}>
                  <span className="px-2.5 py-1.5 rounded-lg bg-gradient-to-b from-rose-500 to-orange-600 text-white shadow-md min-w-[36px] text-center">
                    {unit}
                  </span>
                  {idx < 2 && <span className="text-rose-500 font-black">:</span>}
                </React.Fragment>
              ))}
            </div>
          </div>
        </div>

        {/* Grid Flash Sale Items */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {products.slice(0, 4).map((p) => {
            const flashPrice = p.flashSalePrice ?? p.price;
            const discount =
              p.price > 0 && flashPrice < p.price
                ? Math.round(((p.price - flashPrice) / p.price) * 100)
                : 0;
            const thumb =
              p.images?.find((i) => i.isThumbnail)?.imageUrl ||
              p.images?.[0]?.imageUrl ||
              "https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800";

            return (
              <div
                key={p.id}
                className="group bg-slate-50 dark:bg-[#131C34] border border-slate-200 dark:border-rose-500/25 hover:border-rose-400 rounded-2xl overflow-hidden flex flex-col justify-between transition-all hover:-translate-y-1 shadow-sm hover:shadow-lg"
              >
                <Link href={`/product/${p.slug}`} className="relative aspect-[16/9] overflow-hidden block bg-slate-950">
                  <img
                    src={thumb}
                    alt=""
                    aria-hidden="true"
                    className="absolute inset-0 w-full h-full object-cover blur-xl scale-110 opacity-35 pointer-events-none"
                  />
                  <img
                    src={thumb}
                    alt={p.title}
                    className="relative z-[1] w-full h-full object-contain group-hover:scale-[1.03] transition-transform duration-500"
                  />
                  {discount > 0 && (
                    <span className="absolute top-2 right-2 px-2 py-0.5 rounded-lg bg-rose-600 text-white font-mono font-black text-[11px] shadow">
                      -{discount}%
                    </span>
                  )}
                  <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-black/75 text-amber-300 font-mono text-[10px] font-bold flex items-center gap-1">
                    <Zap className="w-3 h-3 fill-current" />
                    <span>{p.fileFormat || ".rbxm"}</span>
                  </span>
                </Link>

                <div className="p-3.5 space-y-2.5 flex-1 flex flex-col justify-between">
                  <div>
                    <Link
                      href={`/product/${p.slug}`}
                      className="text-xs font-bold text-slate-900 dark:text-white hover:text-rose-500 line-clamp-1"
                    >
                      {p.title}
                    </Link>
                    <div className="flex items-baseline gap-2 mt-1">
                      <span className="text-base font-black font-mono text-rose-500">
                        {flashPrice === 0 ? "Miễn phí" : formatVND(flashPrice)}
                      </span>
                      {p.price > flashPrice && (
                        <span className="text-[11px] font-mono text-slate-400 line-through">
                          {formatVND(p.price)}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Thanh tiến độ bán chạy */}
                  <div className="space-y-1">
                    <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-[#090F1D] overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-rose-500 to-amber-400 rounded-full"
                        style={{ width: `${Math.min(92, Math.max(35, (p.salesCount || 12) * 3))}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-[10px] font-mono text-slate-500 dark:text-slate-400">
                      <span>Đã săn: {p.salesCount || 1} suất</span>
                      <span className="text-amber-500 font-bold">Sắp hết ưu đãi</span>
                    </div>
                  </div>

                  <div className="flex gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        addItem({
                          productId: p.id,
                          slug: p.slug,
                          title: p.title,
                          price: p.price,
                          extendedPrice: p.extendedPrice,
                          flashSalePrice: p.flashSalePrice,
                          flashSaleEndsAt: p.flashSaleEndsAt ? String(p.flashSaleEndsAt) : null,
                          fileFormat: p.fileFormat,
                          thumbnail: thumb,
                          licenseType: "STANDARD",
                        })
                      }
                      className="flex-1 py-2 rounded-xl bg-gradient-to-r from-rose-500 to-orange-500 hover:from-rose-400 hover:to-orange-400 text-white font-bold text-[11px] flex items-center justify-center gap-1.5 shadow cursor-pointer"
                    >
                      <ShoppingCart className="w-3.5 h-3.5" />
                      <span>Thêm Giỏ</span>
                    </button>
                    <Link
                      href={`/product/${p.slug}`}
                      className="px-3 py-2 rounded-xl bg-slate-200 dark:bg-[#1D2B4C] hover:bg-slate-300 dark:hover:bg-[#263862] text-slate-800 dark:text-white text-[11px] font-bold flex items-center"
                      title="Xem chi tiết"
                    >
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
