export type GachaRarity = "COMMON" | "RARE" | "EPIC" | "LEGENDARY" | "MYTHIC";
export type WheelRewardType = "PRODUCT" | "WALLET" | "COUPON" | "TICKET" | "CUSTOM" | "NONE";
export type PackItemType = "PRODUCT" | "WALLET" | "COUPON" | "TICKET" | "CUSTOM";
export type PackTheme = "sky" | "amber" | "rose" | "emerald" | "purple" | "diamond";

export const DEFAULT_PACK_COVERS = {
  THUONG: "/packs/pack-thuong.png",
  HIEM: "/packs/pack-hiem.png",
  KIM_CUONG: "/packs/pack-kim-cuong.png",
} as const;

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
  customRewardValue?: string | null;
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
  itemType?: PackItemType;
  productId: string;
  rarity: GachaRarity;
  weight: number;
  customTitle?: string | null;
  customImageUrl?: string | null;
  customRewardValue?: string | null;
  walletAmount?: number;
  couponPercent?: number;
  ticketCount?: number;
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

export const DEFAULT_GACHA_THUMBNAILS: Record<PackItemType, string> = {
  PRODUCT: "https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800",
  WALLET: "https://images.unsplash.com/photo-1621416894569-0f39ed31d247?w=600",
  COUPON: "https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?w=600",
  TICKET: "https://images.unsplash.com/photo-1518770660439-4636190af475?w=600",
  CUSTOM: "https://images.unsplash.com/photo-1614850523459-c2f4c699c52e?w=600",
};

/**
 * Chuẩn hóa metadata hiển thị cho từng vật phẩm bên trong Pack (Model Shop hoặc phần quà tuỳ biến)
 */
export function resolvePackItemMeta(
  item: PackPoolItem,
  productMap: Map<string, ProductLite>
): { valid: boolean; itemType: PackItemType; product: ProductLite } {
  const itemType: PackItemType =
    item.itemType && ["PRODUCT", "WALLET", "COUPON", "TICKET", "CUSTOM"].includes(item.itemType)
      ? item.itemType
      : "PRODUCT";

  if (itemType === "PRODUCT") {
    const p = productMap.get(item.productId);
    if (!p) {
      return {
        valid: false,
        itemType,
        product: {
          id: item.productId || item.id,
          title: "Model không tồn tại",
          slug: "",
          price: 0,
          fileFormat: ".rbxm",
          thumbnail: DEFAULT_GACHA_THUMBNAILS.PRODUCT,
        },
      };
    }
    return { valid: true, itemType, product: p };
  }

  if (itemType === "WALLET") {
    const amount = Math.max(0, Math.round(Number(item.walletAmount || 0)));
    return {
      valid: amount > 0,
      itemType,
      product: {
        id: item.id,
        title: item.customTitle?.trim() || `+${amount.toLocaleString("vi-VN")}đ Tiền Ví`,
        slug: "",
        price: amount,
        fileFormat: "TIỀN VÍ",
        thumbnail: item.customImageUrl?.trim() || DEFAULT_GACHA_THUMBNAILS.WALLET,
      },
    };
  }

  if (itemType === "COUPON") {
    const pct = Math.min(95, Math.max(1, Number(item.couponPercent || 15)));
    return {
      valid: true,
      itemType,
      product: {
        id: item.id,
        title: item.customTitle?.trim() || `Voucher Giảm ${pct}%`,
        slug: "",
        price: 0,
        fileFormat: `VOUCHER -${pct}%`,
        thumbnail: item.customImageUrl?.trim() || DEFAULT_GACHA_THUMBNAILS.COUPON,
      },
    };
  }

  if (itemType === "TICKET") {
    const qty = Math.max(1, Math.floor(Number(item.ticketCount || 1)));
    return {
      valid: true,
      itemType,
      product: {
        id: item.id,
        title: item.customTitle?.trim() || `+${qty} Vé Quay Free`,
        slug: "",
        price: 0,
        fileFormat: "VÉ QUAY",
        thumbnail: item.customImageUrl?.trim() || DEFAULT_GACHA_THUMBNAILS.TICKET,
      },
    };
  }

  const customTitle = item.customTitle?.trim() || "";
  return {
    valid: Boolean(customTitle),
    itemType: "CUSTOM",
    product: {
      id: item.id,
      title: customTitle || "Quà Tặng Đặc Biệt",
      slug: "",
      price: 0,
      fileFormat: "QUÀ TỰ NHẬP",
      thumbnail: item.customImageUrl?.trim() || DEFAULT_GACHA_THUMBNAILS.CUSTOM,
    },
  };
}
