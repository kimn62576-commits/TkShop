export interface AutoComboTier {
  minItems: number;
  discountPercent: number;
  label?: string;
}

export interface AutoComboConfig {
  enabled: boolean;
  tiers: AutoComboTier[];
}

export const AUTO_COMBO_SETTING_KEY = "AUTO_COMBO_TIERS_CONFIG";

export const DEFAULT_AUTO_COMBO_CONFIG: AutoComboConfig = {
  enabled: true,
  tiers: [
    { minItems: 2, discountPercent: 10, label: "Combo 2 Món" },
    { minItems: 3, discountPercent: 15, label: "Combo 3+ Món" },
  ],
};

export function sanitizeAutoComboConfig(raw: any): AutoComboConfig {
  if (!raw || typeof raw !== "object") {
    return {
      enabled: DEFAULT_AUTO_COMBO_CONFIG.enabled,
      tiers: DEFAULT_AUTO_COMBO_CONFIG.tiers.map((t) => ({ ...t })),
    };
  }

  const enabled = raw.enabled !== undefined ? Boolean(raw.enabled) : true;
  const rawTiers = Array.isArray(raw.tiers) ? raw.tiers : DEFAULT_AUTO_COMBO_CONFIG.tiers;

  const byCount = new Map<number, AutoComboTier>();
  for (const item of rawTiers) {
    const minItems = Math.min(20, Math.max(2, Math.floor(Number(item?.minItems) || 0)));
    const discountPercent = Math.min(80, Math.max(1, Math.round(Number(item?.discountPercent) || 0)));
    if (!Number.isFinite(minItems) || !Number.isFinite(discountPercent) || discountPercent <= 0) {
      continue;
    }
    const cleanLabel =
      typeof item?.label === "string" && item.label.trim()
        ? item.label.trim().slice(0, 40)
        : `Combo ${minItems}+ Món`;
    byCount.set(minItems, { minItems, discountPercent, label: cleanLabel });
  }

  const tiers = Array.from(byCount.values())
    .sort((a, b) => a.minItems - b.minItems)
    .slice(0, 6);

  return {
    enabled,
    tiers:
      tiers.length > 0
        ? tiers
        : DEFAULT_AUTO_COMBO_CONFIG.tiers.map((t) => ({ ...t })),
  };
}

export function resolveAutoComboMatch(
  paidItemCount: number,
  config: AutoComboConfig = DEFAULT_AUTO_COMBO_CONFIG
): AutoComboTier | null {
  if (!config.enabled || paidItemCount < 2) return null;
  let best: AutoComboTier | null = null;
  for (const tier of config.tiers) {
    if (paidItemCount >= tier.minItems) {
      if (
        !best ||
        tier.discountPercent > best.discountPercent ||
        (tier.discountPercent === best.discountPercent && tier.minItems > best.minItems)
      ) {
        best = tier;
      }
    }
  }
  return best;
}

export function computeAutoComboDiscount(
  paidItemCount: number,
  subtotal: number,
  config: AutoComboConfig = DEFAULT_AUTO_COMBO_CONFIG
): {
  discountPercent: number;
  discountAmount: number;
  tierLabel: string | null;
} {
  if (subtotal <= 0) {
    return { discountPercent: 0, discountAmount: 0, tierLabel: null };
  }
  const matched = resolveAutoComboMatch(paidItemCount, config);
  if (!matched) {
    return { discountPercent: 0, discountAmount: 0, tierLabel: null };
  }
  const discountAmount = Math.round((subtotal * matched.discountPercent) / 100);
  return {
    discountPercent: matched.discountPercent,
    discountAmount,
    tierLabel: matched.label || `Combo ${matched.minItems}+ Món`,
  };
}

export function getNextAutoComboTier(
  paidItemCount: number,
  config: AutoComboConfig = DEFAULT_AUTO_COMBO_CONFIG
): AutoComboTier | null {
  if (!config.enabled) return null;
  const sorted = [...config.tiers].sort((a, b) => a.minItems - b.minItems);
  return sorted.find((t) => t.minItems > paidItemCount) || null;
}
