import React from "react";
import type { Metadata } from "next";
import GachaHubClient from "@/components/gacha/GachaHubClient";

export const metadata: Metadata = {
  title: "Vòng Quay May Mắn & Mở Pack Model | TKSHOP.VN",
  description:
    "Quay thưởng trúng Model Roblox bản quyền, Tiền mặt cộng Ví, Mã giảm giá và mở Pack Model VIP với tỉ lệ rơi minh bạch 100%.",
};

export default function GachaPage() {
  return <GachaHubClient />;
}
