import { prisma } from "@/lib/prisma";
import { sendDiscordNotification } from "@/lib/discord";
import crypto from "crypto";

export interface CardChargePayload {
  userId: string;
  telco: string;
  declaredAmount: number;
  pin: string;
  serial: string;
}

export interface TelcoMeta {
  code: string;
  name: string;
  color: string;
  badge: string;
}

export interface GatewayFeeItem {
  telco: string;
  value: number;
  fees: number;
  penalty: number;
}

export interface EffectiveCardDiscount {
  telco: string;
  amount: number;
  gatewayFee: number;
  shopTax: number;
  discount: number;
  penalty: number;
  receivedAmount: number;
  isActive: boolean;
}

export const GATEWAY_DEFAULTS = {
  partnerId: "40212429656",
  partnerKey: "dfb07949c20c293749ce5b0420582195",
  gatewayUrl: "https://doithecao.com/chargingws/v2",
};

export const SUPPORTED_TELCOS: TelcoMeta[] = [
  { code: "VIETTEL", name: "Viettel", color: "from-red-500 to-rose-600", badge: "Viettel" },
  { code: "VINAPHONE", name: "VinaPhone", color: "from-blue-500 to-cyan-600", badge: "VinaPhone" },
  { code: "MOBIFONE", name: "MobiFone", color: "from-blue-600 to-indigo-600", badge: "MobiFone" },
  { code: "GARENA", name: "Thẻ Garena", color: "from-red-600 to-rose-700", badge: "Garena" },
  { code: "ZING", name: "Thẻ Zing (VNG)", color: "from-emerald-500 to-teal-600", badge: "Zing" },
  { code: "VCOIN", name: "Thẻ Vcoin (VTC)", color: "from-sky-500 to-indigo-600", badge: "Vcoin" },
  { code: "APPOTA", name: "Thẻ Appota", color: "from-emerald-600 to-green-700", badge: "Appota" },
  { code: "VNMOBI", name: "Vietnamobile", color: "from-orange-500 to-amber-600", badge: "Vietnamobile" },
  { code: "SCOIN", name: "Thẻ Scoin", color: "from-purple-500 to-fuchsia-600", badge: "Scoin" },
  { code: "GATE", name: "Thẻ Gate (FPT)", color: "from-amber-500 to-yellow-600", badge: "Gate" },
];

export const STANDARD_AMOUNTS = [10000, 20000, 30000, 50000, 100000, 200000, 300000, 500000, 1000000];

export function md5(text: string): string {
  return crypto.createHash("md5").update(text).digest("hex");
}

export function normalizeTelcoCode(telco: string): string {
  const upper = telco.trim().toUpperCase();
  if (upper === "VIETNAMOBILE") return "VNMOBI";
  return upper;
}

/**
 * Sinh request_id dạng số thuần (16 chữ số)
 */
export function generateCardRequestId(): string {
  const timestamp = Date.now().toString();
  const random = Math.floor(100 + Math.random() * 900).toString();
  return `${timestamp}${random}`;
}

export function maskSerial(serial: string): string {
  if (serial.length <= 6) return serial;
  return serial.substring(0, 3) + "******" + serial.substring(serial.length - 3);
}

export function getDoithecaoCredentials() {
  const envId = (process.env.CARD_PARTNER_ID || "").trim();
  const envKey = (process.env.CARD_PARTNER_KEY || "").trim();
  const envUrl = (process.env.CARD_GATEWAY_URL || "").trim();

  const isSandboxPlaceholder =
    !envId ||
    envId === "sandbox" ||
    envId === "your_partner_id" ||
    !envKey ||
    envKey === "tkshop_sandbox_key_2026" ||
    envKey === "your_partner_key";

  return {
    partnerId: isSandboxPlaceholder ? GATEWAY_DEFAULTS.partnerId : envId,
    partnerKey: isSandboxPlaceholder ? GATEWAY_DEFAULTS.partnerKey : envKey,
    endpoint:
      !envUrl || (isSandboxPlaceholder && envUrl.includes("thesieure.com"))
        ? GATEWAY_DEFAULTS.gatewayUrl
        : envUrl,
  };
}

