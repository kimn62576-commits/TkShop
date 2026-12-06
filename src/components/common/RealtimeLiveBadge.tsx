"use client";

import React from "react";
import { RefreshCw } from "lucide-react";

interface RealtimeLiveBadgeProps {
  label?: string;
  onRefresh?: () => void;
  className?: string;
}

export function RealtimeLiveBadge({
  label = "Realtime · Tự cập nhật",
  onRefresh,
  className = "",
}: RealtimeLiveBadgeProps) {
  return (
    <button
      type="button"
      onClick={onRefresh}
      title={onRefresh ? "Bấm để làm mới ngay" : undefined}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[10px] font-mono font-bold ${
        onRefresh ? "hover:bg-emerald-500/20 cursor-pointer" : ""
      } ${className}`}
    >
      <span className="relative flex h-2 w-2">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
        <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
      </span>
      <span>{label}</span>
      {onRefresh && <RefreshCw className="w-3 h-3 opacity-75" />}
    </button>
  );
}
