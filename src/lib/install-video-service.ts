import { prisma } from "./prisma";

export const INSTALL_VIDEO_KEY_PREFIX = "PRODUCT_INSTALL_VIDEO:";

export function makeInstallVideoKey(productId: string): string {
  return `${INSTALL_VIDEO_KEY_PREFIX}${productId}`;
}

export function sanitizeInstallVideoUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith("/api/media/video/") ||
    trimmed.startsWith("/") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("data:video/")
  ) {
    return trimmed.slice(0, 2000);
  }
  return null;
}

export async function getInstallVideoUrl(productId: string): Promise<string | null> {
  if (!productId) return null;
  try {
    const row = await prisma.websiteSetting.findUnique({
      where: { key: makeInstallVideoKey(productId) },
      select: { value: true },
    });
    return row?.value ? row.value : null;
  } catch {
    return null;
  }
}

export async function getInstallVideoMap(
  productIds: string[]
): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const uniqueIds = Array.from(new Set(productIds.filter(Boolean)));
  if (uniqueIds.length === 0) return map;

  try {
    const keys = uniqueIds.map(makeInstallVideoKey);
    const rows = await prisma.websiteSetting.findMany({
      where: { key: { in: keys } },
      select: { key: true, value: true },
    });
    for (const row of rows) {
      if (row.value) {
        const pid = row.key.slice(INSTALL_VIDEO_KEY_PREFIX.length);
        map.set(pid, row.value);
      }
    }
  } catch {
    // ignore read failure
  }
  return map;
}

export async function setInstallVideoUrl(
  productId: string,
  rawUrl: unknown
): Promise<string | null> {
  if (!productId) return null;
  const key = makeInstallVideoKey(productId);
  const cleanUrl = sanitizeInstallVideoUrl(rawUrl);

  if (!cleanUrl) {
    await prisma.websiteSetting.deleteMany({ where: { key } });
    return null;
  }

  await prisma.websiteSetting.upsert({
    where: { key },
    update: {
      value: cleanUrl,
      description: `Video hướng dẫn cài đặt sản phẩm ${productId}`,
    },
    create: {
      key,
      value: cleanUrl,
      description: `Video hướng dẫn cài đặt sản phẩm ${productId}`,
    },
  });

  return cleanUrl;
}
