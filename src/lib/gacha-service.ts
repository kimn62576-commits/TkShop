import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { generateLicenseKey, generateWatermarkCode } from "@/lib/license";
import { sendDiscordNotification } from "@/lib/discord";
import { isDemoTesterRole } from "@/lib/demo-tester";
import {
  DEFAULT_GACHA_THUMBNAILS,
  GACHA_SETTING_KEYS,
  RARITY_META,
  resolvePackItemMeta,
  type GachaRarity,
  type ModelPack,
  type ModelPacksConfig,
  type PackItemType,
  type PackPoolItem,
  type PackTheme,
  type ProductLite,
  type WheelConfig,
  type WheelRewardType,
  type WheelSlot,
} from "@/lib/gacha-shared";

export {
  DEFAULT_GACHA_THUMBNAILS,
  GACHA_SETTING_KEYS,
  RARITY_META,
  resolvePackItemMeta,
  type GachaRarity,
  type ModelPack,
  type ModelPacksConfig,
  type PackItemType,
  type PackPoolItem,
  type PackTheme,
  type ProductLite,
  type WheelConfig,
  type WheelRewardType,
  type WheelSlot,
};

export async function getPublishedProductsLite(): Promise<ProductLite[]> {
  const rows = await prisma.product.findMany({
    where: { status: "PUBLISHED" },
    orderBy: [{ price: "asc" }, { createdAt: "desc" }],
    select: {
      id: true,
      title: true,
      slug: true,
      price: true,
      fileFormat: true,
      images: {
        orderBy: [{ isThumbnail: "desc" }, { sortOrder: "asc" }],
        take: 1,
        select: { imageUrl: true },
      },
    },
  });

  return rows.map((p) => ({
    id: p.id,
    title: p.title,
    slug: p.slug,
    price: p.price,
    fileFormat: p.fileFormat || ".rbxm",
    thumbnail:
      p.images?.[0]?.imageUrl ||
      "https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800",
  }));
}

export function buildDefaultWheelConfig(products: ProductLite[]): WheelConfig {
  const topProduct = products[products.length - 1] || null;
  const midProduct = products[Math.floor(products.length / 2)] || topProduct;

  return {
    enabled: true,
    title: "Vòng Quay May Mắn TKSHOP",
    subtitle: "Thử vận may trúng ngay Model VIP, Tiền Ví & Mã Giảm Giá cực khủng!",
    spinCost: 19000,
    allowWalletPurchase: true,
    freeTicketOnCheckin: false,
    duplicateCashbackPercent: 50,
    slots: [
      {
        id: "slot-model-vip",
        label: topProduct ? `Model: ${topProduct.title.slice(0, 18)}` : "Model VIP Ngẫu Nhiên",
        type: "PRODUCT",
        rarity: "LEGENDARY",
        color: "#F59E0B",
        weight: 6,
        productId: topProduct?.id || null,
      },
      {
        id: "slot-wallet-5k",
        label: "+5.000đ Ví",
        type: "WALLET",
        rarity: "RARE",
        color: "#0284C7",
        weight: 20,
        walletAmount: 5000,
      },
      {
        id: "slot-coupon-25",
        label: "Voucher -25%",
        type: "COUPON",
        rarity: "EPIC",
        color: "#7C3AED",
        weight: 14,
        couponPercent: 25,
      },
      {
        id: "slot-none",
        label: "Chúc May Mắn",
        type: "NONE",
        rarity: "COMMON",
        color: "#334155",
        weight: 20,
      },
      {
        id: "slot-model-rand",
        label: "Model Ngẫu Nhiên",
        type: "PRODUCT",
        rarity: "EPIC",
        color: "#DB2777",
        weight: 10,
        productId: midProduct?.id === topProduct?.id ? null : null,
      },
      {
        id: "slot-wallet-30k",
        label: "+30.000đ Ví",
        type: "WALLET",
        rarity: "LEGENDARY",
        color: "#059669",
        weight: 7,
        walletAmount: 30000,
      },
      {
        id: "slot-ticket-1",
        label: "+1 Vé Quay",
        type: "TICKET",
        rarity: "RARE",
        color: "#2563EB",
        weight: 13,
        ticketCount: 1,
      },
      {
        id: "slot-coupon-10",
        label: "Voucher -10%",
        type: "COUPON",
        rarity: "COMMON",
        color: "#0891B2",
        weight: 10,
        couponPercent: 10,
      },
    ],
  };
}

