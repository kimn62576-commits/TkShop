import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminSession } from "@/lib/admin-security";
import { recordAdminLog } from "@/lib/admin-logger";

export async function GET(req: NextRequest) {
  const auth = await requireAdminSession(req);
  if (!auth.ok) return auth.response;

  const coupons = await prisma.coupon.findMany({
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ coupons });
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdminSession(req);
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const { code, discountType, discountValue, minOrderValue, maxUses, expiresAt } = await req.json();

    if (!code || !discountValue || !expiresAt) {
      return NextResponse.json({ error: "Vui lòng nhập mã, giá trị giảm và ngày hết hạn." }, { status: 400 });
    }

    const cleanCode = code.toUpperCase().trim();

    const coupon = await prisma.coupon.create({
      data: {
        code: cleanCode,
        discountType: discountType || "PERCENTAGE",
        discountValue: Number(discountValue),
        minOrderValue: Number(minOrderValue || 0),
        maxUses: Number(maxUses || 100),
        expiresAt: new Date(expiresAt),
        isActive: true,
      },
    });

    await recordAdminLog({
      adminId: session.id,
      action: "CREATE_COUPON",
      targetType: "COUPON",
      targetId: coupon.id,
      details: { code: coupon.code, discountValue: coupon.discountValue },
      ipAddress: req.headers.get("x-forwarded-for"),
    });

    return NextResponse.json({ success: true, coupon });
  } catch (error: any) {
    console.error("Create coupon error:", error);
    return NextResponse.json({ error: error.message || "Failed to create coupon" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = await requireAdminSession(req);
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const { id } = await req.json();
    if (!id) {
      return NextResponse.json({ error: "Thiếu ID mã giảm giá" }, { status: 400 });
    }

    const coupon = await prisma.coupon.findUnique({
      where: { id },
      select: { id: true, code: true },
    });

    if (!coupon) {
      return NextResponse.json({ error: "Không tìm thấy mã giảm giá" }, { status: 404 });
    }

    await prisma.$transaction(async (tx) => {
      await tx.couponUsage.deleteMany({ where: { couponId: id } });
      await tx.coupon.delete({ where: { id } });
    });

    await recordAdminLog({
      adminId: session.id,
      action: "DELETE_COUPON",
      targetType: "COUPON",
      targetId: id,
      details: { code: coupon.code },
      ipAddress: req.headers.get("x-forwarded-for"),
    });

    return NextResponse.json({
      success: true,
      message: `Đã xóa mã giảm giá "${coupon.code}".`,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to delete coupon" }, { status: 500 });
  }
}
