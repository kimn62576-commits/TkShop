export const PARTNERS_SETTING_KEY = "SHOP_PARTNERS_CONFIG";

export interface PartnerItem {
  id: string;
  name: string;
  avatarUrl: string;
  roleBadge: string;
  description: string;
  linkUrl: string;
  featured: boolean;
  isActive: boolean;
  sortOrder: number;
}

export interface PartnersConfig {
  enabled: boolean;
  eyebrow: string;
  heading: string;
  subheading: string;
  showInFooter: boolean;
  partners: PartnerItem[];
  updatedAt?: string;
}

export const DEFAULT_PARTNERS_CONFIG: PartnersConfig = {
  enabled: true,
  eyebrow: "ĐỐI TÁC ĐỒNG HÀNH",
  heading: "Với Sự Hợp Tác Của",
  subheading:
    "Kết nối cùng các cộng đồng và đội ngũ phát triển Roblox Studio uy tín tại Việt Nam.",
  showInFooter: true,
  partners: [
    {
      id: "partner-roblox-studio-vn",
      name: "Hỗ Trợ Roblox Studio Việt Nam",
      avatarUrl: "/partners/roblox-studio-vn.jpg",
      roleBadge: "Đối Tác Chính Thức",
      description:
        "Cộng đồng chia sẻ kiến thức lập trình Luau, thiết kế Map, VFX và hỗ trợ phát triển dự án Roblox Studio tại Việt Nam.",
      linkUrl: "",
      featured: true,
      isActive: true,
      sortOrder: 1,
    },
  ],
};

function sanitizeText(value: unknown, fallback: string, maxLength: number): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLength);
}

function sanitizeOptionalText(value: unknown, maxLength: number): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLength);
}

export function sanitizePartnerAvatarUrl(value: unknown): string {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (
    trimmed.startsWith("/") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("data:image/")
  ) {
    return trimmed.slice(0, 600_000);
  }
  return "";
}

export function sanitizePartnerLinkUrl(value: unknown): string {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("/")
  ) {
    return trimmed.slice(0, 500);
  }
  return "";
}

export function createEmptyPartner(index = 1): PartnerItem {
  const randomSuffix = Math.random().toString(36).slice(2, 7);
  return {
    id: `partner-${Date.now()}-${randomSuffix}`,
    name: "",
    avatarUrl: "/partners/roblox-studio-vn.jpg",
    roleBadge: "Đối Tác Hợp Tác",
    description: "",
    linkUrl: "",
    featured: false,
    isActive: true,
    sortOrder: index,
  };
}

export function normalizePartnerItem(raw: unknown, index: number): PartnerItem | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const name = sanitizeOptionalText(obj.name, 120);
  if (!name) return null;

  const id = sanitizeText(obj.id, `partner-${index + 1}`, 80);
  const avatarUrl = sanitizePartnerAvatarUrl(obj.avatarUrl);
  const roleBadge = sanitizeText(obj.roleBadge, "Đối Tác Hợp Tác", 60);
  const description = sanitizeOptionalText(obj.description, 300);
  const linkUrl = sanitizePartnerLinkUrl(obj.linkUrl);
  const featured = Boolean(obj.featured);
  const isActive = obj.isActive === undefined ? true : Boolean(obj.isActive);
  const parsedSort = Number(obj.sortOrder);
  const sortOrder = Number.isFinite(parsedSort) ? parsedSort : index + 1;

  return {
    id,
    name,
    avatarUrl,
    roleBadge,
    description,
    linkUrl,
    featured,
    isActive,
    sortOrder,
  };
}

export function normalizePartnersConfig(raw: unknown): PartnersConfig {
  if (!raw || typeof raw !== "object") {
    return {
      ...DEFAULT_PARTNERS_CONFIG,
      partners: DEFAULT_PARTNERS_CONFIG.partners.map((p) => ({ ...p })),
    };
  }

  const obj = raw as Record<string, unknown>;
  const hasPartnersArray = Array.isArray(obj.partners);
  const normalizedPartners = hasPartnersArray
    ? (obj.partners as unknown[])
        .map((item, idx) => normalizePartnerItem(item, idx))
        .filter((item): item is PartnerItem => item !== null)
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((item, idx) => ({ ...item, sortOrder: idx + 1 }))
    : DEFAULT_PARTNERS_CONFIG.partners.map((p) => ({ ...p }));

  return {
    enabled:
      obj.enabled === undefined ? DEFAULT_PARTNERS_CONFIG.enabled : Boolean(obj.enabled),
    eyebrow: sanitizeText(obj.eyebrow, DEFAULT_PARTNERS_CONFIG.eyebrow, 80),
    heading: sanitizeText(obj.heading, DEFAULT_PARTNERS_CONFIG.heading, 120),
    subheading: sanitizeOptionalText(
      obj.subheading !== undefined ? obj.subheading : DEFAULT_PARTNERS_CONFIG.subheading,
      280
    ),
    showInFooter:
      obj.showInFooter === undefined
        ? DEFAULT_PARTNERS_CONFIG.showInFooter
        : Boolean(obj.showInFooter),
    partners: normalizedPartners,
    updatedAt: typeof obj.updatedAt === "string" ? obj.updatedAt : undefined,
  };
}