export function buildDefaultPacksConfig(products: ProductLite[]): ModelPacksConfig {
  if (products.length === 0) {
    return { enabled: true, packs: [] };
  }

  const paid = products.filter((p) => p.price > 0);
  const poolAsc = [...(paid.length >= 2 ? paid : products)].sort((a, b) => a.price - b.price);
  const poolDesc = [...poolAsc].reverse();

  const commonSlice = poolAsc.slice(0, Math.min(5, poolAsc.length));
  const commonWeights = [38, 28, 18, 11, 5];
  const commonRarities: GachaRarity[] = ["COMMON", "COMMON", "RARE", "RARE", "EPIC"];

  const rareStart = Math.max(0, Math.floor(poolAsc.length * 0.25));
  const rareCandidate = poolAsc.slice(rareStart, rareStart + 5);
  const rareSlice = rareCandidate.length >= 2 ? rareCandidate : poolAsc.slice(0, Math.min(5, poolAsc.length));
  const rareWeights = [30, 26, 20, 15, 9];
  const rareRarities: GachaRarity[] = ["RARE", "RARE", "EPIC", "EPIC", "LEGENDARY"];

  const diamondSlice = poolDesc.slice(0, Math.min(6, poolDesc.length));
  const diamondWeights = [28, 24, 20, 14, 9, 5];
  const diamondRarities: GachaRarity[] = [
    "MYTHIC",
    "LEGENDARY",
    "LEGENDARY",
    "EPIC",
    "EPIC",
    "RARE",
  ];

  const packs: ModelPack[] = [
    {
      id: "pack-thuong",
      name: "Pack Thường",
      description:
        "Túi tài nguyên cơ bản giúp bạn mở khóa các Model, UI & Plugin Roblox chất lượng với chi phí siêu nhẹ.",
      badgeText: "PACK THƯỜNG",
      theme: "emerald",
      coverImageUrl: "/packs/pack-thuong.png",
      price: 39000,
      acceptTicketCost: 2,
      duplicateCashbackPercent: 0,
      isActive: true,
      items: commonSlice.map((p, idx) => ({
        id: `thuong-item-${idx + 1}`,
        productId: p.id,
        rarity: commonRarities[idx] || "COMMON",
        weight: commonWeights[idx] || 10,
      })),
    },
    {
      id: "pack-hiem",
      name: "Pack Hiếm",
      description:
        "Túi xanh lam cấp Hiếm — gia tăng mạnh tỉ lệ mở trúng Model Sử Thi & Huyền Thoại cho dự án Studio.",
      badgeText: "PACK HIẾM",
      theme: "sky",
      coverImageUrl: "/packs/pack-hiem.png",
      price: 79000,
      acceptTicketCost: 4,
      duplicateCashbackPercent: 0,
      isActive: true,
      items: rareSlice.map((p, idx) => ({
        id: `hiem-item-${idx + 1}`,
        productId: p.id,
        rarity: rareRarities[idx] || "RARE",
        weight: rareWeights[idx] || 12,
      })),
    },
    {
      id: "pack-kim-cuong",
      name: "Pack Kim Cương",
      description:
        "Phiên bản Kim Cương giới hạn — hội tụ các siêu phẩm RPG, Hệ thống cao cấp & Thần Thoại đắt giá nhất TKShop!",
      badgeText: "KIM CƯƠNG VIP",
      theme: "diamond",
      coverImageUrl: "/packs/pack-kim-cuong.png",
      price: 150000,
      acceptTicketCost: 7,
      duplicateCashbackPercent: 0,
      isActive: true,
      items: diamondSlice.map((p, idx) => ({
        id: `diamond-item-${idx + 1}`,
        productId: p.id,
        rarity: diamondRarities[idx] || "EPIC",
        weight: diamondWeights[idx] || 10,
      })),
    },
  ];

  return { enabled: true, packs };
}

