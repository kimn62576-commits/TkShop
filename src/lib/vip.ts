export interface VipTierInfo {
  tier: "MEMBER" | "VIP_BRONZE" | "VIP_SILVER" | "VIP_GOLD" | "VIP_DIAMOND";
  label: string;
  minDeposited: number;
  discountPercent: number;
  depositBonusPercent: number;
  badgeClass: string;
}

export const VIP_TIERS: VipTierInfo[] = [
  {
    tier: "MEMBER",
    label: "Thành Viên",
    minDeposited: 0,
    discountPercent: 0,
    depositBonusPercent: 0,
    badgeClass: "bg-slate-500/10 text-slate-300 border-slate-500/30",
  },
  {
    tier: "VIP_BRONZE",
    label: "VIP Đồng",
    minDeposited: 200000,
    discountPercent: 3,
    depositBonusPercent: 0,
    badgeClass: "bg-amber-700/20 text-amber-400 border-amber-600/40",
  },
  {
    tier: "VIP_SILVER",
    label: "VIP Bạc",
    minDeposited: 500000,
    discountPercent: 5,
    depositBonusPercent: 3,
    badgeClass: "bg-slate-300/15 text-slate-200 border-slate-300/40",
  },
  {
    tier: "VIP_GOLD",
    label: "VIP Vàng",
    minDeposited: 1500000,
    discountPercent: 8,
    depositBonusPercent: 5,
    badgeClass: "bg-yellow-500/15 text-yellow-300 border-yellow-400/50",
  },
  {
    tier: "VIP_DIAMOND",
    label: "VIP Kim Cương",
    minDeposited: 5000000,
    discountPercent: 12,
    depositBonusPercent: 10,
    badgeClass: "bg-cyan-500/15 text-cyan-300 border-cyan-400/50",
  },
];

export interface DepositMilestone {
  key: string;
  title: string;
  requiredDeposited: number;
  rewardAmount: number;
  description: string;
}

export const DEPOSIT_MILESTONES: DepositMilestone[] = [
  {
    key: "M100K",
    title: "Quà Tân Thủ 100K",
    requiredDeposited: 100000,
    rewardAmount: 10000,
    description: "Tích lũy tổng nạp đạt 100.000đ nhận thưởng ngay +10.000đ vào ví",
  },
  {
    key: "M500K",
    title: "Quà VIP Bạc 500K",
    requiredDeposited: 500000,
    rewardAmount: 35000,
    description: "Tích lũy tổng nạp đạt 500.000đ nhận thưởng ngay +35.000đ vào ví",
  },
  {
    key: "M1M",
    title: "Quà Đại Gia 1 Triệu",
    requiredDeposited: 1000000,
    rewardAmount: 80000,
    description: "Tích lũy tổng nạp đạt 1.000.000đ nhận thưởng ngay +80.000đ vào ví",
  },
  {
    key: "M2M",
    title: "Quà VIP Vàng 2 Triệu",
    requiredDeposited: 2000000,
    rewardAmount: 180000,
    description: "Tích lũy tổng nạp đạt 2.000.000đ nhận thưởng ngay +180.000đ vào ví",
  },
  {
    key: "M5M",
    title: "Quà Kim Cương 5 Triệu",
    requiredDeposited: 5000000,
    rewardAmount: 500000,
    description: "Tích lũy tổng nạp đạt 5.000.000đ nhận thưởng ngay +500.000đ vào ví",
  },
];

export function getVipStatus(totalDeposited: number) {
  const safeTotal = Math.max(0, Number(totalDeposited) || 0);
  let current = VIP_TIERS[0];
  let nextTier: VipTierInfo | null = null;

  for (let i = 0; i < VIP_TIERS.length; i++) {
    if (safeTotal >= VIP_TIERS[i].minDeposited) {
      current = VIP_TIERS[i];
      nextTier = VIP_TIERS[i + 1] || null;
    }
  }

  const progressPercent = nextTier
    ? Math.min(
        100,
        Math.round(
          ((safeTotal - current.minDeposited) /
            Math.max(1, nextTier.minDeposited - current.minDeposited)) *
            100
        )
      )
    : 100;

  return {
    ...current,
    totalDeposited: safeTotal,
    nextTier,
    remainingToNext: nextTier ? Math.max(0, nextTier.minDeposited - safeTotal) : 0,
    progressPercent,
  };
}
