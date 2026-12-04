"use client";

import React, { useState, useEffect } from "react";
import { CheckCircle2, Sparkles } from "lucide-react";

export default function DailyCheckInButton({
  variant = "pill",
}: {
  variant?: "pill" | "menu";
}) {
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
    <div className={variant === "menu" ? "relative w-full" : "relative"}>
      <button
        type="button"
        onClick={handleClaim}
        disabled={status.checkedInToday || claiming}
        title={
          status.checkedInToday
            ? `Đã điểm danh hôm nay (${status.totalCheckins} ngày)`
            : "Điểm danh nhận quà +1.000đ đến +5.000đ mỗi ngày!"
        }
        className={
          variant === "menu"
            ? `w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-xs font-bold border transition-all cursor-pointer ${
                status.checkedInToday
                  ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-500 cursor-default"
                  : "bg-gradient-to-r from-sky-500/15 to-amber-500/15 border-amber-400/50 text-amber-600 dark:text-amber-300"
              }`
            : `hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all cursor-pointer ${
                status.checkedInToday
                  ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-500 cursor-default"
                  : "bg-gradient-to-r from-sky-500/15 to-amber-500/15 hover:from-sky-500/25 hover:to-amber-500/25 border-amber-400/50 text-amber-500 dark:text-amber-300 shadow-sm"
              }`
        }
      >
        <span className="flex items-center gap-2">
          {status.checkedInToday ? (
            <CheckCircle2 className="w-4 h-4" />
          ) : (
            <img src="/gifs/gift-cart.gif" alt="Quà" className="w-4 h-4 object-contain" />
          )}
          <span>{status.checkedInToday ? "Đã Điểm Danh Hôm Nay" : claiming ? "Đang nhận..." : "Điểm Danh Nhận Quà"}</span>
        </span>
        {variant === "menu" && (
          <span className="text-[10px] font-mono">Chuỗi {status.totalCheckins} ngày</span>
        )}
      </button>

      {toastMsg && (
        <div className="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 bottom-20 sm:bottom-auto sm:top-full sm:mt-2 w-auto sm:w-64 p-2.5 rounded-xl bg-slate-950 border border-amber-400/50 text-amber-200 text-[11px] font-medium shadow-2xl z-50 flex items-start gap-2">
          <Sparkles className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
          <span>{toastMsg}</span>
        </div>
      )}
    </div>
  );
}
