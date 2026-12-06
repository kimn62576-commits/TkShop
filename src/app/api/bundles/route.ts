import { NextRequest, NextResponse } from "next/server";
import { getActiveBundles } from "@/lib/bundle-service";
import { getAutoComboConfig } from "@/lib/combo-service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const productId = searchParams.get("productId") || undefined;
    const [bundles, autoComboConfig] = await Promise.all([
      getActiveBundles(productId),
      getAutoComboConfig(),
    ]);
    return NextResponse.json({ bundles, autoComboConfig });
  } catch (error: any) {
    return NextResponse.json(
      { bundles: [], error: error.message || "Lỗi tải danh sách combo" },
      { status: 500 }
    );
  }
}
