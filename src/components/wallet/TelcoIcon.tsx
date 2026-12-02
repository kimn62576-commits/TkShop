"use client";

import React from "react";

interface TelcoIconProps {
  code: string;
  size?: "sm" | "md";
  className?: string;
}

export default function TelcoIcon({ code, size = "md", className = "" }: TelcoIconProps) {
  const upper = code.toUpperCase();
  const boxSize = size === "sm" ? "w-7 h-7 rounded-lg" : "w-9 h-9 rounded-xl";

  switch (upper) {
    case "VIETTEL":
      return (
        <div
          className={`${boxSize} bg-gradient-to-br from-[#EE0033] to-[#B80028] text-white flex items-center justify-center shadow-sm flex-shrink-0 relative overflow-hidden ${className}`}
          title="Viettel"
        >
          <svg viewBox="0 0 36 36" className="w-full h-full p-1">
            <path
              d="M7 11c5-4 17-4 22 0"
              stroke="rgba(255,255,255,0.45)"
              strokeWidth="2.2"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d="M11.5 14.5l6.5 12 6.5-12"
              stroke="#FFFFFF"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
            <path
              d="M10 29c5.5 2.2 10.5 2.2 16 0"
              stroke="rgba(255,255,255,0.45)"
              strokeWidth="2"
              strokeLinecap="round"
              fill="none"
            />
          </svg>
        </div>
      );

    case "VINAPHONE":
      return (
        <div
          className={`${boxSize} bg-gradient-to-br from-[#0082DF] to-[#00519E] text-white flex items-center justify-center shadow-sm flex-shrink-0 ${className}`}
          title="VinaPhone"
        >
          <svg viewBox="0 0 36 36" className="w-full h-full p-1.5">
            <circle cx="11" cy="11" r="3" fill="#7DD3FC" />
            <circle cx="25" cy="11" r="3" fill="#FFFFFF" />
            <circle cx="18" cy="24" r="3.5" fill="#38BDF8" />
            <path
              d="M11 11c2.5 5.5 4.5 9.5 7 13 2.5-3.5 4.5-7.5 7-13"
              stroke="#FFFFFF"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </svg>
        </div>
      );

    case "MOBIFONE":
      return (
        <div
          className={`${boxSize} bg-gradient-to-br from-[#005EB8] to-[#003E80] text-white flex items-center justify-center shadow-sm flex-shrink-0 ${className}`}
          title="MobiFone"
        >
          <svg viewBox="0 0 36 36" className="w-full h-full p-1">
            <circle cx="26.5" cy="10" r="3.2" fill="#EF4444" />
            <path
              d="M7 25V12l5.5 8.5L18 12l5.5 8.5V15.5"
              stroke="#FFFFFF"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
            <path d="M23.5 20.5V25" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" />
          </svg>
        </div>
      );

    case "GARENA":
      return (
        <div
          className={`${boxSize} bg-gradient-to-br from-[#E11D48] to-[#991B1B] text-white flex items-center justify-center shadow-sm flex-shrink-0 ${className}`}
          title="Garena"
        >
          <svg viewBox="0 0 36 36" className="w-full h-full p-1.5">
            <path
              d="M18 4L6 10v8c0 7.2 5.1 12.6 12 14 6.9-1.4 12-6.8 12-14v-8L18 4z"
              fill="rgba(255,255,255,0.16)"
              stroke="#FFFFFF"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <path
              d="M22.5 14.2a5.5 5.5 0 10-1.2 6.8h-3.8v-2.6h6.4v4.4"
              stroke="#FFFFFF"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </svg>
        </div>
      );

    case "ZING":
      return (
        <div
          className={`${boxSize} bg-gradient-to-br from-[#10B981] to-[#047857] text-white flex items-center justify-center shadow-sm flex-shrink-0 ${className}`}
          title="Thẻ Zing"
        >
          <svg viewBox="0 0 36 36" className="w-full h-full p-1.5">
            <rect
              x="5"
              y="5"
              width="26"
              height="26"
              rx="6"
              fill="rgba(255,255,255,0.15)"
              stroke="rgba(255,255,255,0.65)"
              strokeWidth="1.5"
            />
            <path
              d="M11 11.5h14L11 24.5h14"
              stroke="#FFFFFF"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </svg>
        </div>
      );

    case "VCOIN":
      return (
        <div
          className={`${boxSize} bg-gradient-to-br from-[#0284C7] to-[#1D4ED8] text-white flex items-center justify-center shadow-sm flex-shrink-0 ${className}`}
          title="Vcoin VTC"
        >
          <svg viewBox="0 0 36 36" className="w-full h-full p-1">
            <circle cx="18" cy="18" r="12" fill="rgba(251,191,36,0.22)" stroke="#FBBF24" strokeWidth="2.4" />
            <path
              d="M12.5 13l5.5 11.5L23.5 13"
              stroke="#FFFFFF"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </svg>
        </div>
      );

    case "APPOTA":
      return (
        <div
          className={`${boxSize} bg-gradient-to-br from-[#22C55E] to-[#15803D] text-white flex items-center justify-center shadow-sm flex-shrink-0 ${className}`}
          title="Appota"
        >
          <svg viewBox="0 0 36 36" className="w-full h-full p-1.5">
            <polygon
              points="18,4 30,11 30,25 18,32 6,25 6,11"
              fill="rgba(255,255,255,0.16)"
              stroke="#FFFFFF"
              strokeWidth="1.8"
            />
            <path
              d="M12.5 24L18 10.5 23.5 24M14.5 20h7"
              stroke="#FFFFFF"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </svg>
        </div>
      );

    case "VNMOBI":
    case "VIETNAMOBILE":
      return (
        <div
          className={`${boxSize} bg-gradient-to-br from-[#FB923C] to-[#EA580C] text-white flex items-center justify-center shadow-sm flex-shrink-0 ${className}`}
          title="Vietnamobile"
        >
          <svg viewBox="0 0 36 36" className="w-full h-full p-1">
            <circle cx="25.5" cy="10.5" r="3" fill="#FEF08A" />
            <path
              d="M8 13l6.5 12L21 13"
              stroke="#FFFFFF"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
            <path
              d="M21 25v-6.5l3.2 4 3.3-4V25"
              stroke="#FEF08A"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </svg>
        </div>
      );

    case "SCOIN":
      return (
        <div
          className={`${boxSize} bg-gradient-to-br from-[#8B5CF6] to-[#6D28D9] text-white flex items-center justify-center shadow-sm flex-shrink-0 ${className}`}
          title="Scoin"
        >
          <svg viewBox="0 0 36 36" className="w-full h-full p-1">
            <circle cx="18" cy="18" r="12" fill="rgba(255,255,255,0.14)" stroke="#DDD6FE" strokeWidth="2.2" />
            <path
              d="M22.5 13.5c0-1.8-2-3-4.5-3s-4.5 1.2-4.5 3c0 4 9 2.8 9 7.2 0 1.9-2 3.3-4.5 3.3s-4.5-1.3-4.5-3.2"
              stroke="#FFFFFF"
              strokeWidth="2.6"
              strokeLinecap="round"
              fill="none"
            />
          </svg>
        </div>
      );

    default:
      return (
        <div
          className={`${boxSize} bg-gradient-to-br from-amber-500 to-orange-600 text-white flex items-center justify-center shadow-sm flex-shrink-0 font-black text-[11px] ${className}`}
        >
          {upper.slice(0, 2)}
        </div>
      );
  }
}
