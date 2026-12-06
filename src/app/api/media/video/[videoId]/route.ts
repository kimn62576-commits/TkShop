import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const MAX_RESPONSE_SLICE_BYTES = 2 * 1024 * 1024; // 2 MB mỗi response 206 để vượt giới hạn 4.5MB Vercel

interface VideoMeta {
  videoId: string;
  fileName: string;
  mimeType: string;
  totalChunks: number;
  chunkSizeBytes: number;
  totalBytes: number;
}

export async function GET(
  req: NextRequest,
  { params }: { params: { videoId: string } }
) {
  try {
    const cleanId = String(params?.videoId || "")
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, "");
    if (!cleanId) {
      return NextResponse.json({ error: "Invalid video ID" }, { status: 400 });
    }

    const metaRow = await prisma.websiteSetting.findUnique({
      where: { key: `VIDEO_META:${cleanId}` },
      select: { value: true },
    });

    if (!metaRow?.value) {
      return NextResponse.json({ error: "Không tìm thấy video" }, { status: 404 });
    }

    const meta = JSON.parse(metaRow.value) as VideoMeta;
    const totalBytes = Math.max(0, Number(meta.totalBytes || 0));
    const chunkSize = Math.max(1, Number(meta.chunkSizeBytes || 1_200_000));
    const mimeType = meta.mimeType || "video/mp4";

    if (totalBytes === 0) {
      return NextResponse.json({ error: "Video rỗng" }, { status: 404 });
    }

    const rangeHeader = req.headers.get("range");
    let start = 0;
    let end = Math.min(totalBytes - 1, MAX_RESPONSE_SLICE_BYTES - 1);
    let isPartial = true;

    if (rangeHeader) {
      const match = /bytes=(\d+)-(\d*)/.exec(rangeHeader);
      if (match) {
        start = Math.min(totalBytes - 1, Math.max(0, parseInt(match[1], 10)));
        const requestedEnd = match[2]
          ? Math.min(totalBytes - 1, parseInt(match[2], 10))
          : totalBytes - 1;
        end = Math.min(requestedEnd, start + MAX_RESPONSE_SLICE_BYTES - 1);
        if (end < start) end = start;
      }
    } else if (totalBytes <= MAX_RESPONSE_SLICE_BYTES) {
      start = 0;
      end = totalBytes - 1;
      isPartial = false;
    }

    const startChunk = Math.floor(start / chunkSize);
    const endChunk = Math.floor(end / chunkSize);
    const chunkKeys: string[] = [];
    for (let idx = startChunk; idx <= endChunk; idx++) {
      chunkKeys.push(`VIDEO_CHUNK:${cleanId}:${idx}`);
    }

    const chunkRows = await prisma.websiteSetting.findMany({
      where: { key: { in: chunkKeys } },
      select: { key: true, value: true },
    });

    const chunkMap = new Map(chunkRows.map((r) => [r.key, r.value]));
    const parts: Buffer[] = [];
    let combinedOffsetStart = startChunk * chunkSize;

    for (let idx = startChunk; idx <= endChunk; idx++) {
      const b64 = chunkMap.get(`VIDEO_CHUNK:${cleanId}:${idx}`);
      if (!b64) {
        return NextResponse.json(
          { error: "Dữ liệu mảnh video bị thiếu" },
          { status: 404 }
        );
      }
      parts.push(Buffer.from(b64, "base64"));
    }

    const combined = Buffer.concat(parts);
    const sliceStart = Math.max(0, start - combinedOffsetStart);
    const sliceEnd = Math.min(combined.length, sliceStart + (end - start + 1));
    const slice = combined.subarray(sliceStart, sliceEnd);

    const headers: Record<string, string> = {
      "Content-Type": mimeType,
      "Accept-Ranges": "bytes",
      "Content-Length": String(slice.length),
      "Cache-Control": "public, max-age=31536000, immutable",
    };

    if (isPartial || rangeHeader) {
      headers["Content-Range"] = `bytes ${start}-${start + slice.length - 1}/${totalBytes}`;
      return new NextResponse(new Uint8Array(slice), {
        status: 206,
        headers,
      });
    }

    return new NextResponse(new Uint8Array(slice), {
      status: 200,
      headers,
    });
  } catch (error) {
    console.error("Video stream GET error:", error);
    return NextResponse.json(
      { error: "Lỗi phát video hướng dẫn" },
      { status: 500 }
    );
  }
}
