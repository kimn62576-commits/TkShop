import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionFromRequest } from "@/lib/auth";
import { executeOrderCheckout } from "@/lib/checkout";

const purchaseSchema = z.object({
  productId: z.string().min(1, "Product ID is required"),
  licenseType: z.enum(["STANDARD", "EXTENDED"]).optional().default("STANDARD"),
  couponCode: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json({ error: "Vui lòng đăng nhập để mua sản phẩm" }, { status: 401 });
    }

    const body = await req.json();
    const validated = purchaseSchema.safeParse({
      ...body,
      licenseType:
        typeof body?.licenseType === "string"
          ? body.licenseType.toUpperCase()
          : "STANDARD",
    });

    if (!validated.success) {
      const msg = validated.error.issues?.[0]?.message || "Thông tin mua hàng không hợp lệ";
      return NextResponse.json({ error: msg }, { status: 400 });
    }

    const result = await executeOrderCheckout({
      session,
      items: [
        {
          productId: validated.data.productId,
          licenseType: validated.data.licenseType,
        },
      ],
      couponCode: validated.data.couponCode,
    });

    return NextResponse.json({
      ...result,
      message: "Giao dịch thành công! License Key & File đã sẵn sàng trong Thư viện của bạn.",
    });
  } catch (error: any) {
    console.error("Purchase error:", error);
    return NextResponse.json(
      {
        error: error.message || "Lỗi xử lý đơn hàng",
        alreadyOwned: Boolean(error?.alreadyOwned),
      },
      { status: 400 }
    );
  }
}
