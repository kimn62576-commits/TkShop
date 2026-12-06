"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Package, Sparkles, Ticket, Wallet, Eye, X, CheckCircle2 } from "lucide-react";
import { formatVND } from "@/lib/utils";
import { AdaptiveAspectImage } from "@/components/ui/AutoFitImage";
import type { GachaRarity, ModelPack, PackTheme } from "@/lib/gacha-shared";

export interface EnrichedPackItem {
  id: string;
  itemType?: "PRODUCT" | "WALLET" | "COUPON" | "TICKET" | "CUSTOM";
  productId: string;
  rarity: GachaRarity;
  weight: number;
  probabilityPercent: number;
  rarityMeta: { label: string; color: string; badgeClass: string; borderClass: string; glowClass: string };
  product: {
    id: string;
    title: string;
    slug: string;
    price: number;
    fileFormat: string;
    thumbnail: string;
  };
}

export interface EnrichedModelPack extends Omit<ModelPack, "items"> {
  items: EnrichedPackItem[];
}

interface ModelPackOpenerProps {
  enabled: boolean;
  packs: EnrichedModelPack[];
  loggedIn: boolean;
  walletBalance: number;
  spinTickets: number;
  ownedProductIds: string[];
  onPackOpened: (result: any) => void;
  onOpenDeposit?: () => void;
}

const THEME_STYLES: Record<
  PackTheme,
  { border: string; badge: string; button: string; glow: string }
> = {
  sky: {
    border: "border-sky-500/35 hover:border-sky-400",
    badge: "bg-sky-500 text-slate-950",
    button: "from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white",
    glow: "from-sky-500/15 via-transparent to-blue-500/10",
  },
  amber: {
    border: "border-amber-500/45 hover:border-amber-400",
    badge: "bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950",
    button: "from-amber-400 via-orange-500 to-amber-400 hover:from-amber-300 hover:to-orange-400 text-slate-950",
    glow: "from-amber-500/20 via-transparent to-orange-500/10",
  },
  rose: {
    border: "border-rose-500/45 hover:border-rose-400",
    badge: "bg-gradient-to-r from-rose-500 to-pink-600 text-white",
    button: "from-rose-500 to-pink-600 hover:from-rose-400 hover:to-pink-500 text-white",
    glow: "from-rose-500/20 via-transparent to-pink-500/10",
  },
  purple: {
    border: "border-purple-500/45 hover:border-purple-400",
    badge: "bg-gradient-to-r from-purple-500 to-indigo-600 text-white",
    button: "from-purple-500 to-indigo-600 hover:from-purple-400 hover:to-indigo-500 text-white",
    glow: "from-purple-500/20 via-transparent to-indigo-500/10",
  },
  emerald: {
    border: "border-emerald-500/45 hover:border-emerald-400",
    badge: "bg-emerald-500 text-slate-950",
    button: "from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white",
    glow: "from-emerald-500/20 via-transparent to-teal-500/10",
  },
};

