import crypto from "crypto";

const WATERMARK_SECRET =
  process.env.DOWNLOAD_TOKEN_SECRET ||
  process.env.JWT_SECRET ||
  "tkshop_watermark_secret_2026";

export type LicenseTier = "STANDARD" | "EXTENDED";

export interface PricingProductLike {
  price: number;
  extendedPrice?: number | null;
  flashSalePrice?: number | null;
  flashSaleEndsAt?: string | Date | null;
  isFree?: boolean | null;
}

export function isFlashSaleActive(product: PricingProductLike, now = new Date()): boolean {
  if (!product || product.isFree) return false;
  if (product.flashSalePrice == null || product.flashSalePrice < 0) return false;
  if (!product.flashSaleEndsAt) return false;
  const end = new Date(product.flashSaleEndsAt);
  return !Number.isNaN(end.getTime()) && end.getTime() > now.getTime();
}

export function getActiveBasePrice(product: PricingProductLike, now = new Date()): number {
  if (!product || product.isFree || (product.price ?? 0) <= 0) return 0;
  if (isFlashSaleActive(product, now) && product.flashSalePrice != null) {
    return Math.max(0, Math.round(product.flashSalePrice));
  }
  return Math.max(0, Math.round(product.price));
}

export function getExtendedLicensePrice(product: PricingProductLike, now = new Date()): number {
  const base = getActiveBasePrice(product, now);
  if (base <= 0) return 0;
  if (product.extendedPrice != null && product.extendedPrice > base) {
    return Math.round(product.extendedPrice);
  }
  // Làm tròn đẹp theo bội số 1.000đ (gói Studio không giới hạn 5 Places / team)
  return Math.max(base, Math.round((base * 1.8) / 1000) * 1000);
}

export function getEffectiveProductPrice(
  product: PricingProductLike,
  licenseType: string = "STANDARD",
  now = new Date()
): number {
  const tier = licenseType?.toUpperCase() === "EXTENDED" ? "EXTENDED" : "STANDARD";
  if (tier === "EXTENDED") {
    return getExtendedLicensePrice(product, now);
  }
  return getActiveBasePrice(product, now);
}

export function getComboDiscountRate(paidItemCount: number): number {
  if (paidItemCount >= 3) return 15;
  if (paidItemCount === 2) return 10;
  return 0;
}

export function generateLicenseKey(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.randomBytes(16);
  const chars: string[] = [];
  for (let i = 0; i < 16; i++) {
    chars.push(alphabet[bytes[i] % alphabet.length]);
  }
  return `TKS-${chars.slice(0, 4).join("")}-${chars.slice(4, 8).join("")}-${chars.slice(8, 12).join("")}-${chars.slice(12, 16).join("")}`;
}

export function generateWatermarkCode(
  userId: string,
  orderNumber: string,
  productId: string
): string {
  const hmac = crypto
    .createHmac("sha256", WATERMARK_SECRET)
    .update(`${userId}:${orderNumber}:${productId}`)
    .digest("hex")
    .slice(0, 12)
    .toUpperCase();
  return `TKSWM-${hmac}`;
}

export function buildRobloxVerificationSnippet(
  licenseKey: string,
  productId: string,
  siteUrl = "https://tk-shop-sooty.vercel.app"
): string {
  return `--[[
  TKSHOP.VN OFFICIAL ROBLOX ANTI-LEAK DRM VERIFIER
  License Key: ${licenseKey}
  Hướng dẫn: Đặt Script này trong ServerScriptService và bật "Allow HTTP Requests"
]]
local HttpService = game:GetService("HttpService")

local LICENSE_KEY = "${licenseKey}"
local PRODUCT_ID = "${productId}"
local VERIFY_ENDPOINT = "${siteUrl}/api/license/verify"

local ok, response = pcall(function()
    return HttpService:GetAsync(
        VERIFY_ENDPOINT
        .. "?key=" .. HttpService:UrlEncode(LICENSE_KEY)
        .. "&placeId=" .. tostring(game.PlaceId)
        .. "&productId=" .. HttpService:UrlEncode(PRODUCT_ID)
    )
end)

if ok and response then
    local data = HttpService:JSONDecode(response)
    if data and data.valid then
        print("[TKSHOP DRM] Bản quyền hợp lệ (" .. tostring(data.licenseType) .. ") | Watermark: " .. tostring(data.watermarkCode))
    else
        warn("[TKSHOP DRM] CẢNH BÁO BẢN QUYỀN KHÔNG HỢP LỆ: " .. tostring(data and data.reason or "Unknown"))
    end
else
    warn("[TKSHOP DRM] Không thể kết nối máy chủ xác thực bản quyền (kiểm tra HttpEnabled).")
end`;
}

export function applyAntiLeakWatermark(
  buffer: Buffer,
  fileName: string,
  fileFormat: string,
  meta: {
    watermarkCode: string;
    licenseKey: string;
    buyerEmailHint: string;
    orderNumber: string;
    productTitle: string;
  }
): Buffer {
  const lower = `${fileName} ${fileFormat}`.toLowerCase();
  const timestamp = new Date().toISOString();

  if (lower.includes(".lua") || lower.includes(".luau")) {
    const raw = buffer.toString("utf-8");
    const header = `--[[\n  ================================================================\n  TKSHOP.VN PROTECTED ASSET · ANTI-LEAK DIGITAL WATERMARK\n  Product      : ${meta.productTitle}\n  Order        : ${meta.orderNumber}\n  License Key  : ${meta.licenseKey}\n  Watermark ID : ${meta.watermarkCode}\n  Buyer Trace  : ${meta.buyerEmailHint}\n  Issued At    : ${timestamp}\n  Nghiêm cấm phát tán / leak / bán lại trái phép dưới mọi hình thức.\n  ================================================================\n]]\n\n`;
    const footer = `\n\n-- TKSHOP_ANTI_LEAK_SIGNATURE: ${meta.watermarkCode} | ORDER=${meta.orderNumber}\n`;
    return Buffer.from(header + raw + footer, "utf-8");
  }

  if (lower.includes(".rbxmx")) {
    const raw = buffer.toString("utf-8");
    const xmlComment = `\n  <!-- TKSHOP_ANTI_LEAK_WATERMARK: ID=${meta.watermarkCode} LICENSE=${meta.licenseKey} ORDER=${meta.orderNumber} BUYER=${meta.buyerEmailHint} ISSUED=${timestamp} -->`;
    const match = raw.match(/<roblox\b[^>]*>/i);
    if (match && match.index !== undefined) {
      const insertAt = match.index + match[0].length;
      return Buffer.from(raw.slice(0, insertAt) + xmlComment + raw.slice(insertAt), "utf-8");
    }
    return Buffer.from(raw + xmlComment + "\n", "utf-8");
  }

  // File nhị phân (.rbxm, .rbxl, .zip) giữ nguyên vẹn cấu trúc byte để Roblox Studio đọc chuẩn 100%
  return buffer;
}
