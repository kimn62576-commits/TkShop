import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";
import { sendDiscordNotification } from "@/lib/discord";

const versionSchema = z.object({
  productId: z.string().min(1),
  versionNumber: z.string().trim().min(2).max(24),
  changelog: z.string().trim().min(5).max(4000),
  downloadUrl: z.string().trim().max(1500000).optional().nullable(),
  fileName: z.string().trim().max(120).optional().nullable(),
});

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (
      !session ||
      (session.role !== "SELLER" && session.role !== "ADMIN" && session.role !== "SUPER_ADMIN")
    ) {
      return NextResponse.json({ error: "Không có quyền Seller" }, { status: 403 });
    }

    const body = await req.json();
    const parsed = versionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues?.[0]?.message || "Thông tin phiên bản không hợp lệ" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const product = await prisma.product.findUnique({
      where: { id: data.productId },
      include: { files: { orderBy: { createdAt: "desc" }, take: 1 } },
    });

    if (!product) {
      return NextResponse.json({ error: "Không tìm thấy sản phẩm" }, { status: 404 });
    }

    if (
      product.sellerId !== session.id &&
      session.role !== "ADMIN" &&
      session.role !== "SUPER_ADMIN"
    ) {
      return NextResponse.json({ error: "Không phải sản phẩm của bạn" }, { status: 403 });
    }

    const version = await prisma.$transaction(async (tx) => {
      const v = await tx.productVersion.create({
        data: {
          productId: product.id,
          versionNumber: data.versionNumber.startsWith("v")
            ? data.versionNumber
            : `v${data.versionNumber}`,
          changelog: data.changelog,
        },
      });

      if (product.files[0]) {
        await tx.productFile.update({
          where: { id: product.files[0].id },
          data: {
            version: data.versionNumber.replace(/^v/i, ""),
            ...(data.downloadUrl ? { externalUrl: data.downloadUrl } : {}),
            ...(data.fileName ? { fileName: data.fileName } : {}),
          },
        });
      }

      // Thông báo tự động cho tất cả khách đã mua sản phẩm này
      const buyers = await tx.orderItem.findMany({
        where: { productId: product.id, order: { status: "COMPLETED" } },
        select: { order: { select: { userId: true } } },
      });
      const uniqueBuyerIds = Array.from(new Set(buyers.map((b) => b.order.userId))).filter(
        (id) => id !== session.id
      );

      if (uniqueBuyerIds.length > 0) {
        await tx.notification.createMany({
          data: uniqueBuyerIds.map((uid) => ({
            userId: uid,
            title: `Bản cập nhật mới ${v.versionNumber} cho "${product.title}"`,
            message: `${data.changelog.slice(0, 120)}${data.changelog.length > 120 ? "..." : ""} • Vào Thư viện để tải bản mới!`,
            type: "INFO",
            link: "/dashboard/library",
          })),
        });
      }

      return { version: v, notifiedCount: uniqueBuyerIds.length };
    });

    await sendDiscordNotification({
      title: "🚀 Phát Hành Bản Cập Nhật Sản Phẩm Mới",
      level: "INFO",
      fields: [
        { name: "Sản phẩm", value: product.title, inline: true },
        { name: "Phiên bản", value: version.version.versionNumber, inline: true },
        { name: "Người mua nhận tin", value: `${version.notifiedCount} khách`, inline: true },
        { name: "Changelog", value: data.changelog.slice(0, 300), inline: false },
      ],
    });

    return NextResponse.json({
      success: true,
      version: version.version,
      notifiedCount: version.notifiedCount,
      message: `Đã phát hành ${version.version.versionNumber} và thông báo tới ${version.notifiedCount} người đã mua!`,
    });
  } catch (error) {
    console.error("Seller version POST error:", error);
    return NextResponse.json({ error: "Không thể phát hành phiên bản mới" }, { status: 500 });
  }
}
