import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdminSession } from "@/lib/admin-security";
import { recordAdminLog } from "@/lib/admin-logger";
import { deleteProductPermanently } from "@/lib/product-delete";
import { getInstallVideoMap, setInstallVideoUrl } from "@/lib/install-video-service";
import { sendDiscordNotification } from "@/lib/discord";
import { slugify } from "@/lib/utils";

export const dynamic = "force-dynamic";

async function resolveProductOwner(
  sellerIdInput: unknown,
  creatorNameInput: unknown,
  fallbackCreatorName: string
): Promise<
  | { ok: true; sellerId: string | null; creatorName: string }
  | { ok: false; status: number; error: string }
> {
  const customCreator =
    typeof creatorNameInput === "string" && creatorNameInput.trim()
      ? creatorNameInput.trim()
      : null;

  const rawSellerId = typeof sellerIdInput === "string" ? sellerIdInput.trim() : "";
  if (!rawSellerId || rawSellerId === "ADMIN_SHOP") {
    return {
      ok: true,
      sellerId: null,
      creatorName: customCreator || fallbackCreatorName,
    };
  }

  const owner = await prisma.user.findUnique({
    where: { id: rawSellerId },
    select: {
      id: true,
      email: true,
      role: true,
      isBanned: true,
      profile: { select: { displayName: true } },
    },
  });

  if (!owner) {
    return { ok: false, status: 404, error: "Không tìm thấy tài khoản chủ sở hữu được chọn." };
  }
  if (owner.isBanned) {
    return { ok: false, status: 400, error: "Không thể gán sản phẩm cho tài khoản đang bị khóa." };
  }
  if (owner.role === "DEMO_TESTER") {
    return { ok: false, status: 400, error: "Không thể gán sản phẩm thật cho tài khoản Demo Tester." };
  }

  return {
    ok: true,
    sellerId: owner.id,
    creatorName: customCreator || owner.profile?.displayName || owner.email.split("@")[0],
  };
}

