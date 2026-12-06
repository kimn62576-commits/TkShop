import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { generateLicenseKey, generateWatermarkCode } from "@/lib/license";
import { sendDiscordNotification } from "@/lib/discord";

export type GachaRarity = "COMMON" | "RARE" | "EPIC" | "LEGENDARY" | "MYTHIC";
export type WheelRewardType = "PRODUCT" | "WALLET" | "COUPON" | "TICKET" | "NONE";
export type PackTheme = "sky" | "amber" | "rose" | "emerald" | "purple";

export const RARITY_META: Record<
  GachaRarity,
  { label: string; color: string; badgeClass: string; borderClass: string; glowClass: string }
> = {
  COMMON: {
    label: "Thường",
    color: "#94A3B8",
    badgeClass: "bg-slate-500/20 text-slate-300 border-slate-500/40",
    borderClass: "border-slate-500/50",
    glowClass: "shadow-slate-500/20",
  },
  RARE: {
    label: "Hiếm",
    color: "#38BDF8",
    badgeClass: "bg-sky-500/20 text-sky-300 border-sky-400/50",
    borderClass: "border-sky-400/60",
    glowClass: "shadow-sky-500/30",
  },
  EPIC: {
    label: "Sử Thi",
    color: "#A855F7",
    badgeClass: "bg-purple-500/20 text-purple-300 border-purple-400/50",
    borderClass: "border-purple-400/70",
    glowClass: "shadow-purple-500/40",
  },
  LEGENDARY: {
    label: "Huyền Thoại",
    color: "#F59E0B",
    badgeClass: "bg-amber-500/20 text-amber-300 border-amber-400/60",
    borderClass: "border-amber-400/80",
    glowClass: "shadow-amber-500/50",
  },
  MYTHIC: {
    label: "Thần Thoại",
    color: "#F43F5E",
    badgeClass: "bg-rose-500/20 text-rose-300 border-rose-400/60",
    borderClass: "border-rose-400/80",
    glowClass: "shadow-rose-500/50",
  },
};

export interface WheelSlot {
  id: string;
  label: string;
  type: WheelRewardType;
  rarity: GachaRarity;
  color: string;
  weight: number;
  productId?: string | null;
  walletAmount?: number;
  couponPercent?: number;
  ticketCount?: number;
}

export interface WheelConfig {
  enabled: boolean;
  title: string;
  subtitle: string;
  spinCost: number;
  allowWalletPurchase: boolean;
  freeTicketOnCheckin: boolean;
  duplicateCashbackPercent: number;
  slots: WheelSlot[];
}

export interface PackPoolItem {
  id: string;
  productId: string;
  rarity: GachaRarity;
  weight: number;
}

export interface ModelPack {
  id: string;
  name: string;
  description: string;
  badgeText: string;
  theme: PackTheme;
  coverImageUrl?: string | null;
  price: number;
  acceptTicketCost: number;
  duplicateCashbackPercent: number;
  isActive: boolean;
  items: PackPoolItem[];
}

export interface ModelPacksConfig {
  enabled: boolean;
  packs: ModelPack[];
}

export const GACHA_SETTING_KEYS = {
  WHEEL: "GACHA_WHEEL_CONFIG",
  PACKS: "MODEL_PACKS_CONFIG",
} as const;

