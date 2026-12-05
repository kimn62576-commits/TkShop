import React from "react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Cửa Hàng Tài Nguyên Roblox Studio | TKSHOP.VN",
  description:
    "Khám phá hàng trăm Script Luau, ACS Gun Systems, Maps, UI Kits và Models chuẩn 60FPS kèm chống leak License Key.",
  openGraph: {
    title: "Cửa Hàng Tài Nguyên Roblox Studio | TKSHOP.VN",
    description:
      "Khám phá hàng trăm Script Luau, Maps & Models chất lượng cao tại TKSHOP.VN.",
    images: [{ url: "/api/og/site", width: 1200, height: 630, alt: "TKSHOP Marketplace" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Cửa Hàng Tài Nguyên Roblox Studio | TKSHOP.VN",
    images: ["/api/og/site"],
  },
};

export default function MarketplaceLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
