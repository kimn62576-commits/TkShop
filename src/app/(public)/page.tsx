import React from "react";
import { prisma } from "@/lib/prisma";
import EditorialHero from "@/components/home/EditorialHero";
import EditorialShowcase from "@/components/home/EditorialShowcase";
import EditorialWorkflow from "@/components/home/EditorialWorkflow";
import LeaderboardSection from "@/components/home/LeaderboardSection";
import HomeNewsSection from "@/components/home/HomeNewsSection";
import HomeFAQ from "@/components/home/HomeFAQ";
import FlashSaleSection from "@/components/home/FlashSaleSection";

export const revalidate = 30;

export default async function HomePage() {
  const now = new Date();
  const [
    categories, 
    featuredProducts, 
    flashSaleProducts
  ] = await Promise.all([
    prisma.productCategory.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
      include: { _count: { select: { products: true } } },
    }),
    prisma.product.findMany({
      where: { status: "PUBLISHED" },
      take: 10,
      orderBy: { salesCount: "desc" },
      include: {
        category: { select: { name: true, slug: true } },
        images: { where: { isThumbnail: true }, take: 1 },
      },
    }),
    prisma.product.findMany({
      where: {
        status: "PUBLISHED",
        flashSalePrice: { not: null },
        flashSaleEndsAt: { gt: now },
      },
      take: 4,
      orderBy: { flashSaleEndsAt: "asc" },
      include: {
        category: { select: { name: true, slug: true } },
        images: { where: { isThumbnail: true }, take: 1 },
      },
    }),
  ]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-12 sm:space-y-16">
      
      {/* 01. CINEMATIC EDITORIAL HERO SECTION */}
      <EditorialHero />

      {/* 01B. FLASH SALE ĐẾM NGƯỢC (HIỆN KHI CÓ DEAL GIỜ VÀNG) */}
      {flashSaleProducts.length > 0 && (
        <FlashSaleSection products={flashSaleProducts as any} />
      )}

      {/* 02. ASYMMETRIC CURATED BENTO SHOWCASE */}
      <EditorialShowcase products={featuredProducts as any} categories={categories as any} />

      {/* 03. ENGINEERED STUDIO WORKFLOW PIPELINE */}
      <EditorialWorkflow />

      {/* 04. BẢNG XẾP HẠNG ĐUA TOP NẠP */}
      <div id="bxh-nap" className="scroll-mt-24">
        <LeaderboardSection />
      </div>

      {/* 05. TIN TỨC & CẨM NANG ROBLOX STUDIO */}
      <HomeNewsSection />

      {/* 06. CÂU HỎI THƯỜNG GẶP */}
      <HomeFAQ />

    </div>
  );
}