export interface ProductLite {
  id: string;
  title: string;
  slug: string;
  price: number;
  fileFormat: string;
  thumbnail: string;
}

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
    freeTicketOnCheckin: true,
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
  const pool = paid.length >= 2 ? paid : products;

  const starterSlice = pool.slice(0, Math.min(5, pool.length));
  const vipSlice = pool.slice(Math.max(0, pool.length - Math.min(6, pool.length)));

  const starterWeights = [40, 28, 18, 9, 5];
  const starterRarities: GachaRarity[] = ["COMMON", "COMMON", "RARE", "EPIC", "LEGENDARY"];

  const vipWeights = [34, 26, 18, 12, 7, 3];
  const vipRarities: GachaRarity[] = ["RARE", "RARE", "EPIC", "EPIC", "LEGENDARY", "MYTHIC"];

  const packs: ModelPack[] = [
    {
      id: "pack-starter-studio",
      name: "Pack Khởi Nghiệp Studio",
      description:
        "Hòm tài nguyên giá rẻ mở ngay cơ hội rước các mẫu Plugin, UI hoặc Map chất lượng với chi phí siêu hời.",
      badgeText: "GIÁ HỜI",
      theme: "sky",
      coverImageUrl: starterSlice[starterSlice.length - 1]?.thumbnail || null,
      price: 39000,
      acceptTicketCost: 2,
      duplicateCashbackPercent: 60,
      isActive: true,
      items: starterSlice.map((p, idx) => ({
        id: `sp-item-${idx + 1}`,
        productId: p.id,
        rarity: starterRarities[idx] || "COMMON",
        weight: starterWeights[idx] || 10,
      })),
    },
  ];

  if (vipSlice.length > 0) {
    packs.push({
      id: "pack-vip-mythic",
      name: "Pack Kho Báu Hoàng Kim VIP",
      description:
        "Săn các siêu phẩm Map, Xe độ & Hệ thống cao cấp nhất trên TKShop — tỉ lệ rơi hàng EPIC & LEGENDARY cực cao!",
      badgeText: "TỈ LỆ CAO",
      theme: "amber",
      coverImageUrl: vipSlice[vipSlice.length - 1]?.thumbnail || null,
      price: 79000,
      acceptTicketCost: 4,
      duplicateCashbackPercent: 60,
      isActive: true,
      items: vipSlice.map((p, idx) => ({
        id: `vp-item-${idx + 1}`,
        productId: p.id,
        rarity: vipRarities[idx] || "EPIC",
        weight: vipWeights[idx] || 10,
      })),
    });
  }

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
          freeTicketOnCheckin: Boolean(parsed.freeTicketOnCheckin ?? true),
          duplicateCashbackPercent: Math.min(100, Math.max(0, Number(parsed.duplicateCashbackPercent ?? 50))),
          slots: parsed.slots.map((s: any, i: number) => ({
            id: String(s.id || `slot-${i + 1}`),
            label: String(s.label || `Ô #${i + 1}`),
            type: (["PRODUCT", "WALLET", "COUPON", "TICKET", "NONE"].includes(s.type)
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
        const validThemes: PackTheme[] = ["sky", "amber", "rose", "emerald", "purple"];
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
                  productId: String(it.productId || ""),
                  rarity: (["COMMON", "RARE", "EPIC", "LEGENDARY", "MYTHIC"].includes(it.rarity)
                    ? it.rarity
                    : "COMMON") as GachaRarity,
                  weight: Math.max(0, Number(it.weight ?? 10)),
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

  const orderNumber = `GCH-${Date.now().toString().slice(-6)}-${crypto.randomInt(1000, 9999)}`;
  const order = await tx.order.create({
    data: {
      orderNumber,
      userId: params.userId,
      subtotal: product.price,
      discountAmount: product.price,
      totalAmount: 0,
      status: "COMPLETED",
      paymentMethod: params.paymentMethod,
      adminNotes: `Nhận thưởng từ ${params.sourceLabel}`,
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

  await tx.product.update({
    where: { id: product.id },
    data: { salesCount: { increment: 1 } },
  });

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
        throw new Error("Hiện chỉ hỗ trợ quay bằng Vé Quay miễn phí (nhận qua Điểm Danh).");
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

    let rewardType: WheelRewardType = chosenActive.type;
    let rewardLabel = chosenActive.label;
    let productId: string | null = null;
    let productTitle: string | null = null;
    let productSlug: string | null = null;
    let productThumbnail: string | null = null;
    let walletAmount = 0;
    let couponCode: string | null = null;
    let licenseKey: string | null = null;
    let isDuplicate = false;
    let cashbackAmount = 0;

    if (chosenActive.type === "PRODUCT") {
      let targetProductId = chosenActive.productId || null;
      if (!targetProductId && products.length > 0) {
        // Ưu tiên chọn ngẫu nhiên sản phẩm người dùng chưa sở hữu
        const ownedRows = await tx.orderItem.findMany({
          where: { order: { userId: params.userId, status: "COMPLETED" } },
          select: { productId: true },
        });
        const ownedSet = new Set(ownedRows.map((o) => o.productId));
        const unowned = products.filter((p) => !ownedSet.has(p.id));
        const candidatePool = unowned.length > 0 ? unowned : products;
        targetProductId = candidatePool[crypto.randomInt(0, candidatePool.length)].id;
      }

      if (targetProductId) {
        const granted = await grantOrCashbackProductInTx(tx, {
          userId: params.userId,
          productId: targetProductId,
          paymentMethod: "GACHA_WHEEL",
          sourceLabel: "Vòng Quay May Mắn",
          duplicateBasisAmount: Math.max(costAmount || 20000, 10000),
          duplicateCashbackPercent: wheel.duplicateCashbackPercent,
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
          : `Model: ${granted.productTitle}`;
      } else {
        // Không có sản phẩm nào -> tự quy đổi tiền ví
        rewardType = "WALLET";
        walletAmount = Math.max(10000, costAmount || 10000);
        rewardLabel = `+${walletAmount.toLocaleString("vi-VN")}đ Ví`;
      }
    }

    if (rewardType === "WALLET") {
      walletAmount = walletAmount || Math.max(1000, Number(chosenActive.walletAmount || 5000));
      const latestWallet = await tx.wallet.findUnique({ where: { id: wallet.id } });
      if (latestWallet) {
        const before = latestWallet.balance;
        const after = before + walletAmount;
        await tx.wallet.update({
          where: { id: wallet.id },
          data: { balance: after },
        });
        await tx.walletTransaction.create({
          data: {
            walletId: wallet.id,
            type: "DEPOSIT",
            amount: walletAmount,
            balanceBefore: before,
            balanceAfter: after,
            referenceId: `WHEEL_WIN_${Date.now().toString().slice(-6)}`,
            description: `Trúng thưởng Vòng Quay May Mắn (+${walletAmount.toLocaleString("vi-VN")}đ)`,
            status: "COMPLETED",
          },
        });
      }
    } else if (rewardType === "COUPON") {
      const pct = Math.min(95, Math.max(5, Number(chosenActive.couponPercent || 15)));
      couponCode = `TKS-SPIN-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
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
      const qty = Math.max(1, Number(chosenActive.ticketCount || 1));
      await tx.wallet.update({
        where: { id: wallet.id },
        data: { spinTickets: { increment: qty } },
      });
      rewardLabel = `+${qty} Vé Quay Miễn Phí`;
    }

    if (rewardType !== "NONE") {
      await tx.notification.create({
        data: {
          userId: params.userId,
          title: `Vòng Quay May Mắn: ${rewardLabel}`,
          message:
            rewardType === "PRODUCT" && !isDuplicate
              ? `Chúc mừng! Model ${productTitle} đã được mở khóa trong Kho Asset của bạn.`
              : rewardType === "COUPON"
                ? `Bạn trúng mã giảm giá ${couponCode}! Nhập mã này khi thanh toán để được giảm giá.`
                : `Phần thưởng ${rewardLabel} đã được cộng tự động vào tài khoản của bạn.`,
          type: "SUCCESS",
          link: rewardType === "PRODUCT" && !isDuplicate ? "/dashboard/library" : "/gacha",
        },
      });
    }

    const play = await tx.gachaPlay.create({
      data: {
        userId: params.userId,
        playType: "WHEEL",
        costAmount,
        usedTicket,
        rewardType,
        rewardLabel,
        rarity: chosenActive.rarity,
        productId,
        productTitle,
        walletAmount,
        couponCode,
        licenseKey,
        isDuplicate,
        cashbackAmount,
      },
    });

    const refreshedWallet = await tx.wallet.findUnique({ where: { id: wallet.id } });

    return {
      play,
      slotIndex,
      slot: chosenActive,
      productSlug,
      productThumbnail,
      newBalance: refreshedWallet?.balance || 0,
      spinTickets: refreshedWallet?.spinTickets || 0,
    };
  });

  if (txResult.play.rewardType === "PRODUCT" || txResult.play.walletAmount >= 20000) {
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
  const validItems = pack.items.filter((it) => it.weight > 0 && productMap.has(it.productId));
  if (validItems.length === 0) {
    throw new Error("Pack này hiện chưa có model hợp lệ bên trong.");
  }

  const winningIndexInValid = pickWeightedIndex(validItems);
  const winningItem = validItems[winningIndexInValid];
  const wonProductMeta = productMap.get(winningItem.productId)!;

  const txResult = await prisma.$transaction(async (tx) => {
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

    const granted = await grantOrCashbackProductInTx(tx, {
      userId: params.userId,
      productId: wonProductMeta.id,
      paymentMethod: "MODEL_PACK",
      sourceLabel: pack.name,
      duplicateBasisAmount: Math.max(pack.price, 20000),
      duplicateCashbackPercent: pack.duplicateCashbackPercent,
    });

    const rewardLabel = granted.isDuplicate
      ? `Trùng ${granted.productTitle} (+${granted.cashbackAmount.toLocaleString("vi-VN")}đ)`
      : granted.productTitle;

    await tx.notification.create({
      data: {
        userId: params.userId,
        title: `Mở ${pack.name}: ${granted.productTitle}`,
        message: granted.isDuplicate
          ? `Bạn mở ra ${granted.productTitle} (đã sở hữu trước đó) — Hệ thống hoàn ngay +${granted.cashbackAmount.toLocaleString("vi-VN")}đ vào Ví!`
          : `Chúc mừng! Bạn mở trúng Model [${RARITY_META[winningItem.rarity].label}] ${granted.productTitle}. Tải ngay trong Kho Asset!`,
        type: "SUCCESS",
        link: granted.isDuplicate ? "/dashboard/wallet" : "/dashboard/library",
      },
    });

    const play = await tx.gachaPlay.create({
      data: {
        userId: params.userId,
        playType: "PACK",
        packId: pack.id,
        packName: pack.name,
        costAmount,
        usedTicket,
        rewardType: "PRODUCT",
        rewardLabel,
        rarity: winningItem.rarity,
        productId: wonProductMeta.id,
        productTitle: granted.productTitle,
        licenseKey: granted.licenseKey,
        isDuplicate: granted.isDuplicate,
        cashbackAmount: granted.cashbackAmount,
      },
    });

    const refreshedWallet = await tx.wallet.findUnique({ where: { id: wallet.id } });

    return {
      play,
      winningItem,
      wonProduct: wonProductMeta,
      newBalance: refreshedWallet?.balance || 0,
      spinTickets: refreshedWallet?.spinTickets || 0,
    };
  });

  if (["EPIC", "LEGENDARY", "MYTHIC"].includes(winningItem.rarity)) {
    sendDiscordNotification({
      title: `🎁 MỞ PACK MODEL [${RARITY_META[winningItem.rarity].label.toUpperCase()}]!`,
      description: `**${maskDisplayName(params.userDisplayName)}** vừa mở **${pack.name}** trúng siêu phẩm **${wonProductMeta.title}**!`,
      level: winningItem.rarity === "MYTHIC" ? "DANGER" : "WARNING",
    }).catch(() => null);
  }

  return txResult;
}
