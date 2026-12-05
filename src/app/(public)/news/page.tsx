import React from "react";
import type { Metadata } from "next";
import { getPublishedNewsArticles } from "@/lib/news-service";
import NewsHubClient from "@/components/news/NewsHubClient";

export const revalidate = 30;

export const metadata: Metadata = {
  title: "Tin Tức, Changelog & Cẩm Nang Roblox Studio | TKSHOP.VN",
  description:
    "Cập nhật tính năng mới của TKSHOP.VN, cẩm nang lập trình Luau và hướng dẫn dành cho Roblox Creator.",
  openGraph: {
    title: "Tin Tức, Changelog & Cẩm Nang Roblox Studio | TKSHOP.VN",
    description:
      "Cập nhật tính năng mới của TKSHOP.VN, cẩm nang lập trình Luau và hướng dẫn dành cho Roblox Creator.",
    type: "website",
  },
};

export default async function NewsHubPage() {
  const articles = await getPublishedNewsArticles();
  return <NewsHubClient initialArticles={articles} />;
}
