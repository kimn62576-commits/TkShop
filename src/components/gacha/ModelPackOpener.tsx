"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  Package,
  Sparkles,
  Ticket,
  Wallet,
  Eye,
  X,
  CheckCircle2,
  Volume2,
  VolumeX,
  FastForward,
  Scissors,
} from "lucide-react";
import { formatVND } from "@/lib/utils";
import type { GachaRarity, ModelPack, PackTheme } from "@/lib/gacha-shared";
import {
  playPackChargeSfx,
  playPackRevealSfx,
  playPackTearSfx,
  unlockGachaAudio,
} from "@/lib/pack-sfx";
import {
  acquireGachaRevealLock,
  releaseGachaRevealLock,
} from "@/lib/gacha-reveal-lock";

export interface EnrichedPackItem {
  id: string;
  itemType?: "PRODUCT" | "WALLET" | "COUPON" | "TICKET" | "CUSTOM";
  productId: string;
  rarity: GachaRarity;
  weight: number;
  probabilityPercent: number;
  rarityMeta: {
    label: string;
    color: string;
    badgeClass: string;
    borderClass: string;
    glowClass: string;
  };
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
  soundMuted?: boolean;
  onToggleMute?: () => void;
  onPackOpened: (result: any) => void;
  onOpenDeposit?: () => void;
}

type OpeningPhase = "READY" | "CHARGING" | "TEARING" | "REVEALING";

const THEME_STYLES: Record<
  PackTheme,
  {
    border: string;
    badge: string;
    button: string;
    glow: string;
    stageRadial: string;
    tearBeam: string;
  }
> = {
  emerald: {
    border: "border-emerald-500/45 hover:border-emerald-400",
    badge: "bg-gradient-to-r from-emerald-400 to-green-500 text-slate-950",
    button:
      "from-emerald-400 to-green-600 hover:from-emerald-300 hover:to-green-500 text-slate-950",
    glow: "from-emerald-500/18 via-transparent to-green-500/10",
    stageRadial: "rgba(34, 197, 94, 0.28)",
    tearBeam: "from-emerald-300 via-white to-green-400",
  },
  sky: {
    border: "border-sky-500/45 hover:border-sky-400",
    badge: "bg-gradient-to-r from-sky-400 to-blue-600 text-white",
    button:
      "from-sky-400 to-blue-600 hover:from-sky-300 hover:to-blue-500 text-white",
    glow: "from-sky-500/18 via-transparent to-blue-500/10",
    stageRadial: "rgba(56, 189, 248, 0.3)",
    tearBeam: "from-sky-300 via-white to-blue-400",
  },
  diamond: {
    border:
      "border-cyan-200/70 dark:border-cyan-300/60 hover:border-white shadow-[0_0_28px_rgba(165,243,252,0.18)]",
    badge:
      "bg-gradient-to-r from-white via-cyan-200 to-rose-200 text-slate-950",
    button:
      "from-cyan-300 via-white to-rose-300 hover:from-cyan-200 hover:to-rose-200 text-slate-950",
    glow: "from-cyan-400/20 via-white/5 to-rose-500/15",
    stageRadial: "rgba(224, 242, 254, 0.34)",
    tearBeam: "from-cyan-200 via-white to-rose-300",
  },
  amber: {
    border: "border-amber-500/45 hover:border-amber-400",
    badge: "bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950",
    button:
      "from-amber-400 via-orange-500 to-amber-400 hover:from-amber-300 hover:to-orange-400 text-slate-950",
    glow: "from-amber-500/20 via-transparent to-orange-500/10",
    stageRadial: "rgba(245, 158, 11, 0.3)",
    tearBeam: "from-amber-300 via-white to-orange-400",
  },
  rose: {
    border: "border-rose-500/45 hover:border-rose-400",
    badge: "bg-gradient-to-r from-rose-500 to-pink-600 text-white",
    button:
      "from-rose-500 to-pink-600 hover:from-rose-400 hover:to-pink-500 text-white",
    glow: "from-rose-500/20 via-transparent to-pink-500/10",
    stageRadial: "rgba(244, 63, 94, 0.3)",
    tearBeam: "from-rose-300 via-white to-pink-400",
  },
  purple: {
    border: "border-purple-500/45 hover:border-purple-400",
    badge: "bg-gradient-to-r from-purple-500 to-indigo-600 text-white",
    button:
      "from-purple-500 to-indigo-600 hover:from-purple-400 hover:to-indigo-500 text-white",
    glow: "from-purple-500/20 via-transparent to-indigo-500/10",
    stageRadial: "rgba(168, 85, 247, 0.3)",
    tearBeam: "from-purple-300 via-white to-indigo-400",
  },
};