export async function getGachaConfigs(): Promise<{
  wheel: WheelConfig;
  packs: ModelPacksConfig;
  products: ProductLite[];
  isWheelCustomized: boolean;
  isPacksCustomized: boolean;
}> {
  const [products, settings] = await Promise.all([
    getPublishedProductsLite(),
    prisma.websiteSetting.findMany({
      where: { key: { in: [GACHA_SETTING_KEYS.WHEEL, GACHA_SETTING_KEYS.PACKS] } },
    }),
  ]);

  const map = Object.fromEntries(settings.map((s) => [s.key, s.value]));

  let wheel = buildDefaultWheelConfig(products);
  let isWheelCustomized = false;
  if (map[GACHA_SETTING_KEYS.WHEEL]) {
    try {
      const parsed = JSON.parse(map[GACHA_SETTING_KEYS.WHEEL]);
      if (parsed && Array.isArray(parsed.slots) && parsed.slots.length >= 2) {
        wheel = {
          enabled: Boolean(parsed.enabled ?? true),
          title: String(parsed.title || wheel.title),
          subtitle: String(parsed.subtitle || wheel.subtitle),
          spinCost: Math.max(0, Number(parsed.spinCost ?? 19000)),
          allowWalletPurchase: Boolean(parsed.allowWalletPurchase ?? true),
          freeTicketOnCheckin: Boolean(parsed.freeTicketOnCheckin ?? false),
          duplicateCashbackPercent: Math.min(100, Math.max(0, Number(parsed.duplicateCashbackPercent ?? 50))),
          slots: parsed.slots.map((s: any, i: number) => ({
            id: String(s.id || `slot-${i + 1}`),
            label: String(s.label || `Ô #${i + 1}`),
            type: (["PRODUCT", "WALLET", "COUPON", "TICKET", "CUSTOM", "NONE"].includes(s.type)
              ? s.type
              : "NONE") as WheelRewardType,
            rarity: (["COMMON", "RARE", "EPIC", "LEGENDARY", "MYTHIC"].includes(s.rarity)
              ? s.rarity
              : "COMMON") as GachaRarity,
            color: String(s.color || "#334155"),
            weight: Math.max(0, Number(s.weight ?? 0)),
            productId: s.productId ? String(s.productId) : null,
            walletAmount: Math.max(0, Number(s.walletAmount ?? 0)),
            couponPercent: Math.min(95, Math.max(1, Number(s.couponPercent ?? 10))),
            ticketCount: Math.max(1, Math.floor(Number(s.ticketCount ?? 1))),
            customRewardValue: s.customRewardValue ? String(s.customRewardValue) : null,
          })),
        };
        isWheelCustomized = true;
      }
    } catch {
      // Fallback to default wheel config
    }
  }

  let packs = buildDefaultPacksConfig(products);
  let isPacksCustomized = false;
  if (map[GACHA_SETTING_KEYS.PACKS]) {
    try {
      const parsed = JSON.parse(map[GACHA_SETTING_KEYS.PACKS]);
      if (parsed && Array.isArray(parsed.packs)) {
        const validThemes: PackTheme[] = ["sky", "amber", "rose", "emerald", "purple", "diamond"];
        packs = {
          enabled: Boolean(parsed.enabled ?? true),
          packs: parsed.packs.map((pk: any, i: number) => ({
            id: String(pk.id || `pack-${i + 1}`),
            name: String(pk.name || `Model Pack #${i + 1}`),
            description: String(pk.description || ""),
            badgeText: String(pk.badgeText || "MYSTERY PACK"),
            theme: (validThemes.includes(pk.theme) ? pk.theme : "sky") as PackTheme,
            coverImageUrl: pk.coverImageUrl ? String(pk.coverImageUrl) : null,
            price: Math.max(0, Number(pk.price ?? 49000)),
            acceptTicketCost: Math.max(0, Math.floor(Number(pk.acceptTicketCost ?? 0))),
            duplicateCashbackPercent: Math.min(
              100,
              Math.max(0, Number(pk.duplicateCashbackPercent ?? 50))
            ),
            isActive: Boolean(pk.isActive ?? true),
            items: Array.isArray(pk.items)
              ? pk.items.map((it: any, j: number) => ({
                  id: String(it.id || `item-${j + 1}`),
                  itemType: (["PRODUCT", "WALLET", "COUPON", "TICKET", "CUSTOM"].includes(
                    it.itemType
                  )
                    ? it.itemType
                    : "PRODUCT") as PackItemType,
                  productId: String(it.productId || ""),
                  rarity: (["COMMON", "RARE", "EPIC", "LEGENDARY", "MYTHIC"].includes(it.rarity)
                    ? it.rarity
                    : "COMMON") as GachaRarity,
                  weight: Math.max(0, Number(it.weight ?? 10)),
                  customTitle: it.customTitle ? String(it.customTitle) : null,
                  customImageUrl: it.customImageUrl ? String(it.customImageUrl) : null,
                  customRewardValue: it.customRewardValue ? String(it.customRewardValue) : null,
                  walletAmount: Math.max(0, Number(it.walletAmount ?? 0)),
                  couponPercent: Math.min(95, Math.max(1, Number(it.couponPercent ?? 10))),
                  ticketCount: Math.max(1, Math.floor(Number(it.ticketCount ?? 1))),
                }))
              : [],
          })),
        };
        isPacksCustomized = true;
      }
    } catch {
      // Fallback to default packs config
    }
  }

  return { wheel, packs, products, isWheelCustomized, isPacksCustomized };
}

/**
 * Chọn phần tử theo trọng số sử dụng crypto.randomInt
 */
export function pickWeightedIndex<T extends { weight: number }>(items: T[]): number {
  const scaled = items.map((item) => Math.max(0, Math.round(Number(item.weight || 0) * 100)));
  const total = scaled.reduce((a, b) => a + b, 0);
  if (total <= 0) {
    return crypto.randomInt(0, Math.max(1, items.length));
  }
  const roll = crypto.randomInt(0, total);
  let acc = 0;
  for (let i = 0; i < scaled.length; i++) {
    acc += scaled[i];
    if (roll < acc) return i;
  }
  return scaled.length - 1;
}

