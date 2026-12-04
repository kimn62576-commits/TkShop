import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionFromRequest } from "@/lib/auth";
import { executeOrderCheckout } from "@/lib/checkout";

const cartCheckoutSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        licenseType: z.enum(["STANDARD", "EXTENDED"]).optional().default("STANDARD"),
      })
    )
    .min(1, "Giỏ hàng đang trống")
    .max(20, "Tối đa 20 sản phẩm mỗi lần thanh toán"),
  couponCode: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json({ error: "Vui lòng đăng nhập để thanh toán giỏ hàng" }, { status: 401 });
    }

    const body = await req.json();
    const normalizedItems = Array.isArray(body?.items)
      ? body.items.map((it: any) => ({
          productId: String(it?.productId || ""),
          licenseType:
            typeof it?.licenseType === "string" && it.licenseType.toUpperCase() === "EXTENDED"
              ? "EXTENDED"
              : "STANDARD",
        }))
      : [];

    const validated = cartCheckoutSchema.safeParse({
      items: normalizedItems,
      couponCode: body?.couponCode,
    });

    if (!validated.success) {
      return NextResponse.json(
        { error: validated.error.issues?.[0]?.message || "Giỏ hàng không hợp lệ" },
        { status: 400 }
      );
    }

    const result = await executeOrderCheckout({
      session,
      items: validated.data.items,
      couponCode: validated.data.couponCode,
    });

    return NextResponse.json({
      ...result,
      message: `Thanh toán thành công ${validated.data.items.length} sản phẩm! Toàn bộ License Key & File đã lưu vào Thư viện.`,
    });
  } catch (error: any) {
    console.error("Cart checkout error:", error);
    return NextResponse.json(
      { error: error.message || "Lỗi thanh toán giỏ hàng" },
      { status: 400 }
    );
  }
}