export default function ModelPackOpener({
  enabled,
  packs,
  loggedIn,
  walletBalance,
  spinTickets,
  ownedProductIds,
  onPackOpened,
  onOpenDeposit,
}: ModelPackOpenerProps) {
  const [inspectPack, setInspectPack] = useState<EnrichedModelPack | null>(null);
  const [openingPack, setOpeningPack] = useState<EnrichedModelPack | null>(null);
  const [reelItems, setReelItems] = useState<EnrichedPackItem[]>([]);
  const [reelTranslateX, setReelTranslateX] = useState(0);
  const [reelSpinning, setReelSpinning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);

  const ownedSet = useMemo(() => new Set(ownedProductIds), [ownedProductIds]);

  const handleOpenPack = async (pack: EnrichedModelPack, useTicket: boolean) => {
    if (reelSpinning || pack.items.length === 0) return;
    setError(null);

    try {
      const res = await fetch("/api/gacha/pack", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ packId: pack.id, useTicket }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Không thể mở Pack Model");
      }

      const wonItemMatched =
        pack.items.find(
          (it) =>
            it.id === data.winningItem?.id ||
            (Boolean(it.productId) && it.productId === data.wonProduct?.id)
        ) || {
          ...data.winningItem,
          probabilityPercent: 0,
          rarityMeta: {
            label: data.winningItem?.rarity || "RARE",
            color: "#F59E0B",
            badgeClass: "bg-amber-500/20 text-amber-300 border-amber-400/50",
            borderClass: "border-amber-400/70",
            glowClass: "shadow-amber-500/40",
          },
          product: data.wonProduct,
        };

      // Dựng dải 40 thẻ cuộn unboxing đặt phần tử trúng thưởng cố định tại vị trí index 32
      const WIN_INDEX = 32;
      const strip: EnrichedPackItem[] = [];
      for (let i = 0; i < 40; i++) {
        if (i === WIN_INDEX) {
          strip.push(wonItemMatched);
        } else {
          strip.push(pack.items[Math.floor(Math.random() * pack.items.length)]);
        }
      }

      setInspectPack(null);
      setOpeningPack(pack);
      setReelItems(strip);
      setReelTranslateX(0);
      setReelSpinning(false);

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          const vpWidth = viewportRef.current?.clientWidth || 640;
          const cardWidth = 148;
          const gap = 12;
          const step = cardWidth + gap;
          const centerOfWinner = WIN_INDEX * step + cardWidth / 2;
          const nudge = (Math.random() - 0.5) * 44;
          const targetX = -(centerOfWinner - vpWidth / 2 + nudge);
          setReelSpinning(true);
          setReelTranslateX(targetX);
        });
      });

      setTimeout(() => {
        setOpeningPack(null);
        setReelSpinning(false);
        onPackOpened(data);
      }, 5200);
    } catch (err: any) {
      setError(err.message || "Lỗi mở Pack");
    }
  };

  if (!enabled) {
    return (
      <div className="p-8 rounded-3xl bg-slate-900/90 border border-slate-800 text-center text-slate-400 text-sm">
        Tính năng Mở Pack Model hiện đang được Admin bảo trì.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-500/15 border border-sky-400/35 text-sky-300 text-[11px] font-black uppercase tracking-wider mb-2">
            <Package className="w-3.5 h-3.5" />
            <span>Mở Pack Model Roblox</span>
          </span>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
            Khui Hòm Tài Nguyên — Rinh Siêu Phẩm Giá Hời
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
            Mỗi Pack đảm bảo rơi 100% một Model trong danh sách (tặng kèm License Key vĩnh viễn hoặc hoàn tiền nếu đã sở hữu).
          </p>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/35 text-rose-500 dark:text-rose-300 text-xs font-semibold">
          {error}
        </div>
      )}

      {packs.length === 0 ? (
        <div className="p-10 rounded-3xl bg-white dark:bg-[#0D1528] border border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500">
          Hiện chưa có Pack Model nào đang mở bán.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {packs.map((pack) => {
            const theme = THEME_STYLES[pack.theme] || THEME_STYLES.sky;
            const maxValProduct = pack.items.reduce(
              (best, cur) => (cur.product.price > (best?.product.price || 0) ? cur : best),
              pack.items[0]
            );
            const coverSrc =
              pack.coverImageUrl ||
              maxValProduct?.product.thumbnail ||
              "https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800";

            return (
              <div
                key={pack.id}
                className={`relative rounded-3xl bg-white dark:bg-[#0D1528] border-2 ${theme.border} overflow-hidden shadow-xl transition-all flex flex-col justify-between`}
              >
                <div
                  className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${theme.glow}`}
                />

                <div className="relative p-5 sm:p-6 space-y-4">
                  {/* Top Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${theme.badge}`}>
                          {pack.badgeText}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-mono font-bold">
                          {pack.items.length} Phần thưởng bên trong
                        </span>
                      </div>
                      <h3 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white pt-1">
                        {pack.name}
                      </h3>
                    </div>

                    <div className="text-right flex-shrink-0">
                      <span className="text-[10px] font-mono text-slate-500 uppercase block">Giá mở Pack</span>
                      <span className="text-xl font-black font-mono text-amber-500">
                        {pack.price === 0 ? "Miễn Phí" : formatVND(pack.price)}
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-400">{pack.description}</p>

                  {/* Preview ảnh bìa Pack + Danh sách thu gọn 4 model nổi bật */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                    <div className="sm:col-span-5 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700">
                      <AdaptiveAspectImage
                        src={coverSrc}
                        alt={pack.name}
                        defaultRatio={16 / 10}
                        minRatio={1.0}
                        maxRatio={1.95}
                      />
                    </div>
                    <div className="sm:col-span-7 grid grid-cols-2 gap-2">
                      {pack.items.slice(0, 4).map((it) => (
                        <div
                          key={it.id}
                          className={`p-2 rounded-xl bg-slate-50 dark:bg-[#131C34] border ${it.rarityMeta.borderClass} space-y-1`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-black border ${it.rarityMeta.badgeClass}`}
                            >
                              {it.rarityMeta.label}
                            </span>
                            <span className="text-[10px] font-mono font-bold text-sky-500">
                              {it.probabilityPercent}%
                            </span>
                          </div>
                          <p className="text-[11px] font-bold text-slate-900 dark:text-white line-clamp-1">
                            {it.product.title}
                          </p>
                          <p className="text-[10px] font-mono text-slate-500">
                            {it.itemType && it.itemType !== "PRODUCT" && it.product.price <= 0
                              ? it.product.fileFormat
                              : formatVND(it.product.price)}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Footer Action Bar */}
                <div className="relative px-5 sm:px-6 py-4 bg-slate-50 dark:bg-[#090F1E] border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
                  <button
                    type="button"
                    onClick={() => setInspectPack(pack)}
                    className="px-3.5 py-2 rounded-xl bg-white dark:bg-[#162036] hover:bg-slate-100 dark:hover:bg-[#1E2B48] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5 text-sky-400" />
                    <span>Soi Tỉ Lệ ({pack.items.length})</span>
                  </button>

                  {!loggedIn ? (
                    <Link
                      href="/login?redirect=/gacha"
                      className={`px-4 py-2 rounded-xl bg-gradient-to-r ${theme.button} text-xs font-black shadow-md`}
                    >
                      Đăng Nhập Để Mở Pack →
                    </Link>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      {pack.acceptTicketCost > 0 && (
                        <button
                          type="button"
                          disabled={reelSpinning || spinTickets < pack.acceptTicketCost}
                          onClick={() => handleOpenPack(pack, true)}
                          className="px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-600 dark:text-amber-300 text-xs font-black flex items-center gap-1.5 disabled:opacity-45 cursor-pointer"
                        >
                          <Ticket className="w-3.5 h-3.5" />
                          <span>Đổi {pack.acceptTicketCost} Vé</span>
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={reelSpinning}
                        onClick={() => {
                          if (pack.price > 0 && walletBalance < pack.price && onOpenDeposit) {
                            onOpenDeposit();
                            return;
                          }
                          handleOpenPack(pack, false);
                        }}
                        className={`px-4 py-2 rounded-xl bg-gradient-to-r ${theme.button} text-xs font-black shadow-lg flex items-center gap-1.5 cursor-pointer disabled:opacity-50`}
                      >
                        <Wallet className="w-3.5 h-3.5" />
                        <span>
                          {pack.price > 0 && walletBalance < pack.price
                            ? `Nạp Ví (${formatVND(pack.price)})`
                            : `Mở Pack (${formatVND(pack.price)})`}
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Soi Danh Sách Model & Tỉ Lệ Trong Pack */}
      {inspectPack && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          onClick={() => setInspectPack(null)}
        >
          <div
            className="w-full max-w-2xl rounded-3xl bg-[#0D1528] border border-slate-700 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-base font-black text-white">{inspectPack.name}</h3>
                <p className="text-[11px] text-slate-400">
                  Toàn bộ danh sách Model có thể rơi ra và tỉ lệ chính xác từng món
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectPack(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[65dvh] overflow-y-auto">
              {inspectPack.items.map((it) => {
                const isOwned =
                  (!it.itemType || it.itemType === "PRODUCT") && ownedSet.has(it.product.id);
                return (
                  <div
                    key={it.id}
                    className={`p-3 rounded-2xl bg-[#131C34] border ${it.rarityMeta.borderClass} flex gap-3 items-center`}
                  >
                    <img
                      src={it.product.thumbnail}
                      alt={it.product.title}
                      className="w-16 h-12 rounded-xl object-contain bg-slate-950 flex-shrink-0"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-black border ${it.rarityMeta.badgeClass}`}
                        >
                          {it.rarityMeta.label}
                        </span>
                        <span className="text-xs font-mono font-black text-sky-400">
                          {it.probabilityPercent}%
                        </span>
                      </div>
                      <p className="text-xs font-bold text-white truncate">{it.product.title}</p>
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="font-mono text-amber-300">
                          {it.itemType && it.itemType !== "PRODUCT" && it.product.price <= 0
                            ? it.product.fileFormat
                            : formatVND(it.product.price)}
                        </span>
                        {isOwned && (
                          <span className="text-emerald-400 font-bold flex items-center gap-0.5">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Đã sở hữu</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="px-5 py-3.5 bg-[#090F1E] border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
              <span>
                Trùng Model đã có: hoàn ngay{" "}
                <strong className="text-emerald-400">{inspectPack.duplicateCashbackPercent}%</strong>
              </span>
              {loggedIn && (
                <button
                  type="button"
                  onClick={() => handleOpenPack(inspectPack, false)}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black cursor-pointer"
                >
                  Mở Pack Ngay ({formatVND(inspectPack.price)})
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Cuộn Thẻ Unboxing (Crate Roll CS:GO / Roblox Style) */}
      {openingPack && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
          <div className="w-full max-w-3xl rounded-3xl bg-[#0B111E] border-2 border-amber-400/50 p-6 sm:p-8 space-y-6 shadow-[0_0_60px_rgba(245,158,11,0.3)]">
            <div className="text-center space-y-1">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 text-xs font-black uppercase tracking-wider">
                <Sparkles className="w-4 h-4 animate-spin" />
                <span>Đang Khui {openingPack.name}...</span>
              </span>
              <p className="text-xs text-slate-400">Chúc bạn mở trúng siêu phẩm Huyền Thoại!</p>
            </div>

            <div
              ref={viewportRef}
              className="relative w-full h-48 rounded-2xl bg-[#070B14] border border-slate-800 overflow-hidden flex items-center"
            >
              {/* Kim chỉ ở chính giữa */}
              <div className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-[3px] bg-gradient-to-b from-amber-300 via-rose-500 to-amber-300 z-20 shadow-[0_0_15px_rgba(245,158,11,0.9)]" />
              <div className="absolute top-1 left-1/2 -translate-x-1/2 z-20 w-0 h-0 border-l-[8px] border-r-[8px] border-t-[10px] border-l-transparent border-r-transparent border-t-amber-400" />
              <div className="absolute bottom-1 left-1/2 -translate-x-1/2 z-20 w-0 h-0 border-l-[8px] border-r-[8px] border-b-[10px] border-l-transparent border-r-transparent border-b-amber-400" />

              {/* Băng chuyền thẻ Model */}
              <div
                style={{
                  transform: `translateX(${reelTranslateX}px)`,
                  transition: reelSpinning
                    ? "transform 5.0s cubic-bezier(0.08, 0.88, 0.16, 1)"
                    : "none",
                }}
                className="flex items-center gap-3 px-0"
              >
                {reelItems.map((it, idx) => (
                  <div
                    key={`${it.id}-${idx}`}
                    className={`w-[148px] h-36 flex-shrink-0 rounded-2xl bg-[#111A30] border-2 ${it.rarityMeta.borderClass} p-2 flex flex-col justify-between shadow-lg`}
                  >
                    <div className="h-20 w-full rounded-xl bg-slate-950 overflow-hidden flex items-center justify-center">
                      <img
                        src={it.product.thumbnail}
                        alt={it.product.title}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div>
                      <span
                        className={`inline-block px-1.5 py-0.5 rounded text-[8px] font-black border ${it.rarityMeta.badgeClass}`}
                      >
                        {it.rarityMeta.label}
                      </span>
                      <p className="text-[11px] font-bold text-white truncate mt-0.5">
                        {it.product.title}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
