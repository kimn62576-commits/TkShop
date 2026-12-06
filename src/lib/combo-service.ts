import { prisma } from "./prisma";
import {
  AUTO_COMBO_SETTING_KEY,
  AutoComboConfig,
  DEFAULT_AUTO_COMBO_CONFIG,
  sanitizeAutoComboConfig,
} from "./combo-shared";

export * from "./combo-shared";

export async function getAutoComboConfig(): Promise<AutoComboConfig> {
  try {
    const row = await prisma.websiteSetting.findUnique({
      where: { key: AUTO_COMBO_SETTING_KEY },
      select: { value: true },
    });
    if (!row?.value) return sanitizeAutoComboConfig(DEFAULT_AUTO_COMBO_CONFIG);
    const parsed = JSON.parse(row.value);
    return sanitizeAutoComboConfig(parsed);
  } catch {
    return sanitizeAutoComboConfig(DEFAULT_AUTO_COMBO_CONFIG);
  }
}

export async function saveAutoComboConfig(input: unknown): Promise<AutoComboConfig> {
  const clean = sanitizeAutoComboConfig(input);
  await prisma.websiteSetting.upsert({
    where: { key: AUTO_COMBO_SETTING_KEY },
    update: {
      value: JSON.stringify(clean),
      description: "Cấu hình giảm giá tự động khi mua nhiều sản phẩm trong giỏ hàng",
    },
    create: {
      key: AUTO_COMBO_SETTING_KEY,
      value: JSON.stringify(clean),
      description: "Cấu hình giảm giá tự động khi mua nhiều sản phẩm trong giỏ hàng",
    },
  });
  return clean;
}
