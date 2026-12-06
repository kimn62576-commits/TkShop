"use client";

import React from "react";
import Link from "next/link";
import { Sparkles, Package, ArrowRight, Ticket } from "lucide-react";
import { formatVND } from "@/lib/utils";
import type { ModelPack, WheelConfig } from "@/lib/gacha-service";

interface GachaTeaserSectionProps {
  wheel: Pick<WheelConfig, "enabled" | "freeTicketOnCheckin">;
  packs: Array<
    Pick<ModelPack, "id" | "name" | "price" | "isActive" | "coverImageUrl"> & {
      items?: Array<{ id: string }>;
      itemCount?: number;
    }
  >;
}

export default function GachaTeaserSection({ wheel, packs }: GachaTeaserSectionProps) {
  const activePacks = packs.filter((p) => p.isActive && (p.itemCount ?? p.items?.length ?? 0) > 0);
  if (!wheel.enabled && activePacks.length === 0) return null;

  return (
    <section className="rounded-3xl bg-gradient-to-r from-[#0F172A] via-[#17213D] to-[#0B1224] border border-amber-400/35 p-5 sm:p-7 shadow-xl relative overflow-hidden">
      <div className="pointer-events-none absolute -top-16 -right-16 w-64 h-64 rounded-full bg-[radial-gradient(circle,rgba(245,158,11,0.16)_0%,transparent_70%)]" />
      <div className="pointer-events-none absolute -bottom-16 -left-16 w-64 h-64 rounded-full bg-[radial-gradient(circle,rgba(56,189,248,0.16)_0%,transparent_70%)]" />

      <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2.5 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 text-[11px] font-black uppercase tracking-wider shadow-sm">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Gacha TKSHOP · Trúng Model VIP</span>
            </span>
            {wheel.freeTicketOnCheckin && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-[10px] font-bold">
                <Ticket className="w-3 h-3" />
                <span>Điểm danh mỗi ngày nhận +1 Vé Free</span>
              </span>
            )}
          </div>

          <h2 className="text-xl sm:text-2xl font-black text-white">
            Vòng Quay May Mắn &amp; Mở Pack Model Roblox
          </h2>
          <p className="text-xs sm:text-sm text-slate-300">
            Quay thưởng trúng ngay Model bản quyền, Tiền mặt cộng Ví hoặc khui{" "}
            <strong className="text-amber-300">{activePacks.length} Pack Model</strong> với tỉ lệ rơi minh bạch 100%.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {activePacks.slice(0, 3).map((pk) => (
            <Link
              key={pk.id}
              href="/gacha"
              className="px-3.5 py-2.5 rounded-2xl bg-[#090F1E]/90 hover:bg-[#101A33] border border-slate-700 hover:border-amber-400/60 transition-all flex items-center gap-2.5"
            >
              {pk.coverImageUrl ? (
                <div className="w-8 h-11 rounded-lg bg-slate-950 border border-slate-700/80 flex items-center justify-center overflow-hidden shrink-0 p-0.5">
                  <img
                    src={pk.coverImageUrl}
                    alt={pk.name}
                    className="w-full h-full object-contain"
                  />
                </div>
              ) : (
                <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-300">
                  <Package className="w-4 h-4" />
                </div>
              )}
              <div>
                <p className="text-xs font-bold text-white line-clamp-1">{pk.name}</p>
                <p className="text-[10px] font-mono text-amber-300">{formatVND(pk.price)}</p>
              </div>
            </Link>
          ))}

          <Link
            href="/gacha"
            className="px-5 py-3 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-500 to-amber-400 hover:from-amber-300 hover:to-orange-400 text-slate-950 text-xs font-black shadow-lg shadow-amber-500/25 flex items-center gap-2 whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4" />
            <span>Quay &amp; Mở Pack Ngay</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}