export function maskDisplayName(name: string): string {
  const clean = (name || "Khách").trim();
  if (clean.length <= 2) return `${clean[0] || "*"}***`;
  if (clean.length <= 5) return `${clean.slice(0, 2)}***`;
  return `${clean.slice(0, 3)}***${clean.slice(-2)}`;
}

async function grantOrCashbackProductInTx(
  tx: any,
  params: {
    userId: string;
    productId: string;
    paymentMethod: "GACHA_WHEEL" | "MODEL_PACK";
    sourceLabel: string;
    duplicateBasisAmount: number;
    duplicateCashbackPercent: number;
    isDemo?: boolean;
  }
): Promise<{
  productTitle: string;
  productSlug: string;
  productThumbnail: string;
  productPrice: number;
  licenseKey: string | null;
  isDuplicate: boolean;
  cashbackAmount: number;
}> {
  const product = await tx.product.findUnique({
    where: { id: params.productId },
    include: {
      images: {
        orderBy: [{ isThumbnail: "desc" }, { sortOrder: "asc" }],
        take: 1,
      },
    },
  });
  if (!product || product.status !== "PUBLISHED") {
    throw new Error("Sản phẩm thưởng hiện không khả dụng, vui lòng thử lại!");
  }

  const thumb =
    product.images?.[0]?.imageUrl ||
    "https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800";

  const allowDuplicateCashback =
    params.paymentMethod === "GACHA_WHEEL" && params.duplicateCashbackPercent > 0;

  if (allowDuplicateCashback) {
    const owned = await tx.orderItem.findFirst({
      where: {
        productId: product.id,
        order: { userId: params.userId, status: "COMPLETED" },
      },
      select: { id: true },
    });

    if (owned) {
      const rawBasis = Math.max(params.duplicateBasisAmount, Math.round(product.price * 0.5));
      const cashbackAmount = Math.max(
        1000,
        Math.round((rawBasis * params.duplicateCashbackPercent) / 100)
      );
      const wallet = await tx.wallet.findUnique({ where: { userId: params.userId } });
      if (wallet) {
        const before = wallet.balance;
        const after = before + cashbackAmount;
        await tx.wallet.update({
          where: { id: wallet.id },
          data: { balance: after },
        });
        await tx.walletTransaction.create({
          data: {
            walletId: wallet.id,
            type: "REFUND",
            amount: cashbackAmount,
            balanceBefore: before,
            balanceAfter: after,
            referenceId: `DUP_${Date.now().toString().slice(-6)}`,
            description: `Hoàn tiền trùng Model (${product.title}) từ ${params.sourceLabel}`,
            status: "COMPLETED",
          },
        });
      }

      return {
        productTitle: product.title,
        productSlug: product.slug,
        productThumbnail: thumb,
        productPrice: product.price,
        licenseKey: null,
        isDuplicate: true,
        cashbackAmount,
      };
    }
  }

  const orderNumber = `GCH-${Date.now().toString().slice(-6)}-${crypto.randomInt(1000, 9999)}`;
  const isDemo = Boolean(params.isDemo);
  const order = await tx.order.create({
    data: {
      orderNumber,
      userId: params.userId,
      subtotal: product.price,
      discountAmount: product.price,
      totalAmount: 0,
      status: "COMPLETED",
      paymentMethod: isDemo ? "DEMO_SANDBOX" : params.paymentMethod,
      adminNotes: isDemo
        ? `[DEMO TESTER] Nhận thưởng từ ${params.sourceLabel}`
        : `Nhận thưởng từ ${params.sourceLabel}`,
    },
  });

  const orderItem = await tx.orderItem.create({
    data: {
      orderId: order.id,
      productId: product.id,
      price: 0,
      licenseType: "STANDARD",
    },
  });

  const licenseKey = generateLicenseKey();
  const watermarkCode = generateWatermarkCode(params.userId, orderNumber, product.id);

  await tx.productLicense.create({
    data: {
      licenseKey,
      orderId: order.id,
      orderItemId: orderItem.id,
      userId: params.userId,
      productId: product.id,
      sellerId: product.sellerId,
      licenseType: "STANDARD",
      maxPlaces: 1,
      watermarkCode,
      status: "ACTIVE",
    },
  });

  if (!isDemo) {
    await tx.product.update({
      where: { id: product.id },
      data: { salesCount: { increment: 1 } },
    });
  }

  return {
    productTitle: product.title,
    productSlug: product.slug,
    productThumbnail: thumb,
    productPrice: product.price,
    licenseKey,
    isDuplicate: false,
    cashbackAmount: 0,
  };
}

