"use client";

import React from "react";
import Link from "next/link";
import { Sparkles, ArrowRight, Megaphone } from "lucide-react";

export interface PublicBanner {
  id: string;
  title: string;
  subtitle?: string | null;
  link?: string | null;
  imageUrl: string;
  badgeText?: string | null;
  placement?: string;
}

export default function PromoBannerStrip({ banners }: { banners: PublicBanner[] }) {
  if (!banners || banners.length === 0) return null;

  const topBars = banners.filter((b) => b.placement === "TOP_BAR");
  const heroBanners = banners.filter((b) => b.placement !== "TOP_BAR");

  return (
    <div className="space-y-4">
      {topBars.slice(0, 1).map((bar) => (
        <Link
          key={bar.id}
          href={bar.link || "/marketplace"}
          className="block rounded-2xl bg-gradient-to-r from-sky-600 via-indigo-600 to-cyan-600 p-3 sm:px-5 text-white shadow-lg hover:brightness-110 transition-all"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 font-bold">
              <Megaphone className="w-4 h-4 flex-shrink-0 animate-pulse" />
              {bar.badgeText && (
                <span className="px-2 py-0.5 rounded-full bg-amber-300 text-slate-950 text-[10px] font-black uppercase">
                  {bar.badgeText}
                </span>
              )}
              <span>{bar.title}</span>
              {bar.subtitle && (
                <span className="hidden md:inline font-normal text-sky-100">— {bar.subtitle}</span>
              )}
            </div>
            <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold">
              <span>Xem ngay</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </Link>
      ))}

      {heroBanners.length > 0 && (
        <div
          className={`grid gap-4 ${
            heroBanners.length === 1 ? "grid-cols-1" : "grid-cols-1 md:grid-cols-2"
          }`}
        >
          {heroBanners.slice(0, 2).map((b) => (
            <Link
              key={b.id}
              href={b.link || "/marketplace"}
              className="group relative h-36 sm:h-44 rounded-3xl overflow-hidden border border-slate-200/80 dark:border-sky-500/25 shadow-md hover:shadow-xl transition-all block"
            >
              <img
                src={b.imageUrl}
                alt={b.title}
                decoding="async"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/65 to-transparent" />
              <div className="absolute inset-0 p-5 sm:p-6 flex flex-col justify-between">
                <div className="flex items-center gap-2">
                  {b.badgeText && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 font-black text-[10px] uppercase tracking-wider">
                      <Sparkles className="w-3 h-3" />
                      {b.badgeText}
                    </span>
                  )}
                </div>
                <div className="max-w-lg space-y-1">
                  <h3 className="text-base sm:text-xl font-black text-white group-hover:text-sky-300 transition-colors line-clamp-1">
                    {b.title}
                  </h3>
                  {b.subtitle && (
                    <p className="text-[11px] sm:text-xs text-slate-300 line-clamp-1">{b.subtitle}</p>
                  )}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
