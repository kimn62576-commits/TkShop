"use client";

import React, { useState, useEffect } from "react";
import { X } from "lucide-react";
import { formatVND } from "@/lib/utils";

interface ActivityEntry {
  type: "ORDER" | "DEPOSIT";
  maskedUser: string;
  title: string;
  amount: number;
  actionLabel?: string;
  timeAgo: string;
}

export default function LiveActivityToast() {
  const [entries, setEntries] = useState<ActivityEntry[]>([]);
  const [index, setIndex] = useState(0);
  const [visible, setVisible] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      try {
        const res = await fetch(`/api/public/activities?t=${Date.now()}`, { cache: "no-store" });
        const data = await res.json();
        if (mounted && data?.success && Array.isArray(data.recentActivities) && data.recentActivities.length > 0) {
          setEntries(data.recentActivities);
        }
      } catch {
        // ignore network errors
      }
    };
    load();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (dismissed || entries.length === 0) return;

    const showTimer = setTimeout(() => setVisible(true), 3500);
    const cycleTimer = setInterval(() => {
      setVisible(false);
      setTimeout(() => {
        setIndex((i) => (i + 1) % entries.length);
        setVisible(true);
      }, 450);
    }, 11000);

    return () => {
      clearTimeout(showTimer);
      clearInterval(cycleTimer);
    };
  }, [entries, dismissed]);

  if (dismissed || !visible || entries.length === 0) return null;

  const item = entries[index];
  const actionText = item.actionLabel || (item.type === "ORDER" ? "vừa mua model" : "vừa nạp ví");

  return (
    <div className="hidden md:flex fixed bottom-5 left-5 z-30 max-w-xs items-center gap-3 p-2.5 pr-7 rounded-2xl bg-white/95 dark:bg-[#0D1528]/95 border border-slate-200 dark:border-sky-500/30 shadow-xl backdrop-blur-md animate-in fade-in slide-in-from-bottom-3 duration-300">
      <img
        src={item.type === "ORDER" ? "/gifs/shield-lock.gif" : "/gifs/coin-spin.gif"}
        alt="Live"
        className="w-9 h-9 object-contain flex-shrink-0"
      />
      <div className="min-w-0 text-[11px] leading-snug">
        <div className="font-bold text-slate-900 dark:text-white truncate">
          <span className="text-sky-600 dark:text-sky-400 font-mono">{item.maskedUser}</span>{" "}
          {actionText}
        </div>
        <div className="text-slate-600 dark:text-slate-300 truncate">{item.title}</div>
        <div className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400">
          {item.amount > 0 ? `${formatVND(item.amount)} · ` : ""}
          {item.timeAgo}
        </div>
      </div>
      <button
        onClick={() => setDismissed(true)}
        className="absolute top-1.5 right-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white p-0.5"
        aria-label="Ẩn thông báo hoạt động"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
