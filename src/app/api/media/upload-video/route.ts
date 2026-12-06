import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";
import { requireAdminSession } from "@/lib/admin-security";

export const dynamic = "force-dynamic";

const MAX_VIDEO_BYTES = 20 * 1024 * 1024; // 20 MB
const MAX_CHUNKS = 24;
const ALLOWED_MIME_TYPES = new Set([
  "video/mp4",
  "video/webm",
  "video/quicktime",
  "video/x-m4v",
  "video/ogg",
]);

function makeSafeVideoId(raw: unknown): string {
  const cleaned = String(raw || "")
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, "");
  return cleaned.slice(0, 64);
}

export async function POST(req: NextRequest) {
  try {
    // Cho phép Admin đã qua Vault HOẶC Seller đã đăng nhập upload video hướng dẫn
    const adminAuth = await requireAdminSession(req);
    let uploaderId: string | null = adminAuth.ok ? adminAuth.session.id : null;

    if (!uploaderId) {
      const session = await getSessionFromRequest(req);
      if (
        session &&
        (session.role === "SELLER" ||
          session.role === "ADMIN" ||
          session.role === "SUPER_ADMIN")
      ) {
        const dbUser = await prisma.user.findUnique({
          where: { id: session.id },
          select: { id: true, isBanned: true, role: true },
        });
        if (
          dbUser &&
          !dbUser.isBanned &&
          ["SELLER", "ADMIN", "SUPER_ADMIN"].includes(dbUser.role)
        ) {
          uploaderId = dbUser.id;
        }
      }
    }

    if (!uploaderId) {
      return NextResponse.json(
        { error: "Bạn cần quyền Admin hoặc Seller để tải video lên." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const videoId = makeSafeVideoId(body?.videoId);
    const chunkIndex = Math.floor(Number(body?.chunkIndex ?? -1));
    const totalChunks = Math.floor(Number(body?.totalChunks ?? 0));
    const totalBytes = Math.floor(Number(body?.totalBytes ?? 0));
    const chunkSizeBytes = Math.floor(Number(body?.chunkSizeBytes ?? 0));
    const mimeType = String(body?.mimeType || "video/mp4").trim().toLowerCase();
    const fileName = String(body?.fileName || "install-guide.mp4").trim().slice(0, 140);
    const dataBase64 = typeof body?.dataBase64 === "string" ? body.dataBase64.trim() : "";

    if (!videoId || videoId.length < 6) {
      return NextResponse.json({ error: "Mã video không hợp lệ." }, { status: 400 });
    }
    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      return NextResponse.json(
        { error: "Chỉ hỗ trợ định dạng video .MP4, .WEBM, .MOV." },
        { status: 400 }
      );
    }
    if (totalBytes <= 0 || totalBytes > MAX_VIDEO_BYTES) {
      return NextResponse.json(
        { error: "Dung lượng video tải lên tối đa 20 MB." },
        { status: 400 }
      );
    }
    if (
      totalChunks <= 0 ||
      totalChunks > MAX_CHUNKS ||
      chunkIndex < 0 ||
      chunkIndex >= totalChunks
    ) {
      return NextResponse.json({ error: "Thông số phân mảnh video không hợp lệ." }, { status: 400 });
    }
    if (!dataBase64 || dataBase64.length > 3_200_000) {
      return NextResponse.json({ error: "Dữ liệu mảnh video không hợp lệ." }, { status: 400 });
    }

    const chunkKey = `VIDEO_CHUNK:${videoId}:${chunkIndex}`;
    await prisma.websiteSetting.upsert({
      where: { key: chunkKey },
      update: {
        value: dataBase64,
        description: `Video chunk ${chunkIndex + 1}/${totalChunks} for ${videoId}`,
      },
      create: {
        key: chunkKey,
        value: dataBase64,
        description: `Video chunk ${chunkIndex + 1}/${totalChunks} for ${videoId}`,
      },
    });

    const isLast = chunkIndex === totalChunks - 1;
    if (isLast) {
      const metaKey = `VIDEO_META:${videoId}`;
      const metaValue = JSON.stringify({
        videoId,
        fileName,
        mimeType: mimeType === "video/quicktime" ? "video/mp4" : mimeType,
        totalChunks,
        chunkSizeBytes: chunkSizeBytes || 1_200_000,
        totalBytes,
        uploadedBy: uploaderId,
        createdAt: new Date().toISOString(),
      });
      await prisma.websiteSetting.upsert({
        where: { key: metaKey },
        update: {
          value: metaValue,
          description: `Video metadata: ${fileName}`,
        },
        create: {
          key: metaKey,
          value: metaValue,
          description: `Video metadata: ${fileName}`,
        },
      });
    }

    return NextResponse.json({
      success: true,
      completed: isLast,
      chunkIndex,
      totalChunks,
      videoUrl: `/api/media/video/${videoId}`,
    });
  } catch (error: unknown) {
    console.error("Upload video chunk error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Không thể tải video lên" },
      { status: 500 }
    );
  }
}
