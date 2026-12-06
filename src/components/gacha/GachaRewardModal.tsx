"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  Check,
  CheckCircle2,
  Coins,
  Copy,
  Crown,
  Download,
  ExternalLink,
  Gift,
  PackageCheck,
  ShoppingBag,
  Sparkles,
  Ticket,
  Trophy,
  Wallet,
  X,
} from "lucide-react";
import { formatVND } from "@/lib/utils";
import { DEFAULT_GACHA_THUMBNAILS } from "@/lib/gacha-shared";
import { playCelebrationFanfareSfx } from "@/lib/pack-sfx";
import { DEMO_DOWNLOAD_BLOCKED_MSG } from "@/lib/demo-tester";

interface GachaRewardModalProps {
  outcome: any;
  rarityMap: Record<
    string,
    { label?: string; color?: string; badgeClass?: string; borderClass?: string; glowClass?: string }
  >;
  soundMuted?: boolean;
  isDemoTester?: boolean;
  onClose: () => void;
}

const CONFETTI_PIECES = [
  { left: "8%", delay: "0s", duration: "2.4s", color: "bg-amber-400", size: "w-2 h-3" },
  { left: "18%", delay: "0.4s", duration: "2.9s", color: "bg-sky-400", size: "w-2.5 h-2.5 rounded-full" },
  { left: "27%", delay: "0.15s", duration: "2.6s", color: "bg-emerald-400", size: "w-2 h-3.5" },
  { left: "38%", delay: "0.7s", duration: "2.5s", color: "bg-pink-400", size: "w-2 h-2 rounded-full" },
  { left: "49%", delay: "0.25s", duration: "3.1s", color: "bg-yellow-300", size: "w-2.5 h-3" },
  { left: "61%", delay: "0.55s", duration: "2.7s", color: "bg-purple-400", size: "w-2 h-3" },
  { left: "73%", delay: "0.1s", duration: "2.8s", color: "bg-emerald-400", size: "w-2.5 h-2.5 rounded-full" },
  { left: "84%", delay: "0.45s", duration: "2.5s", color: "bg-amber-300", size: "w-2 h-3.5" },
  { left: "92%", delay: "0.8s", duration: "2.9s", color: "bg-sky-300", size: "w-2 h-2.5" },
];

const RARITY_CARD_ACCENT: Record<string, string> = {
  MYTHIC: "border-rose-400/75 shadow-[0_0_70px_rgba(244,63,94,0.42)]",
  LEGENDARY: "border-amber-400/80 shadow-[0_0_70px_rgba(245,158,11,0.45)]",
  EPIC: "border-purple-400/75 shadow-[0_0_65px_rgba(168,85,247,0.38)]",
  RARE: "border-sky-400/70 shadow-[0_0_60px_rgba(56,189,248,0.34)]",
  COMMON: "border-emerald-400/60 shadow-[0_0_50px_rgba(16,185,129,0.28)]",
};

/**
 * Popup chúc mừng trúng thưởng Vòng Quay & Mở Pack với giao diện lễ hội,
 * hiệu ứng pháo giấy và nút nhận sản phẩm / phần thưởng chuyên nghiệp.
 */
