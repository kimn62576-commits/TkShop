"use client";

import React, { useRef, useState } from "react";
import {
  Video,
  Upload,
  X,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from "lucide-react";
import InstallVideoPlayer from "./InstallVideoPlayer";

const CHUNK_BYTES = 1_200_000; // 1.2 MB mỗi mảnh (~1.6 MB base64, an toàn trong Vercel 4.5MB limit)
const MAX_VIDEO_BYTES = 20 * 1024 * 1024; // Tối đa 20 MB
export const DEFAULT_INSTALL_VIDEO_URL = "https://youtu.be/31DcWyAjG2k";

function readBlobAsBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const idx = result.indexOf(",");
      resolve(idx !== -1 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(new Error("Không thể đọc dữ liệu video"));
    reader.readAsDataURL(blob);
  });
}

function formatSizeMB(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface InstallVideoUploaderProps {
  value: string;
  onChange: (nextUrl: string) => void;
}

export default function InstallVideoUploader({
  value,
  onChange,
}: InstallVideoUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const handleVideoFile = async (file: File | undefined) => {
    if (!file || uploading) return;
    setError(null);

    const lower = file.name.toLowerCase();
    const mime =
      file.type ||
      (lower.endsWith(".webm")
        ? "video/webm"
        : lower.endsWith(".mov")
          ? "video/quicktime"
          : "video/mp4");

    if (
      !mime.startsWith("video/") &&
      !lower.endsWith(".mp4") &&
      !lower.endsWith(".webm") &&
      !lower.endsWith(".mov")
    ) {
      setError("Vui lòng chọn tệp video định dạng .MP4, .WEBM hoặc .MOV.");
      return;
    }

    if (file.size <= 0 || file.size > MAX_VIDEO_BYTES) {
      setError(
        `Video (${formatSizeMB(file.size)}) vượt quá mức upload trực tiếp 20 MB. Với video dài hơn, bạn có thể up lên YouTube / Google Drive rồi dán link vào ô bên dưới.`
      );
      return;
    }

    const totalChunks = Math.max(1, Math.ceil(file.size / CHUNK_BYTES));
    const videoId = `vid_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    setUploading(true);
    setProgress(2);

    try {
      let finalUrl = "";
      for (let idx = 0; idx < totalChunks; idx++) {
        const start = idx * CHUNK_BYTES;
        const end = Math.min(file.size, start + CHUNK_BYTES);
        const dataBase64 = await readBlobAsBase64(file.slice(start, end));

        const res = await fetch("/api/media/upload-video", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            videoId,
            chunkIndex: idx,
            totalChunks,
            totalBytes: file.size,
            chunkSizeBytes: CHUNK_BYTES,
            mimeType: mime,
            fileName: file.name,
            dataBase64,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || "Upload video thất bại");
        }

        finalUrl = data.videoUrl || `/api/media/video/${videoId}`;
        setProgress(Math.round(((idx + 1) / totalChunks) * 100));
      }

      onChange(finalUrl);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Không thể tải video lên máy chủ"
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="p-4 rounded-xl bg-indigo-500/5 border border-indigo-500/30 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-bold text-indigo-300 flex items-center gap-1.5 text-xs">
            <Video className="w-4 h-4" />
            <span>Video Hướng Dẫn Cài Đặt (Hiển thị cho người mua)</span>
          </span>
          <p className="text-[11px] text-dark-muted mt-0.5">
            Upload trực tiếp video quay màn hình (.MP4, .WEBM, .MOV tối đa 20 MB) hoặc dán link YouTube / Google Drive.
          </p>
        </div>

        <label
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white font-bold text-xs transition-colors shadow-sm ${
            uploading ? "opacity-60 pointer-events-none" : "cursor-pointer"
          }`}
        >
          {uploading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Upload className="w-3.5 h-3.5" />
          )}
          <span>{uploading ? `Đang tải ${progress}%...` : "Upload Video Từ Máy"}</span>
          <input
            ref={inputRef}
            type="file"
            accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
            disabled={uploading}
            className="hidden"
            onChange={(e) => {
              void handleVideoFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
      </div>

      {/* Dropzone & Progress */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void handleVideoFile(e.dataTransfer.files?.[0]);
        }}
        onClick={() => {
          if (!uploading && !value) inputRef.current?.click();
        }}
        className={`rounded-xl border border-dashed p-3 transition-colors ${
          dragging
            ? "border-indigo-400 bg-indigo-500/15"
            : value
              ? "border-emerald-500/40 bg-emerald-500/10"
              : "border-slate-700 bg-dark-bg/80 hover:border-indigo-500/60 cursor-pointer"
        }`}
      >
        {uploading ? (
          <div className="space-y-1.5 py-1">
            <div className="flex justify-between text-[11px] font-mono text-indigo-300">
              <span>Đang tải video hướng dẫn lên hệ thống...</span>
              <span>{progress}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
              <div
                style={{ width: `${progress}%` }}
                className="h-full bg-gradient-to-r from-indigo-500 to-sky-400 transition-all duration-200"
              />
            </div>
          </div>
        ) : value ? (
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="text-xs font-semibold text-emerald-300 truncate">
                Đã gắn video hướng dẫn: {value}
              </span>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChange("");
              }}
              className="px-2 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 border border-rose-500/30 text-[11px] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <X className="w-3 h-3" />
              <span>Xóa video</span>
            </button>
          </div>
        ) : (
          <p className="text-[11px] text-center text-slate-400 py-1">
            Kéo &amp; thả video hướng dẫn (.mp4 / .webm / .mov) vào đây hoặc bấm{" "}
            <strong className="text-indigo-300">Upload Video Từ Máy</strong>.
          </p>
        )}
      </div>

      {error && (
        <div className="p-2.5 rounded-lg bg-rose-500/15 border border-rose-500/35 text-rose-300 text-[11px] flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div>
        <label className="block text-[11px] text-dark-muted mb-1">
          Hoặc Dán Link Video Hướng Dẫn (YouTube / Google Drive / MP4 URL)
        </label>
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="https://www.youtube.com/watch?v=... hoặc /api/media/video/..."
          className="w-full px-3 py-1.5 bg-dark-bg border border-dark-border rounded-lg text-white text-xs"
        />
      </div>

      {value && <InstallVideoPlayer url={value} title="Xem trước Video Hướng Dẫn Cài Đặt" compact />}
    </div>
  );
}
