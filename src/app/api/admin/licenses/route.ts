import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminSession } from "@/lib/admin-security";
import { recordAdminLog } from "@/lib/admin-logger";
import { sendDiscordNotification } from "@/lib/discord";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireAdminSession(req);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim();
  const status = (searchParams.get("status") || "ALL").toUpperCase();

  const where: any = {};
  if (status !== "ALL") {
    where.status = status;
  }
  if (q) {
    where.OR = [
      { licenseKey: { contains: q, mode: "insensitive" } },
      { watermarkCode: { contains: q, mode: "insensitive" } },
      { order: { orderNumber: { contains: q, mode: "insensitive" } } },
      { user: { email: { contains: q, mode: "insensitive" } } },
      { product: { title: { contains: q, mode: "insensitive" } } },
    ];
  }

  const [licenses, recentDownloads] = await Promise.all([
    prisma.productLicense.findMany({
      where,
      take: 60,
      orderBy: { createdAt: "desc" },
      include: {
        user: { select: { id: true, email: true, profile: { select: { displayName: true } } } },
        product: { select: { id: true, title: true, slug: true } },
        order: { select: { orderNumber: true, totalAmount: true } },
      },
    }),
    prisma.downloadLog.findMany({
      take: 30,
      orderBy: { downloadedAt: "desc" },
      include: {
        user: { select: { email: true } },
        product: { select: { title: true } },
      },
    }),
  ]);

  return NextResponse.json({ licenses, recentDownloads });
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireAdminSession(req);
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const { licenseId, status, revokeReason } = await req.json();
    const targetStatus = String(status || "").toUpperCase();
    if (!licenseId || !["ACTIVE", "SUSPENDED", "REVOKED"].includes(targetStatus)) {
      return NextResponse.json({ error: "Trạng thái License không hợp lệ" }, { status: 400 });
    }

    const updated = await prisma.productLicense.update({
      where: { id: licenseId },
      data: {
        status: targetStatus,
        revokeReason: targetStatus === "ACTIVE" ? null : revokeReason || "Vi phạm chính sách chống leak",
      },
      include: {
        user: { select: { id: true, email: true } },
        product: { select: { title: true } },
      },
    });

    await prisma.notification.create({
      data: {
        userId: updated.userId,
        title:
          targetStatus === "ACTIVE"
            ? "License bản quyền đã được khôi phục"
            : `Cảnh báo: License ${updated.licenseKey} bị ${targetStatus === "REVOKED" ? "thu hồi" : "tạm khóa"}`,
        message:
          targetStatus === "ACTIVE"
            ? `License cho "${updated.product.title}" đã hoạt động trở lại.`
            : `Lý do: ${updated.revokeReason}. Nếu có nhầm lẫn vui lòng liên hệ Admin.`,
        type: targetStatus === "ACTIVE" ? "SUCCESS" : "WARNING",
        link: "/dashboard/library",
      },
    });

    await recordAdminLog({
      adminId: session.id,
      action: targetStatus === "ACTIVE" ? "RESTORE_LICENSE" : "REVOKE_LICENSE",
      targetType: "LICENSE",
      targetId: updated.id,
      details: {
        licenseKey: updated.licenseKey,
        watermarkCode: updated.watermarkCode,
        buyerEmail: updated.user.email,
        status: targetStatus,
        revokeReason: updated.revokeReason,
      },
      ipAddress: req.headers.get("x-forwarded-for"),
    });

    await sendDiscordNotification({
      title:
        targetStatus === "ACTIVE"
          ? "🔓 Admin Khôi Phục License"
          : "🚨 Admin Thu Hồi License Chống Leak",
      level: targetStatus === "ACTIVE" ? "INFO" : "DANGER",
      fields: [
        { name: "License Key", value: updated.licenseKey, inline: true },
        { name: "Watermark", value: updated.watermarkCode, inline: true },
        { name: "Chủ sở hữu", value: updated.user.email, inline: true },
        { name: "Sản phẩm", value: updated.product.title, inline: false },
      ],
    });

    return NextResponse.json({ success: true, license: updated });
  } catch (error) {
    console.error("Admin licenses PATCH error:", error);
    return NextResponse.json({ error: "Không thể cập nhật trạng thái License" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = await requireAdminSession(req);
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const { id } = await req.json();
    if (!id) {
      return NextResponse.json({ error: "Thiếu License ID" }, { status: 400 });
    }

    const existing = await prisma.productLicense.findUnique({
      where: { id },
      select: { id: true, licenseKey: true, watermarkCode: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Không tìm thấy License Key" }, { status: 404 });
    }

    await prisma.productLicense.delete({ where: { id } });

    await recordAdminLog({
      adminId: session.id,
      action: "DELETE_LICENSE",
      targetType: "LICENSE",
      targetId: id,
      details: {
        licenseKey: existing.licenseKey,
        watermarkCode: existing.watermarkCode,
      },
      ipAddress: req.headers.get("x-forwarded-for"),
    });

    return NextResponse.json({
      success: true,
      message: `Đã xóa License ${existing.licenseKey}.`,
    });
  } catch (error) {
    console.error("Admin licenses DELETE error:", error);
    return NextResponse.json({ error: "Không thể xóa License Key" }, { status: 500 });
  }
}
