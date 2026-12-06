import { prisma } from "@/lib/prisma";
import { sendDiscordNotification } from "@/lib/discord";
import { getVipStatus } from "@/lib/vip";
import {
  generateLicenseKey,
  generateWatermarkCode,
  getEffectiveProductPrice,
  LicenseTier,
} from "@/lib/license";
import { findBestBundleMatch, getActiveBundles } from "@/lib/bundle-service";
import { computeAutoComboDiscount, getAutoComboConfig } from "@/lib/combo-service";
import { isDemoTesterRole } from "@/lib/demo-tester";
import { SessionUser } from "@/types";

export interface CheckoutItemInput {
  productId: string;
  licenseType?: string;
}

export interface ExecuteCheckoutParams {
  session: SessionUser;
  items: CheckoutItemInput[];
  couponCode?: string;
  paymentMethod?: string;
}

export async function executeOrderCheckout({
  session,
  items,
  couponCode,
  paymentMethod,
}: ExecuteCheckoutParams) {
  const isDemo = isDemoTesterRole(session.role);
  if (!items || items.length === 0) {
    throw new Error("Giỏ hàng đang trống, vui lòng chọn ít nhất 1 sản phẩm.");
  }

  // Deduplicate by productId preserving first tier selected
  const itemMap = new Map<string, LicenseTier>();
  for (const raw of items) {
    if (!raw?.productId) continue;
    const tier: LicenseTier =
      raw.licenseType?.toUpperCase() === "EXTENDED" ? "EXTENDED" : "STANDARD";
    if (!itemMap.has(raw.productId)) {
      itemMap.set(raw.productId, tier);
    }
  }

  const productIds = Array.from(itemMap.keys());
  if (productIds.length === 0) {
    throw new Error("Danh sách sản phẩm không hợp lệ.");
  }

  const products = await prisma.product.findMany({
    where: { id: { in: productIds }, status: "PUBLISHED" },
    include: { files: true },
  });

  if (products.length !== productIds.length) {
    throw new Error("Một hoặc nhiều sản phẩm không tồn tại hoặc đã ngừng bán.");
  }

  // Kiểm tra các sản phẩm user đã sở hữu
  const ownedItems = await prisma.orderItem.findMany({
    where: {
      productId: { in: productIds },
      order: { userId: session.id, status: "COMPLETED" },
    },
    select: { productId: true, product: { select: { title: true } } },
  });

  if (ownedItems.length > 0) {
    const ownedTitles = ownedItems.map((o) => o.product.title).join(", ");
    const err: any = new Error(
      `Bạn đã sở hữu sản phẩm: ${ownedTitles}. Hãy vào Thư viện để tải về hoặc bỏ khỏi giỏ.`
    );
    err.alreadyOwned = true;
    throw err;
  }

  const now = new Date();
  const pricedLines = products.map((product) => {
    const licenseType = itemMap.get(product.id) || "STANDARD";
    const unitPrice = getEffectiveProductPrice(product, licenseType, now);
    return {
      product,
      licenseType,
      unitPrice,
    };
  });

  const subtotal = pricedLines.reduce((sum, l) => sum + l.unitPrice, 0);
  const paidLinesCount = pricedLines.filter((l) => l.unitPrice > 0).length;

  // 1. Giảm giá Combo tự động (so sánh gói Combo niêm yết vs cấu hình giảm tự động theo số món, chọn ưu đãi cao hơn)
  const [autoComboConfig, activeBundles] = await Promise.all([
    getAutoComboConfig(),
    getActiveBundles(),
  ]);
  const tierCombo = computeAutoComboDiscount(paidLinesCount, subtotal, autoComboConfig);

  const priceMap = new Map(pricedLines.map((l) => [l.product.id, l.unitPrice]));
  const matchedBundle = findBestBundleMatch(activeBundles, priceMap);
  const usingBundle = Boolean(
    matchedBundle && matchedBundle.discountAmount > tierCombo.discountAmount
  );
  const comboDiscount = usingBundle
    ? matchedBundle!.discountAmount
    : tierCombo.discountAmount;
  const comboRate = usingBundle
    ? matchedBundle!.discountPercent
    : tierCombo.discountPercent;

  // 2. Kiểm tra mã giảm giá (Coupon) từ DB
  let coupon: any = null;
  let couponDiscount = 0;
  const afterCombo = Math.max(0, subtotal - comboDiscount);

  const recordFailedOrder = async (reason: string, calcDiscount = comboDiscount, calcFinal = afterCombo) => {
    const orderNum = `ORD-${Date.now().toString().slice(-6)}-${Math.floor(1000 + Math.random() * 9000)}`;
    await prisma.order
      .create({
        data: {
          orderNumber: orderNum,
          userId: session.id,
          subtotal,
          discountAmount: calcDiscount,
          totalAmount: calcFinal,
          status: "FAILED",
          paymentMethod: "WALLET",
          couponCode: couponCode ? couponCode.trim().toUpperCase() : null,
          adminNotes: reason,
          items: {
            create: pricedLines.map((l) => ({
              productId: l.product.id,
              price: l.unitPrice,
              licenseType: l.licenseType,
            })),
          },
        },
      })
      .catch(() => null);
  };

  if (couponCode && couponCode.trim()) {
    const cleanCode = couponCode.trim().toUpperCase();
    coupon = await prisma.coupon.findUnique({ where: { code: cleanCode } });

    if (
      !coupon ||
      !coupon.isActive ||
      coupon.expiresAt < now ||
      coupon.usedCount >= coupon.maxUses
    ) {
      const msg = "Mã giảm giá không hợp lệ, đã hết hạn hoặc hết lượt sử dụng.";
      await recordFailedOrder(msg);
      throw new Error(msg);
    }

    if (subtotal < coupon.minOrderValue) {
      const msg = `Đơn hàng tối thiểu phải từ ${coupon.minOrderValue.toLocaleString("vi-VN")}đ để dùng mã ${cleanCode}.`;
      await recordFailedOrder(msg);
      throw new Error(msg);
    }

    if (coupon.discountType === "PERCENTAGE") {
      couponDiscount = Math.round((afterCombo * coupon.discountValue) / 100);
    } else {
      couponDiscount = Math.min(afterCombo, coupon.discountValue);
    }
  }

  // 3. Lấy ví + Hạng VIP của người mua
  const currentWallet = await prisma.wallet.findUnique({
    where: { userId: session.id },
  });
  const vip = getVipStatus(currentWallet?.totalDeposited || 0);
  const afterCoupon = Math.max(0, afterCombo - couponDiscount);
  const vipDiscount =
    vip.discountPercent > 0 && afterCoupon > 0
      ? Math.round((afterCoupon * vip.discountPercent) / 100)
      : 0;

  const totalDiscount = Math.min(subtotal, comboDiscount + couponDiscount + vipDiscount);
  const finalTotal = Math.max(0, subtotal - totalDiscount);

  if (finalTotal > 0 && (!currentWallet || currentWallet.balance < finalTotal)) {
    const msg = `Số dư ví không đủ (Hiện tại: ${(currentWallet?.balance || 0).toLocaleString("vi-VN")}đ, Cần: ${finalTotal.toLocaleString("vi-VN")}đ). Vui lòng nạp thêm tiền vào ví!`;
    await recordFailedOrder(msg, totalDiscount, finalTotal);
    throw new Error(msg);
  }

  // Phân bổ số tiền thực trả về từng OrderItem theo tỷ lệ giá để chia 80/20 Seller chuẩn xác
  const itemFinalPrices = pricedLines.map((line, idx) => {
    if (subtotal === 0 || finalTotal === 0 || line.unitPrice === 0) return 0;
    if (idx === pricedLines.length - 1) {
      return 0; // xử lý phần dư ở dưới
    }
    return Math.round((finalTotal * line.unitPrice) / subtotal);
  });
  if (subtotal > 0 && finalTotal > 0 && pricedLines.length > 0) {
    const paidSumExceptLast = itemFinalPrices
      .slice(0, -1)
      .reduce((a, b) => a + b, 0);
    itemFinalPrices[itemFinalPrices.length - 1] = Math.max(0, finalTotal - paidSumExceptLast);
  }

  // Atomic DB Transaction
  const result = await prisma.$transaction(async (tx) => {
    const buyer = await tx.user.findUnique({
      where: { id: session.id },
      select: { id: true, referredById: true },
    });

    let wallet = await tx.wallet.findUnique({ where: { userId: session.id } });
    if (!wallet) {
      wallet = await tx.wallet.create({
        data: { userId: session.id, balance: 0, totalDeposited: 0, totalSpent: 0 },
      });
    }

    if (finalTotal > 0 && wallet.balance < finalTotal) {
      throw new Error(
        `Số dư ví không đủ (Hiện tại: ${wallet.balance.toLocaleString("vi-VN")}đ, Cần: ${finalTotal.toLocaleString("vi-VN")}đ).`
      );
    }

    const balanceBefore = wallet.balance;
    const balanceAfter = balanceBefore - finalTotal;

    if (finalTotal > 0) {
      await tx.wallet.update({
        where: { id: wallet.id },
        data: {
          balance: balanceAfter,
          totalSpent: wallet.totalSpent + finalTotal,
        },
      });
    }

    const discountNotes: string[] = [];
    if (comboRate > 0) discountNotes.push(`Combo ${paidLinesCount} món (-${comboRate}%)`);
    if (vipDiscount > 0) discountNotes.push(`Ưu đãi ${vip.label} (-${vip.discountPercent}%)`);
    if (coupon) discountNotes.push(`Coupon ${coupon.code}`);

    const orderNumber = `ORD-${Date.now().toString().slice(-6)}-${Math.floor(1000 + Math.random() * 9000)}`;
    const order = await tx.order.create({
      data: {
        orderNumber,
        userId: session.id,
        subtotal,
        discountAmount: totalDiscount,
        totalAmount: finalTotal,
        status: "COMPLETED",
        paymentMethod: isDemo
          ? "DEMO_SANDBOX"
          : finalTotal === 0
            ? "FREE_CLAIM"
            : paymentMethod || "WALLET",
        couponCode: coupon?.code || null,
        adminNotes: isDemo
          ? ["[DEMO TESTER]", ...discountNotes].join(" · ")
          : discountNotes.length > 0
            ? discountNotes.join(" · ")
            : null,
      },
    });

    const createdLicenses: Array<{
      productId: string;
      productTitle: string;
      licenseKey: string;
      watermarkCode: string;
      licenseType: string;
      maxPlaces: number;
    }> = [];

    const feeSetting = await tx.websiteSetting.findUnique({
      where: { key: "SELLER_FEE_PERCENT" },
    });
    const feePercent = Math.max(
      0,
      Math.min(50, parseFloat(feeSetting?.value ?? "20") ?? 20)
    );
    const sharePercent = 100 - feePercent;

    let totalSellerShare = 0;

    for (let i = 0; i < pricedLines.length; i++) {
      const { product, licenseType } = pricedLines[i];
      const linePaidPrice = itemFinalPrices[i];

      const orderItem = await tx.orderItem.create({
        data: {
          orderId: order.id,
          productId: product.id,
          price: linePaidPrice,
          licenseType,
        },
      });

      const licenseKey = generateLicenseKey();
      const watermarkCode = generateWatermarkCode(session.id, orderNumber, product.id);
      const maxPlaces = licenseType === "EXTENDED" ? 5 : 1;

      await tx.productLicense.create({
        data: {
          licenseKey,
          orderId: order.id,
          orderItemId: orderItem.id,
          userId: session.id,
          productId: product.id,
          sellerId: product.sellerId,
          licenseType,
          maxPlaces,
          watermarkCode,
          status: "ACTIVE",
        },
      });

      createdLicenses.push({
        productId: product.id,
        productTitle: product.title,
        licenseKey,
        watermarkCode,
        licenseType,
        maxPlaces,
      });

      if (!isDemo) {
        await tx.product.update({
          where: { id: product.id },
          data: { salesCount: { increment: 1 } },
        });
      }

      // Chia doanh thu 80/20 cho Seller của sản phẩm (không cộng tiền thật khi Demo Tester mua thử)
      if (!isDemo && product.sellerId && product.sellerId !== session.id && linePaidPrice > 0) {
        const sellerNet = Math.max(0, Math.round((linePaidPrice * sharePercent) / 100));
        totalSellerShare += sellerNet;

        let sellerWallet = await tx.wallet.findUnique({ where: { userId: product.sellerId } });
        if (!sellerWallet) {
          sellerWallet = await tx.wallet.create({
            data: { userId: product.sellerId, balance: 0, totalDeposited: 0, totalSpent: 0 },
          });
        }

        const sellerBefore = sellerWallet.balance;
        const sellerAfter = sellerBefore + sellerNet;

        await tx.wallet.update({
          where: { id: sellerWallet.id },
          data: { balance: sellerAfter },
        });

        await tx.walletTransaction.create({
          data: {
            walletId: sellerWallet.id,
            type: "DEPOSIT",
            amount: sellerNet,
            balanceBefore: sellerBefore,
            balanceAfter: sellerAfter,
            referenceId: orderNumber,
            description: `Doanh thu bán "${product.title}" [${licenseType}] (Seller ${sharePercent}%, Phí ${feePercent}%)`,
            status: "COMPLETED",
          },
        });

        await tx.notification.create({
          data: {
            userId: product.sellerId,
            title: "Bạn có đơn bán sản phẩm mới!",
            message: `Khách vừa mua "${product.title}" (${licenseType}). Ví Seller được cộng +${sellerNet.toLocaleString("vi-VN")}đ.`,
            type: "SUCCESS",
            link: "/dashboard/seller",
          },
        });
      }
    }

    if (coupon) {
      await tx.couponUsage.create({
        data: {
          couponId: coupon.id,
          orderId: order.id,
          userId: session.id,
          discountApplied: couponDiscount,
        },
      });
      await tx.coupon.update({
        where: { id: coupon.id },
        data: { usedCount: { increment: 1 } },
      });
    }

    if (finalTotal > 0) {
      const titleList =
        pricedLines.length === 1
          ? pricedLines[0].product.title
          : `${pricedLines.length} tài nguyên Roblox (${pricedLines.map((l) => l.product.title).slice(0, 2).join(", ")}${pricedLines.length > 2 ? "..." : ""})`;

      await tx.walletTransaction.create({
        data: {
          walletId: wallet.id,
          type: "PURCHASE",
          amount: -finalTotal,
          balanceBefore,
          balanceAfter,
          referenceId: orderNumber,
          description: `Mua ${titleList}`,
          status: "COMPLETED",
        },
      });
    }

    // Hoa hồng giới thiệu (Affiliate 5% cho người mời nếu đơn trả phí > 0 và không phải Demo Tester)
    let affiliateEarned = 0;
    if (!isDemo && buyer?.referredById && buyer.referredById !== session.id && finalTotal > 0) {
      const commissionRate = 5;
      affiliateEarned = Math.round((finalTotal * commissionRate) / 100);
      if (affiliateEarned > 0) {
        let refWallet = await tx.wallet.findUnique({ where: { userId: buyer.referredById } });
        if (!refWallet) {
          refWallet = await tx.wallet.create({
            data: { userId: buyer.referredById, balance: 0, totalDeposited: 0, totalSpent: 0 },
          });
        }
        const refBefore = refWallet.balance;
        const refAfter = refBefore + affiliateEarned;

        await tx.wallet.update({
          where: { id: refWallet.id },
          data: { balance: refAfter },
        });

        await tx.walletTransaction.create({
          data: {
            walletId: refWallet.id,
            type: "DEPOSIT",
            amount: affiliateEarned,
            balanceBefore: refBefore,
            balanceAfter: refAfter,
            referenceId: orderNumber,
            description: `Hoa hồng giới thiệu 5% từ đơn ${orderNumber}`,
            status: "COMPLETED",
          },
        });

        await tx.referralCommission.create({
          data: {
            referrerId: buyer.referredById,
            buyerId: session.id,
            orderId: order.id,
            orderNumber,
            orderAmount: finalTotal,
            commissionRate,
            commissionAmount: affiliateEarned,
          },
        });

        await tx.notification.create({
          data: {
            userId: buyer.referredById,
            title: "Nhận hoa hồng giới thiệu +5%!",
            message: `Bạn được cộng +${affiliateEarned.toLocaleString("vi-VN")}đ từ đơn hàng của bạn bè (${orderNumber}).`,
            type: "SUCCESS",
            link: "/dashboard/affiliate",
          },
        });
      }
    }

    await tx.notification.create({
      data: {
        userId: session.id,
        title:
          pricedLines.length > 1
            ? `Mua thành công ${pricedLines.length} tài nguyên! 🛒`
            : "Mua hàng thành công! 🛒",
        message: `Đơn ${orderNumber} đã cấp sẵn License Key & Watermark bản quyền trong Thư viện của bạn.`,
        type: "ORDER",
        link: "/dashboard/library",
      },
    });

    return {
      order,
      balanceAfter,
      totalSellerShare,
      affiliateEarned,
      createdLicenses,
    };
  });

  if (!isDemo) {
    await sendDiscordNotification({
      title:
        pricedLines.length > 1
          ? `🛒 Đơn Giỏ Hàng (${pricedLines.length} Sản Phẩm) Thành Công`
          : "🛒 Đơn Mua Hàng Mới Thành Công",
      level: "SUCCESS",
      fields: [
        { name: "Mã đơn", value: result.order.orderNumber, inline: true },
        { name: "Khách mua", value: session.email, inline: true },
        {
          name: "Sản phẩm",
          value: pricedLines.map((l) => `${l.product.title} (${l.licenseType})`).join("\n"),
          inline: false,
        },
        {
          name: "Thanh toán",
          value: `${finalTotal.toLocaleString("vi-VN")}đ`,
          inline: true,
        },
        ...(comboDiscount > 0
          ? [{ name: `Combo -${comboRate}%`, value: `-${comboDiscount.toLocaleString("vi-VN")}đ`, inline: true }]
          : []),
        ...(result.totalSellerShare > 0
          ? [{ name: "Chia Seller", value: `${result.totalSellerShare.toLocaleString("vi-VN")}đ`, inline: true }]
          : []),
        ...(result.affiliateEarned > 0
          ? [{ name: "Hoa hồng CTV", value: `${result.affiliateEarned.toLocaleString("vi-VN")}đ`, inline: true }]
          : []),
      ],
    });
  }

  return {
    success: true,
    orderNumber: result.order.orderNumber,
    newBalance: result.balanceAfter,
    comboRate,
    comboDiscount,
    vipDiscount,
    couponDiscount,
    finalPrice: finalTotal,
    licenses: result.createdLicenses,
  };
}
