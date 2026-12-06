import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getActiveBasePrice, isFlashSaleActive } from "@/lib/license";
import { getActiveBundles } from "@/lib/bundle-service";
import { getInstallVideoUrl } from "@/lib/install-video-service";
import ProductDetailClient from "./ProductDetailClient";

export async function generateMetadata({
  params,
}: {
  params: { slug: string };
}): Promise<Metadata> {
  const product = await prisma.product.findUnique({
    where: { slug: params.slug },
    select: {
      title: true,
      subtitle: true,
      price: true,
      flashSalePrice: true,
      flashSaleEndsAt: true,
      isFree: true,
      fileFormat: true,
      ratingAverage: true,
      salesCount: true,
      creatorName: true,
      category: { select: { name: true } },
    },
  });

  if (!product) return { title: "Không tìm thấy sản phẩm | TKSHOP.VN" };

  const now = new Date();
  const flash = isFlashSaleActive(product, now);
  const effectivePrice = getActiveBasePrice(product, now);
  const priceLabel =
    product.isFree || effectivePrice <= 0
      ? "Miễn Phí"
      : `${Math.round(effectivePrice).toLocaleString("vi-VN")}đ${flash ? " (FLASH SALE)" : ""}`;

  const desc = `${priceLabel} · ${product.fileFormat} · ★${(product.ratingAverage || 5).toFixed(
    1
  )} (${product.salesCount} lượt mua) — ${
    product.subtitle || "Tài nguyên Roblox Studio sạch mã độc, kèm License Key chống leak."
  }`;
  const ogUrl = `/api/og/product?slug=${encodeURIComponent(params.slug)}`;

  return {
    title: `${product.title} (${priceLabel}) | TKSHOP.VN`,
    description: desc,
    openGraph: {
      title: `${product.title} — ${priceLabel} | TKSHOP.VN`,
      description: desc,
      type: "website",
      siteName: "TKSHOP.VN",
      images: [{ url: ogUrl, width: 1200, height: 630, alt: product.title }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${product.title} — ${priceLabel}`,
      description: desc,
      images: [ogUrl],
    },
  };
}

export default async function ProductDetailPage({ params }: { params: { slug: string } }) {
  const session = await getSession();

  const product = await prisma.product.findUnique({
    where: { slug: params.slug },
    include: {
      category: true,
      images: { orderBy: { sortOrder: "asc" } },
      files: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          fileName: true,
          fileSize: true,
          fileFormat: true,
          version: true,
          isLatest: true,
          createdAt: true,
        },
      },
      versions: { orderBy: { releaseDate: "desc" } },
      tags: { include: { tag: true } },
      reviews: {
        where: { isApproved: true },
        orderBy: { createdAt: "desc" },
        include: {
          user: { include: { profile: true } },
        },
      },
    },
  });

  if (!product) {
    notFound();
  }

  // Chỉ hiển thị công khai các sản phẩm đã được Admin kiểm duyệt (PUBLISHED), trừ Admin hoặc chính Seller sở hữu
  const isPrivilegedViewer =
    session &&
    (session.role === "ADMIN" ||
      session.role === "SUPER_ADMIN" ||
      (product.sellerId && product.sellerId === session.id));
  if (product.status !== "PUBLISHED" && !isPrivilegedViewer) {
    notFound();
  }

  // Increment view count asynchronously
  await prisma.product.update({
    where: { id: product.id },
    data: { viewCount: { increment: 1 } },
  });

  // Check if current user owns this product
  let isPurchased = false;
  if (session) {
    const orderItem = await prisma.orderItem.findFirst({
      where: {
        productId: product.id,
        order: {
          userId: session.id,
          status: "COMPLETED",
        },
      },
    });
    isPurchased = !!orderItem;
  }

  // Fetch related products, bundles & install tutorial video
  const [relatedProducts, bundles, installVideoUrl] = await Promise.all([
    prisma.product.findMany({
      where: {
        categoryId: product.categoryId,
        id: { not: product.id },
        status: "PUBLISHED",
      },
      take: 4,
      include: {
        category: { select: { name: true, slug: true } },
        images: { where: { isThumbnail: true }, take: 1 },
      },
    }),
    getActiveBundles(product.id),
    getInstallVideoUrl(product.id),
  ]);

  return (
    <ProductDetailClient
      product={{ ...product, installVideoUrl }}
      isPurchased={isPurchased}
      currentUser={session}
      relatedProducts={relatedProducts}
      bundles={bundles}
    />
  );
}