interface FulfilledGachaReward {
  rewardType: WheelRewardType;
  rewardLabel: string;
  productId: string | null;
  productTitle: string | null;
  productSlug: string | null;
  productThumbnail: string | null;
  walletAmount: number;
  couponCode: string | null;
  licenseKey: string | null;
  customRewardValue: string | null;
  isDuplicate: boolean;
  cashbackAmount: number;
}

/**
 * Trao thưởng hợp nhất trong transaction cho cả Vòng Quay May Mắn lẫn Mở Pack Model
 */
async function fulfillGachaRewardInTx(
  tx: any,
  params: {
    userId: string;
    walletId: string;
    isDemo?: boolean;
    rewardType: WheelRewardType;
    rarity: GachaRarity;
    fallbackLabel: string;
    paymentMethod: "GACHA_WHEEL" | "MODEL_PACK";
    sourceTitle: string;
    duplicateBasisAmount: number;
    duplicateCashbackPercent: number;
    productId?: string | null;
    walletAmount?: number;
    couponPercent?: number;
    ticketCount?: number;
    customRewardValue?: string | null;
    fallbackProducts?: ProductLite[];
  }
): Promise<FulfilledGachaReward> {
  let rewardType: WheelRewardType = params.rewardType;
  let rewardLabel = params.fallbackLabel;
  let productId: string | null = null;
  let productTitle: string | null = null;
  let productSlug: string | null = null;
  let productThumbnail: string | null = null;
  let walletAmount = 0;
  let couponCode: string | null = null;
  let licenseKey: string | null = null;
  const customRewardValue = params.customRewardValue?.trim() || null;
  let isDuplicate = false;
  let cashbackAmount = 0;

  if (rewardType === "PRODUCT") {
    let targetProductId = params.productId || null;
    const pool = params.fallbackProducts || [];
    if (!targetProductId && pool.length > 0) {
      const ownedRows = await tx.orderItem.findMany({
        where: { order: { userId: params.userId, status: "COMPLETED" } },
        select: { productId: true },
      });
      const ownedSet = new Set(ownedRows.map((o: { productId: string }) => o.productId));
      const unowned = pool.filter((p) => !ownedSet.has(p.id));
      const candidatePool = unowned.length > 0 ? unowned : pool;
      targetProductId = candidatePool[crypto.randomInt(0, candidatePool.length)].id;
    }

    if (targetProductId) {
      const granted = await grantOrCashbackProductInTx(tx, {
        userId: params.userId,
        productId: targetProductId,
        paymentMethod: params.paymentMethod,
        sourceLabel: params.sourceTitle,
        duplicateBasisAmount: params.duplicateBasisAmount,
        duplicateCashbackPercent: params.duplicateCashbackPercent,
        isDemo: params.isDemo,
      });
      productId = targetProductId;
      productTitle = granted.productTitle;
      productSlug = granted.productSlug;
      productThumbnail = granted.productThumbnail;
      licenseKey = granted.licenseKey;
      isDuplicate = granted.isDuplicate;
      cashbackAmount = granted.cashbackAmount;
      rewardLabel = granted.isDuplicate
        ? `Trùng ${granted.productTitle} (+${granted.cashbackAmount.toLocaleString("vi-VN")}đ)`
        : params.paymentMethod === "GACHA_WHEEL"
          ? `Model: ${granted.productTitle}`
          : granted.productTitle;
    } else {
      rewardType = "WALLET";
      walletAmount = Math.max(10000, params.duplicateBasisAmount || 10000);
      rewardLabel = `+${walletAmount.toLocaleString("vi-VN")}đ Ví`;
    }
  }

  if (rewardType === "WALLET") {
    walletAmount = walletAmount || Math.max(1, Math.round(Number(params.walletAmount || 5000)));
    const latestWallet = await tx.wallet.findUnique({ where: { id: params.walletId } });
    if (latestWallet) {
      const before = latestWallet.balance;
      const after = before + walletAmount;
      await tx.wallet.update({
        where: { id: params.walletId },
        data: { balance: after },
      });
      const refPrefix = params.paymentMethod === "GACHA_WHEEL" ? "WHEEL_WIN" : "PACK_WIN";
      await tx.walletTransaction.create({
        data: {
          walletId: params.walletId,
          type: "DEPOSIT",
          amount: walletAmount,
          balanceBefore: before,
          balanceAfter: after,
          referenceId: `${refPrefix}_${Date.now().toString().slice(-6)}`,
          description: `Trúng thưởng ${params.sourceTitle} (+${walletAmount.toLocaleString("vi-VN")}đ)`,
          status: "COMPLETED",
        },
      });
    }
    rewardLabel = `+${walletAmount.toLocaleString("vi-VN")}đ Ví`;
  } else if (rewardType === "COUPON") {
    const pct = Math.min(95, Math.max(1, Number(params.couponPercent || 15)));
    const codePrefix = params.paymentMethod === "GACHA_WHEEL" ? "TKS-SPIN" : "TKS-PACK";
    couponCode = `${codePrefix}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
    await tx.coupon.create({
      data: {
        code: couponCode,
        discountType: "PERCENTAGE",
        discountValue: pct,
        minOrderValue: 0,
        maxUses: 1,
        usedCount: 0,
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        isActive: true,
      },
    });
    rewardLabel = `Voucher giảm ${pct}% (${couponCode})`;
  } else if (rewardType === "TICKET") {
    const qty = Math.max(1, Math.floor(Number(params.ticketCount || 1)));
    await tx.wallet.update({
      where: { id: params.walletId },
      data: { spinTickets: { increment: qty } },
    });
    rewardLabel = `+${qty} Vé Quay Miễn Phí`;
  } else if (rewardType === "CUSTOM") {
    couponCode = customRewardValue;
    rewardLabel = params.fallbackLabel?.trim() || "Quà Tặng Đặc Biệt";
  }

  if (rewardType !== "NONE") {
    const titlePrefix =
      params.paymentMethod === "GACHA_WHEEL" ? "Vòng Quay May Mắn" : `Mở ${params.sourceTitle}`;
    let message = `Phần thưởng ${rewardLabel} đã được cộng tự động vào tài khoản của bạn.`;
    let link = "/gacha";

    if (rewardType === "PRODUCT") {
      if (isDuplicate) {
        message = `Bạn trúng ${productTitle} (đã sở hữu trước đó) — Hệ thống hoàn ngay +${cashbackAmount.toLocaleString("vi-VN")}đ vào Ví!`;
        link = "/dashboard/wallet";
      } else {
        message = `Chúc mừng! Model [${RARITY_META[params.rarity].label}] ${productTitle} đã được mở khóa trong Kho Asset của bạn.`;
        link = "/dashboard/library";
      }
    } else if (rewardType === "COUPON") {
      message = `Bạn trúng mã giảm giá ${couponCode}! Nhập mã này khi thanh toán để được giảm giá.`;
    } else if (rewardType === "CUSTOM") {
      message = customRewardValue
        ? `Chúc mừng bạn trúng "${rewardLabel}"! Nội dung/Link nhận quà: ${customRewardValue}`
        : `Chúc mừng bạn trúng quà đặc biệt "${rewardLabel}"! Hãy chụp ảnh hoặc liên hệ Hỗ Trợ để Admin trao quà.`;
    }

    await tx.notification.create({
      data: {
        userId: params.userId,
        title: `${titlePrefix}: ${rewardLabel}`,
        message,
        type: "SUCCESS",
        link,
      },
    });
  }

  return {
    rewardType,
    rewardLabel,
    productId,
    productTitle,
    productSlug,
    productThumbnail,
    walletAmount,
    couponCode,
    licenseKey,
    customRewardValue,
    isDuplicate,
    cashbackAmount,
  };
}

export async function executeWheelSpin(params: {
  userId: string;
  userDisplayName: string;
  useTicket?: boolean;
}) {
  const { wheel, products } = await getGachaConfigs();
  if (!wheel.enabled) {
    throw new Error("Vòng quay may mắn hiện đang tạm bảo trì.");
  }

  const activeSlots = wheel.slots.filter((s) => s.weight > 0);
  if (activeSlots.length === 0) {
    throw new Error("Vòng quay chưa có ô thưởng hợp lệ (tổng tỉ lệ > 0).");
  }

  const chosenActive = activeSlots[pickWeightedIndex(activeSlots)];
  const slotIndex = wheel.slots.findIndex((s) => s.id === chosenActive.id);

  const txResult = await prisma.$transaction(async (tx) => {
    const actor = await tx.user.findUnique({
      where: { id: params.userId },
      select: { role: true },
    });
    const isDemo = isDemoTesterRole(actor?.role);
    let wallet = await tx.wallet.findUnique({ where: { userId: params.userId } });
    if (!wallet) {
      wallet = await tx.wallet.create({
        data: { userId: params.userId, balance: 0, totalDeposited: 0, totalSpent: 0, spinTickets: 0 },
      });
    }

    let usedTicket = false;
    let costAmount = 0;

    if (params.useTicket && wallet.spinTickets > 0) {
      usedTicket = true;
      await tx.wallet.update({
        where: { id: wallet.id },
        data: { spinTickets: { decrement: 1 } },
      });
    } else if (wallet.spinTickets > 0 && params.useTicket === undefined && !wheel.allowWalletPurchase) {
      usedTicket = true;
      await tx.wallet.update({
        where: { id: wallet.id },
        data: { spinTickets: { decrement: 1 } },
      });
    } else if (params.useTicket && wallet.spinTickets <= 0) {
      throw new Error("Bạn đã hết Vé Quay miễn phí. Hãy điểm danh hoặc chọn quay bằng Ví!");
    } else {
      if (!wheel.allowWalletPurchase && wheel.spinCost > 0) {
        throw new Error("Hiện chỉ hỗ trợ quay bằng Vé Quay (nhận qua Sự Kiện / Giftcode).");
      }
      costAmount = wheel.spinCost;
      if (costAmount > 0) {
        if (wallet.balance < costAmount) {
          throw new Error(
            `Số dư ví không đủ (cần ${costAmount.toLocaleString("vi-VN")}đ để quay). Vui lòng nạp thêm!`
          );
        }
        const before = wallet.balance;
        const after = before - costAmount;
        await tx.wallet.update({
          where: { id: wallet.id },
          data: { balance: after, totalSpent: wallet.totalSpent + costAmount },
        });
        await tx.walletTransaction.create({
          data: {
            walletId: wallet.id,
            type: "PURCHASE",
            amount: -costAmount,
            balanceBefore: before,
            balanceAfter: after,
            referenceId: `WHEEL_${Date.now().toString().slice(-6)}`,
            description: "Quay Vòng Quay May Mắn TKSHOP",
            status: "COMPLETED",
          },
        });
      }
    }

    const fulfilled = await fulfillGachaRewardInTx(tx, {
      userId: params.userId,
      walletId: wallet.id,
      isDemo,
      rewardType: chosenActive.type,
      rarity: chosenActive.rarity,
      fallbackLabel: chosenActive.label,
      paymentMethod: "GACHA_WHEEL",
      sourceTitle: "Vòng Quay May Mắn",
      duplicateBasisAmount: Math.max(costAmount || 20000, 10000),
      duplicateCashbackPercent: wheel.duplicateCashbackPercent,
      productId: chosenActive.productId,
      walletAmount: chosenActive.walletAmount,
      couponPercent: chosenActive.couponPercent,
      ticketCount: chosenActive.ticketCount,
      customRewardValue: chosenActive.customRewardValue,
      fallbackProducts: products,
    });

    const play = await tx.gachaPlay.create({
      data: {
        userId: params.userId,
        playType: "WHEEL",
        costAmount,
        usedTicket,
        rewardType: fulfilled.rewardType,
        rewardLabel: fulfilled.rewardLabel,
        rarity: chosenActive.rarity,
        productId: fulfilled.productId,
        productTitle: fulfilled.productTitle,
        walletAmount: fulfilled.walletAmount,
        couponCode: fulfilled.couponCode,
        licenseKey: fulfilled.licenseKey,
        isDuplicate: fulfilled.isDuplicate,
        cashbackAmount: fulfilled.cashbackAmount,
      },
    });

    const refreshedWallet = await tx.wallet.findUnique({ where: { id: wallet.id } });

    return {
      isDemo,
      play,
      slotIndex,
      slot: chosenActive,
      productSlug: fulfilled.productSlug,
      productThumbnail: fulfilled.productThumbnail,
      customRewardValue: fulfilled.customRewardValue,
      newBalance: refreshedWallet?.balance || 0,
      spinTickets: refreshedWallet?.spinTickets || 0,
    };
  });

  if (
    !txResult.isDemo &&
    (txResult.play.rewardType === "PRODUCT" ||
      txResult.play.walletAmount >= 20000 ||
      (txResult.play.rewardType === "CUSTOM" &&
        ["EPIC", "LEGENDARY", "MYTHIC"].includes(txResult.play.rarity)))
  ) {
    sendDiscordNotification({
      title: "🎡 VÒNG QUAY MAY MẮN VỪA NỔ HŨ!",
      description: `**${maskDisplayName(params.userDisplayName)}** vừa quay trúng **${txResult.play.rewardLabel}** [${txResult.play.rarity}]!`,
      level: "WARNING",
    }).catch(() => null);
  }

  return txResult;
}

export async function executePackOpen(params: {
  userId: string;
  userDisplayName: string;
  packId: string;
  useTicket?: boolean;
}) {
  const { packs, products } = await getGachaConfigs();
  if (!packs.enabled) {
    throw new Error("Tính năng Mở Pack Model hiện đang tạm bảo trì.");
  }

  const pack = packs.packs.find((p) => p.id === params.packId && p.isActive);
  if (!pack) {
    throw new Error("Pack Model không tồn tại hoặc đã ngừng mở.");
  }

  const productMap = new Map(products.map((p) => [p.id, p]));
  const validCandidates = pack.items
    .map((it) => {
      const meta = resolvePackItemMeta(it, productMap);
      if (it.weight <= 0 || !meta.valid) return null;
      return {
        item: it,
        weight: it.weight,
        itemType: meta.itemType,
        wonProduct: meta.product,
      };
    })
    .filter(Boolean) as Array<{
    item: PackPoolItem;
    weight: number;
    itemType: PackItemType;
    wonProduct: ProductLite;
  }>;

  if (validCandidates.length === 0) {
    throw new Error("Pack này hiện chưa có phần thưởng hợp lệ bên trong.");
  }

  const chosen = validCandidates[pickWeightedIndex(validCandidates)];

  const txResult = await prisma.$transaction(async (tx) => {
    const actor = await tx.user.findUnique({
      where: { id: params.userId },
      select: { role: true },
    });
    const isDemo = isDemoTesterRole(actor?.role);
    let wallet = await tx.wallet.findUnique({ where: { userId: params.userId } });
    if (!wallet) {
      wallet = await tx.wallet.create({
        data: { userId: params.userId, balance: 0, totalDeposited: 0, totalSpent: 0, spinTickets: 0 },
      });
    }

    let usedTicket = false;
    let costAmount = 0;

    if (params.useTicket) {
      if (pack.acceptTicketCost <= 0) {
        throw new Error("Pack này không hỗ trợ mở bằng Vé Quay.");
      }
      if (wallet.spinTickets < pack.acceptTicketCost) {
        throw new Error(
          `Bạn cần ${pack.acceptTicketCost} Vé Quay để mở pack này (hiện có ${wallet.spinTickets} vé).`
        );
      }
      usedTicket = true;
      await tx.wallet.update({
        where: { id: wallet.id },
        data: { spinTickets: { decrement: pack.acceptTicketCost } },
      });
    } else {
      costAmount = pack.price;
      if (costAmount > 0) {
        if (wallet.balance < costAmount) {
          throw new Error(
            `Số dư ví không đủ (cần ${costAmount.toLocaleString("vi-VN")}đ để mở ${pack.name}).`
          );
        }
        const before = wallet.balance;
        const after = before - costAmount;
        await tx.wallet.update({
          where: { id: wallet.id },
          data: { balance: after, totalSpent: wallet.totalSpent + costAmount },
        });
        await tx.walletTransaction.create({
          data: {
            walletId: wallet.id,
            type: "PURCHASE",
            amount: -costAmount,
            balanceBefore: before,
            balanceAfter: after,
            referenceId: `PACK_${Date.now().toString().slice(-6)}`,
            description: `Mở ${pack.name}`,
            status: "COMPLETED",
          },
        });
      }
    }

    const fulfilled = await fulfillGachaRewardInTx(tx, {
      userId: params.userId,
      walletId: wallet.id,
      isDemo,
      rewardType: chosen.itemType,
      rarity: chosen.item.rarity,
      fallbackLabel: chosen.wonProduct.title,
      paymentMethod: "MODEL_PACK",
      sourceTitle: pack.name,
      duplicateBasisAmount: Math.max(pack.price, 20000),
      duplicateCashbackPercent: pack.duplicateCashbackPercent,
      productId: chosen.itemType === "PRODUCT" ? chosen.wonProduct.id : null,
      walletAmount: chosen.item.walletAmount,
      couponPercent: chosen.item.couponPercent,
      ticketCount: chosen.item.ticketCount,
      customRewardValue: chosen.item.customRewardValue,
    });

    const play = await tx.gachaPlay.create({
      data: {
        userId: params.userId,
        playType: "PACK",
        packId: pack.id,
        packName: pack.name,
        costAmount,
        usedTicket,
        rewardType: fulfilled.rewardType,
        rewardLabel: fulfilled.rewardLabel,
        rarity: chosen.item.rarity,
        productId: fulfilled.productId,
        productTitle: fulfilled.productTitle,
        walletAmount: fulfilled.walletAmount,
        couponCode: fulfilled.couponCode,
        licenseKey: fulfilled.licenseKey,
        isDuplicate: fulfilled.isDuplicate,
        cashbackAmount: fulfilled.cashbackAmount,
      },
    });

    const refreshedWallet = await tx.wallet.findUnique({ where: { id: wallet.id } });

    return {
      isDemo,
      play,
      winningItem: chosen.item,
      wonProduct: chosen.wonProduct,
      customRewardValue: fulfilled.customRewardValue,
      newBalance: refreshedWallet?.balance || 0,
      spinTickets: refreshedWallet?.spinTickets || 0,
    };
  });

  if (!txResult.isDemo && ["EPIC", "LEGENDARY", "MYTHIC"].includes(chosen.item.rarity)) {
    sendDiscordNotification({
      title: `🎁 MỞ PACK MODEL [${RARITY_META[chosen.item.rarity].label.toUpperCase()}]!`,
      description: `**${maskDisplayName(params.userDisplayName)}** vừa mở **${pack.name}** trúng siêu phẩm **${chosen.wonProduct.title}**!`,
      level: chosen.item.rarity === "MYTHIC" ? "DANGER" : "WARNING",
    }).catch(() => null);
  }

  return txResult;
}
