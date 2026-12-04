import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  try {
    const { code, subtotal } = await req.json();
    const cleanCode = typeof code === "string" ? code.trim().toUpperCase() : "";
    const orderSubtotal = Math.max(0, Number(subtotal) || 0);

    if (!cleanCode) {
      return NextResponse.json({ error: "Vui lòng nhập mã giảm giá" }, { status: 400 });
    }

    const coupon = await prisma.coupon.findUnique({ where: { code: cleanCode } });
    const now = new Date();

    if (!coupon || !coupon.isActive || coupon.expiresAt < now || coupon.usedCount >= coupon.maxUses) {
      return NextResponse.json(
        { error: "Mã giảm giá không tồn tại, đã hết hạn hoặc đã hết lượt sử dụng." },
        { status: 400 }
      );
    }

    if (orderSubtotal < coupon.minOrderValue) {
      return NextResponse.json(
        {
          error: `Đơn hàng cần tối thiểu ${coupon.minOrderValue.toLocaleString("vi-VN")}đ để dùng mã ${cleanCode}.`,
        },
        { status: 400 }
      );
    }

    const discountAmount =
      coupon.discountType === "PERCENTAGE"
        ? Math.round((orderSubtotal * coupon.discountValue) / 100)
        : Math.min(orderSubtotal, Math.round(coupon.discountValue));

    return NextResponse.json({
      valid: true,
      code: coupon.code,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      discountAmount,
    });
  } catch (error) {
    console.error("Validate coupon error:", error);
    return NextResponse.json({ error: "Không thể kiểm tra mã giảm giá" }, { status: 500 });
  }
}
