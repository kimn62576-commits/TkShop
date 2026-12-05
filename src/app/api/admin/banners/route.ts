import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdminSession } from "@/lib/admin-security";
import { recordAdminLog } from "@/lib/admin-logger";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireAdminSession(req);
  if (!auth.ok) return auth.response;

  const banners = await prisma.banner.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });
  return NextResponse.json({ banners });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminSession(req);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const title = String(body?.title || "").trim();
    const imageUrl = String(body?.imageUrl || "").trim();

    if (!title || !imageUrl) {
      return NextResponse.json(
        { error: "Vui lòng nhập tiêu đề và ảnh Banner." },
        { status: 400 }
      );
    }

    const banner = await prisma.banner.create({
      data: {
        title,
        subtitle: body?.subtitle ? String(body.subtitle).trim() : null,
        link: body?.link ? String(body.link).trim() : null,
        imageUrl,
        badgeText: body?.badgeText ? String(body.badgeText).trim() : null,
        placement: body?.placement === "TOP_BAR" ? "TOP_BAR" : "HERO",
        isActive: body?.isActive !== undefined ? Boolean(body.isActive) : true,
        sortOrder: Number(body?.sortOrder || 0),
      },
    });

    await recordAdminLog({
      adminId: auth.session.id,
      action: "CREATE_BANNER",
      targetType: "SETTING",
      targetId: banner.id,
      details: { title: banner.title, placement: banner.placement },
      ipAddress: req.headers.get("x-forwarded-for"),
    });

    revalidatePath("/");
    return NextResponse.json({ success: true, banner });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Lỗi tạo banner" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  const auth = await requireAdminSession(req);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const id = String(body?.id || "");
    if (!id) {
      return NextResponse.json({ error: "Thiếu ID banner" }, { status: 400 });
    }

    const banner = await prisma.banner.update({
      where: { id },
      data: {
        ...(body.title !== undefined && { title: String(body.title).trim() }),
        ...(body.subtitle !== undefined && {
          subtitle: body.subtitle ? String(body.subtitle).trim() : null,
        }),
        ...(body.link !== undefined && { link: body.link ? String(body.link).trim() : null }),
        ...(body.imageUrl !== undefined && { imageUrl: String(body.imageUrl).trim() }),
        ...(body.badgeText !== undefined && {
          badgeText: body.badgeText ? String(body.badgeText).trim() : null,
        }),
        ...(body.placement !== undefined && {
          placement: body.placement === "TOP_BAR" ? "TOP_BAR" : "HERO",
        }),
        ...(body.isActive !== undefined && { isActive: Boolean(body.isActive) }),
        ...(body.sortOrder !== undefined && { sortOrder: Number(body.sortOrder) || 0 }),
      },
    });

    await recordAdminLog({
      adminId: auth.session.id,
      action: "UPDATE_BANNER",
      targetType: "SETTING",
      targetId: banner.id,
      details: { title: banner.title, isActive: banner.isActive },
      ipAddress: req.headers.get("x-forwarded-for"),
    });

    revalidatePath("/");
    return NextResponse.json({ success: true, banner });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Lỗi cập nhật banner" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdminSession(req);
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Thiếu ID banner" }, { status: 400 });
    }

    await prisma.banner.delete({ where: { id } });
    await recordAdminLog({
      adminId: auth.session.id,
      action: "DELETE_BANNER",
      targetType: "SETTING",
      targetId: id,
      details: {},
      ipAddress: req.headers.get("x-forwarded-for"),
    });

    revalidatePath("/");
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Lỗi xóa banner" }, { status: 500 });
  }
}