const RARITY_BURST_GLOW: Record<GachaRarity, string> = {
  COMMON: "rgba(16, 185, 129, 0.48)",
  RARE: "rgba(56, 189, 248, 0.55)",
  EPIC: "rgba(168, 85, 247, 0.62)",
  LEGENDARY: "rgba(245, 158, 11, 0.72)",
  MYTHIC: "rgba(244, 63, 94, 0.75)",
};

export default function ModelPackOpener({
  enabled,
  packs,
  loggedIn,
  walletBalance,
  spinTickets,
  ownedProductIds,
  soundMuted,
  onToggleMute,
  onPackOpened,
  onOpenDeposit,
}: ModelPackOpenerProps) {
  const [inspectPack, setInspectPack] = useState<EnrichedModelPack | null>(null);
  const [openingPack, setOpeningPack] = useState<EnrichedModelPack | null>(null);
  const [phase, setPhase] = useState<OpeningPhase>("READY");
  const [pendingOutcome, setPendingOutcome] = useState<any>(null);
  const [wonCardItem, setWonCardItem] = useState<EnrichedPackItem | null>(null);
  const [isOpeningBusy, setIsOpeningBusy] = useState(false);
  const [localMuted, setLocalMuted] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const muted = soundMuted !== undefined ? soundMuted : localMuted;
  const toggleMute = () => {
    if (onToggleMute) {
      onToggleMute();
    } else {
      setLocalMuted((m) => !m);
    }
  };

  const timersRef = useRef<number[]>([]);
  const ownedSet = useMemo(() => new Set(ownedProductIds), [ownedProductIds]);

  const clearSequenceTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    setMounted(true);
    return () => {
      clearSequenceTimers();
      releaseGachaRevealLock("pack");
    };
  }, []);

  const schedulePhase = (fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
  };

  const finishOpening = (outcome: any) => {
    clearSequenceTimers();
    setOpeningPack(null);
    setPendingOutcome(null);
    setWonCardItem(null);
    setIsOpeningBusy(false);
    releaseGachaRevealLock("pack");
    onPackOpened(outcome);
  };

  const handleTapToOpenPack = () => {
    if (phase !== "READY" || !pendingOutcome || !wonCardItem) return;
    unlockGachaAudio(muted);
    clearSequenceTimers();
    setPhase("CHARGING");
    playPackChargeSfx(muted);

    schedulePhase(() => {
      setPhase("TEARING");
      playPackTearSfx(muted);
    }, 360);

    schedulePhase(() => {
      setPhase("REVEALING");
      playPackRevealSfx(
        wonCardItem.rarity || pendingOutcome?.play?.rarity || "RARE",
        muted
      );
    }, 1350);

    schedulePhase(() => {
      finishOpening(pendingOutcome);
    }, 3750);
  };

  const handleOpenPack = async (pack: EnrichedModelPack, useTicket: boolean) => {
    if (isOpeningBusy || pack.items.length === 0) return;
    setError(null);
    setIsOpeningBusy(true);
    acquireGachaRevealLock("pack");
    unlockGachaAudio(muted);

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

      const matchedItem: EnrichedPackItem =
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

      clearSequenceTimers();
      setInspectPack(null);
      setOpeningPack(pack);
      setPendingOutcome(data);
      setWonCardItem(matchedItem);
      setPhase("READY");
    } catch (err: any) {
      setIsOpeningBusy(false);
      releaseGachaRevealLock("pack");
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

  const gridColsClass =
    packs.length >= 3
      ? "grid-cols-1 md:grid-cols-2 xl:grid-cols-3"
      : "grid-cols-1 lg:grid-cols-2";

  const activeTheme = openingPack
    ? THEME_STYLES[openingPack.theme] || THEME_STYLES.sky
    : THEME_STYLES.sky;
  const activeCoverSrc =
    openingPack?.coverImageUrl ||
    openingPack?.items[0]?.product.thumbnail ||
    "/packs/pack-thuong.png";
  const revealRarity: GachaRarity = wonCardItem?.rarity || "RARE";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-500/15 border border-sky-400/35 text-sky-300 text-[11px] font-black uppercase tracking-wider mb-2">
            <Package className="w-3.5 h-3.5" />
            <span>Mở Pack Model Roblox</span>
          </span>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
            Xé Túi Foil — Săn Siêu Phẩm Theo Cấp Độ Pack
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
            Mỗi Pack đảm bảo rơi 100% một Model trong túi và cấp ngay License Key vĩnh viễn vào Kho Asset của bạn.
          </p>
        </div>

        <button
          type="button"
          onClick={toggleMute}
          className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#0D1528] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          title={muted ? "Bật âm thanh xé pack" : "Tắt âm thanh xé pack"}
        >
          {muted ? (
            <VolumeX className="w-3.5 h-3.5 text-rose-400" />
          ) : (
            <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
          )}
          <span>{muted ? "Âm thanh: Tắt" : "Âm thanh: Bật"}</span>
        </button>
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
        <div className={`grid gap-6 ${gridColsClass}`}>
          {packs.map((pack) => {
            const theme = THEME_STYLES[pack.theme] || THEME_STYLES.sky;
            const maxValProduct = pack.items.reduce(
              (best, cur) =>
                cur.product.price > (best?.product.price || 0) ? cur : best,
              pack.items[0]
            );
            const coverSrc =
              pack.coverImageUrl ||
              maxValProduct?.product.thumbnail ||
              "/packs/pack-thuong.png";

            return (
              <div
                key={pack.id}
                className={`group relative rounded-3xl bg-white dark:bg-[#0D1528] border-2 ${theme.border} overflow-hidden shadow-xl transition-all flex flex-col justify-between`}
              >
                <div
                  className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${theme.glow}`}
                />

                <div className="relative p-5 space-y-4">
                  {/* Top Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wide ${theme.badge}`}
                        >
                          {pack.badgeText}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-mono font-bold">
                          {pack.items.length} món
                        </span>
                      </div>
                      <h3 className="text-lg font-black text-slate-900 dark:text-white pt-1 truncate">
                        {pack.name}
                      </h3>
                    </div>

                    <div className="text-right flex-shrink-0">
                      <span className="text-[10px] font-mono text-slate-500 uppercase block">
                        Giá mở Pack
                      </span>
                      <span className="text-lg font-black font-mono text-amber-500">
                        {pack.price === 0 ? "Miễn Phí" : formatVND(pack.price)}
                      </span>
                    </div>
                  </div>

                  {/* Upright 3D Foil Pouch Stage */}
                  <div className="relative h-64 sm:h-72 rounded-2xl bg-[#070B14] border border-slate-800/90 overflow-hidden flex items-center justify-center p-3">
                    <div
                      className="pointer-events-none absolute inset-0"
                      style={{
                        background: `radial-gradient(circle at 50% 52%, ${theme.stageRadial} 0%, transparent 68%)`,
                      }}
                    />
                    <div className="pointer-events-none absolute inset-0 overflow-hidden">
                      <div className="w-1/2 h-full bg-gradient-to-r from-transparent via-white/10 to-transparent animate-gacha-shine" />
                    </div>
                    <img
                      src={coverSrc}
                      alt={pack.name}
                      className="relative z-10 h-[92%] w-auto max-w-full object-contain drop-shadow-[0_18px_28px_rgba(0,0,0,0.75)] transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-1 animate-pack-float"
                    />
                    <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 w-36 h-3 rounded-full bg-black/65" />
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 min-h-[2rem]">
                    {pack.description}
                  </p>

                  {/* 4 Phần thưởng tiêu biểu trong túi */}
                  <div className="grid grid-cols-2 gap-2">
                    {pack.items.slice(0, 4).map((it) => (
                      <div
                        key={it.id}
                        className={`p-2 rounded-xl bg-slate-50 dark:bg-[#131C34] border ${it.rarityMeta.borderClass} space-y-0.5`}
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
                          {it.itemType &&
                          it.itemType !== "PRODUCT" &&
                          it.product.price <= 0
                            ? it.product.fileFormat
                            : formatVND(it.product.price)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Footer Action Bar */}
                <div className="relative px-5 py-3.5 bg-slate-50 dark:bg-[#090F1E] border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setInspectPack(pack)}
                    className="px-3 py-2 rounded-xl bg-white dark:bg-[#162036] hover:bg-slate-100 dark:hover:bg-[#1E2B48] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5 text-sky-400" />
                    <span>Soi Tỉ Lệ</span>
                  </button>

                  {!loggedIn ? (
                    <Link
                      href="/login?redirect=/gacha"
                      className={`px-4 py-2 rounded-xl bg-gradient-to-r ${theme.button} text-xs font-black shadow-md`}
                    >
                      Đăng Nhập Mở Pack →
                    </Link>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      {pack.acceptTicketCost > 0 && (
                        <button
                          type="button"
                          disabled={isOpeningBusy || spinTickets < pack.acceptTicketCost}
                          onClick={() => handleOpenPack(pack, true)}
                          className="px-3 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-600 dark:text-amber-300 text-xs font-black flex items-center gap-1 disabled:opacity-45 cursor-pointer"
                        >
                          <Ticket className="w-3.5 h-3.5" />
                          <span>{pack.acceptTicketCost} Vé</span>
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={isOpeningBusy}
                        onClick={() => {
                          if (pack.price > 0 && walletBalance < pack.price && onOpenDeposit) {
                            onOpenDeposit();
                            return;
                          }
                          handleOpenPack(pack, false);
                        }}
                        className={`px-3.5 py-2 rounded-xl bg-gradient-to-r ${theme.button} text-xs font-black shadow-lg flex items-center gap-1.5 cursor-pointer disabled:opacity-50`}
                      >
                        <Wallet className="w-3.5 h-3.5" />
                        <span>
                          {pack.price > 0 && walletBalance < pack.price
                            ? `Nạp (${formatVND(pack.price)})`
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
      {mounted &&
        inspectPack &&
        createPortal(
          <div
            className="fixed inset-0 z-[95] !m-0 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
            onClick={() => setInspectPack(null)}
          >
          <div
            className="w-full max-w-2xl rounded-3xl bg-[#0D1528] border border-slate-700 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                {inspectPack.coverImageUrl && (
                  <img
                    src={inspectPack.coverImageUrl}
                    alt={inspectPack.name}
                    className="w-10 h-14 rounded-lg object-contain bg-slate-950 border border-slate-700 p-0.5"
                  />
                )}
                <div>
                  <h3 className="text-base font-black text-white">{inspectPack.name}</h3>
                  <p className="text-[11px] text-slate-400">
                    Toàn bộ vật phẩm có thể rơi ra &amp; tỉ lệ chính xác từng món
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectPack(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[60dvh] overflow-y-auto">
              {inspectPack.items.map((it) => {
                const isOwned =
                  (!it.itemType || it.itemType === "PRODUCT") &&
                  ownedSet.has(it.product.id);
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
                      <p className="text-xs font-bold text-white truncate">
                        {it.product.title}
                      </p>
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="font-mono text-amber-300">
                          {it.itemType &&
                          it.itemType !== "PRODUCT" &&
                          it.product.price <= 0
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
                Đảm bảo 100%{" "}
                <strong className="text-emerald-400">
                  nhận trực tiếp Model + License Key
                </strong>
              </span>
              {loggedIn && (
                <button
                  type="button"
                  onClick={() => handleOpenPack(inspectPack, false)}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black cursor-pointer"
                >
                  Xé Túi Mở Ngay ({formatVND(inspectPack.price)})
                </button>
              )}
            </div>
          </div>
        </div>,
          document.body
        )}

      {/* Sân Khấu Animation Xé Túi Foil & Lật Thẻ 3D Như Thật */}
      {mounted &&
        openingPack &&
        createPortal(
          <div className="fixed inset-0 z-[95] !m-0 flex items-center justify-center p-4 bg-black/90">
          <div className="relative w-full max-w-xl rounded-3xl bg-gradient-to-b from-[#0E172E] via-[#080E1D] to-[#050811] border border-slate-700/90 p-5 sm:p-7 shadow-2xl overflow-hidden">
            {/* Radial Burst Glow Behind Pouch / Card */}
            <div
              className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${
                phase === "READY" || phase === "CHARGING"
                  ? "opacity-60"
                  : "opacity-100 animate-pack-burst"
              }`}
              style={{
                background:
                  phase === "REVEALING"
                    ? `radial-gradient(circle at 50% 48%, ${RARITY_BURST_GLOW[revealRarity]} 0%, transparent 65%)`
                    : `radial-gradient(circle at 50% 50%, ${activeTheme.stageRadial} 0%, transparent 65%)`,
              }}
            />

            {/* Top Controls */}
            <div className="relative z-20 flex items-center justify-between gap-2 mb-3">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider ${activeTheme.badge}`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{openingPack.name}</span>
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleMute}
                  className="p-2 rounded-xl bg-slate-900/80 border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
                  title="Bật / tắt âm thanh"
                >
                  {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
                {pendingOutcome && (
                  <button
                    type="button"
                    onClick={() => finishOpening(pendingOutcome)}
                    className="px-3 py-1.5 rounded-xl bg-slate-900/85 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <FastForward className="w-3.5 h-3.5" />
                    <span>Nhận ngay</span>
                  </button>
                )}
              </div>
            </div>

            {/* Interactive Rip & Reveal Stage */}
            <div className="relative z-10 h-[400px] sm:h-[430px] flex flex-col items-center justify-center">
              {/* Physical Split Foil Pouch */}
              <div
                role={phase === "READY" ? "button" : undefined}
                tabIndex={phase === "READY" ? 0 : undefined}
                onClick={handleTapToOpenPack}
                onKeyDown={(e) => {
                  if (phase === "READY" && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    handleTapToOpenPack();
                  }
                }}
                className={`relative w-[220px] sm:w-[250px] h-[330px] sm:h-[370px] transition-all duration-500 ${
                  phase === "READY"
                    ? "animate-pack-float hover:scale-[1.04] active:scale-[0.97] cursor-pointer"
                    : phase === "CHARGING"
                      ? "animate-pack-shake"
                      : phase === "TEARING"
                        ? "scale-105"
                        : "translate-y-24 scale-75 opacity-35"
                }`}
              >
                {/* Upper Perforated Strip (clips top ~14.5% matching TK pouch artwork tear strip) */}
                <img
                  src={activeCoverSrc}
                  alt={openingPack.name}
                  style={{ clipPath: "inset(0 0 85.2% 0)" }}
                  className={`absolute inset-0 w-full h-full object-contain drop-shadow-2xl select-none ${
                    phase === "TEARING" || phase === "REVEALING"
                      ? "animate-pack-rip-top"
                      : ""
                  }`}
                />

                {/* Main Lower Pouch Body (clips bottom 85.2%) */}
                <img
                  src={activeCoverSrc}
                  alt={openingPack.name}
                  style={{ clipPath: "inset(14.5% 0 0 0)" }}
                  className="absolute inset-0 w-full h-full object-contain drop-shadow-[0_24px_38px_rgba(0,0,0,0.8)] select-none"
                />

                {/* Perforated Zipper Prompt While Waiting for User Click */}
                {phase === "READY" && (
                  <>
                    <div
                      style={{ top: "14.5%" }}
                      className="pointer-events-none absolute inset-x-3 -translate-y-1/2 flex items-center justify-between"
                    >
                      <div className="h-[2px] flex-1 border-t-2 border-dashed border-white/85" />
                      <span className="ml-1.5 px-2.5 py-0.5 rounded-full bg-white text-slate-950 text-[10px] font-black uppercase inline-flex items-center gap-1 shadow-lg animate-pulse">
                        <Scissors className="w-3 h-3" />
                        Bấm để xé
                      </span>
                    </div>
                    <div className="pointer-events-none absolute -bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap px-4 py-1.5 rounded-full bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 text-slate-950 text-[11px] font-black uppercase tracking-wide shadow-[0_6px_20px_rgba(245,158,11,0.45)] animate-bounce">
                      👆 Chạm vào Pack để mở
                    </div>
                  </>
                )}

                {phase === "TEARING" && (
                  <>
                    <div
                      style={{ top: "14.5%" }}
                      className={`pointer-events-none absolute -left-4 -right-4 h-1.5 -translate-y-1/2 rounded-full bg-gradient-to-r ${activeTheme.tearBeam} shadow-[0_0_24px_rgba(255,255,255,0.95)] animate-pack-tear-beam`}
                    />
                    <div
                      style={{ top: "12%" }}
                      className="pointer-events-none absolute inset-x-4 h-16 -translate-y-1/2 rounded-full opacity-90 animate-pack-burst"
                    >
                      <div
                        className="w-full h-full rounded-full"
                        style={{
                          background: `radial-gradient(ellipse at center, ${RARITY_BURST_GLOW[revealRarity]} 0%, transparent 72%)`,
                        }}
                      />
                    </div>
                  </>
                )}
              </div>

              {/* Emerging 3D Collectible Reward Card */}
              {phase === "REVEALING" && wonCardItem && (
                <div className="absolute inset-0 z-30 flex items-center justify-center px-4">
                  <div
                    className={`w-64 sm:w-72 rounded-3xl bg-gradient-to-b from-[#172442] via-[#101930] to-[#090F1E] border-2 ${wonCardItem.rarityMeta.borderClass} p-4 shadow-2xl animate-pack-card-emerge space-y-3 relative overflow-hidden`}
                  >
                    <div className="pointer-events-none absolute inset-0 overflow-hidden">
                      <div className="w-1/2 h-full bg-gradient-to-r from-transparent via-white/15 to-transparent animate-gacha-shine" />
                    </div>

                    <div className="relative flex items-center justify-between">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${wonCardItem.rarityMeta.badgeClass}`}
                      >
                        {wonCardItem.rarityMeta.label}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400">
                        {openingPack.name}
                      </span>
                    </div>

                    <div className="relative h-36 rounded-2xl bg-slate-950/90 border border-slate-800 overflow-hidden flex items-center justify-center p-2">
                      <img
                        src={wonCardItem.product.thumbnail}
                        alt={wonCardItem.product.title}
                        className="w-full h-full object-contain"
                      />
                    </div>

                    <div className="relative text-center space-y-1">
                      <p className="text-sm font-black text-white line-clamp-2">
                        {wonCardItem.product.title}
                      </p>
                      <p className="text-xs font-mono font-bold text-amber-400">
                        {wonCardItem.itemType &&
                        wonCardItem.itemType !== "PRODUCT" &&
                        wonCardItem.product.price <= 0
                          ? wonCardItem.product.fileFormat
                          : formatVND(wonCardItem.product.price)}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Live Phase Caption */}
            <div className="relative z-20 text-center pt-1">
              <p className="text-xs font-bold text-slate-200">
                {phase === "READY"
                  ? "Bấm trực tiếp vào túi Pack ở trên để tự tay xé seal mở quà!"
                  : phase === "CHARGING"
                    ? "Đang dồn lực chuẩn bị xé mép túi..."
                    : phase === "TEARING"
                      ? "Đang xé seal — tia sáng phần thưởng đang bung ra!"
                      : `Tuyệt vời! Bạn vừa khui ra vật phẩm hạng ${wonCardItem?.rarityMeta.label || "HIẾM"}!`}
              </p>
            </div>
          </div>
        </div>,
          document.body
        )}
    </div>
  );
}
