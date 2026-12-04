"use client";

import React, { useState, useEffect } from "react";
import { CheckCircle2, Sparkles } from "lucide-react";

export default function DailyCheckInButton() {
  const [status, setStatus] = useState<{
    loggedIn: boolean;
    checkedInToday: boolean;
    totalCheckins: number;
  } | null>(null);
  const [claiming, setClaiming] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const loadStatus = async () => {
    try {
      const res = await fetch("/api/rewards/checkin");
      if (res.ok) {
        const data = await res.json();
        setStatus(data);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadStatus();
    const onRefresh = () => loadStatus();
    window.addEventListener("refreshUser", onRefresh);
    return () => window.removeEventListener("refreshUser", onRefresh);
  }, []);

  if (!status || !status.loggedIn) return null;

  const handleClaim = async () => {
    if (status.checkedInToday || claiming) return;
    setClaiming(true);
    try {
      const res = await fetch("/api/rewards/checkin", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setToastMsg(data.error || "Không thể điểm danh");
      } else {
        setToastMsg(data.message);
        setStatus((prev) =>
          prev
            ? {
                ...prev,
                checkedInToday: true,
                totalCheckins: data.totalCheckins || prev.totalCheckins + 1,
              }
            : prev
        );
        window.dispatchEvent(new Event("refreshUser"));
      }
    } catch {
      setToastMsg("Lỗi kết nối máy chủ");
    } finally {
      setClaiming(false);
      setTimeout(() => setToastMsg(null), 4500);
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={handleClaim}
        disabled={status.checkedInToday || claiming}
        title={
          status.checkedInToday
            ? `Đã điểm danh hôm nay (${status.totalCheckins} ngày)`
            : "Điểm danh nhận quà +1.000đ đến +5.000đ mỗi ngày!"
        }
        className={`hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all cursor-pointer ${
          status.checkedInToday
            ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-500 cursor-default"
            : "bg-gradient-to-r from-sky-500/15 to-amber-500/15 hover:from-sky-500/25 hover:to-amber-500/25 border-amber-400/50 text-amber-500 dark:text-amber-300 shadow-sm"
        }`}
      >
        {status.checkedInToday ? (
          <CheckCircle2 className="w-3.5 h-3.5" />
        ) : (
          <img src="/gifs/gift-cart.gif" alt="Quà" className="w-4 h-4 object-contain" />
        )}
        <span>{status.checkedInToday ? "Đã Điểm Danh" : claiming ? "..." : "Điểm Danh +Quà"}</span>
      </button>

      {toastMsg && (
        <div className="absolute right-0 top-full mt-2 w-64 p-2.5 rounded-xl bg-slate-950 border border-amber-400/50 text-amber-200 text-[11px] font-medium shadow-2xl z-50 flex items-start gap-2">
          <Sparkles className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
          <span>{toastMsg}</span>
        </div>
      )}
    </div>
  );
}