/**
 * Lấy thông tin kết nối Doithecao ưu tiên từ WebsiteSetting (Admin Settings), fallback Env/Defaults
 */
export async function getLiveDoithecaoCredentials() {
  const base = getDoithecaoCredentials();
  try {
    const rows = await prisma.websiteSetting.findMany({
      where: {
        key: { in: ["CARD_PARTNER_ID", "CARD_PARTNER_KEY", "CARD_GATEWAY_URL"] },
      },
      select: { key: true, value: true },
    });
    const dbMap = Object.fromEntries(rows.map((r) => [r.key, r.value.trim()]));
    return {
      partnerId: dbMap.CARD_PARTNER_ID || base.partnerId,
      partnerKey: dbMap.CARD_PARTNER_KEY || base.partnerKey,
      endpoint: dbMap.CARD_GATEWAY_URL || base.endpoint,
    };
  } catch {
    return base;
  }
}

/**
 * Lấy bảng chiết khấu & trạng thái thẻ trực tiếp từ cổng thanh toán
 */
export async function fetchDoithecaoFees(
  partnerIdOverride?: string
): Promise<GatewayFeeItem[] | null> {
  const creds = await getLiveDoithecaoCredentials();
  const partnerId = partnerIdOverride || creds.partnerId;
  const baseEndpoint = creds.endpoint.replace(/\/+$/, "");
  const url = `${baseEndpoint}/getfee?partner_id=${encodeURIComponent(partnerId)}`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res = await fetch(url, {
      method: "GET",
      headers: { "User-Agent": "TKShop-CardGateway/2.0" },
      cache: "no-store",
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) return null;
    const data = await res.json();
    if (!Array.isArray(data)) return null;

    return data
      .filter((item) => item && item.telco && Number(item.value) > 0)
      .map((item) => ({
        telco: String(item.telco).toUpperCase(),
        value: Number(item.value),
        fees: Number(item.fees),
        penalty: Number(item.penalty || 0),
      }));
  } catch (err) {
    console.warn("[CardGateway] Không thể lấy bảng phí trực tuyến:", err);
    return null;
  }
}

/**
 * Tổng hợp bảng giá thẻ, mức phí gốc và thuế cửa hàng mới nhất
 */
export async function getEffectiveCardRates() {
  const [dbDiscounts, taxSetting, liveFees] = await Promise.all([
    prisma.cardDiscount.findMany(),
    prisma.websiteSetting.findUnique({ where: { key: "CARD_TAX_PERCENT" } }),
    fetchDoithecaoFees(),
  ]);

  const taxRate = Math.max(0, Math.min(50, parseFloat(taxSetting?.value || "0") || 0));

  const dbMap = new Map<string, { discount: number; isActive: boolean }>();
  for (const d of dbDiscounts) {
    const code = normalizeTelcoCode(d.telco);
    dbMap.set(`${code}_${d.amount}`, {
      discount: d.discount,
      isActive: d.isActive,
    });
  }

  const amountsByTelco: Record<string, number[]> = {};
  const discounts: EffectiveCardDiscount[] = [];

  if (liveFees && liveFees.length > 0) {
    for (const item of liveFees) {
      const dbRec = dbMap.get(`${item.telco}_${item.value}`);
      if (dbRec && !dbRec.isActive) continue;

      const gatewayFee = Number(item.fees.toFixed(2));
      const withTax = Number((gatewayFee + taxRate).toFixed(2));
      const finalDiscount = dbRec
        ? Math.min(95, Math.max(dbRec.discount, withTax))
        : Math.min(95, withTax);
      const shopTax = Number(Math.max(0, finalDiscount - gatewayFee).toFixed(2));
      const receivedAmount = Math.round(item.value - (item.value * finalDiscount) / 100);

      if (!amountsByTelco[item.telco]) {
        amountsByTelco[item.telco] = [];
      }
      if (!amountsByTelco[item.telco].includes(item.value)) {
        amountsByTelco[item.telco].push(item.value);
      }

      discounts.push({
        telco: item.telco,
        amount: item.value,
        gatewayFee,
        shopTax,
        discount: Number(finalDiscount.toFixed(2)),
        penalty: item.penalty,
        receivedAmount,
        isActive: true,
      });
    }
  } else {
    for (const d of dbDiscounts) {
      if (!d.isActive) continue;
      const code = normalizeTelcoCode(d.telco);
      const finalDiscount = Math.min(95, Number(Math.max(d.discount, d.discount + taxRate).toFixed(2)));
      const gatewayFee = Number(Math.max(0, finalDiscount - taxRate).toFixed(2));
      const receivedAmount = Math.round(d.amount - (d.amount * finalDiscount) / 100);

      if (!amountsByTelco[code]) amountsByTelco[code] = [];
      if (!amountsByTelco[code].includes(d.amount)) {
        amountsByTelco[code].push(d.amount);
      }
      discounts.push({
        telco: code,
        amount: d.amount,
        gatewayFee,
        shopTax: taxRate,
        discount: finalDiscount,
        penalty: 50,
        receivedAmount,
        isActive: true,
      });
    }
  }

  for (const key of Object.keys(amountsByTelco)) {
    amountsByTelco[key].sort((a, b) => a - b);
  }

  const activeTelcos = SUPPORTED_TELCOS.filter(
    (t) => amountsByTelco[t.code] && amountsByTelco[t.code].length > 0
  );

  for (const code of Object.keys(amountsByTelco)) {
    if (!activeTelcos.some((t) => t.code === code)) {
      activeTelcos.push({
        code,
        name: code,
        color: "from-slate-600 to-slate-700",
        badge: code,
      });
    }
  }

  return {
    source: liveFees ? "LIVE_GATEWAY" : "DATABASE",
    taxRate,
    updatedAt: new Date().toISOString(),
    telcos: activeTelcos.length > 0 ? activeTelcos : SUPPORTED_TELCOS,
    amounts: STANDARD_AMOUNTS,
    amountsByTelco,
    discounts,
  };
}

