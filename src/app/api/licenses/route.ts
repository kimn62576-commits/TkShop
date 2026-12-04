import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";
import {
  buildRobloxVerificationSnippet,
  generateLicenseKey,
  generateWatermarkCode,
} from "@/lib/license";

export const dynamic = "force-dynamic";

function safeParseList(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.map((s) => String(s).trim()).filter(Boolean) : [];
  } catch {
    return [];
  }
}

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json({ error: "Vui lòng đăng nhập" }, { status: 401 });
    }

    // Tự động backfill License Key cho các đơn đã mua trước khi bật hệ thống DRM
    const completedItems = await prisma.orderItem.findMany({
      where: { order: { userId: session.id, status: "COMPLETED" } },
      include: {
        order: { select: { id: true, orderNumber: true } },
        product: { select: { id: true, sellerId: true } },
        licenses: { select: { id: true } },
      },
    });

    for (const item of completedItems) {
      if (item.licenses.length === 0) {
        await prisma.productLicense
          .create({
            data: {
              licenseKey: generateLicenseKey(),
              orderId: item.order.id,
              orderItemId: item.id,
              userId: session.id,
              productId: item.product.id,
              sellerId: item.product.sellerId,
              licenseType: item.licenseType === "EXTENDED" ? "EXTENDED" : "STANDARD",
              maxPlaces: item.licenseType === "EXTENDED" ? 5 : 1,
              watermarkCode: generateWatermarkCode(
                session.id,
                item.order.orderNumber,
                item.product.id
              ),
              status: "ACTIVE",
            },
          })
          .catch(() => null);
      }
    }

    const licenses = await prisma.productLicense.findMany({
      where: { userId: session.id },
      orderBy: { createdAt: "desc" },
      include: {
        order: { select: { orderNumber: true, createdAt: true } },
        product: { select: { id: true, title: true, slug: true, fileFormat: true } },
      },
    });

    const siteUrl =
      process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
      "https://tk-shop-sooty.vercel.app";

    return NextResponse.json({
      licenses: licenses.map((lic) => ({
        ...lic,
        allowedPlacesList: safeParseList(lic.allowedPlaces),
        allowedUsersList: safeParseList(lic.allowedRobloxUserIds),
        luaSnippet: buildRobloxVerificationSnippet(lic.licenseKey, lic.productId, siteUrl),
      })),
    });
  } catch (error) {
    console.error("Licenses GET error:", error);
    return NextResponse.json({ error: "Không thể tải danh sách License" }, { status: 500 });
  }
}

const updateLicenseSchema = z.object({
  licenseId: z.string().min(1),
  allowedPlaces: z.array(z.string().trim().min(1).max(30)).max(10).optional(),
  allowedRobloxUserIds: z.array(z.string().trim().min(1).max(30)).max(10).optional(),
});

export async function PATCH(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json({ error: "Vui lòng đăng nhập" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = updateLicenseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Dữ liệu whitelist không hợp lệ" }, { status: 400 });
    }

    const existing = await prisma.productLicense.findUnique({
      where: { id: parsed.data.licenseId },
    });
    if (!existing || existing.userId !== session.id) {
      return NextResponse.json({ error: "Không tìm thấy License thuộc quyền sở hữu của bạn" }, { status: 404 });
    }

    if (existing.status !== "ACTIVE") {
      return NextResponse.json(
        { error: "License đã bị thu hồi hoặc tạm khóa, không thể chỉnh sửa." },
        { status: 403 }
      );
    }

    const cleanPlaces = parsed.data.allowedPlaces
      ? Array.from(new Set(parsed.data.allowedPlaces.map((p) => p.replace(/[^0-9]/g, "")).filter(Boolean)))
      : safeParseList(existing.allowedPlaces);

    if (cleanPlaces.length > existing.maxPlaces) {
      return NextResponse.json(
        {
          error: `Gói ${existing.licenseType} chỉ hỗ trợ tối đa ${existing.maxPlaces} Roblox PlaceId.`,
        },
        { status: 400 }
      );
    }

    const cleanUsers = parsed.data.allowedRobloxUserIds
      ? Array.from(new Set(parsed.data.allowedRobloxUserIds.map((u) => u.replace(/[^0-9]/g, "")).filter(Boolean)))
      : safeParseList(existing.allowedRobloxUserIds);

    const updated = await prisma.productLicense.update({
      where: { id: existing.id },
      data: {
        allowedPlaces: JSON.stringify(cleanPlaces),
        allowedRobloxUserIds: JSON.stringify(cleanUsers),
      },
    });

    return NextResponse.json({
      success: true,
      license: {
        ...updated,
        allowedPlacesList: cleanPlaces,
        allowedUsersList: cleanUsers,
      },
    });
  } catch (error) {
    console.error("Licenses PATCH error:", error);
    return NextResponse.json({ error: "Không thể cập nhật PlaceId whitelist" }, { status: 500 });
  }
}
