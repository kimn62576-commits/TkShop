import { prisma } from "./prisma";
import { getActiveBasePrice } from "./license";

export async function getActiveBundles(productId?: string) {
  const now = new Date();
  const bundles = await prisma.productBundle.findMany({
    where: {
      isActive: true,
      OR: [{ startsAt: null }, { startsAt: { lte: now } }],
      AND: [{ OR: [{ endsAt: null }, { endsAt: { gt: now } }] }],
      ...(productId
        ? {
            items: {
              some: { productId },
            },
          }
        : {}),
    },
    orderBy: [{ isFeatured: "desc" }, { discountPercent: "desc" }, { createdAt: "desc" }],
    include: {
      items: {
        orderBy: { sortOrder: "asc" },
        include: {
          product: {
            select: {
              id: true,
              title: true,
              slug: true,
              price: true,
              extendedPrice: true,
              flashSalePrice: true,
              flashSaleEndsAt: true,
              isFree: true,
              status: true,
              fileFormat: true,
              salesCount: true,
              images: {
                where: { isThumbnail: true },
                take: 1,
                select: { imageUrl: true },
              },
            },
          },
        },
      },
    },
  });

  return bundles
    .map((b) => {
      const publishedItems = b.items.filter((it) => it.product && it.product.status === "PUBLISHED");
      const originalTotal = publishedItems.reduce(
        (sum, it) => sum + getActiveBasePrice(it.product, now),
        0
      );
      const bundlePrice = Math.max(
        0,
        Math.round(originalTotal * (1 - Math.min(80, Math.max(5, b.discountPercent)) / 100))
      );
      return {
        id: b.id,
        title: b.title,
        slug: b.slug,
        description: b.description,
        badgeText: b.badgeText,
        discountPercent: b.discountPercent,
        isFeatured: b.isFeatured,
        endsAt: b.endsAt ? b.endsAt.toISOString() : null,
        originalTotal,
        bundlePrice,
        savings: Math.max(0, originalTotal - bundlePrice),
        products: publishedItems.map((it) => ({
          ...it.product,
          flashSaleEndsAt: it.product.flashSaleEndsAt
            ? it.product.flashSaleEndsAt.toISOString()
            : null,
          thumbnail: it.product.images?.[0]?.imageUrl || null,
        })),
      };
    })
    .filter((b) => b.products.length >= 2 && b.originalTotal > 0);
}

export function findBestBundleMatch(
  activeBundles: Array<{
    id: string;
    title: string;
    discountPercent: number;
    products: Array<{ id: string }>;
  }>,
  cartProductPriceMap: Map<string, number>
): { bundleId: string; bundleTitle: string; discountPercent: number; discountAmount: number } | null {
  let best: {
    bundleId: string;
    bundleTitle: string;
    discountPercent: number;
    discountAmount: number;
  } | null = null;

  for (const bundle of activeBundles) {
    const prodIds = bundle.products.map((p) => p.id);
    if (prodIds.length < 2) continue;
    const allInCart = prodIds.every((id) => cartProductPriceMap.has(id));
    if (!allInCart) continue;

    const bundleItemsSum = prodIds.reduce(
      (sum, id) => sum + (cartProductPriceMap.get(id) || 0),
      0
    );
    const pct = Math.min(80, Math.max(1, bundle.discountPercent));
    const discountAmount = Math.round((bundleItemsSum * pct) / 100);

    if (!best || discountAmount > best.discountAmount) {
      best = {
        bundleId: bundle.id,
        bundleTitle: bundle.title,
        discountPercent: pct,
        discountAmount,
      };
    }
  }

  return best;
}
