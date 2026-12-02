import { NextResponse } from "next/server";
import { getEffectiveCardRates } from "@/lib/card-service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const rateData = await getEffectiveCardRates();

    return NextResponse.json({
      success: true,
      ...rateData,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Lỗi lấy bảng giá và chiết khấu thẻ" },
      { status: 500 }
    );
  }
}
