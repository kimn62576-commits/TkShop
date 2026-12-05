import { NextRequest, NextResponse } from "next/server";
import { getActiveBundles } from "@/lib/bundle-service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const productId = searchParams.get("productId") || undefined;
    const bundles = await getActiveBundles(productId);
    return NextResponse.json({ bundles });
  } catch (error: any) {
    return NextResponse.json(
      { bundles: [], error: error.message || "Lỗi tải danh sách combo" },
      { status: 500 }
    );
  }
}
