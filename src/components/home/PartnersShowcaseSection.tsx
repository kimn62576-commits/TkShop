"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  BadgeCheck,
  ExternalLink,
  Handshake,
  Image as ImageIcon,
  Sparkles,
} from "lucide-react";
import { PartnersConfig } from "@/lib/partner-shared";
import { useRealtimeSync } from "@/hooks/useRealtimeSync";

interface PartnersShowcaseSectionProps {
  initialConfig: PartnersConfig;
}

export default function PartnersShowcaseSection({
  initialConfig,
}: PartnersShowcaseSectionProps) {
  const [config, setConfig] = useState<PartnersConfig>(initialConfig);

  const fetchLatestPartners = useCallback(async () => {
    try {
      const res = await fetch("/api/partners", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data && Array.isArray(data.partners)) {
        setConfig({
          enabled: Boolean(data.enabled),
          eyebrow: data.eyebrow || "ĐỐI TÁC ĐỒNG HÀNH",
          heading: data.heading || "Với Sự Hợp Tác Của",
          subheading: data.subheading || "",
          showInFooter:
            data.showInFooter === undefined ? true : Boolean(data.showInFooter),
          partners: data.partners,
          updatedAt: data.updatedAt,
        });
      }
    } catch {
      // Keep current rendered data on transient network failures
    }
  }, []);

  useEffect(() => {
    void fetchLatestPartners();
  }, [fetchLatestPartners]);

  useRealtimeSync(fetchLatestPartners, {
    intervalMs: 30000,
    topics: ["partners"],
  });

  const activePartners = config.enabled
    ? config.partners.filter((partner) => partner.isActive)
    : [];

  if (!config.enabled || activePartners.length === 0) {
    return null;
  }

  const gridClass =
    activePartners.length === 1
      ? "grid-cols-1 max-w-2xl mx-auto"
      : activePartners.length === 2
      ? "grid-cols-1 md:grid-cols-2 max-w-4xl mx-auto"
      : "grid-cols-1 md:grid-cols-2 lg:grid-cols-3";

  return (
    <section
      id="doi-tac-hop-tac"
      className="rounded-3xl bg-white/95 dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800/90 p-6 sm:p-8 shadow-sm transition-colors"
    >
      <div className="text-center space-y-2 mb-7">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-50 dark:bg-sky-500/10 border border-sky-200 dark:border-sky-500/30 text-[11px] font-extrabold uppercase tracking-widest text-sky-700 dark:text-sky-400">
          <Handshake className="w-3.5 h-3.5" />
          {config.eyebrow || "ĐỐI TÁC ĐỒNG HÀNH"}
        </span>

        <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
          {config.heading || "Với Sự Hợp Tác Của"}
        </h2>

        {config.subheading && (
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-2xl mx-auto leading-relaxed">
            {config.subheading}
          </p>
        )}
      </div>

      <div className={`grid gap-4 ${gridClass}`}>
        {activePartners.map((partner) => {
          const isExternal =
            partner.linkUrl.startsWith("http://") ||
            partner.linkUrl.startsWith("https://");

          const cardInner = (
            <div
              className={`h-full flex items-center gap-4 p-4 sm:p-5 rounded-2xl border transition-all ${
                partner.featured
                  ? "bg-gradient-to-br from-sky-50/80 via-white to-blue-50/70 dark:from-[#101C36] dark:via-[#0E1830] dark:to-[#0C1428] border-sky-200 dark:border-sky-500/35 shadow-sm hover:border-sky-400 dark:hover:border-sky-400/60"
                  : "bg-slate-50/80 dark:bg-[#0E172B] border-slate-200 dark:border-slate-800 hover:border-sky-300 dark:hover:border-slate-700"
              }`}
            >
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 shrink-0 shadow-sm flex items-center justify-center">
                {partner.avatarUrl ? (
                  <img
                    src={partner.avatarUrl}
                    alt={partner.name}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <ImageIcon className="w-7 h-7 text-slate-400 dark:text-slate-600" />
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-sky-100 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-500/30">
                    {partner.roleBadge || "Đối Tác Chính Thức"}
                  </span>
                  {partner.featured && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30">
                      <Sparkles className="w-2.5 h-2.5" />
                      Tiêu biểu
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 min-w-0">
                  <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white truncate">
                    {partner.name}
                  </h3>
                  <BadgeCheck
                    className="w-4 h-4 text-sky-500 shrink-0"
                    aria-label="Đối tác xác thực"
                  />
                </div>

                {partner.description && (
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">
                    {partner.description}
                  </p>
                )}

                {partner.linkUrl && (
                  <div className="pt-0.5 inline-flex items-center gap-1 text-[11px] font-bold text-sky-600 dark:text-sky-400">
                    <span>Xem chi tiết</span>
                    <ExternalLink className="w-3 h-3" />
                  </div>
                )}
              </div>
            </div>
          );

          if (!partner.linkUrl) {
            return <div key={partner.id}>{cardInner}</div>;
          }

          if (isExternal) {
            return (
              <a
                key={partner.id}
                href={partner.linkUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="block focus:outline-none focus:ring-2 focus:ring-sky-500 rounded-2xl"
              >
                {cardInner}
              </a>
            );
          }

          return (
            <Link
              key={partner.id}
              href={partner.linkUrl}
              className="block focus:outline-none focus:ring-2 focus:ring-sky-500 rounded-2xl"
            >
              {cardInner}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
