"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Sparkles, Ticket, Wallet, ShieldCheck, Info } from "lucide-react";
import { formatVND } from "@/lib/utils";
import type { WheelConfig } from "@/lib/gacha-shared";
import {
  playWheelSpinStartSfx,
  startWheelTickSequence,
  unlockGachaAudio,
} from "@/lib/pack-sfx";
import {
  acquireGachaRevealLock,
  releaseGachaRevealLock,
} from "@/lib/gacha-reveal-lock";

export interface EnrichedWheelSlot {
  id: string;
  label: string;
  type: "PRODUCT" | "WALLET" | "COUPON" | "TICKET" | "CUSTOM" | "NONE";
  rarity: "COMMON" | "RARE" | "EPIC" | "LEGENDARY" | "MYTHIC";
  color: string;
  weight: number;
  probabilityPercent: number;
  rarityMeta: { label: string; color: string; badgeClass: string };
  product?: {
    id: string;
    title: string;
    slug: string;
    price: number;
    thumbnail: string;
  } | null;
}

interface LuckyWheelViewProps {
  wheel: Omit<WheelConfig, "slots"> & { slots: EnrichedWheelSlot[] };
  loggedIn: boolean;
  walletBalance: number;
  spinTickets: number;
  soundMuted?: boolean;
  onSpinSuccess: (result: any) => void;
  onOpenDeposit?: () => void;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDegClockwiseFromTop: number) {
  const rad = ((angleDegClockwiseFromTop - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function buildWedgePath(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? "0" : "1";
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y} Z`;
}

export default function LuckyWheelView({
  wheel,
  loggedIn,
  walletBalance,
  spinTickets,
  soundMuted = false,
  onSpinSuccess,
  onOpenDeposit,
}: LuckyWheelViewProps) {
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const rotationRef = useRef(0);
  const mutedRef = useRef(soundMuted);
  const stopTicksRef = useRef<(() => void) | null>(null);
  const spinDoneTimerRef = useRef<number | null>(null);

  useEffect(() => {
    mutedRef.current = soundMuted;
  }, [soundMuted]);

  useEffect(() => {
    return () => {
      stopTicksRef.current?.();
      if (spinDoneTimerRef.current) {
        window.clearTimeout(spinDoneTimerRef.current);
      }
      releaseGachaRevealLock("wheel");
    };
  }, []);

  const slots = wheel.slots || [];
  const sliceDeg = slots.length > 0 ? 360 / slots.length : 45;

  const rimDots = useMemo(() => {
    return Array.from({ length: 16 }, (_, idx) => {
      const deg = (360 / 16) * idx;
      return polarToCartesian(200, 200, 190, deg);
    });
  }, []);

  const triggerSpin = async (useTicket: boolean) => {
    if (spinning || !wheel.enabled) return;
    setError(null);
    setSpinning(true);
    acquireGachaRevealLock("wheel");
    unlockGachaAudio(mutedRef.current);

    try {
      const res = await fetch("/api/gacha/spin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ useTicket }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Không thể quay thưởng lúc này");
      }

      const idx = Math.max(0, Math.min(slots.length - 1, Number(data.slotIndex || 0)));
      const sliceCenter = (idx + 0.5) * sliceDeg;
      // Nudge ngẫu nhiên nhẹ trong ±22% ô để trông chân thực nhưng vẫn nằm gọn giữa ô
      const jitter = ((Math.random() - 0.5) * sliceDeg) * 0.42;
      const targetMod = (360 - ((sliceCenter + jitter) % 360) + 360) % 360;
      const currentMod = ((rotationRef.current % 360) + 360) % 360;
      let delta = targetMod - currentMod;
      if (delta <= 0) delta += 360;

      const nextRot = rotationRef.current + 6 * 360 + delta;
      rotationRef.current = nextRot;
      setRotation(nextRot);

      playWheelSpinStartSfx(mutedRef.current);
      stopTicksRef.current?.();
      stopTicksRef.current = startWheelTickSequence(
        4720,
        Math.max(24, slots.length * 6),
        () => mutedRef.current
      );

      if (spinDoneTimerRef.current) {
        window.clearTimeout(spinDoneTimerRef.current);
      }
      spinDoneTimerRef.current = window.setTimeout(() => {
        stopTicksRef.current?.();
        stopTicksRef.current = null;
        setSpinning(false);
        releaseGachaRevealLock("wheel");
        onSpinSuccess(data);
      }, 4900);
    } catch (err: any) {
      stopTicksRef.current?.();
      setSpinning(false);
      releaseGachaRevealLock("wheel");
      setError(err.message || "Lỗi quay thưởng");
    }
  };

  if (!wheel.enabled) {
    return (
      <div className="p-8 rounded-3xl bg-slate-900/90 border border-slate-800 text-center text-slate-400 text-sm">
        Vòng quay may mắn hiện đang được Admin bảo trì.
      </div>
    );
  }

  return (
    <div className="rounded-3xl bg-gradient-to-br from-[#0E162B] via-[#0B111E] to-[#131C36] border border-sky-500/25 p-5 sm:p-8 shadow-2xl">
      <div className="flex flex-col lg:grid lg:grid-cols-12 gap-8 items-center">
        {/* Cột Trái: Bánh Xe SVG Tương Tác */}
        <div className="lg:col-span-7 flex flex-col items-center space-y-6 w-full">
          <div className="text-center space-y-1.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/40 text-amber-300 text-[11px] font-black uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{wheel.title}</span>
            </span>
            <p className="text-xs sm:text-sm text-slate-300">{wheel.subtitle}</p>
          </div>

          {/* Vòng Quay Container */}
          <div className="relative w-[310px] h-[310px] sm:w-[390px] sm:h-[390px] flex items-center justify-center select-none">
            {/* Aura sáng */}
            <div className="absolute -inset-4 rounded-full bg-gradient-to-tr from-sky-500/20 via-amber-500/20 to-rose-500/20 blur-2xl pointer-events-none" />

            {/* Mũi tên chỉ mốc trên đỉnh (12 giờ) */}
            <div
              className={`absolute -top-3 left-1/2 z-30 drop-shadow-[0_4px_10px_rgba(245,158,11,0.75)] ${
                spinning ? "animate-wheel-flutter" : "-translate-x-1/2"
              }`}
            >
              <svg width="34" height="38" viewBox="0 0 34 38">
                <polygon
                  points="17,36 2,4 32,4"
                  fill="#FBBF24"
                  stroke="#0F172A"
                  strokeWidth="3"
                  strokeLinejoin="round"
                />
                <circle cx="17" cy="11" r="4" fill="#FFFFFF" />
              </svg>
            </div>

            {/* Bánh xe xoay */}
            <div
              style={{
                transform: `rotate(${rotation}deg)`,
                transition: spinning
                  ? "transform 4.8s cubic-bezier(0.12, 0.85, 0.14, 1)"
                  : "none",
              }}
              className="relative w-full h-full rounded-full shadow-[0_0_45px_rgba(56,189,248,0.28)]"
            >
              <svg viewBox="0 0 400 400" className="w-full h-full">
                {/* Viền ngoài */}
                <circle cx="200" cy="200" r="196" fill="#0F172A" stroke="#F59E0B" strokeWidth="6" />

                {/* Các múi phần thưởng */}
                {slots.map((slot, idx) => {
                  const start = idx * sliceDeg;
                  const end = (idx + 1) * sliceDeg;
                  const mid = start + sliceDeg / 2;
                  const textPos = polarToCartesian(200, 200, 120, mid);
                  const shortLabel =
                    slot.label.length > 16 ? `${slot.label.slice(0, 15)}…` : slot.label;

                  return (
                    <g key={slot.id}>
                      <path
                        d={buildWedgePath(200, 200, 180, start, end)}
                        fill={slot.color || "#334155"}
                        stroke="rgba(255,255,255,0.28)"
                        strokeWidth="1.8"
                      />
                      <text
                        x={textPos.x}
                        y={textPos.y}
                        fill="#FFFFFF"
                        fontSize={slots.length > 9 ? "10" : "11.5"}
                        fontWeight="800"
                        textAnchor="middle"
                        dominantBaseline="middle"
                        transform={`rotate(${mid - 90}, ${textPos.x}, ${textPos.y})`}
                        style={{ textShadow: "0 1px 3px rgba(0,0,0,0.85)" }}
                      >
                        {shortLabel}
                      </text>
                    </g>
                  );
                })}

                {/* Đèn LED quanh vành */}
                {rimDots.map((dot, i) => (
                  <circle
                    key={i}
                    cx={dot.x}
                    cy={dot.y}
                    r="4"
                    fill={i % 2 === 0 ? "#FDE047" : "#38BDF8"}
                  />
                ))}
              </svg>
            </div>

            {/* Tâm nút QUAY giữa bánh xe */}
            <button
              type="button"
              disabled={spinning || !loggedIn}
              onClick={() => triggerSpin(spinTickets > 0)}
              className="absolute z-20 w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-gradient-to-b from-amber-300 via-amber-500 to-orange-600 border-4 border-slate-950 shadow-[0_0_25px_rgba(245,158,11,0.75)] flex flex-col items-center justify-center text-slate-950 font-black transition-transform active:scale-95 hover:scale-105 disabled:opacity-60 cursor-pointer"
            >
              <span className="text-xs sm:text-sm tracking-wider uppercase">
                {spinning ? "..." : "QUAY"}
              </span>
              <span className="text-[9px] font-mono font-bold">
                {spinTickets > 0 ? "1 VÉ" : wheel.spinCost === 0 ? "FREE" : formatVND(wheel.spinCost)}
              </span>
            </button>
          </div>

          {error && (
            <div className="w-full max-w-md p-3 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-300 text-xs text-center font-medium">
              {error}
            </div>
          )}

          {/* Các nút hành động quay thưởng */}
          {!loggedIn ? (
            <Link
              href="/login?redirect=/gacha"
              className="px-6 py-3 rounded-2xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white font-black text-xs shadow-lg"
            >
              Đăng Nhập Để Quay Thưởng Ngay →
            </Link>
          ) : (
            <div className="flex flex-wrap items-center justify-center gap-3 w-full">
              {spinTickets > 0 && (
                <button
                  type="button"
                  disabled={spinning}
                  onClick={() => triggerSpin(true)}
                  className="px-5 py-3 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-500 to-amber-400 hover:from-amber-300 hover:to-orange-400 text-slate-950 font-black text-xs shadow-lg shadow-amber-500/25 flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Ticket className="w-4 h-4" />
                  <span>Quay Miễn Phí (Còn {spinTickets} Vé)</span>
                </button>
              )}

              {wheel.allowWalletPurchase && (
                <button
                  type="button"
                  disabled={spinning}
                  onClick={() => {
                    if (wheel.spinCost > 0 && walletBalance < wheel.spinCost && onOpenDeposit) {
                      onOpenDeposit();
                      return;
                    }
                    triggerSpin(false);
                  }}
                  className="px-5 py-3 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white font-black text-xs shadow-lg shadow-sky-500/25 flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Wallet className="w-4 h-4" />
                  <span>
                    {wheel.spinCost === 0
                      ? "Quay Miễn Phí"
                      : walletBalance < wheel.spinCost
                        ? `Nạp Thêm Ví (Cần ${formatVND(wheel.spinCost)})`
                        : `Quay Bằng Ví (${formatVND(wheel.spinCost)})`}
                  </span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Cột Phải: Cơ Cấu Giải Thưởng & Tỉ Lệ Minh Bạch */}
        <div className="lg:col-span-5 w-full space-y-4">
          <div className="p-4 sm:p-5 rounded-2xl bg-[#0B1222]/90 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <h3 className="text-xs font-black text-white uppercase tracking-wider flex items-center gap-2">
                <Info className="w-4 h-4 text-sky-400" />
                <span>Cơ Cấu Giải Thưởng & Tỉ Lệ</span>
              </h3>
              <span className="text-[10px] font-mono text-emerald-400 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Server RNG Chuẩn</span>
              </span>
            </div>

            <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
              {slots.map((slot) => (
                <div
                  key={slot.id}
                  className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between gap-2.5"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-3.5 h-3.5 rounded-full flex-shrink-0 border border-white/30"
                      style={{ backgroundColor: slot.color }}
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">{slot.label}</p>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${slot.rarityMeta.badgeClass}`}
                        >
                          {slot.rarityMeta.label}
                        </span>
                        {slot.product && (
                          <span className="text-[10px] font-mono text-amber-300 truncate">
                            Trị giá {formatVND(slot.product.price)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-slate-800 text-sky-300 font-mono font-bold text-[11px] flex-shrink-0">
                    {slot.probabilityPercent}%
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-slate-800 text-[11px] text-slate-400 space-y-1">
              {wheel.freeTicketOnCheckin && (
                <p>
                  • <strong className="text-amber-300">Mẹo nhận vé Free:</strong> Bấm{" "}
                  <strong className="text-white">Điểm Danh</strong> mỗi ngày để nhận thêm{" "}
                  <strong className="text-emerald-400">+1 Vé Quay</strong> miễn phí!
                </p>
              )}
              <p>
                • Nếu quay trúng Model đã có trong Thư viện, tự động hoàn ngay{" "}
                <strong className="text-emerald-400">{wheel.duplicateCashbackPercent}%</strong> vào Ví.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