async function callGatewayChargingWs(params: {
  command: "charging" | "check";
  telco: string;
  pin: string;
  serial: string;
  amount: number;
  requestId: string;
  partnerId?: string;
  partnerKey?: string;
  endpoint?: string;
}) {
  const defaults = await getLiveDoithecaoCredentials();
  const partnerId = params.partnerId || defaults.partnerId;
  const partnerKey = params.partnerKey || defaults.partnerKey;
  const endpoint = (params.endpoint || defaults.endpoint).replace(/\/+$/, "");
  const normalizedTelco = normalizeTelcoCode(params.telco);

  const sign = md5(partnerKey + params.pin + params.serial);

  const payload = new URLSearchParams({
    telco: normalizedTelco,
    code: params.pin,
    serial: params.serial,
    amount: params.amount.toString(),
    request_id: params.requestId,
    partner_id: partnerId,
    sign,
    command: params.command,
  });

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": "TKShop-CardGateway/2.0",
      },
      body: payload.toString(),
      cache: "no-store",
    });

    const text = await response.text();
    try {
      return JSON.parse(text);
    } catch {
      console.warn(`[CardGateway ${params.command}] Non-JSON response (${response.status}):`, text.slice(0, 300));
      return {
        status: 100,
        message: `Cổng gạch thẻ phản hồi lỗi HTTP ${response.status}`,
      };
    }
  } catch (postErr) {
    try {
      const getUrl = `${endpoint}?${payload.toString()}`;
      const response = await fetch(getUrl, {
        method: "GET",
        headers: { "User-Agent": "TKShop-CardGateway/2.0" },
        cache: "no-store",
      });
      const text = await response.text();
      return JSON.parse(text);
    } catch (getErr) {
      console.error(`[CardGateway ${params.command}] Connection failed:`, postErr, getErr);
      return {
        status: 100,
        message: "Không thể kết nối tới cổng gạch thẻ tự động",
      };
    }
  }
}

export async function sendToTheSieuReGateway(params: {
  telco: string;
  pin: string;
  serial: string;
  amount: number;
  requestId: string;
  partnerId?: string;
  partnerKey?: string;
  endpoint?: string;
}) {
  return callGatewayChargingWs({
    command: "charging",
    ...params,
  });
}

export async function checkDoithecaoCardStatus(params: {
  telco: string;
  pin: string;
  serial: string;
  amount: number;
  requestId: string;
  partnerId?: string;
  partnerKey?: string;
  endpoint?: string;
}) {
  return callGatewayChargingWs({
    command: "check",
    ...params,
  });
}

