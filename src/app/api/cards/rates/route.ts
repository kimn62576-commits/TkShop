import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  SUPPORTED_TELCOS,
  STANDARD_AMOUNTS,
  fetchDoithecaoFees,
  normalizeTelcoCode,
} from "@/lib/card-service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [dbDiscounts, liveFees] = await Promise.all([
      prisma.cardDiscount.findMany(),
      fetchDoithecaoFees(),
    ]);

    const dbMap = new Map<string, { discount: number; isActive: boolean }>();
    for (const d of dbDiscounts) {
      const code = normalizeTelcoCode(d.telco);
      dbMap.set(`${code}_${d.amount}`, {
        discount: d.discount,
        isActive: d.isActive,
      });
    }

    const amountsByTelco: Record<string, number[]> = {};
    const effectiveDiscounts: Array<{
      telco: string;
      amount: number;
      discount: number;
      penalty: number;
      isActive: boolean;
    }> = [];

    if (liveFees && liveFees.length > 0) {
      for (const item of liveFees) {
        const dbRec = dbMap.get(`${item.telco}_${item.value}`);
        // Nếu admin đánh dấu Bảo trì trong DB thì tôn trọng trạng thái bảo trì
        if (dbRec && !dbRec.isActive) continue;

        const discount = dbRec ? Math.max(dbRec.discount, item.fees) : item.fees;
        if (!amountsByTelco[item.telco]) {
          amountsByTelco[item.telco] = [];
        }
        if (!amountsByTelco[item.telco].includes(item.value)) {
          amountsByTelco[item.telco].push(item.value);
        }

        effectiveDiscounts.push({
          telco: item.telco,
          amount: item.value,
          discount,
          penalty: item.penalty,
          isActive: true,
        });
      }
    } else {
      // Fallback sang bảng CardDiscount trong DB nếu không gọi được getfee
      for (const d of dbDiscounts) {
        if (!d.isActive) continue;
        const code = normalizeTelcoCode(d.telco);
        if (!amountsByTelco[code]) amountsByTelco[code] = [];
        if (!amountsByTelco[code].includes(d.amount)) {
          amountsByTelco[code].push(d.amount);
        }
        effectiveDiscounts.push({
          telco: code,
          amount: d.amount,
          discount: d.discount,
          penalty: 50,
          isActive: true,
        });
      }
    }

    // Sắp xếp mệnh giá tăng dần
    for (const key of Object.keys(amountsByTelco)) {
      amountsByTelco[key].sort((a, b) => a - b);
    }

    // Chỉ giữ các nhà mạng đang hoạt động
    const activeTelcos = SUPPORTED_TELCOS.filter(
      (t) => amountsByTelco[t.code] && amountsByTelco[t.code].length > 0
    );

    // Nếu getfee có nhà mạng mới chưa nằm trong SUPPORTED_TELCOS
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

    return NextResponse.json({
      success: true,
      source: liveFees ? "DOITHECAO_LIVE" : "DATABASE",
      telcos: activeTelcos.length > 0 ? activeTelcos : SUPPORTED_TELCOS,
      amounts: STANDARD_AMOUNTS,
      amountsByTelco,
      discounts: effectiveDiscounts,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Lỗi lấy bảng chiết khấu thẻ" },
      { status: 500 }
    );
  }
}
