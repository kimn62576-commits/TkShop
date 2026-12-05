import React from "react";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import SellerStorefrontClient from "@/components/seller/SellerStorefrontClient";

export async function generateMetadata({
  params,
}: {
  params: { id: string };
}): Promise<Metadata> {
  const seller = await prisma.user.findUnique({
    where: { id: params.id },
    select: {
      profile: { select: { displayName: true, bio: true } },
      _count: { select: { sellerFollowers: true } },
      sellerProducts: {
        where: { status: "PUBLISHED" },
        select: { salesCount: true },
      },
    },
  });

  if (!seller) {
    return { title: "Gian Hàng Creator | TKSHOP.VN" };
  }

  const name = seller.profile?.displayName || "Creator Studio";
  const count = seller.sellerProducts.length;
  const sales = seller.sellerProducts.reduce((s, p) => s + (p.salesCount || 0), 0);
  const desc = `${count} tài nguyên Roblox Studio · ${sales} lượt mua · ${
    seller._count.sellerFollowers
  } người theo dõi — ${seller.profile?.bio || "Verified Creator tại TKSHOP.VN"}`;
  const ogUrl = `/api/og/seller?id=${encodeURIComponent(params.id)}`;

  return {
    title: `${name} — Gian Hàng Creator | TKSHOP.VN`,
    description: desc,
    openGraph: {
      title: `${name} — Verified Creator tại TKSHOP.VN`,
      description: desc,
      type: "profile",
      siteName: "TKSHOP.VN",
      images: [{ url: ogUrl, width: 1200, height: 630, alt: name }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${name} — Verified Creator | TKSHOP.VN`,
      description: desc,
      images: [ogUrl],
    },
  };
}

export default function PublicSellerStorefrontPage({
  params,
}: {
  params: { id: string };
}) {
  return <SellerStorefrontClient sellerId={params.id} />;
}
