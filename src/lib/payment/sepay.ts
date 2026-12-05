import { prisma } from "../prisma";
import { processDepositCompletion } from "./adapter";

export const SEPAY_DEFAULTS = {
  bankName: "MBBank",
  bankBin: "970422",
  bankAccount: "0394063917",
  bankAccountName: "NGUYEN TRONG KHANG",
  webhookApiKey: "spsk_live_3ynKZLKeSY4oPc4RtGD53KZ8EukdVm24",
  userApiToken: "NRI1VETXPH5S62OJ4QCVFQULSRI1YEYGX8JWGPFDHCEVLCO0TYJKMNSBHU3UKYWZ",
};

export interface SepayTransaction {
  id: string;
  bank_brand_name: string;
  account_number: string;
  transaction_date: string;
  amount_out: string;
  amount_in: string;
  accumulated: string;
  transaction_content: string;
  reference_number: string;
  code: string | null;
  sub_account: string | null;
  bank_account_id: string;
}

export function getSepayConfig() {
  return {
    bankName: process.env.BANK_NAME || SEPAY_DEFAULTS.bankName,
    bankBin: process.env.BANK_BIN || SEPAY_DEFAULTS.bankBin,
    bankAccount: process.env.BANK_ACCOUNT || SEPAY_DEFAULTS.bankAccount,
    bankAccountName: process.env.BANK_ACCOUNT_NAME || SEPAY_DEFAULTS.bankAccountName,
    webhookApiKey:
      process.env.SEPAY_API_KEY ||
      process.env.PAYMENT_WEBHOOK_SECRET ||
      SEPAY_DEFAULTS.webhookApiKey,
    userApiToken: process.env.SEPAY_USER_API_TOKEN || SEPAY_DEFAULTS.userApiToken,
  };
}

/**
 * Lấy cấu hình SePay/VietQR ưu tiên từ DB (Admin Settings + PaymentProvider), fallback sang Env & Defaults
 */
export async function getLiveSepayConfig() {
  const envCfg = getSepayConfig();
  try {
    const [settingsRows, provider] = await Promise.all([
      prisma.websiteSetting.findMany({
        where: {
          key: {
            in: [
              "BANK_NAME",
              "BANK_BIN",
              "BANK_ACCOUNT",
              "BANK_ACCOUNT_NAME",
              "SEPAY_API_KEY",
              "SEPAY_USER_API_TOKEN",
            ],
          },
        },
        select: { key: true, value: true },
      }),
      prisma.paymentProvider.findFirst({ where: { code: "VIETQR" } }),
    ]);

    const dbMap = Object.fromEntries(settingsRows.map((s) => [s.key, s.value.trim()]));
    const dbAcc =
      provider?.bankAccount && provider.bankAccount !== "999988886666"
        ? provider.bankAccount.trim()
        : "";
    const dbAccName =
      provider?.bankAccountName &&
      provider.bankAccountName !== "ROBLOX ASSET MARKETPLACE"
        ? provider.bankAccountName.trim()
        : "";
    const dbWebhook =
      provider?.webhookSecret &&
      provider.webhookSecret !== "whsec_rbxmarket_super_secure_secret_2026"
        ? provider.webhookSecret.trim()
        : "";

    return {
      bankName: dbMap.BANK_NAME || (dbAcc ? provider?.bankName : "") || envCfg.bankName,
      bankBin: dbMap.BANK_BIN || envCfg.bankBin,
      bankAccount: dbMap.BANK_ACCOUNT || dbAcc || envCfg.bankAccount,
      bankAccountName: dbMap.BANK_ACCOUNT_NAME || dbAccName || envCfg.bankAccountName,
      webhookApiKey: dbMap.SEPAY_API_KEY || dbWebhook || envCfg.webhookApiKey,
      userApiToken: dbMap.SEPAY_USER_API_TOKEN || envCfg.userApiToken,
      providerWebhookSecret: provider?.webhookSecret?.trim() || "",
    };
  } catch {
    return { ...envCfg, providerWebhookSecret: "" };
  }
}

/**
 * Sinh mã giao dịch chuẩn SePay (tiền tố TKS + 8 chữ số nguyên -> khớp cấu trúc TKS 3-10 số)
 */
export function generateDepositCode(): string {
  const tsPart = Date.now().toString().slice(-5); // 5 digits
  const randPart = Math.floor(100 + Math.random() * 900).toString(); // 3 digits
  return `TKS${tsPart}${randPart}`;
}

/**
 * Trích xuất mã giao dịch hợp lệ (TKS..., DH..., hoặc RBXDEP...) từ nội dung chuyển khoản / payload SePay
 */
export function extractDepositCode(
  transferContent: string,
  explicitCode?: string | null
): string | null {
  if (explicitCode) {
    const clean = explicitCode.trim().toUpperCase();
    if (/^(TKS\d{3,12}|DH\d{3,12}|RBXDEP[0-9A-Z]+)$/.test(clean)) {
      return clean;
    }
  }

  const content = (transferContent || "").toString();
  const match = content.match(/(TKS\d{3,12}|DH\d{3,12}|RBXDEP[0-9A-Za-z]+)/i);
  return match ? match[0].toUpperCase() : null;
}

/**
 * Chủ động lấy danh sách giao dịch ngân hàng gần nhất từ SePay User API
 */
export async function fetchSepayTransactions(limit = 15): Promise<SepayTransaction[] | null> {
  const { bankAccount, userApiToken } = await getLiveSepayConfig();
  if (!userApiToken) return null;

  const url = `https://my.sepay.vn/userapi/transactions/list?account_number=${encodeURIComponent(
    bankAccount
  )}&limit=${limit}`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${userApiToken}`,
        "Content-Type": "application/json",
        "User-Agent": "TKShop-SePaySync/1.0",
      },
      cache: "no-store",
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) return null;
    const data = await res.json();
    if (!Array.isArray(data?.transactions)) return null;
    return data.transactions as SepayTransaction[];
  } catch (err) {
    console.warn("[SePay UserAPI] Không thể truy vấn lịch sử giao dịch:", err);
    return null;
  }
}

/**
 * Đối soát chủ động đơn nạp đang PENDING với giao dịch thực tế trên SePay
 */
export async function syncDepositWithSepay(deposit: {
  id: string;
  transactionCode: string;
  amount: number;
  status: string;
}) {
  if (deposit.status !== "PENDING") return { matched: false };

  const transactions = await fetchSepayTransactions(20);
  if (!transactions || transactions.length === 0) return { matched: false };

  const targetCode = deposit.transactionCode.toUpperCase();

  for (const tx of transactions) {
    const amountIn = Number(tx.amount_in || 0);
    if (amountIn <= 0) continue;

    const txCode = (tx.code || "").trim().toUpperCase();
    const txContent = (tx.transaction_content || "").toUpperCase();
    const extracted = extractDepositCode(txContent, txCode);

    if (txCode === targetCode || extracted === targetCode || txContent.includes(targetCode)) {
      const result = await processDepositCompletion({
        transactionCode: deposit.transactionCode,
        amount: amountIn,
        notes: `SePay Auto-Sync: ${tx.bank_brand_name || "MBBank"} - Mã GD: ${
          tx.reference_number || tx.id
        } - ND: ${tx.transaction_content}`,
      });
      return { matched: true, result };
    }
  }

  return { matched: false };
}
