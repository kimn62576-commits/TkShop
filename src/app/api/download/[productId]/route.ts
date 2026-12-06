import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";
import {
  checkUserOwnership,
  getOrCreateProtectedAssetFile,
  verifyDownloadToken,
} from "@/lib/storage/delivery";
import {
  applyAntiLeakWatermark,
  generateLicenseKey,
  generateWatermarkCode,
} from "@/lib/license";
import { DEMO_DOWNLOAD_BLOCKED_MSG, isDemoTesterRole } from "@/lib/demo-tester";

export async function GET(req: NextRequest, { params }: { params: { productId: string } }) {
  try {
    const { productId } = params;
    const { searchParams } = new URL(req.url);
    const token = searchParams.get("token");

    let userId: string | null = null;

    if (token) {
      const decoded = verifyDownloadToken(token);
      if (!decoded || decoded.productId !== productId) {
        return NextResponse.json(
          { error: "Download token không hợp lệ hoặc đã hết hạn (10 phút)." },
          { status: 403 }
        );
      }
      userId = decoded.userId;
    } else {
      const session = await getSessionFromRequest(req);
      if (!session) {
        return NextResponse.json(
          { error: "Vui lòng đăng nhập để tải tài nguyên." },
          { status: 401 }
        );
      }
      userId = session.id;
    }

    const buyer = await prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, role: true },
    });

    if (!buyer) {
      return NextResponse.json({ error: "Tài khoản không tồn tại." }, { status: 403 });
    }

    if (isDemoTesterRole(buyer.role)) {
      return NextResponse.json(
        { error: DEMO_DOWNLOAD_BLOCKED_MSG, demoBlocked: true },
        { status: 403 }
      );
    }

    const isOwner = await checkUserOwnership(userId, productId);
    if (!isOwner) {
      return NextResponse.json(
        { error: "Bạn chưa mua sản phẩm này hoặc chưa có quyền tải về." },
        { status: 403 }
      );
    }

    const [product, existingLicense, completedOrderItem] = await Promise.all([
      prisma.product.findUnique({
        where: { id: productId },
        include: {
          files: { orderBy: { createdAt: "desc" }, take: 1 },
        },
      }),
      prisma.productLicense.findFirst({
        where: { userId, productId },
        orderBy: { createdAt: "desc" },
        include: { order: { select: { orderNumber: true } } },
      }),
      prisma.orderItem.findFirst({
        where: {
          productId,
          order: { userId, status: "COMPLETED" },
        },
        include: { order: { select: { id: true, orderNumber: true } } },
        orderBy: { order: { createdAt: "desc" } },
      }),
    ]);

    if (!product || product.files.length === 0) {
      return NextResponse.json(
        { error: "Không tìm thấy file tải về của sản phẩm này." },
        { status: 404 }
      );
    }

    if (existingLicense && existingLicense.status !== "ACTIVE") {
      return NextResponse.json(
        {
          error: `License bản quyền của bạn đang ở trạng thái ${existingLicense.status}${existingLicense.revokeReason ? ` (${existingLicense.revokeReason})` : ""}.`,
        },
        { status: 403 }
      );
    }

    // Tự động cấp License nếu đây là đơn hàng cũ trước khi có hệ thống DRM
    let activeLicense = existingLicense;
    if (!activeLicense && completedOrderItem) {
      const wm = generateWatermarkCode(userId, completedOrderItem.order.orderNumber, product.id);
      const lk = generateLicenseKey();
      activeLicense = await prisma.productLicense.create({
        data: {
          licenseKey: lk,
          orderId: completedOrderItem.order.id,
          orderItemId: completedOrderItem.id,
          userId,
          productId: product.id,
          sellerId: product.sellerId,
          licenseType: completedOrderItem.licenseType || "STANDARD",
          maxPlaces: completedOrderItem.licenseType === "EXTENDED" ? 5 : 1,
          watermarkCode: wm,
          status: "ACTIVE",
        },
        include: { order: { select: { orderNumber: true } } },
      });
    }

    const watermarkCode =
      activeLicense?.watermarkCode ||
      generateWatermarkCode(userId, completedOrderItem?.order.orderNumber || "FREE", product.id);
    const licenseKey = activeLicense?.licenseKey || "FREE-ASSET-OPEN";
    const orderNumber =
      activeLicense?.order?.orderNumber || completedOrderItem?.order.orderNumber || "FREE";
    const buyerEmailHint = buyer?.email
      ? `${buyer.email.slice(0, 3)}***@${buyer.email.split("@")[1] || "tkshop"}`
      : userId;

    const file = product.files[0];
    const ipAddress = req.headers.get("x-forwarded-for") || "127.0.0.1";
    const userAgent = req.headers.get("user-agent") || "Unknown";

    await prisma.downloadLog.create({
      data: {
        userId,
        productId,
        fileName: file.fileName,
        watermarkCode,
        licenseKey,
        ipAddress,
        userAgent,
      },
    });

    const watermarkMeta = {
      watermarkCode,
      licenseKey,
      buyerEmailHint,
      orderNumber,
      productTitle: product.title,
    };

    const buildFileResponse = (rawBuffer: Buffer) => {
      const protectedBuf = applyAntiLeakWatermark(
        rawBuffer,
        file.fileName,
        file.fileFormat,
        watermarkMeta
      );
      return new NextResponse(new Uint8Array(protectedBuf), {
        status: 200,
        headers: {
          "Content-Disposition": `attachment; filename="${encodeURIComponent(file.fileName)}"`,
          "Content-Type": "application/octet-stream",
          "Content-Length": protectedBuf.length.toString(),
          "Cache-Control": "no-store, no-cache, must-revalidate",
          "X-TKSHOP-Watermark": watermarkCode,
          "X-TKSHOP-License": licenseKey,
        },
      });
    };

    // Hỗ trợ file base64 hoặc link tải ngoài
    if (file.externalUrl) {
      if (file.externalUrl.startsWith("data:")) {
        const commaIdx = file.externalUrl.indexOf(",");
        if (commaIdx !== -1) {
          const decodedBuf = Buffer.from(file.externalUrl.slice(commaIdx + 1), "base64");
          return buildFileResponse(decodedBuf);
        }
      } else if (/^https?:\/\//i.test(file.externalUrl)) {
        return NextResponse.redirect(file.externalUrl);
      }
    }

    const { buffer } = getOrCreateProtectedAssetFile(
      file.storagePath,
      file.fileName,
      product.title,
      file.fileFormat,
      {
        licenseKey,
        watermarkCode,
        productId: product.id,
      }
    );

    return buildFileResponse(buffer);
  } catch (error) {
    console.error("Secure download delivery error:", error);
    return NextResponse.json(
      { error: "Lỗi tải file. Vui lòng liên hệ bộ phận hỗ trợ." },
      { status: 500 }
    );
  }
}
