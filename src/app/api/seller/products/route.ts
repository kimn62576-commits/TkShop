import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";
import { deleteProductPermanently } from "@/lib/product-delete";
import { getInstallVideoMap, setInstallVideoUrl } from "@/lib/install-video-service";
import { sendDiscordNotification } from "@/lib/discord";
import { slugify } from "@/lib/utils";
import { SessionUser } from "@/types";

export const dynamic = "force-dynamic";

const ALLOWED_FORMATS = [".rbxm", ".rbxmx", ".rbxl", ".lua", ".luau", ".zip"];

const sellerProductSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Tên sản phẩm tối thiểu 3 ký tự")
    .max(140, "Tên sản phẩm tối đa 140 ký tự"),
  subtitle: z.string().trim().max(200).optional().nullable(),
  categoryId: z.string().min(1, "Vui lòng chọn danh mục"),
  price: z.number().min(0, "Giá bán không hợp lệ").max(500000000),
  extendedPrice: z.number().min(0).max(500000000).optional().nullable(),
  originalPrice: z.number().min(0).max(500000000).optional().nullable(),
  isFree: z.boolean().optional(),
  fileFormat: z.string().optional(),
  robloxVersion: z.string().trim().max(50).optional(),
  demoGameUrl: z.string().trim().max(500).optional().nullable(),
  previewVideoUrl: z.string().trim().max(500).optional().nullable(),
  installVideoUrl: z.string().trim().max(2000).optional().nullable(),
  installationGuide: z.string().trim().max(15000).optional().nullable(),
  thumbnailUrl: z.string().trim().max(1500000).optional(),
  images: z.array(z.string().trim().max(1500000)).max(8).optional(),
  description: z
    .string()
    .trim()
    .min(5, "Vui lòng nhập mô tả ngắn gọn cho sản phẩm")
    .max(20000),
  downloadUrl: z.string().trim().max(1500000).optional().nullable(),
  fileName: z.string().trim().max(120).optional().nullable(),
});

function normalizeImages(data: { thumbnailUrl?: string; images?: string[] }): string[] {
  const list = Array.isArray(data.images)
    ? data.images.map((s) => s.trim()).filter((s) => s.length >= 5)
    : [];
  if (list.length > 0) return list.slice(0, 8);
  if (data.thumbnailUrl && data.thumbnailUrl.trim().length >= 5) {
    return [data.thumbnailUrl.trim()];
  }
  return [];
}

async function requireSellerAccess(
  req: NextRequest
): Promise<{ ok: true; session: SessionUser } | { ok: false; response: NextResponse }> {
  const session = await getSessionFromRequest(req);
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Vui lòng đăng nhập" }, { status: 401 }),
    };
  }
  if (
    session.role !== "SELLER" &&
    session.role !== "ADMIN" &&
    session.role !== "SUPER_ADMIN"
  ) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Tài khoản này chưa được Admin cấp quyền Seller." },
        { status: 403 }
      ),
    };
  }
  return { ok: true, session };
}