export async function GET(req: NextRequest) {
  const auth = await requireAdminSession(req);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim();
  const status = (searchParams.get("status") || "ALL").toUpperCase();
  const ownerFilter = (searchParams.get("sellerId") || "ALL").trim();
  const page = parseInt(searchParams.get("page") || "1");
  const limit = parseInt(searchParams.get("limit") || "50");

  const where: any = {};
  if (q) {
    where.OR = [
      { title: { contains: q, mode: "insensitive" } },
      { slug: { contains: q, mode: "insensitive" } },
      { creatorName: { contains: q, mode: "insensitive" } },
      { seller: { email: { contains: q, mode: "insensitive" } } },
      { seller: { profile: { displayName: { contains: q, mode: "insensitive" } } } },
    ];
  }
  if (status && status !== "ALL") {
    where.status = status;
  }
  if (ownerFilter === "ADMIN_SHOP") {
    where.sellerId = null;
  } else if (ownerFilter && ownerFilter !== "ALL") {
    where.sellerId = ownerFilter;
  }

  const [total, pendingCount, products, rawOwners] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.count({ where: { status: "PENDING_REVIEW" } }),
    prisma.product.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { createdAt: "desc" },
      include: {
        category: true,
        images: { orderBy: { sortOrder: "asc" } },
        files: { orderBy: [{ isLatest: "desc" }, { createdAt: "desc" }] },
        versions: true,
        seller: {
          select: {
            id: true,
            email: true,
            role: true,
            profile: { select: { displayName: true } },
          },
        },
      },
    }),
    prisma.user.findMany({
      where: {
        isBanned: false,
        role: { not: "DEMO_TESTER" },
        email: { not: { endsWith: "@robloxmarket.dev" } },
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        email: true,
        role: true,
        profile: { select: { displayName: true } },
      },
    }),
  ]);

  const rolePriority: Record<string, number> = {
    SELLER: 0,
    SUPER_ADMIN: 1,
    ADMIN: 2,
    USER: 3,
  };
  const owners = rawOwners
    .map((u) => ({
      id: u.id,
      email: u.email,
      role: u.role,
      displayName: u.profile?.displayName || u.email.split("@")[0],
    }))
    .sort((a, b) => {
      const pa = rolePriority[a.role] ?? 9;
      const pb = rolePriority[b.role] ?? 9;
      if (pa !== pb) return pa - pb;
      return a.displayName.localeCompare(b.displayName, "vi");
    });

  const videoMap = await getInstallVideoMap(products.map((p) => p.id));

  return NextResponse.json({
    products: products.map((p) => ({
      ...p,
      installVideoUrl: videoMap.get(p.id) || null,
    })),
    owners,
    pendingCount,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdminSession(req);
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const body = await req.json();
    const {
      title,
      subtitle,
      description,
      features,
      installationGuide,
      price,
      extendedPrice,
      originalPrice,
      flashSalePrice,
      flashSaleEndsAt,
      demoGameUrl,
      previewVideoUrl,
      isFree,
      isFeatured,
      isTrending,
      isBestSeller,
      categoryId,
      robloxVersion,
      fileFormat,
      creatorName,
      sellerId,
      thumbnailUrl,
      fileName,
      fileSize,
      downloadUrl,
      externalUrl,
      initialVersion,
      changelog,
    } = body;

    if (!title || !description || !categoryId) {
      return NextResponse.json({ error: "Vui lòng điền đầy đủ tiêu đề, mô tả và danh mục." }, { status: 400 });
    }

    const ownerResolution = await resolveProductOwner(
      sellerId,
      creatorName,
      session.displayName || "Roblox Assets Studio"
    );
    if (!ownerResolution.ok) {
      return NextResponse.json({ error: ownerResolution.error }, { status: ownerResolution.status });
    }

    let slug = slugify(title);
    const existingSlug = await prisma.product.findUnique({ where: { slug } });
    if (existingSlug) {
      slug = `${slug}-${Date.now().toString().slice(-4)}`;
    }

    const product = await prisma.$transaction(async (tx) => {
      const p = await tx.product.create({
        data: {
          title,
          slug,
          subtitle: subtitle || null,
          description,
          features: Array.isArray(features) ? JSON.stringify(features) : features || "[]",
          installationGuide: installationGuide || null,
          price: isFree ? 0 : Number(price || 0),
          extendedPrice:
            !isFree && extendedPrice !== undefined && extendedPrice !== null && extendedPrice !== ""
              ? Number(extendedPrice)
              : null,
          originalPrice: originalPrice ? Number(originalPrice) : null,
          flashSalePrice:
            !isFree && flashSalePrice !== undefined && flashSalePrice !== null && flashSalePrice !== ""
              ? Number(flashSalePrice)
              : null,
          flashSaleEndsAt: flashSaleEndsAt ? new Date(flashSaleEndsAt) : null,
          demoGameUrl: demoGameUrl || null,
          previewVideoUrl: previewVideoUrl || null,
          discountPercent: originalPrice && price ? Math.round(((originalPrice - price) / originalPrice) * 100) : 0,
          isFree: !!isFree,
          isFeatured: !!isFeatured,
          isTrending: !!isTrending,
          isBestSeller: !!isBestSeller,
          status: "PUBLISHED",
          categoryId,
          robloxVersion: robloxVersion || "Studio v0.640+",
          fileFormat: fileFormat || ".rbxm",
          sellerId: ownerResolution.sellerId,
          creatorName: ownerResolution.creatorName,
        },
      });

      // Add Gallery Images (tối đa 8 ảnh)
      const createImages = Array.isArray(body.images)
        ? body.images.map((s: any) => String(s).trim()).filter((s: string) => s.length >= 5)
        : [];
      const finalImages =
        createImages.length > 0 ? createImages.slice(0, 8) : thumbnailUrl ? [thumbnailUrl] : [];
      if (finalImages.length > 0) {
        await tx.productImage.createMany({
          data: finalImages.map((url: string, idx: number) => ({
            productId: p.id,
            imageUrl: url,
            isThumbnail: idx === 0,
            sortOrder: idx,
          })),
        });
      }

      // Add File
      const safeFileName = (fileName && String(fileName).trim()) || `${slug}${fileFormat || ".rbxm"}`;
      const rawExternalUrl =
        typeof downloadUrl === "string"
          ? downloadUrl.trim()
          : typeof externalUrl === "string"
            ? externalUrl.trim()
            : "";
      await tx.productFile.create({
        data: {
          productId: p.id,
          fileName: safeFileName,
          fileSize: (fileSize && String(fileSize).trim()) || "5.0 MB",
          fileFormat: fileFormat || ".rbxm",
          storagePath: `/storage/protected/products/${p.slug}/${safeFileName}`,
          externalUrl: rawExternalUrl || null,
          version: initialVersion || "1.0.0",
          isLatest: true,
        },
      });

      // Add Version
      await tx.productVersion.create({
        data: {
          productId: p.id,
          versionNumber: initialVersion || "v1.0.0",
          changelog: changelog || "Initial production release",
        },
      });

      return p;
    });

    // Lưu video hướng dẫn cài đặt (nếu có)
    const savedVideoUrl = await setInstallVideoUrl(product.id, body?.installVideoUrl);

    // Record Admin Log
    await recordAdminLog({
      adminId: session.id,
      action: "CREATE_PRODUCT",
      targetType: "PRODUCT",
      targetId: product.id,
      details: { title: product.title, price: product.price, slug: product.slug },
      ipAddress: req.headers.get("x-forwarded-for"),
    });

    try {
      revalidatePath("/");
      revalidatePath("/marketplace");
      revalidatePath(`/product/${product.slug}`);
      if (ownerResolution.sellerId) revalidatePath(`/seller/${ownerResolution.sellerId}`);
    } catch {}

    return NextResponse.json({
      success: true,
      product: { ...product, installVideoUrl: savedVideoUrl },
    });
  } catch (error: any) {
    console.error("Create product error:", error);
    return NextResponse.json({ error: error.message || "Failed to create product" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const auth = await requireAdminSession(req);
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const body = await req.json();
    const {
      id,
      action,
      reviewNote,
      title,
      subtitle,
      description,
      price,
      extendedPrice,
      originalPrice,
      flashSalePrice,
      flashSaleEndsAt,
      demoGameUrl,
      previewVideoUrl,
      installationGuide,
      fileFormat,
      robloxVersion,
      fileName,
      fileSize,
      downloadUrl,
      externalUrl,
      isFree,
      isFeatured,
      isTrending,
      isBestSeller,
      status,
      categoryId,
      sellerId,
      creatorName,
      thumbnailUrl,
    } = body;

    if (!id) {
      return NextResponse.json({ error: "Product ID is required" }, { status: 400 });
    }

    const existingProduct = await prisma.product.findUnique({
      where: { id },
      select: { id: true, title: true, slug: true, sellerId: true, creatorName: true },
    });
    if (!existingProduct) {
      return NextResponse.json({ error: "Không tìm thấy sản phẩm" }, { status: 404 });
    }

    if (action === "APPROVE" || action === "REJECT") {
      const target = await prisma.product.findUnique({
        where: { id },
        select: { id: true, title: true, sellerId: true },
      });
      if (!target) {
        return NextResponse.json({ error: "Không tìm thấy sản phẩm" }, { status: 404 });
      }

      const nextStatus = action === "APPROVE" ? "PUBLISHED" : "REJECTED";
      const noteText =
        typeof reviewNote === "string" && reviewNote.trim()
          ? reviewNote.trim()
          : action === "APPROVE"
            ? "Đã kiểm duyệt đạt chuẩn TKSHOP"
            : "Sản phẩm chưa đạt yêu cầu kiểm duyệt";

      const moderated = await prisma.product.update({
        where: { id },
        data: {
          status: nextStatus,
          reviewNote: noteText,
          reviewedAt: new Date(),
          reviewedBy: session.id,
        },
      });

      if (target.sellerId) {
        await prisma.notification.create({
          data: {
            userId: target.sellerId,
            title:
              action === "APPROVE"
                ? `Sản phẩm "${target.title}" đã được duyệt!`
                : `Sản phẩm "${target.title}" chưa được duyệt`,
            message:
              action === "APPROVE"
                ? `Admin đã duyệt "${target.title}" hiển thị công khai trên Marketplace.`
                : `Lý do từ Admin: ${noteText}. Bạn có thể chỉnh sửa và gửi duyệt lại.`,
            type: action === "APPROVE" ? "SUCCESS" : "WARNING",
            link: "/dashboard/seller",
          },
        });

        if (action === "APPROVE") {
          const followers = await prisma.sellerFollow.findMany({
            where: { sellerId: target.sellerId },
            select: { followerId: true },
          });
          if (followers.length > 0) {
            await prisma.notification.createMany({
              data: followers.map((f) => ({
                userId: f.followerId,
                title: "Creator bạn theo dõi vừa ra model mới!",
                message: `"${target.title}" vừa được duyệt lên sàn TKSHOP.VN.`,
                type: "INFO",
                link: `/product/${moderated.slug}`,
              })),
            });
          }
        }
      }

      await Promise.all([
        recordAdminLog({
          adminId: session.id,
          action: action === "APPROVE" ? "APPROVE_SELLER_PRODUCT" : "REJECT_SELLER_PRODUCT",
          targetType: "PRODUCT",
          targetId: id,
          details: { title: target.title, status: nextStatus, reviewNote: noteText },
          ipAddress: req.headers.get("x-forwarded-for"),
        }),
        sendDiscordNotification({
          title:
            action === "APPROVE"
              ? "✅ Admin Đã Duyệt Sản Phẩm Lên Sàn"
              : "⛔ Admin Từ Chối Sản Phẩm Seller",
          level: action === "APPROVE" ? "SUCCESS" : "DANGER",
          fields: [
            { name: "Sản phẩm", value: target.title, inline: true },
            { name: "Admin duyệt", value: session.email, inline: true },
            { name: "Ghi chú", value: noteText, inline: false },
          ],
        }),
      ]);

      return NextResponse.json({
        success: true,
        product: moderated,
        message:
          action === "APPROVE"
            ? "Đã duyệt sản phẩm lên sàn Marketplace!"
            : "Đã từ chối sản phẩm và gửi lý do cho Seller.",
      });
    }

    let ownerPatch: { sellerId?: string | null; creatorName?: string } = {};
    if (action === "ASSIGN_OWNER" || sellerId !== undefined) {
      const resolved = await resolveProductOwner(
        sellerId,
        creatorName,
        session.displayName || "TKSHOP.VN"
      );
      if (!resolved.ok) {
        return NextResponse.json({ error: resolved.error }, { status: resolved.status });
      }
      ownerPatch = {
        sellerId: resolved.sellerId,
        creatorName: resolved.creatorName,
      };
    } else if (typeof creatorName === "string" && creatorName.trim()) {
      ownerPatch.creatorName = creatorName.trim();
    }

    if (action === "ASSIGN_OWNER") {
      const reassigned = await prisma.product.update({
        where: { id },
        data: ownerPatch,
        include: {
          seller: {
            select: {
              id: true,
              email: true,
              role: true,
              profile: { select: { displayName: true } },
            },
          },
        },
      });

      await recordAdminLog({
        adminId: session.id,
        action: "ASSIGN_PRODUCT_OWNER",
        targetType: "PRODUCT",
        targetId: id,
        details: {
          title: reassigned.title,
          previousSellerId: existingProduct.sellerId,
          newSellerId: reassigned.sellerId,
          creatorName: reassigned.creatorName,
        },
        ipAddress: req.headers.get("x-forwarded-for"),
      });

      try {
        revalidatePath("/");
        revalidatePath("/marketplace");
        revalidatePath(`/product/${reassigned.slug}`);
        if (existingProduct.sellerId) revalidatePath(`/seller/${existingProduct.sellerId}`);
        if (reassigned.sellerId) revalidatePath(`/seller/${reassigned.sellerId}`);
      } catch {}

      return NextResponse.json({
        success: true,
        product: reassigned,
        message: reassigned.seller
          ? `Đã chuyển quyền sở hữu "${reassigned.title}" cho ${reassigned.seller.profile?.displayName || reassigned.seller.email}.`
          : `Đã chuyển "${reassigned.title}" về Admin Shop (TKSHOP.VN).`,
      });
    }

    const updated = await prisma.product.update({
      where: { id },
      data: {
        ...(title && { title }),
        ...(subtitle !== undefined && { subtitle }),
        ...(description && { description }),
        ...(price !== undefined && { price: isFree ? 0 : Number(price) }),
        ...(extendedPrice !== undefined && {
          extendedPrice: extendedPrice === null || extendedPrice === "" ? null : Number(extendedPrice),
        }),
        ...(originalPrice !== undefined && {
          originalPrice: originalPrice === null || originalPrice === "" ? null : Number(originalPrice),
        }),
        ...(flashSalePrice !== undefined && {
          flashSalePrice: flashSalePrice === null || flashSalePrice === "" ? null : Number(flashSalePrice),
        }),
        ...(flashSaleEndsAt !== undefined && {
          flashSaleEndsAt: flashSaleEndsAt ? new Date(flashSaleEndsAt) : null,
        }),
        ...(demoGameUrl !== undefined && { demoGameUrl: demoGameUrl || null }),
        ...(previewVideoUrl !== undefined && { previewVideoUrl: previewVideoUrl || null }),
        ...(installationGuide !== undefined && { installationGuide: installationGuide || null }),
        ...(fileFormat && { fileFormat }),
        ...(robloxVersion && { robloxVersion }),
        ...(isFree !== undefined && { isFree }),
        ...(isFeatured !== undefined && { isFeatured }),
        ...(isTrending !== undefined && { isTrending }),
        ...(isBestSeller !== undefined && { isBestSeller }),
        ...(status && { status }),
        ...(categoryId && { categoryId }),
        ...ownerPatch,
      },
    });

    const multiImages = Array.isArray(body.images)
      ? body.images.map((s: any) => String(s).trim()).filter((s: string) => s.length >= 5)
      : [];
    if (multiImages.length > 0) {
      await prisma.productImage.deleteMany({ where: { productId: id } });
      await prisma.productImage.createMany({
        data: multiImages.slice(0, 8).map((url: string, idx: number) => ({
          productId: id,
          imageUrl: url,
          isThumbnail: idx === 0,
          sortOrder: idx,
        })),
      });
    } else if (thumbnailUrl) {
      const existingThumb = await prisma.productImage.findFirst({
        where: { productId: id, isThumbnail: true },
      });
      if (existingThumb) {
        await prisma.productImage.update({
          where: { id: existingThumb.id },
          data: { imageUrl: thumbnailUrl },
        });
      } else {
        await prisma.productImage.create({
          data: { productId: id, imageUrl: thumbnailUrl, isThumbnail: true, sortOrder: 0 },
        });
      }
    }

    // Cập nhật / bổ sung file tải về sản phẩm
    const incomingUrl =
      downloadUrl !== undefined
        ? downloadUrl === null
          ? null
          : String(downloadUrl).trim() || null
        : externalUrl !== undefined
          ? externalUrl === null
            ? null
            : String(externalUrl).trim() || null
          : undefined;

    if (
      incomingUrl !== undefined ||
      fileName !== undefined ||
      fileSize !== undefined ||
      fileFormat !== undefined
    ) {
      const latestFile = await prisma.productFile.findFirst({
        where: { productId: id },
        orderBy: [{ isLatest: "desc" }, { createdAt: "desc" }],
      });

      const resolvedFormat = fileFormat || updated.fileFormat || ".rbxm";
      const resolvedFileName =
        (typeof fileName === "string" && fileName.trim()) ||
        latestFile?.fileName ||
        `${updated.slug}${resolvedFormat}`;
      const resolvedFileSize =
        (typeof fileSize === "string" && fileSize.trim()) ||
        latestFile?.fileSize ||
        "5.0 MB";

      if (latestFile) {
        await prisma.productFile.update({
          where: { id: latestFile.id },
          data: {
            fileName: resolvedFileName,
            fileSize: resolvedFileSize,
            fileFormat: resolvedFormat,
            ...(incomingUrl !== undefined ? { externalUrl: incomingUrl } : {}),
          },
        });
      } else {
        await prisma.productFile.create({
          data: {
            productId: id,
            fileName: resolvedFileName,
            fileSize: resolvedFileSize,
            fileFormat: resolvedFormat,
            storagePath: `/storage/protected/products/${updated.slug}/${resolvedFileName}`,
            externalUrl: incomingUrl ?? null,
            version: "1.0.0",
            isLatest: true,
          },
        });
      }
    }

    let savedVideoUrl: string | null | undefined = undefined;
    if (body?.installVideoUrl !== undefined) {
      savedVideoUrl = await setInstallVideoUrl(id, body.installVideoUrl);
    }

    await recordAdminLog({
      adminId: session.id,
      action: "UPDATE_PRODUCT",
      targetType: "PRODUCT",
      targetId: id,
      details: {
        title: updated.title,
        price: updated.price,
        status: updated.status,
        sellerId: updated.sellerId,
        creatorName: updated.creatorName,
      },
      ipAddress: req.headers.get("x-forwarded-for"),
    });

    try {
      revalidatePath("/");
      revalidatePath("/marketplace");
      revalidatePath(`/product/${updated.slug}`);
      if (existingProduct.sellerId) revalidatePath(`/seller/${existingProduct.sellerId}`);
      if (updated.sellerId) revalidatePath(`/seller/${updated.sellerId}`);
    } catch {}

    return NextResponse.json({
      success: true,
      product:
        savedVideoUrl !== undefined
          ? { ...updated, installVideoUrl: savedVideoUrl }
          : updated,
    });
  } catch (error: any) {
    console.error("Update product error:", error);
    return NextResponse.json({ error: error.message || "Failed to update product" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = await requireAdminSession(req);
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const { id } = await req.json();
    if (!id) {
      return NextResponse.json({ error: "Product ID is required" }, { status: 400 });
    }

    const deleted = await deleteProductPermanently(id);
    if (!deleted) {
      return NextResponse.json({ error: "Không tìm thấy sản phẩm" }, { status: 404 });
    }

    await recordAdminLog({
      adminId: session.id,
      action: "DELETE_PRODUCT",
      targetType: "PRODUCT",
      targetId: id,
      details: { title: deleted.title, slug: deleted.slug },
      ipAddress: req.headers.get("x-forwarded-for"),
    });

    return NextResponse.json({
      success: true,
      message: `Đã xóa vĩnh viễn sản phẩm "${deleted.title}".`,
    });
  } catch (error: any) {
    console.error("Delete product error:", error);
    return NextResponse.json({ error: error.message || "Failed to delete product" }, { status: 500 });
  }
}