/**
 * Xử lý kết quả callback / response từ cổng gạch thẻ
 */
export async function handleCardCallbackResult(params: {
  requestId: string;
  status: number; // 1: Thành công, 2: Sai mệnh giá, 3: Thẻ lỗi, 4: Bảo trì, 99: Chờ xử lý, 100: Thất bại
  realAmount?: number;
  declaredAmount?: number;
  receivedAmount?: number;
  gatewayPayout?: number;
  message?: string;
}) {
  const outcome: any = await handleCardCallbackResultTx(params);
  if (outcome?.updatedCard && !outcome?.alreadyProcessed) {
    const c = outcome.updatedCard;
    await sendDiscordNotification({
      title:
        c.status === "SUCCESS"
          ? "💳 Nạp Thẻ Cào Thành Công"
          : "❌ Nạp Thẻ Cào Thất Bại",
      level: c.status === "SUCCESS" ? "SUCCESS" : "DANGER",
      fields: [
        { name: "Mã thẻ", value: c.requestId, inline: true },
        { name: "Nhà mạng", value: `${c.telco} (${c.declaredAmount.toLocaleString("vi-VN")}đ)`, inline: true },
        { name: "Thực cộng", value: `${(c.receivedAmount || 0).toLocaleString("vi-VN")}đ`, inline: true },
        { name: "Ghi chú", value: c.note || "-", inline: false },
      ],
    });
  }
  return outcome;
}

