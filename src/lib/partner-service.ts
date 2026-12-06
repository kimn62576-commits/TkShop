import { prisma } from "./prisma";
import {
  DEFAULT_PARTNERS_CONFIG,
  normalizePartnersConfig,
  PARTNERS_SETTING_KEY,
  PartnersConfig,
} from "./partner-shared";

export async function getPartnersConfig(): Promise<{
  config: PartnersConfig;
  isCustomized: boolean;
}> {
  try {
    const row = await prisma.websiteSetting.findUnique({
      where: { key: PARTNERS_SETTING_KEY },
      select: { value: true, updatedAt: true },
    });

    if (!row || !row.value) {
      return {
        config: normalizePartnersConfig(DEFAULT_PARTNERS_CONFIG),
        isCustomized: false,
      };
    }

    const parsed = JSON.parse(row.value);
    const normalized = normalizePartnersConfig(parsed);
    return {
      config: {
        ...normalized,
        updatedAt: normalized.updatedAt || row.updatedAt.toISOString(),
      },
      isCustomized: true,
    };
  } catch (error) {
    console.error("Failed to load partners config:", error);
    return {
      config: normalizePartnersConfig(DEFAULT_PARTNERS_CONFIG),
      isCustomized: false,
    };
  }
}

export async function savePartnersConfig(rawInput: unknown): Promise<PartnersConfig> {
  const normalized = normalizePartnersConfig(rawInput);
  const configToSave: PartnersConfig = {
    ...normalized,
    updatedAt: new Date().toISOString(),
  };

  await prisma.websiteSetting.upsert({
    where: { key: PARTNERS_SETTING_KEY },
    update: {
      value: JSON.stringify(configToSave),
      description: "Cấu hình Với Sự Hợp Tác Của (Đối tác hiển thị trên trang chủ & Footer)",
    },
    create: {
      key: PARTNERS_SETTING_KEY,
      value: JSON.stringify(configToSave),
      description: "Cấu hình Với Sự Hợp Tác Của (Đối tác hiển thị trên trang chủ & Footer)",
    },
  });

  return configToSave;
}

export async function resetPartnersConfig(): Promise<PartnersConfig> {
  await prisma.websiteSetting.deleteMany({
    where: { key: PARTNERS_SETTING_KEY },
  });
  return normalizePartnersConfig(DEFAULT_PARTNERS_CONFIG);
}