export async function GET(req: NextRequest) {
  try {
    const auth = await requireSellerAccess(req);
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const { searchParams } = new URL(req.url);
    const status = (searchParams.get("status") || "ALL").toUpperCase();

    const where: any = { sellerId: session.id };
    if (status !== "ALL") {
      where.status = status;
    }

    const [products, allSellerProducts, soldItems, feeSetting] = await Promise.all([
      prisma.product.findMany({
        where,
        orderBy: { createdAt: "desc" },
        include: {
          category: { select: { id: true, name: true, slug: true } },
          images: { orderBy: { sortOrder: "asc" } },
          files: { orderBy: { createdAt: "desc" }, take: 1 },
        },
      }),
      prisma.product.findMany({
        where: { sellerId: session.id },
        select: { status: true, salesCount: true },
      }),
      prisma.orderItem.findMany({
        where: {
          product: { sellerId: session.id },
          order: { status: "COMPLETED" },
        },
        select: { price: true },
      }),
      prisma.websiteSetting.findUnique({ where: { key: "SELLER_FEE_PERCENT" } }),
    ]);

    const feePercent = Math.max(
      0,
      Math.min(50, parseFloat(feeSetting?.value ?? "20") ?? 20)
    );
    const sharePercent = Math.max(0, 100 - feePercent);
    const grossRevenue = soldItems.reduce((sum, item) => sum + (item.price || 0), 0);
    const netRevenue = Math.round((grossRevenue * sharePercent) / 100);

    const sellerVideoMap = await getInstallVideoMap(products.map((p) => p.id));

    return NextResponse.json({
      seller: {
        id: session.id,
        email: session.email,
        displayName: session.displayName,
        role: session.role,
        walletBalance: session.walletBalance,
      },
      commission: {
        feePercent,
        sharePercent,
      },
      stats: {
        total: allSellerProducts.length,
        pendingReview: allSellerProducts.filter((p) => p.status === "PENDING_REVIEW").length,
        published: allSellerProducts.filter((p) => p.status === "PUBLISHED").length,
        rejected: allSellerProducts.filter((p) => p.status === "REJECTED").length,
        archived: allSellerProducts.filter((p) => p.status === "ARCHIVED").length,
        totalSales: allSellerProducts.reduce((sum, p) => sum + (p.salesCount || 0), 0),
        grossRevenue,
        totalRevenue: netRevenue,
      },
      products: products.map((p) => ({
        ...p,
        installVideoUrl: sellerVideoMap.get(p.id) || null,
      })),
    });
  } catch (error) {
    console.error("Seller products GET error:", error);
    return NextResponse.json(
      { error: "Không thể tải danh sách sản phẩm Seller" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireSellerAccess(req);
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const body = await req.json();
    const parsed = sellerProductSchema.safeParse({
      ...body,
      price: Number(body?.price ?? 0),
      extendedPrice:
        body?.extendedPrice !== undefined && body?.extendedPrice !== null && body?.extendedPrice !== ""
          ? Number(body.extendedPrice)
          : null,
      originalPrice:
        body?.originalPrice !== undefined && body?.originalPrice !== null && body?.originalPrice !== ""
          ? Number(body.originalPrice)
          : null,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues?.[0]?.message || "Thông tin sản phẩm không hợp lệ" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const imageUrls = normalizeImages(data);
    if (imageUrls.length === 0) {
      return NextResponse.json(
        { error: "Vui lòng chọn ít nhất 1 ảnh sản phẩm" },
        { status: 400 }
      );
    }

    const isFree = Boolean(data.isFree) || data.price === 0;
    const finalPrice = isFree ? 0 : Math.round(data.price);
    const finalOriginal =
      !isFree && data.originalPrice && data.originalPrice > finalPrice
        ? Math.round(data.originalPrice)
        : null;
    const discountPercent =
      finalOriginal && finalPrice > 0
        ? Math.round(((finalOriginal - finalPrice) / finalOriginal) * 100)
        : 0;

    const format = ALLOWED_FORMATS.includes(data.fileFormat || "")
      ? (data.fileFormat as string)
      : ".rbxm";

    const categoryExists = await prisma.productCategory.findUnique({
      where: { id: data.categoryId },
      select: { id: true, name: true },
    });
    if (!categoryExists) {
      return NextResponse.json({ error: "Danh mục không hợp lệ" }, { status: 400 });
    }

    let slug = slugify(data.title) || `asset-${Date.now()}`;
    const existingSlug = await prisma.product.findUnique({ where: { slug } });
    if (existingSlug) {
      slug = `${slug}-${Date.now().toString().slice(-5)}`;
    }

    const cleanFileName =
      data.fileName?.trim() ||
      `${slug.replace(/[^a-z0-9-_]/gi, "_")}${format}`;

    const created = await prisma.$transaction(async (tx) => {
      const product = await tx.product.create({
        data: {
          title: data.title,
          slug,
          subtitle: data.subtitle || null,
          description: data.description,
          features: JSON.stringify([
            "Đã kiểm tra cấu trúc bởi Seller",
            `Định dạng ${format} · ${imageUrls.length} ảnh xem trước`,
            "Chờ Admin phê duyệt trước khi hiển thị công khai",
          ]),
          price: finalPrice,
          extendedPrice: !isFree && data.extendedPrice && data.extendedPrice > finalPrice ? Math.round(data.extendedPrice) : null,
          originalPrice: finalOriginal,
          discountPercent,
          isFree,
          demoGameUrl: data.demoGameUrl || null,
          previewVideoUrl: data.previewVideoUrl || null,
          installationGuide: data.installationGuide || null,
          status: "PENDING_REVIEW",
          categoryId: data.categoryId,
          robloxVersion: data.robloxVersion || "Studio v0.640+",
          fileFormat: format,
          creatorName: session.displayName || session.email.split("@")[0],
          creatorAvatar: session.avatarUrl || null,
          sellerId: session.id,
        },
      });

      await tx.productImage.createMany({
        data: imageUrls.map((url, idx) => ({
          productId: product.id,
          imageUrl: url,
          isThumbnail: idx === 0,
          sortOrder: idx,
        })),
      });

      await tx.productFile.create({
        data: {
          productId: product.id,
          fileName: cleanFileName,
          fileSize: data.downloadUrl ? "Asset File" : "Package",
          fileFormat: format,
          storagePath: `/storage/protected/seller/${session.id}/${slug}/${cleanFileName}`,
          externalUrl: data.downloadUrl || null,
          version: "1.0.0",
          isLatest: true,
        },
      });

      await tx.productVersion.create({
        data: {
          productId: product.id,
          versionNumber: "v1.0.0",
          changelog: "Seller gửi duyệt lần đầu",
        },
      });

      const admins = await tx.user.findMany({
        where: { role: { in: ["ADMIN", "SUPER_ADMIN"] }, isBanned: false },
        select: { id: true },
      });
      if (admins.length > 0) {
        await tx.notification.createMany({
          data: admins.map((adm) => ({
            userId: adm.id,
            title: "Có sản phẩm mới chờ kiểm duyệt!",
            message: `Seller ${session.displayName} vừa đăng "${product.title}" (${isFree ? "Miễn phí" : `${finalPrice.toLocaleString("vi-VN")}đ`}).`,
            type: "INFO",
            link: "/admin/products",
          })),
        });
      }

      return product;
    });

    if (data.installVideoUrl !== undefined) {
      await setInstallVideoUrl(created.id, data.installVideoUrl);
    }

    await sendDiscordNotification({
      title: "📦 Seller Đăng Sản Phẩm Chờ Kiểm Duyệt",
      description: `**${created.title}** đang chờ Admin kiểm duyệt lên sàn.`,
      level: "WARNING",
      fields: [
        { name: "Seller", value: `${session.displayName} (${session.email})`, inline: true },
        {
          name: "Giá bán",
          value: isFree ? "Miễn phí" : `${finalPrice.toLocaleString("vi-VN")}đ`,
          inline: true,
        },
        { name: "Danh mục", value: categoryExists.name, inline: true },
        { name: "Số ảnh", value: `${imageUrls.length} ảnh`, inline: true },
      ],
    });

    return NextResponse.json({
      success: true,
      product: created,
      message: "Đã gửi sản phẩm! Vui lòng chờ Admin kiểm duyệt để lên sàn.",
    });
  } catch (error: any) {
    console.error("Seller create product error:", error);
    return NextResponse.json(
      { error: error.message || "Lỗi đăng bán sản phẩm" },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const auth = await requireSellerAccess(req);
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const body = await req.json();
    const productId = typeof body?.id === "string" ? body.id : "";
    if (!productId) {
      return NextResponse.json({ error: "Thiếu ID sản phẩm" }, { status: 400 });
    }

    const existing = await prisma.product.findUnique({
      where: { id: productId },
      include: { images: true, files: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Không tìm thấy sản phẩm" }, { status: 404 });
    }

    if (
      existing.sellerId !== session.id &&
      session.role !== "ADMIN" &&
      session.role !== "SUPER_ADMIN"
    ) {
      return NextResponse.json(
        { error: "Bạn không có quyền chỉnh sửa sản phẩm của Seller khác." },
        { status: 403 }
      );
    }

    const parsed = sellerProductSchema.safeParse({
      ...body,
      price: Number(body?.price ?? existing.price),
      extendedPrice:
        body?.extendedPrice !== undefined && body?.extendedPrice !== null && body?.extendedPrice !== ""
          ? Number(body.extendedPrice)
          : null,
      originalPrice:
        body?.originalPrice !== undefined && body?.originalPrice !== null && body?.originalPrice !== ""
          ? Number(body.originalPrice)
          : null,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues?.[0]?.message || "Thông tin cập nhật không hợp lệ" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const imageUrls = normalizeImages(data);
    if (imageUrls.length === 0) {
      return NextResponse.json(
        { error: "Vui lòng giữ ít nhất 1 ảnh sản phẩm" },
        { status: 400 }
      );
    }

    const isFree = Boolean(data.isFree) || data.price === 0;
    const finalPrice = isFree ? 0 : Math.round(data.price);
    const finalOriginal =
      !isFree && data.originalPrice && data.originalPrice > finalPrice
        ? Math.round(data.originalPrice)
        : null;
    const discountPercent =
      finalOriginal && finalPrice > 0
        ? Math.round(((finalOriginal - finalPrice) / finalOriginal) * 100)
        : 0;
    const format = ALLOWED_FORMATS.includes(data.fileFormat || "")
      ? (data.fileFormat as string)
      : existing.fileFormat;

    const updated = await prisma.$transaction(async (tx) => {
      const p = await tx.product.update({
        where: { id: productId },
        data: {
          title: data.title,
          subtitle: data.subtitle || null,
          description: data.description,
          categoryId: data.categoryId,
          price: finalPrice,
          extendedPrice: !isFree && data.extendedPrice && data.extendedPrice > finalPrice ? Math.round(data.extendedPrice) : null,
          originalPrice: finalOriginal,
          discountPercent,
          isFree,
          demoGameUrl: data.demoGameUrl !== undefined ? data.demoGameUrl || null : existing.demoGameUrl,
          previewVideoUrl: data.previewVideoUrl !== undefined ? data.previewVideoUrl || null : existing.previewVideoUrl,
          installationGuide: data.installationGuide !== undefined ? data.installationGuide || null : existing.installationGuide,
          fileFormat: format,
          robloxVersion: data.robloxVersion || existing.robloxVersion,
          status: "PENDING_REVIEW",
          reviewNote: null,
          reviewedAt: null,
          reviewedBy: null,
        },
      });

      await tx.productImage.deleteMany({ where: { productId: existing.id } });
      await tx.productImage.createMany({
        data: imageUrls.map((url, idx) => ({
          productId: existing.id,
          imageUrl: url,
          isThumbnail: idx === 0,
          sortOrder: idx,
        })),
      });

      if (data.downloadUrl !== undefined) {
        const latestFile = existing.files[0];
        if (latestFile) {
          await tx.productFile.update({
            where: { id: latestFile.id },
            data: {
              fileFormat: format,
              ...(data.fileName ? { fileName: data.fileName } : {}),
              ...(data.downloadUrl ? { externalUrl: data.downloadUrl } : {}),
            },
          });
        }
      }

      return p;
    });

    if (data.installVideoUrl !== undefined) {
      await setInstallVideoUrl(updated.id, data.installVideoUrl);
    }

    await sendDiscordNotification({
      title: "✏️ Seller Gửi Duyệt Lại Sản Phẩm",
      description: `**${updated.title}** vừa được cập nhật (${imageUrls.length} ảnh) và chờ duyệt lại.`,
      level: "INFO",
      fields: [{ name: "Seller", value: session.email, inline: true }],
    });

    return NextResponse.json({
      success: true,
      product: updated,
      message: "Đã cập nhật và gửi lại Admin kiểm duyệt!",
    });
  } catch (error: any) {
    console.error("Seller update product error:", error);
    return NextResponse.json(
      { error: error.message || "Không thể cập nhật sản phẩm" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = await requireSellerAccess(req);
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const { id } = await req.json();
    if (!id) {
      return NextResponse.json({ error: "Thiếu ID sản phẩm" }, { status: 400 });
    }

    const existing = await prisma.product.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Không tìm thấy sản phẩm" }, { status: 404 });
    }

    if (
      existing.sellerId !== session.id &&
      session.role !== "ADMIN" &&
      session.role !== "SUPER_ADMIN"
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const deleted = await deleteProductPermanently(id);
    if (!deleted) {
      return NextResponse.json({ error: "Không tìm thấy sản phẩm" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      message: `Đã xóa vĩnh viễn sản phẩm "${deleted.title}".`,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Không thể xóa sản phẩm" },
      { status: 500 }
    );
  }
}
