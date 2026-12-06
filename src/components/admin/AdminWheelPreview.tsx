"use client";

import React from "react";
import type { WheelSlot } from "@/lib/gacha-shared";

interface AdminWheelPreviewProps {
  slots: WheelSlot[];
  highlightedIndex: number | null;
  onSelectSlice?: (index: number) => void;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function buildSectorPath(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? "0" : "1";
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y} Z`;
}

/**
 * Xem trước trực tiếp Vòng Quay May Mắn ngay trong Admin khi chỉnh từng ô thưởng.
 */
export function AdminWheelPreview({
  slots,
  highlightedIndex,
  onSelectSlice,
}: AdminWheelPreviewProps) {
  const safeSlots = slots.length > 0 ? slots : [];
  const totalWeight = safeSlots.reduce((sum, s) => sum + Math.max(0, Number(s.weight || 0)), 0);
  const count = Math.max(safeSlots.length, 1);
  const sliceDeg = 360 / count;

  return (
    <div className="rounded-2xl border border-slate-700/80 bg-[#0B1120] p-4 flex flex-col items-center gap-3">
      <div className="flex items-center justify-between w-full text-[11px]">
        <span className="font-bold text-slate-200">Xem Trước Vòng Quay Live</span>
        <span className="font-mono text-amber-300">
          {safeSlots.length} ô · Tổng trọng số {totalWeight}
        </span>
      </div>

      <div className="relative w-64 h-64 select-none">
        {/* Kim chỉ top */}
        <div className="absolute left-1/2 -top-1.5 z-20 -translate-x-1/2">
          <div className="w-0 h-0 border-l-[10px] border-r-[10px] border-t-[16px] border-l-transparent border-r-transparent border-t-amber-400 drop-shadow-[0_2px_6px_rgba(251,191,36,0.7)]" />
        </div>

        <svg viewBox="0 0 300 300" className="w-full h-full drop-shadow-xl">
          <circle cx={150} cy={150} r={146} fill="#0F172A" stroke="#334155" strokeWidth={4} />
          {safeSlots.map((slot, idx) => {
            const startAngle = idx * sliceDeg;
            const endAngle = startAngle + sliceDeg;
            const midAngle = startAngle + sliceDeg / 2;
            const isActive = highlightedIndex === idx;
            const labelPos = polarToCartesian(150, 150, 95, midAngle);
            const shortLabel =
              slot.label.length > 13 ? `${slot.label.slice(0, 12).trim()}…` : slot.label;

            return (
              <g
                key={slot.id}
                onClick={() => onSelectSlice?.(idx)}
                className="cursor-pointer transition-opacity"
              >
                <path
                  d={buildSectorPath(150, 150, 138, startAngle, endAngle)}
                  fill={slot.color || "#334155"}
                  stroke={isActive ? "#FBBF24" : "#0F172A"}
                  strokeWidth={isActive ? 3.5 : 1.5}
                  opacity={highlightedIndex !== null && !isActive ? 0.72 : 1}
                />
                <text
                  x={labelPos.x}
                  y={labelPos.y}
                  fill="#FFFFFF"
                  fontSize={count > 10 ? 8.5 : 10}
                  fontWeight={800}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  transform={`rotate(${midAngle - 90}, ${labelPos.x}, ${labelPos.y})`}
                  style={{ textShadow: "0 1px 3px rgba(0,0,0,0.85)", pointerEvents: "none" }}
                >
                  {shortLabel}
                </text>
              </g>
            );
          })}
          <circle cx={150} cy={150} r={24} fill="#0F172A" stroke="#FBBF24" strokeWidth={3} />
          <text
            x={150}
            y={150}
            fill="#FBBF24"
            fontSize={9}
            fontWeight={900}
            textAnchor="middle"
            dominantBaseline="middle"
          >
            SPIN
          </text>
        </svg>
      </div>

      {totalWeight <= 0 && (
        <p className="text-[11px] font-semibold text-rose-400 text-center">
          Cảnh báo: Tổng trọng số đang bằng 0, vui lòng đặt trọng số &gt; 0 cho ít nhất 1 ô.
        </p>
      )}
      <p className="text-[10px] text-slate-400 text-center">
        Bấm trực tiếp vào múi trên vòng quay để chọn nhanh dòng chỉnh sửa tương ứng.
      </p>
    </div>
  );
}
