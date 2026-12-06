export type UserRole = "GUEST" | "DEMO_TESTER" | "USER" | "SELLER" | "ADMIN" | "SUPER_ADMIN";

export interface SessionUser {
  id: string;
  email: string;
  role: UserRole;
  isDemoTester?: boolean;
  displayName: string;
  avatarUrl: string | null;
  robloxUsername: string | null;
  walletBalance: number;
  spinTickets?: number;
  createdAt?: string | Date;
  lastLoginAt?: string | Date | null;
  lastSeenAt?: string | Date | null;
  linkedProviders?: string[];
  hasPassword?: boolean;
  hasAdminPin?: boolean;
  adminVaultUnlocked?: boolean;
  tokenVersion?: number;
  vip?: {
    tier: string;
    label: string;
    discountPercent: number;
    depositBonusPercent: number;
    totalDeposited: number;
  };
}

export type OrderStatus = "COMPLETED" | "FAILED" | "REFUNDED" | "CANCELLED";
export type DepositStatus = "PENDING" | "COMPLETED" | "FAILED" | "EXPIRED";
export type TransactionType = "DEPOSIT" | "PURCHASE" | "REFUND" | "ADMIN_ADJUSTMENT";
export type TicketStatus = "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED";
export type TicketPriority = "LOW" | "NORMAL" | "HIGH" | "URGENT";

export interface ProductSummary {
  id: string;
  title: string;
  slug: string;
  subtitle: string | null;
  price: number;
  originalPrice: number | null;
  discountPercent: number;
  isFree: boolean;
  isFeatured: boolean;
  isTrending: boolean;
  isBestSeller: boolean;
  ratingAverage: number;
  ratingCount: number;
  salesCount: number;
  fileFormat: string;
  creatorName: string;
  category: {
    id: string;
    name: string;
    slug: string;
  };
  thumbnail: string;
}
