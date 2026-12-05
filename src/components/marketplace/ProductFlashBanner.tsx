"use client";

import React, { useState, useEffect } from "react";
import { Flame } from "lucide-react";

export default function ProductFlashBanner({
  endsAt,
  discountPercent,
}: {
  endsAt: string;
  discountPercent: number;
}) {
  const [clock, setClock] = useState({ d: "00", h: "00", m: "00", s: "00", expired: false });

  useEffect(() => {
    const endMs = new Date(endsAt).getTime();
    if (Number.isNaN(endMs)) return;

    const tick = () => {
      const diff = endMs - Date.now();
      if (diff <= 0) {
        setClock({ d: "00", h: "00", m: "00", s: "00", expired: true });
        return;
      }
      const totalSec = Math.floor(diff / 1000);
      const d = String(Math.floor(totalSec / 86400)).padStart(2, "0");
      const h = String(Math.floor((totalSec % 86400) / 3600)).padStart(2, "0");
      const m = String(Math.floor((totalSec % 3600) / 60)).padStart(2, "0");
      const s = String(totalSec % 60).padStart(2, "0");
      setClock({ d, h, m, s, expired: false });
    };

    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [endsAt]);

  if (clock.expired) return null;

  return (
    <div className="p-3 rounded-xl bg-gradient-to-r from-rose-600 via-orange-600 to-amber-500 text-white flex flex-wrap items-center justify-between gap-2 shadow-md">
      <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider">
        <Flame className="w-4 h-4 fill-current animate-bounce" />
        <span>FLASH SALE {discountPercent > 0 ? `-${discountPercent}%` : "GIỜ VÀNG"}</span>
      </div>
      <div className="flex items-center gap-1 font-mono text-xs font-black">
        <span className="text-[10px] font-sans font-semibold mr-1 opacity-90">Kết thúc sau:</span>
        {Number(clock.d) > 0 && (
          <>
            <span className="px-1.5 py-0.5 rounded bg-black/30">{clock.d}d</span>
            <span>:</span>
          </>
        )}
        <span className="px-1.5 py-0.5 rounded bg-black/30">{clock.h}</span>
        <span>:</span>
        <span className="px-1.5 py-0.5 rounded bg-black/30">{clock.m}</span>
        <span>:</span>
        <span className="px-1.5 py-0.5 rounded bg-black/30">{clock.s}</span>
      </div>
    </div>
  );
}
