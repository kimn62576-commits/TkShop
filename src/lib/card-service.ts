import { prisma } from "@/lib/prisma";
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

export interface DoithecaoFeeItem {
  telco: string;
  value: number;
  fees: number;
  penalty: number;
}

export const DOITHECAO_DEFAULTS = {
  partnerId: "40212429656",
  partnerKey: "dfb07949c20c293749ce5b0420582195",
  gatewayUrl: "https://doithecao.com/chargingws/v2",
};

export const SUPPORTED_TELCOS: TelcoMeta[] = [
  { code: "VIETTEL", name: "Viettel", color: "from-red-500 to-rose-600", badge: "Viettel" },
  { code: "VINAPHONE", name: "VinaPhone", color: "from-blue-500 to-cyan-600", badge: "Vina" },
  { code: "MOBIFONE", name: "MobiFone", color: "from-blue-600 to-indigo-600", badge: "Mobi" },
  { code: "GARENA", name: "Thẻ Garena", color: "from-red-600 to-rose-700", badge: "Garena" },
  { code: "ZING", name: "Thẻ Zing (VNG)", color: "from-emerald-500 to-teal-600", badge: "Zing" },
  { code: "VCOIN", name: "Thẻ Vcoin (VTC)", color: "from-sky-500 to-indigo-600", badge: "Vcoin" },
  { code: "APPOTA", name: "Thẻ Appota", color: "from-emerald-600 to-green-700", badge: "Appota" },
  { code: "VNMOBI", name: "Vietnamobile", color: "from-orange-500 to-amber-600", badge: "VNM" },
  { code: "SCOIN", name: "Thẻ Scoin", color: "from-purple-500 to-fuchsia-600", badge: "Scoin" },
  { code: "GATE", name: "Thẻ Gate (FPT)", color: "from-amber-500 to-yellow-600", badge: "Gate" },
];

export const STANDARD_AMOUNTS = [10000, 20000, 30000, 50000, 100000, 200000, 300000, 500000, 1000000];

export function md5(text: string): string {
  return crypto.createHash("md5").update(text).digest("hex");
}

/**
 * Chuẩn hóa mã nhà mạng theo đúng chuẩn API Doithecao.com (VNMOBI cho Vietnamobile)
 */
export function normalizeTelcoCode(telco: string): string {
  const upper = telco.trim().toUpperCase();
  if (upper === "VIETNAMOBILE") return "VNMOBI";
  return upper;
}

/**
 * Sinh request_id dạng số thuần (bắt buộc theo validation của Doithecao.com: "request_id phải là số")
 */
export function generateCardRequestId(): string {
  const timestamp = Date.now().toString(); // 13 digits
  const random = Math.floor(100 + Math.random() * 900).toString(); // 3 digits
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

  // Tránh trường hợp .env cũ trong repo chứa giá trị "sandbox" / "thesieure.com"
  const isSandboxPlaceholder =
    !envId ||
    envId === "sandbox" ||
    envId === "your_partner_id" ||
    !envKey ||
    envKey === "tkshop_sandbox_key_2026" ||
    envKey === "your_partner_key";

  return {
    partnerId: isSandboxPlaceholder ? DOITHECAO_DEFAULTS.partnerId : envId,
    partnerKey: isSandboxPlaceholder ? DOITHECAO_DEFAULTS.partnerKey : envKey,
    endpoint:
      !envUrl || (isSandboxPlaceholder && envUrl.includes("thesieure.com"))
        ? DOITHECAO_DEFAULTS.gatewayUrl
        : envUrl,
  };
}

/**
 * Lấy bảng chiết khấu & trạng thái thẻ trực tiếp từ API Doithecao.com (/chargingws/v2/getfee)
 */
export async function fetchDoithecaoFees(partnerIdOverride?: string): Promise<DoithecaoFeeItem[] | null> {
  const creds = getDoithecaoCredentials();
  const partnerId = partnerIdOverride || creds.partnerId;
  const baseEndpoint = creds.endpoint.replace(/\/+$/, "");
  const url = `${baseEndpoint}/getfee?partner_id=${encodeURIComponent(partnerId)}`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, {
      method: "GET",
      headers: { "User-Agent": "TKShop-CardGateway/2.0" },
      next: { revalidate: 60 },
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
    console.warn("[Doithecao] Không thể lấy bảng phí live từ getfee:", err);
    return null;
  }
}

async function callDoithecaoChargingWs(params: {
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
  const defaults = getDoithecaoCredentials();
  const partnerId = params.partnerId || defaults.partnerId;
  const partnerKey = params.partnerKey || defaults.partnerKey;
  const endpoint = (params.endpoint || defaults.endpoint).replace(/\/+$/, "");
  const normalizedTelco = normalizeTelcoCode(params.telco);

  // Công thức chữ ký chuẩn tài liệu Doithecao: md5(partner_key + code + serial)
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
      const parsed = JSON.parse(text);
      return parsed;
    } catch {
      console.warn(`[Doithecao ${params.command}] Non-JSON response (${response.status}):`, text.slice(0, 300));
      return {
        status: 100,
        message: `Cổng Doithecao phản hồi lỗi HTTP ${response.status}`,
      };
    }
  } catch (postErr) {
    // Fallback sang GET theo tài liệu Doithecao nếu POST gặp sự cố mạng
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
      console.error(`[Doithecao ${params.command}] Connection failed:`, postErr, getErr);
      return {
        status: 100,
        message: "Không thể kết nối tới cổng gạch thẻ doithecao.com",
      };
    }
  }
}

/**
 * Gửi thẻ cào lên cổng đối tác Doithecao.com (command = "charging")
 */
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
  return callDoithecaoChargingWs({
    command: "charging",
    ...params,
  });
}

/**
 * Kiểm tra trạng thái thẻ trực tiếp trên Doithecao.com (command = "check")
 */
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
  return callDoithecaoChargingWs({
    command: "check",
    ...params,
  });
}

/**
 * Xử lý kết quả callback / response từ cổng gạch thẻ Doithecao.com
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

      // Nếu cổng trả payout = 0 (hoặc mệnh giá không hợp lệ), đánh dấu thất bại để tránh cộng khống
      if (gatewayPayout !== undefined && gatewayPayout <= 0) {
        const updatedCard = await tx.cardDeposit.update({
          where: { id: card.id },
          data: {
            status: "FAILED",
            realAmount: detectedValue,
            receivedAmount: 0,
            note: message || `Sai mệnh giá (Thực tế: ${detectedValue.toLocaleString("vi-VN")}đ) - Không được hoàn tiền từ cổng thẻ`,
          },
        });
        return { success: true, updatedCard };
      }

      // Chống lợi dụng khai thấp: tính phạt 50% trên giá trị nhỏ hơn giữa khai báo và thực tế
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
