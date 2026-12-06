import React from "react";
import { prisma } from "@/lib/prisma";
import { getActiveBundles } from "@/lib/bundle-service";
import { getPublishedNewsArticles } from "@/lib/news-service";
import { getGachaConfigs } from "@/lib/gacha-service";
import EditorialHero from "@/components/home/EditorialHero";
import EditorialShowcase from "@/components/home/EditorialShowcase";
import EditorialWorkflow from "@/components/home/EditorialWorkflow";
import LeaderboardSection from "@/components/home/LeaderboardSection";
import HomeNewsSection from "@/components/home/HomeNewsSection";
import HomeFAQ from "@/components/home/HomeFAQ";
import FlashSaleSection from "@/components/home/FlashSaleSection";
import PromoBannerStrip from "@/components/home/PromoBannerStrip";
import BundleShowcase from "@/components/home/BundleShowcase";
import GachaTeaserSection from "@/components/home/GachaTeaserSection";
import PartnersShowcaseSection from "@/components/home/PartnersShowcaseSection";
import { getPartnersConfig } from "@/lib/partner-service";

export const revalidate = 30;

export default async function HomePage() {
  const now = new Date();
  const [
    categories,
    featuredProducts,
    flashSaleProducts,
    banners,
    bundles,
    articles,
    gacha,
    partnersState,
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
      prisma.banner.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
        take: 4,
      }),
      getActiveBundles(),
      getPublishedNewsArticles(),
      getGachaConfigs(),
      getPartnersConfig(),
    ]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-12 sm:space-y-16">
      {/* 00. BANNER QUẢNG CÁO / THÔNG BÁO TỪ ADMIN */}
      {banners.length > 0 && <PromoBannerStrip banners={banners} />}

      {/* 01. CINEMATIC EDITORIAL HERO SECTION */}
      <EditorialHero />

      {/* 01B. FLASH SALE ĐẾM NGƯỢC (HIỆN KHI CÓ DEAL GIỜ VÀNG) */}
      {flashSaleProducts.length > 0 && (
        <FlashSaleSection products={flashSaleProducts as any} />
      )}

      {/* 01C. COMBO MUA GÓI SIÊU TIẾT KIỆM */}
      {bundles.length > 0 && <BundleShowcase bundles={bundles} />}

      {/* 01D. VÒNG QUAY MAY MẮN & MỞ PACK MODEL */}
      <GachaTeaserSection
        wheel={{
          enabled: gacha.wheel.enabled,
          freeTicketOnCheckin: gacha.wheel.freeTicketOnCheckin,
        }}
        packs={gacha.packs.packs.map((pk) => ({
          id: pk.id,
          name: pk.name,
          price: pk.price,
          isActive: pk.isActive,
          coverImageUrl: pk.coverImageUrl,
          itemCount: pk.items.length,
        }))}
      />

      {/* 02. ASYMMETRIC CURATED BENTO SHOWCASE */}
      <EditorialShowcase products={featuredProducts as any} categories={categories as any} />

      {/* 03. ENGINEERED STUDIO WORKFLOW PIPELINE */}
      <EditorialWorkflow />

      {/* 04. BẢNG XẾP HẠNG ĐUA TOP NẠP */}
      <div id="bxh-nap" className="scroll-mt-24">
        <LeaderboardSection />
      </div>

      {/* 05. TIN TỨC & CẨM NANG ROBLOX STUDIO */}
      <HomeNewsSection articles={articles} />

      {/* 05B. VỚI SỰ HỢP TÁC CỦA (ĐỐI TÁC ĐỒNG HÀNH) */}
      <PartnersShowcaseSection initialConfig={partnersState.config} />

      {/* 06. CÂU HỎI THƯỜNG GẶP */}
      <HomeFAQ />
    </div>
  );
}
