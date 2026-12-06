import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdminSession } from "@/lib/admin-security";
import { recordAdminLog } from "@/lib/admin-logger";
import { getAutoComboConfig, saveAutoComboConfig } from "@/lib/combo-service";
import { slugify } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireAdminSession(req);
  if (!auth.ok) return auth.response;

  const [bundles, products, autoComboConfig] = await Promise.all([
    prisma.productBundle.findMany({
      orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
      include: {
        items: {
          orderBy: { sortOrder: "asc" },
          include: {
            product: {
              select: {
                id: true,
                title: true,
                slug: true,
                price: true,
                isFree: true,
                images: { where: { isThumbnail: true }, take: 1 },
              },
            },
          },
        },
      },
    }),
    prisma.product.findMany({
      where: { status: "PUBLISHED" },
      orderBy: { salesCount: "desc" },
      select: { id: true, title: true, price: true, isFree: true },
    }),
    getAutoComboConfig(),
  ]);

  return NextResponse.json({ bundles, products, autoComboConfig });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminSession(req);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const title = String(body?.title || "").trim();
    const productIds = Array.isArray(body?.productIds)
      ? Array.from(new Set(body.productIds.map((x: any) => String(x)).filter(Boolean))) as string[]
      : [];

    if (title.length < 3 || productIds.length < 2) {
      return NextResponse.json(
        { error: "Combo cần tiêu đề tối thiểu 3 ký tự và ít nhất 2 sản phẩm." },
        { status: 400 }
      );
    }

    let slug = slugify(title) || `bundle-${Date.now()}`;
    const existing = await prisma.productBundle.findUnique({ where: { slug } });
    if (existing) slug = `${slug}-${Date.now().toString().slice(-4)}`;

    const bundle = await prisma.productBundle.create({
      data: {
        title,
        slug,
        description: body?.description ? String(body.description).trim() : null,
        badgeText: body?.badgeText ? String(body.badgeText).trim() : "COMBO TIẾT KIỆM",
        discountPercent: Math.min(80, Math.max(5, Number(body?.discountPercent || 20))),
        isActive: body?.isActive !== undefined ? Boolean(body.isActive) : true,
        isFeatured: body?.isFeatured !== undefined ? Boolean(body.isFeatured) : true,
        endsAt: body?.endsAt ? new Date(body.endsAt) : null,
        items: {
          create: (productIds as string[]).map((pid, idx) => ({
            productId: pid,
            sortOrder: idx,
          })),
        },
      },
    });

    await recordAdminLog({
      adminId: auth.session.id,
      action: "CREATE_BUNDLE",
      targetType: "PRODUCT",
      targetId: bundle.id,
      details: { title: bundle.title, discountPercent: bundle.discountPercent, count: productIds.length },
      ipAddress: req.headers.get("x-forwarded-for"),
    });

    revalidatePath("/");
    return NextResponse.json({ success: true, bundle });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Lỗi tạo combo" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  const auth = await requireAdminSession(req);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();

    if (body?.type === "AUTO_COMBO") {
      const saved = await saveAutoComboConfig(body.autoComboConfig);
      await recordAdminLog({
        adminId: auth.session.id,
        action: "UPDATE_AUTO_COMBO_CONFIG",
        targetType: "SETTING",
        targetId: "AUTO_COMBO_TIERS_CONFIG",
        details: saved as any,
        ipAddress: req.headers.get("x-forwarded-for"),
      });
      revalidatePath("/");
      return NextResponse.json({ success: true, autoComboConfig: saved });
    }

    const id = String(body?.id || "");
    if (!id) {
      return NextResponse.json({ error: "Thiếu ID combo" }, { status: 400 });
    }

    const productIds = Array.isArray(body?.productIds)
      ? (Array.from(new Set(body.productIds.map((x: any) => String(x)).filter(Boolean))) as string[])
      : null;

    const bundle = await prisma.$transaction(async (tx) => {
      if (productIds && productIds.length >= 2) {
        await tx.productBundleItem.deleteMany({ where: { bundleId: id } });
        await tx.productBundleItem.createMany({
          data: productIds.map((pid, idx) => ({
            bundleId: id,
            productId: pid,
            sortOrder: idx,
          })),
        });
      }

      return tx.productBundle.update({
        where: { id },
        data: {
          ...(body.title !== undefined && { title: String(body.title).trim() }),
          ...(body.description !== undefined && {
            description: body.description ? String(body.description).trim() : null,
          }),
          ...(body.badgeText !== undefined && {
            badgeText: body.badgeText ? String(body.badgeText).trim() : null,
          }),
          ...(body.discountPercent !== undefined && {
            discountPercent: Math.min(80, Math.max(5, Number(body.discountPercent) || 20)),
          }),
          ...(body.isActive !== undefined && { isActive: Boolean(body.isActive) }),
          ...(body.isFeatured !== undefined && { isFeatured: Boolean(body.isFeatured) }),
          ...(body.endsAt !== undefined && {
            endsAt: body.endsAt ? new Date(body.endsAt) : null,
          }),
        },
      });
    });

    await recordAdminLog({
      adminId: auth.session.id,
      action: "UPDATE_BUNDLE",
      targetType: "PRODUCT",
      targetId: bundle.id,
      details: { title: bundle.title, isActive: bundle.isActive },
      ipAddress: req.headers.get("x-forwarded-for"),
    });

    revalidatePath("/");
    return NextResponse.json({ success: true, bundle });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Lỗi cập nhật combo" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdminSession(req);
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Thiếu ID combo" }, { status: 400 });
    }

    await prisma.productBundle.delete({ where: { id } });
    await recordAdminLog({
      adminId: auth.session.id,
      action: "DELETE_BUNDLE",
      targetType: "PRODUCT",
      targetId: id,
      details: {},
      ipAddress: req.headers.get("x-forwarded-for"),
    });

    revalidatePath("/");
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Lỗi xóa combo" }, { status: 500 });
  }
}
