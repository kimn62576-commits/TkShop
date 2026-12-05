import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";
import { getEffectiveProductPrice } from "@/lib/license";
import { getVipStatus } from "@/lib/vip";
import { executeOrderCheckout } from "@/lib/checkout";
import { generateVietQRUrl, getBankBin } from "@/lib/payment/vietqr";
import {
  generateDepositCode,
  getLiveSepayConfig,
  syncDepositWithSepay,
} from "@/lib/payment/sepay";
import { parseDirectOrderMeta } from "@/lib/payment/adapter";

export const dynamic = "force-dynamic";

const qrCheckoutSchema = z.object({
  productId: z.string().min(1),
  licenseType: z.enum(["STANDARD", "EXTENDED"]).optional().default("STANDARD"),
  couponCode: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json(
        { error: "Vui lòng đăng nhập để tạo mã QR thanh toán." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const parsed = qrCheckoutSchema.safeParse({
      productId: body?.productId,
      licenseType:
        typeof body?.licenseType === "string" && body.licenseType.toUpperCase() === "EXTENDED"
          ? "EXTENDED"
          : "STANDARD",
      couponCode: body?.couponCode,
    });

    if (!parsed.success) {
      return NextResponse.json({ error: "Dữ liệu mua hàng không hợp lệ." }, { status: 400 });
    }

    const { productId, licenseType, couponCode } = parsed.data;
    const product = await prisma.product.findUnique({
      where: { id: productId },
    });

    if (!product || product.status !== "PUBLISHED") {
      return NextResponse.json(
        { error: "Sản phẩm không tồn tại hoặc đã ngừng bán." },
        { status: 404 }
      );
    }

    const owned = await prisma.orderItem.findFirst({
      where: {
        productId,
        order: { userId: session.id, status: "COMPLETED" },
      },
    });
    if (owned) {
      return NextResponse.json(
        { error: "Bạn đã sở hữu sản phẩm này rồi. Vui lòng vào Thư viện để tải về." },
        { status: 400 }
      );
    }

    const now = new Date();
    const subtotal = getEffectiveProductPrice(product, licenseType, now);
    let couponDiscount = 0;
    let cleanCoupon: string | null = null;

    if (couponCode && couponCode.trim()) {
      cleanCoupon = couponCode.trim().toUpperCase();
      const coupon = await prisma.coupon.findUnique({ where: { code: cleanCoupon } });
      if (
        !coupon ||
        !coupon.isActive ||
        coupon.expiresAt < now ||
        coupon.usedCount >= coupon.maxUses ||
        subtotal < coupon.minOrderValue
      ) {
        return NextResponse.json(
          { error: "Mã giảm giá không hợp lệ hoặc không đủ điều kiện." },
          { status: 400 }
        );
      }
      couponDiscount =
        coupon.discountType === "PERCENTAGE"
          ? Math.round((subtotal * coupon.discountValue) / 100)
          : Math.min(subtotal, coupon.discountValue);
    }

    const wallet = await prisma.wallet.findUnique({ where: { userId: session.id } });
    const vip = getVipStatus(wallet?.totalDeposited || 0);
    const afterCoupon = Math.max(0, subtotal - couponDiscount);
    const vipDiscount =
      vip.discountPercent > 0 && afterCoupon > 0
        ? Math.round((afterCoupon * vip.discountPercent) / 100)
        : 0;
    const finalTotal = Math.max(0, afterCoupon - vipDiscount);

    // Nếu giá về 0đ (miễn phí / giảm 100%) -> mở khóa ngay không cần QR
    if (finalTotal === 0) {
      const result = await executeOrderCheckout({
        session,
        items: [{ productId, licenseType }],
        couponCode: cleanCoupon || undefined,
        paymentMethod: "FREE_CLAIM",
      });
      return NextResponse.json({
        success: true,
        freePurchase: true,
        orderNumber: result.orderNumber,
        licenses: result.licenses,
      });
    }

    if (finalTotal < 2000) {
      return NextResponse.json(
        {
          error:
            "Chuyển khoản ngân hàng VietQR yêu cầu tối thiểu 2.000đ. Vui lòng dùng Số Dư Ví cho sản phẩm này.",
        },
        { status: 400 }
      );
    }

    const sepayCfg = await getLiveSepayConfig();
    const bankName = sepayCfg.bankName;
    const bankBin = sepayCfg.bankBin || getBankBin(bankName);
    const bankAccount = sepayCfg.bankAccount;
    const bankAccountName = sepayCfg.bankAccountName;

    const transactionCode = generateDepositCode();
    const transferContent = transactionCode;
    const qrUrl = generateVietQRUrl({
      bankBin,
      accountNumber: bankAccount,
      accountName: bankAccountName,
      amount: finalTotal,
      transferContent,
    });

    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
    const deposit = await prisma.deposit.create({
      data: {
        userId: session.id,
        transactionCode,
        amount: finalTotal,
        provider: "VIETQR_DIRECT",
        qrUrl,
        status: "PENDING",
        bankName,
        bankAccountNumber: bankAccount,
        transferContent,
        expiresAt,
        adminNotes: JSON.stringify({
          kind: "DIRECT_ORDER",
          productId: product.id,
          licenseType,
          couponCode: cleanCoupon,
          expectedAmount: finalTotal,
        }),
      },
    });

    return NextResponse.json({
      success: true,
      qr: {
        transactionCode: deposit.transactionCode,
        amount: deposit.amount,
        qrUrl: deposit.qrUrl,
        bankName: deposit.bankName,
        bankAccountNumber: deposit.bankAccountNumber,
        bankAccountName,
        transferContent: deposit.transferContent,
        expiresAt: deposit.expiresAt,
      },
    });
  } catch (error: any) {
    console.error("Direct QR checkout error:", error);
    return NextResponse.json(
      { error: error.message || "Không thể tạo mã QR thanh toán" },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const code = (searchParams.get("code") || "").trim().toUpperCase();
    if (!code) {
      return NextResponse.json({ error: "Thiếu mã giao dịch" }, { status: 400 });
    }

    await prisma.deposit.updateMany({
      where: {
        transactionCode: code,
        userId: session.id,
        status: "PENDING",
        expiresAt: { lt: new Date() },
      },
      data: {
        status: "EXPIRED",
      },
    });

    let deposit = await prisma.deposit.findFirst({
      where: { transactionCode: code, userId: session.id },
    });

    if (!deposit) {
      return NextResponse.json({ error: "Không tìm thấy mã QR giao dịch" }, { status: 404 });
    }

    if (deposit.status === "PENDING") {
      try {
        await syncDepositWithSepay(deposit);
        const refreshed = await prisma.deposit.findUnique({ where: { id: deposit.id } });
        if (refreshed) deposit = refreshed;
      } catch (err) {
        console.warn("[QR Checkout Poll] SePay sync warning:", err);
      }
    }

    const meta = parseDirectOrderMeta(deposit.adminNotes);
    let orderNumber: string | null = meta?.orderNumber || null;
    let license: { licenseKey: string; watermarkCode: string } | null = null;

    if (deposit.status === "COMPLETED" && meta?.productId) {
      const ownedLicense = await prisma.productLicense.findFirst({
        where: { userId: session.id, productId: meta.productId },
        orderBy: { createdAt: "desc" },
        include: { order: { select: { orderNumber: true } } },
      });

      if (ownedLicense) {
        orderNumber = orderNumber || ownedLicense.order?.orderNumber || null;
        license = {
          licenseKey: ownedLicense.licenseKey,
          watermarkCode: ownedLicense.watermarkCode,
        };
      }
    }

    return NextResponse.json({
      success: true,
      status: deposit.status,
      completed: Boolean(deposit.status === "COMPLETED" && (orderNumber || license)),
      orderNumber,
      license,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Lỗi kiểm tra thanh toán QR" },
      { status: 500 }
    );
  }
}
