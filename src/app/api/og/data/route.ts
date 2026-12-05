import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getActiveBasePrice, isFlashSaleActive } from "@/lib/license";
import { fetchSafeOgImageDataUrl, formatOgVnd } from "@/lib/og-helpers";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type") || "product";

  if (type === "seller") {
    const id = searchParams.get("id") || "";
    const seller = id
      ? await prisma.user.findUnique({
          where: { id },
          select: {
            profile: { select: { displayName: true, robloxUsername: true, bio: true } },
            _count: { select: { sellerFollowers: true } },
            sellerProducts: {
              where: { status: "PUBLISHED" },
              select: { salesCount: true, ratingAverage: true },
            },
          },
        })
      : null;

    const productCount = seller?.sellerProducts?.length || 0;
    const totalSales =
      seller?.sellerProducts?.reduce((sum, p) => sum + (p.salesCount || 0), 0) || 0;
    const avgRating =
      productCount > 0 && seller
        ? (
            seller.sellerProducts.reduce((s, p) => s + (p.ratingAverage || 5), 0) /
            productCount
          ).toFixed(1)
        : "5.0";

    return NextResponse.json({
      found: Boolean(seller),
      displayName: seller?.profile?.displayName || "TKSHOP Verified Creator",
      robloxUsername: seller?.profile?.robloxUsername || null,
      bio:
        seller?.profile?.bio ||
        "Nhà phát triển Script, Model & Map Roblox Studio chính hãng tại TKSHOP.VN.",
      productCount,
      totalSales,
      followers: seller?._count?.sellerFollowers || 0,
      avgRating,
    });
  }

  const slug = searchParams.get("slug") || "";
  const product = slug
    ? await prisma.product.findUnique({
        where: { slug },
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
          images: { orderBy: { sortOrder: "asc" }, take: 1, select: { imageUrl: true } },
        },
      })
    : null;

  if (!product) {
    return NextResponse.json({ found: false });
  }

  const now = new Date();
  const flash = isFlashSaleActive(product, now);
  const activePrice = getActiveBasePrice(product, now);
  const priceText = product.isFree || activePrice <= 0 ? "MIỄN PHÍ" : formatOgVnd(activePrice);
  const strikeText =
    product.price > activePrice && !product.isFree ? formatOgVnd(product.price) : null;
  const thumbDataUrl = await fetchSafeOgImageDataUrl(product.images?.[0]?.imageUrl);

  return NextResponse.json({
    found: true,
    title: product.title,
    subtitle:
      product.subtitle ||
      "Tài nguyên Roblox Studio sạch 100%, cấp License Key ngay sau khi thanh toán.",
    categoryName: product.category?.name || "ROBLOX ASSET",
    flash,
    priceText,
    strikeText,
    fileFormat: product.fileFormat || ".rbxm",
    creatorName: product.creatorName,
    ratingAverage: (product.ratingAverage || 5).toFixed(1),
    salesCount: product.salesCount || 0,
    thumbDataUrl,
  });
}
