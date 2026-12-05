"use client";

import React from "react";

interface TelcoIconProps {
  code: string;
  size?: "sm" | "md";
  className?: string;
}

interface TelcoLogoEntry {
  src: string;
  title: string;
  imgClassName?: string;
}

const TELCO_LOGOS: Record<string, TelcoLogoEntry> = {
  VIETTEL: {
    src: "/logos/telcos/viettel.svg",
    title: "Viettel",
  },
  VINAPHONE: {
    src: "/logos/telcos/vinaphone.svg",
    title: "VinaPhone",
  },
  MOBIFONE: {
    src: "/logos/telcos/mobifone.svg",
    title: "MobiFone",
  },
  GARENA: {
    src: "/logos/telcos/garena.png",
    title: "Garena",
  },
  ZING: {
    src: "/logos/telcos/zing.png",
    title: "Thẻ Zing (VNG)",
    imgClassName: "scale-110",
  },
  VCOIN: {
    src: "/logos/telcos/vcoin.png",
    title: "Vcoin (VTC)",
    imgClassName: "scale-105",
  },
  APPOTA: {
    src: "/logos/telcos/appota.png",
    title: "Appota Card",
    imgClassName: "scale-[1.22]",
  },
  VNMOBI: {
    src: "/logos/telcos/vietnamobile.svg",
    title: "Vietnamobile",
  },
  VIETNAMOBILE: {
    src: "/logos/telcos/vietnamobile.svg",
    title: "Vietnamobile",
  },
  SCOIN: {
    src: "/logos/telcos/scoin.png",
    title: "Scoin (VTC Mobile)",
  },
  GATE: {
    src: "/logos/telcos/gate.svg",
    title: "Thẻ Gate (FPT)",
  },
};

export default function TelcoIcon({ code, size = "md", className = "" }: TelcoIconProps) {
  const upper = code.trim().toUpperCase();
  const logo = TELCO_LOGOS[upper];
  const boxSize =
    size === "sm"
      ? "w-11 h-6 rounded-md px-1 py-0.5"
      : "w-12 sm:w-14 h-7 sm:h-8 rounded-lg px-1 sm:px-1.5 py-0.5 sm:py-1";

  if (logo) {
    return (
      <div
        className={`${boxSize} bg-white border border-slate-200/90 shadow-xs flex items-center justify-center flex-shrink-0 overflow-hidden ${className}`}
        title={logo.title}
      >
        <img
          src={logo.src}
          alt={logo.title}
          loading="lazy"
          className={`w-full h-full object-contain block select-none ${logo.imgClassName || ""}`}
        />
      </div>
    );
  }

  return (
    <div
      className={`${boxSize} bg-gradient-to-br from-amber-500 to-orange-600 text-white flex items-center justify-center shadow-xs flex-shrink-0 font-black text-[10px] ${className}`}
      title={upper}
    >
      {upper.slice(0, 3)}
    </div>
  );
}