export default function GachaRewardModal({
  outcome,
  rarityMap,
  soundMuted = false,
  isDemoTester = false,
  onClose,
}: GachaRewardModalProps) {
  const [copiedVal, setCopiedVal] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const playedIdRef = useRef<string | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const play = outcome?.play;
    if (!mounted || !play) {
      playedIdRef.current = null;
      return;
    }
    const key = String(play.id || `${play.rewardType}-${play.rewardLabel}`);
    if (playedIdRef.current === key) return;
    playedIdRef.current = key;
    playCelebrationFanfareSfx(play.rarity, play.rewardType === "NONE", soundMuted);
  }, [outcome, mounted, soundMuted]);

  if (!outcome?.play || !mounted) return null;

  const { play } = outcome;
  const isMiss = play.rewardType === "NONE";
  const isDuplicate = Boolean(play.isDuplicate);
  const isProduct = play.rewardType === "PRODUCT" && !isDuplicate;
  const isWalletLike = play.rewardType === "WALLET" || isDuplicate;
  const isCoupon = play.rewardType === "COUPON";
  const isTicket = play.rewardType === "TICKET";
  const isCustom = play.rewardType === "CUSTOM";

  const rarityInfo = rarityMap[play.rarity] || {};
  const cardBorderGlow = isMiss
    ? "border-slate-700 shadow-2xl"
    : RARITY_CARD_ACCENT[play.rarity] || RARITY_CARD_ACCENT.RARE;

  const codeOrLink = play.licenseKey || play.couponCode || "";
  const isHttpLink = /^https?:\/\//i.test(codeOrLink);
  const displayThumb =
    outcome.wonProduct?.thumbnail ||
    outcome.productThumbnail ||
    (isCustom ? DEFAULT_GACHA_THUMBNAILS.CUSTOM : null);

  const moneyHighlight = isDuplicate
    ? Number(play.cashbackAmount || 0)
    : Number(play.walletAmount || 0);

  const handleCopy = (val: string) => {
    if (!val) return;
    navigator.clipboard.writeText(val);
    setCopiedVal(val);
    setTimeout(() => setCopiedVal(null), 1800);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[95] !m-0 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className={`relative w-full max-w-md rounded-3xl bg-gradient-to-b from-[#131F3A] via-[#0D1528] to-[#080E1C] border-2 p-6 sm:p-7 text-center overflow-hidden animate-gacha-pop ${cardBorderGlow}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Hào quang chúc mừng phía sau */}
        {!isMiss && (
          <>
            <div className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-80 h-80 rounded-full bg-gradient-to-tr from-amber-500/20 via-sky-500/15 to-purple-500/20 blur-3xl" />
            <div className="pointer-events-none absolute inset-x-0 top-0 h-44 overflow-hidden">
              {CONFETTI_PIECES.map((c, idx) => (
                <span
                  key={idx}
                  style={{
                    left: c.left,
                    animationDelay: c.delay,
                    animationDuration: c.duration,
                  }}
                  className={`absolute -top-2 opacity-80 animate-gacha-confetti ${c.color} ${c.size}`}
                />
              ))}
            </div>
          </>
        )}

        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 z-20 p-1.5 rounded-xl bg-slate-900/70 border border-slate-700/70 text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          aria-label="Đóng"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="relative z-10 space-y-5">
          {/* Huy hiệu trên cùng */}
          <div className="flex flex-col items-center space-y-2.5">
            <div className="relative flex items-center justify-center">
              {!isMiss && (
                <div className="absolute inset-0 scale-125 rounded-full bg-amber-400/25 blur-lg animate-pulse" />
              )}
              <div
                className={`relative w-16 h-16 rounded-2xl flex items-center justify-center border-2 shadow-lg ${
                  isMiss
                    ? "bg-slate-800/90 border-slate-600 text-slate-300"
                    : isWalletLike
                      ? "bg-gradient-to-br from-emerald-400 to-teal-600 border-emerald-200/70 text-slate-950"
                      : isCoupon
                        ? "bg-gradient-to-br from-purple-400 to-indigo-600 border-purple-200/70 text-white"
                        : isTicket
                          ? "bg-gradient-to-br from-amber-300 to-orange-500 border-yellow-100/80 text-slate-950"
                          : "bg-gradient-to-br from-amber-300 via-orange-400 to-rose-500 border-amber-100/80 text-slate-950"
                }`}
              >
                {isMiss ? (
                  <Sparkles className="w-7 h-7" />
                ) : isWalletLike ? (
                  <Coins className="w-8 h-8" />
                ) : isCoupon ? (
                  <Gift className="w-8 h-8" />
                ) : isTicket ? (
                  <Ticket className="w-8 h-8" />
                ) : play.rarity === "MYTHIC" || play.rarity === "LEGENDARY" ? (
                  <Crown className="w-8 h-8" />
                ) : (
                  <Trophy className="w-8 h-8" />
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              <span
                className={`px-3 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                  rarityInfo.badgeClass || "bg-amber-500/20 text-amber-300 border-amber-400/50"
                }`}
              >
                {rarityInfo.label || play.rarity}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-slate-800/90 border border-slate-700 text-[10px] font-semibold text-slate-300">
                {play.playType === "WHEEL" ? "🎡 Vòng Quay May Mắn" : `📦 ${play.packName || "Pack Model"}`}
              </span>
            </div>

            <h3 className="text-xl sm:text-2xl font-black tracking-tight text-white">
              {isMiss
                ? "Rất Tiếc, Suýt Trúng Rồi!"
                : isDuplicate
                  ? "Trùng Model — Hoàn Tiền Ví!"
                  : isProduct
                    ? "Chúc Mừng! Bạn Đã Trúng Model"
                    : isWalletLike
                      ? "Chúc Mừng! Nhận Thưởng Tiền Ví"
                      : isCoupon
                        ? "Chúc Mừng! Trúng Voucher VIP"
                        : isTicket
                          ? "Chúc Mừng! Nhận Vé Quay Free"
                          : "Chúc Mừng Bạn Đã Trúng Quà!"}
            </h3>
          </div>

          {/* Thẻ Trưng Bày Phần Thưởng (Showcase) */}
          {isProduct && displayThumb && (
            <div className="relative rounded-2xl bg-[#070C17] border border-amber-400/40 p-3 space-y-2.5 overflow-hidden">
              <div className="pointer-events-none absolute inset-y-0 w-24 bg-gradient-to-r from-transparent via-white/10 to-transparent animate-gacha-shine" />
              <div className="rounded-xl overflow-hidden bg-slate-950 border border-slate-800/80 p-1.5">
                <img
                  src={displayThumb}
                  alt={play.rewardLabel}
                  className="w-full max-h-48 object-contain mx-auto rounded-lg"
                />
              </div>
              <div className="flex items-center justify-between gap-2 px-1 text-left">
                <div className="min-w-0">
                  <p className="text-sm font-black text-white truncate">
                    {play.productTitle || play.rewardLabel}
                  </p>
                  <p className="text-[11px] text-emerald-400 font-semibold flex items-center gap-1 mt-0.5">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>Đã mở khóa vĩnh viễn trong Kho Asset</span>
                  </p>
                </div>
                {outcome.wonProduct?.price > 0 && (
                  <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-400/35 text-amber-300 font-mono font-bold text-[11px] shrink-0">
                    Trị giá {formatVND(outcome.wonProduct.price)}
                  </span>
                )}
              </div>
            </div>
          )}

          {isWalletLike && (
            <div className="relative rounded-2xl bg-gradient-to-br from-emerald-950/90 via-[#0B221D] to-slate-950 border border-emerald-400/45 p-5 space-y-2 overflow-hidden">
              <div className="pointer-events-none absolute inset-y-0 w-24 bg-gradient-to-r from-transparent via-emerald-300/15 to-transparent animate-gacha-shine" />
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[10px] font-black uppercase tracking-wider">
                <CheckCircle2 className="w-3 h-3" /> Đã cộng trực tiếp vào Ví TKSHOP
              </span>
              <div className="text-3xl sm:text-4xl font-black font-mono text-transparent bg-clip-text bg-gradient-to-r from-emerald-300 via-teal-200 to-amber-300 py-1">
                +{formatVND(moneyHighlight)}
              </div>
              {isDuplicate && play.productTitle && (
                <p className="text-[11px] text-slate-300">
                  Bạn đã sở hữu <strong className="text-white">{play.productTitle}</strong> — Hệ
                  thống tự quy đổi thành tiền hoàn vào Ví!
                </p>
              )}
              {typeof outcome.newBalance === "number" && (
                <p className="text-xs font-mono text-emerald-300/90 pt-1">
                  Số dư Ví hiện tại:{" "}
                  <strong className="text-white">{formatVND(outcome.newBalance)}</strong>
                </p>
              )}
            </div>
          )}

          {isCoupon && (
            <div className="relative rounded-2xl bg-gradient-to-br from-purple-950/90 via-[#1C1238] to-slate-950 border border-purple-400/50 p-5 space-y-2.5 overflow-hidden">
              <div className="pointer-events-none absolute inset-y-0 w-24 bg-gradient-to-r from-transparent via-purple-300/15 to-transparent animate-gacha-shine" />
              <div className="pointer-events-none absolute -left-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[#0D1528] border-r border-purple-400/40" />
              <div className="pointer-events-none absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[#0D1528] border-l border-purple-400/40" />
              <p className="text-xs font-bold uppercase tracking-wider text-purple-300">
                Voucher Giảm Giá Độc Quyền
              </p>
              <p className="text-xl font-black text-white">{play.rewardLabel}</p>
              <p className="text-[11px] text-slate-300">
                Hạn sử dụng 30 ngày • Áp dụng ngay khi thanh toán đơn hàng
              </p>
            </div>
          )}

          {isTicket && (
            <div className="relative rounded-2xl bg-gradient-to-br from-amber-950/90 via-[#291B07] to-slate-950 border border-amber-400/55 p-5 space-y-2 overflow-hidden">
              <div className="pointer-events-none absolute inset-y-0 w-24 bg-gradient-to-r from-transparent via-amber-300/15 to-transparent animate-gacha-shine" />
              <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
                Tấm Vé Vàng May Mắn
              </p>
              <p className="text-2xl font-black text-white">{play.rewardLabel}</p>
              {typeof outcome.spinTickets === "number" && (
                <p className="text-xs font-mono text-amber-300">
                  Tổng vé quay hiện có: <strong className="text-white">{outcome.spinTickets} vé</strong>
                </p>
              )}
            </div>
          )}

          {isCustom && (
            <div className="relative rounded-2xl bg-gradient-to-br from-pink-950/60 via-[#1B1230] to-slate-950 border border-pink-400/45 p-3.5 space-y-2.5 overflow-hidden">
              {displayThumb && (
                <div className="rounded-xl overflow-hidden bg-slate-950 border border-slate-800/80 p-1.5">
                  <img
                    src={displayThumb}
                    alt={play.rewardLabel}
                    className="w-full max-h-40 object-contain mx-auto rounded-lg"
                  />
                </div>
              )}
              <p className="text-base font-black text-amber-300">{play.rewardLabel}</p>
            </div>
          )}

          {isMiss && (
            <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4 space-y-1.5 text-xs text-slate-300">
              <p className="font-bold text-white">{play.rewardLabel}</p>
              <p className="text-slate-400">
                Mỗi ngày vào Điểm Danh để nhận miễn phí +1 Vé Quay thử vận may lần nữa nhé!
              </p>
            </div>
          )}

          {/* Hộp copy License Key / Voucher / Link quà */}
          {codeOrLink && (
            <div className="p-3 rounded-2xl bg-[#070B14] border border-slate-700/80 flex items-center justify-between gap-2 text-xs font-mono">
              <span className="text-slate-400 shrink-0">
                {play.licenseKey
                  ? "License Key:"
                  : isCustom
                    ? "Link / Mã Quà:"
                    : "Mã Voucher:"}
              </span>
              <button
                type="button"
                onClick={() => handleCopy(codeOrLink)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/40 text-sky-300 font-bold cursor-pointer max-w-[235px]"
              >
                <span className="truncate">{codeOrLink}</span>
                {copiedVal === codeOrLink ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                ) : (
                  <Copy className="w-3.5 h-3.5 shrink-0" />
                )}
              </button>
            </div>
          )}

          {/* Nút Nhận Sản Phẩm / Phần Thưởng & Tiếp Tục */}
          <div className="space-y-2.5 pt-1">
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {isProduct && (
                <>
                  <Link
                    href="/dashboard/library"
                    onClick={onClose}
                    className="flex-1 min-w-[180px] px-5 py-3 rounded-xl bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 hover:from-emerald-400 hover:to-teal-400 text-slate-950 text-xs sm:text-sm font-black shadow-lg shadow-emerald-500/30 flex items-center justify-center gap-2 transition"
                  >
                    <PackageCheck className="w-4 h-4" />
                    <span>Nhận Sản Phẩm Ngay</span>
                  </Link>
                  {play.productId && (
                    isDemoTester ? (
                      <button
                        type="button"
                        onClick={() => alert(DEMO_DOWNLOAD_BLOCKED_MSG)}
                        title={DEMO_DOWNLOAD_BLOCKED_MSG}
                        className="px-4 py-3 rounded-xl bg-amber-500/15 border border-amber-400/45 text-amber-300 text-xs font-black flex items-center justify-center gap-1.5 cursor-not-allowed"
                      >
                        <span>🔒 Demo: Không Tải</span>
                      </button>
                    ) : (
                      <a
                        href={`/api/download/${play.productId}`}
                        className="px-4 py-3 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/45 text-sky-300 text-xs font-black flex items-center justify-center gap-1.5 transition"
                      >
                        <Download className="w-4 h-4" />
                        <span>Tải File</span>
                      </a>
                    )
                  )}
                </>
              )}

              {isWalletLike && (
                <Link
                  href="/dashboard/wallet"
                  onClick={onClose}
                  className="flex-1 min-w-[190px] px-5 py-3 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-500 hover:from-emerald-300 hover:to-teal-400 text-slate-950 text-xs sm:text-sm font-black shadow-lg shadow-emerald-500/30 flex items-center justify-center gap-2 transition"
                >
                  <Wallet className="w-4 h-4" />
                  <span>Nhận Tiền &amp; Xem Ví</span>
                </Link>
              )}

              {isCoupon && (
                <Link
                  href="/marketplace"
                  onClick={() => {
                    if (play.couponCode) handleCopy(play.couponCode);
                    onClose();
                  }}
                  className="flex-1 min-w-[190px] px-5 py-3 rounded-xl bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-400 hover:to-indigo-500 text-white text-xs sm:text-sm font-black shadow-lg shadow-purple-500/30 flex items-center justify-center gap-2 transition"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>Nhận Mã &amp; Mua Ngay</span>
                </Link>
              )}

              {isTicket && (
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 min-w-[190px] px-5 py-3 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 text-xs sm:text-sm font-black shadow-lg shadow-amber-500/30 flex items-center justify-center gap-2 cursor-pointer transition"
                >
                  <Ticket className="w-4 h-4" />
                  <span>Nhận Vé &amp; Quay Tiếp</span>
                </button>
              )}

              {isCustom && (
                isHttpLink ? (
                  <a
                    href={codeOrLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 min-w-[190px] px-5 py-3 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-500 hover:from-emerald-300 hover:to-teal-400 text-slate-950 text-xs sm:text-sm font-black shadow-lg shadow-emerald-500/30 flex items-center justify-center gap-2 transition"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>Nhận Quà / Mở Link Ngay</span>
                  </a>
                ) : (
                  <Link
                    href="/support"
                    onClick={() => {
                      if (codeOrLink) handleCopy(codeOrLink);
                      onClose();
                    }}
                    className="flex-1 min-w-[190px] px-5 py-3 rounded-xl bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-400 hover:to-rose-400 text-white text-xs sm:text-sm font-black shadow-lg shadow-rose-500/30 flex items-center justify-center gap-2 transition"
                  >
                    <Gift className="w-4 h-4" />
                    <span>Nhận Quà Với Hỗ Trợ</span>
                  </Link>
                )
              )}

              {!isTicket && (
                <button
                  type="button"
                  onClick={onClose}
                  className={`px-5 py-3 rounded-xl text-xs font-black cursor-pointer transition ${
                    isMiss
                      ? "w-full bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 shadow-lg"
                      : "border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-200"
                  }`}
                >
                  {isMiss ? "Thử Vận May Lại" : "Tiếp Tục Chơi"}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