async function handleCardCallbackResultTx(params: {
  requestId: string;
  status: number; // 1: Thành công, 2: Sai mệnh giá, 3: Thẻ lỗi, 4: Bảo trì, 99: Chờ xử lý, 100: Thất bại
  realAmount?: number;
  declaredAmount?: number;
  receivedAmount?: number;
  gatewayPayout?: number;
  message?: string;
}) {
  const { requestId, status, realAmount, gatewayPayout, message } = params;

  return await prisma.$transaction(async (tx) => {
    const card = await tx.cardDeposit.findUnique({
      where: { requestId },
      include: {
        user: {
          include: { wallet: true },
        },
      },
    });

    if (!card) {
      throw new Error(`Giao dịch gạch thẻ ${requestId} không tồn tại`);
    }

    if (card.status !== "PENDING") {
      return { success: true, alreadyProcessed: true, message: "Thẻ này đã được xử lý trước đó", card };
    }

    if (status === 99) {
      return { success: true, pending: true, message: message || "Thẻ đang chờ nhà mạng xử lý", card };
    }

    // 01. THÀNH CÔNG ĐÚNG MỆNH GIÁ (status === 1 hoặc 200)
    if (status === 1 || status === 200) {
      const actualAmount = realAmount && realAmount > 0 ? realAmount : card.declaredAmount;
      const actualReceived = Math.round(actualAmount - (actualAmount * card.discountFee) / 100);

      const updatedCard = await tx.cardDeposit.update({
        where: { id: card.id },
        data: {
          status: "SUCCESS",
          realAmount: actualAmount,
          receivedAmount: actualReceived,
          note: message || "Nạp thẻ thành công",
        },
      });

      let wallet = card.user.wallet;
      if (!wallet) {
        wallet = await tx.wallet.create({
          data: { userId: card.userId, balance: 0 },
        });
      }

      const balanceBefore = wallet.balance;
      const balanceAfter = balanceBefore + actualReceived;

      await tx.wallet.update({
        where: { id: wallet.id },
        data: {
          balance: balanceAfter,
          totalDeposited: wallet.totalDeposited + actualReceived,
        },
      });

      await tx.walletTransaction.create({
        data: {
          walletId: wallet.id,
          type: "DEPOSIT",
          amount: actualReceived,
          balanceBefore,
          balanceAfter,
          referenceId: card.requestId,
          description: `Nạp thẻ cào ${card.telco} mệnh giá ${actualAmount.toLocaleString("vi-VN")}đ`,
          status: "COMPLETED",
        },
      });

      await tx.notification.create({
        data: {
          userId: card.userId,
          title: "Nạp thẻ cào thành công",
          message: `Thẻ ${card.telco} mệnh giá ${actualAmount.toLocaleString("vi-VN")}đ đã được nạp thành công! +${actualReceived.toLocaleString("vi-VN")}đ vào ví.`,
          type: "WALLET",
        },
      });

      return { success: true, updatedCard, newBalance: balanceAfter };
    }

    // 02. SAI MỆNH GIÁ (status === 2 hoặc 201) - Phạt 50% theo quy định
    if (status === 2 || status === 201) {
      const detectedValue = realAmount && realAmount > 0 ? realAmount : Math.round(card.declaredAmount / 2);

      if (gatewayPayout !== undefined && gatewayPayout <= 0) {
        const updatedCard = await tx.cardDeposit.update({
          where: { id: card.id },
          data: {
            status: "FAILED",
            realAmount: detectedValue,
            receivedAmount: 0,
            note:
              message ||
              `Sai mệnh giá (Thực tế: ${detectedValue.toLocaleString("vi-VN")}đ) - Không được hoàn tiền từ nhà mạng`,
          },
        });
        return { success: true, updatedCard };
      }

      const baseAmount = Math.min(card.declaredAmount, detectedValue);
      const normalReceived = baseAmount - (baseAmount * card.discountFee) / 100;
      const penalReceived = Math.max(0, Math.round(normalReceived * 0.5));

      const updatedCard = await tx.cardDeposit.update({
        where: { id: card.id },
        data: {
          status: penalReceived > 0 ? "SUCCESS" : "FAILED",
          realAmount: detectedValue,
          receivedAmount: penalReceived,
          note: `Sai mệnh giá (-50% phạt). Khai báo: ${card.declaredAmount.toLocaleString("vi-VN")}đ, Thực tế: ${detectedValue.toLocaleString("vi-VN")}đ`,
        },
      });

      let wallet = card.user.wallet;
      if (!wallet && penalReceived > 0) {
        wallet = await tx.wallet.create({
          data: { userId: card.userId, balance: 0 },
        });
      }

      if (wallet && penalReceived > 0) {
        const balanceBefore = wallet.balance;
        const balanceAfter = balanceBefore + penalReceived;

        await tx.wallet.update({
          where: { id: wallet.id },
          data: {
            balance: balanceAfter,
            totalDeposited: wallet.totalDeposited + penalReceived,
          },
        });

        await tx.walletTransaction.create({
          data: {
            walletId: wallet.id,
            type: "DEPOSIT",
            amount: penalReceived,
            balanceBefore,
            balanceAfter,
            referenceId: card.requestId,
            description: `Nạp thẻ ${card.telco} sai mệnh giá thực ${detectedValue.toLocaleString("vi-VN")}đ (Phạt 50%)`,
            status: "COMPLETED",
          },
        });
      }

      await tx.notification.create({
        data: {
          userId: card.userId,
          title: "Thẻ cào sai mệnh giá",
          message: `Thẻ ${card.telco} bị sai mệnh giá! Thực tế: ${detectedValue.toLocaleString("vi-VN")}đ. Thực nhận sau phạt 50%: ${penalReceived.toLocaleString("vi-VN")}đ.`,
          type: "SYSTEM",
        },
      });

      return { success: true, updatedCard };
    }

    // 03. THẺ LỖI / BẢO TRÌ / THẤT BẠI (status === 3, 4, 100)
    const defaultFailMsg =
      status === 4
        ? "Hệ thống gạch thẻ hoặc nhà mạng đang bảo trì, vui lòng thử lại sau"
        : "Thẻ cào không hợp lệ, sai số Seri/Mã Pin hoặc thẻ đã qua sử dụng";

    const updatedCard = await tx.cardDeposit.update({
      where: { id: card.id },
      data: {
        status: "FAILED",
        receivedAmount: 0,
        note: message || defaultFailMsg,
      },
    });

    await tx.notification.create({
      data: {
        userId: card.userId,
        title: "Nạp thẻ thất bại",
        message: `Thẻ ${card.telco} (Seri: ${maskSerial(card.serial)}) không thành công: ${message || defaultFailMsg}`,
        type: "SYSTEM",
      },
    });

    return { success: true, updatedCard };
  });
}
