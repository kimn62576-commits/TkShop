import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdminSession } from "@/lib/admin-security";
import { recordAdminLog } from "@/lib/admin-logger";
import { slugify } from "@/lib/utils";

export async function GET() {
  const categories = await prisma.productCategory.findMany({
    orderBy: { sortOrder: "asc" },
    include: {
      _count: { select: { products: true } },
    },
  });

  return NextResponse.json({ categories });
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdminSession(req);
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const { name, icon, description, sortOrder } = await req.json();
    if (!name) return NextResponse.json({ error: "Category name required" }, { status: 400 });

    const slug = slugify(name);
    const category = await prisma.productCategory.create({
      data: {
        name,
        slug,
        icon: icon || "Box",
        description: description || null,
        sortOrder: Number(sortOrder || 0),
        isActive: true,
      },
    });

    await recordAdminLog({
      adminId: session.id,
      action: "CREATE_CATEGORY",
      targetType: "CATEGORY",
      targetId: category.id,
      details: { name: category.name, slug: category.slug },
      ipAddress: req.headers.get("x-forwarded-for"),
    });

    return NextResponse.json({ success: true, category });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to create category" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const auth = await requireAdminSession(req);
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const { id, name, icon, description, sortOrder, isActive } = await req.json();
    if (!id) return NextResponse.json({ error: "Category ID required" }, { status: 400 });

    const updated = await prisma.productCategory.update({
      where: { id },
      data: {
        ...(name && { name, slug: slugify(name) }),
        ...(icon && { icon }),
        ...(description !== undefined && { description }),
        ...(sortOrder !== undefined && { sortOrder: Number(sortOrder) }),
        ...(isActive !== undefined && { isActive }),
      },
    });

    await recordAdminLog({
      adminId: session.id,
      action: "UPDATE_CATEGORY",
      targetType: "CATEGORY",
      targetId: id,
      details: { name: updated.name },
      ipAddress: req.headers.get("x-forwarded-for"),
    });

    return NextResponse.json({ success: true, category: updated });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to update category" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = await requireAdminSession(req);
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const { id } = await req.json();
    if (!id) {
      return NextResponse.json({ error: "Category ID required" }, { status: 400 });
    }

    const category = await prisma.productCategory.findUnique({
      where: { id },
      include: { _count: { select: { products: true } } },
    });

    if (!category) {
      return NextResponse.json({ error: "Không tìm thấy danh mục" }, { status: 404 });
    }

    if (category._count.products > 0) {
      return NextResponse.json(
        {
          error: `Danh mục "${category.name}" đang chứa ${category._count.products} sản phẩm. Vui lòng xóa hoặc chuyển sản phẩm sang danh mục khác trước.`,
        },
        { status: 400 }
      );
    }

    await prisma.productCategory.delete({ where: { id } });

    await recordAdminLog({
      adminId: session.id,
      action: "DELETE_CATEGORY",
      targetType: "CATEGORY",
      targetId: id,
      details: { name: category.name, slug: category.slug },
      ipAddress: req.headers.get("x-forwarded-for"),
    });

    try {
      revalidatePath("/");
      revalidatePath("/marketplace");
    } catch {}

    return NextResponse.json({
      success: true,
      message: `Đã xóa danh mục "${category.name}".`,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to delete category" }, { status: 500 });
  }
}
