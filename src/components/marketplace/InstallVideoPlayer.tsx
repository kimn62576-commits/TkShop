"use client";

import React from "react";
import { ExternalLink, Video } from "lucide-react";

interface InstallVideoPlayerProps {
  url: string | null | undefined;
  title?: string;
  compact?: boolean;
}

type ResolvedVideo =
  | { kind: "VIDEO"; src: string }
  | { kind: "IFRAME"; src: string }
  | { kind: "EXTERNAL"; src: string };

function resolveVideoSource(rawUrl: string): ResolvedVideo {
  const url = rawUrl.trim();

  if (
    url.startsWith("/api/media/video/") ||
    url.startsWith("data:video/") ||
    /\.(mp4|webm|mov|m4v|ogg)(\?.*)?$/i.test(url)
  ) {
    return { kind: "VIDEO", src: url };
  }

  // YouTube (watch, youtu.be, shorts, embed)
  const ytMatch = url.match(
    /(?:youtube\.com\/(?:watch\?.*v=|shorts\/|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{6,15})/i
  );
  if (ytMatch?.[1]) {
    return {
      kind: "IFRAME",
      src: `https://www.youtube.com/embed/${ytMatch[1]}`,
    };
  }

  // Google Drive preview embed
  const gdMatch = url.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i);
  if (gdMatch?.[1]) {
    return {
      kind: "IFRAME",
      src: `https://drive.google.com/file/d/${gdMatch[1]}/preview`,
    };
  }

  // Vimeo
  const vimeoMatch = url.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  if (vimeoMatch?.[1]) {
    return {
      kind: "IFRAME",
      src: `https://player.vimeo.com/video/${vimeoMatch[1]}`,
    };
  }

  // Streamable
  const streamMatch = url.match(/streamable\.com\/([a-zA-Z0-9]+)/i);
  if (streamMatch?.[1]) {
    return {
      kind: "IFRAME",
      src: `https://streamable.com/e/${streamMatch[1]}`,
    };
  }

  return { kind: "EXTERNAL", src: url };
}

export default function InstallVideoPlayer({
  url,
  title = "Video Hướng Dẫn Cài Đặt",
  compact = false,
}: InstallVideoPlayerProps) {
  if (!url || !url.trim()) return null;

  const resolved = resolveVideoSource(url);

  return (
    <div className="rounded-xl border border-indigo-500/30 bg-[#0B1222] overflow-hidden shadow-sm">
      <div className="px-3.5 py-2.5 bg-[#0F172A] border-b border-slate-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Video className="w-4 h-4 text-sky-400 shrink-0" />
          <span className="text-xs font-bold text-white truncate">{title}</span>
        </div>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-400 hover:text-sky-300 shrink-0"
        >
          <span>Mở tab mới</span>
          <ExternalLink className="w-3 h-3" />
        </a>
      </div>

      <div className="p-2.5 bg-black/90">
        {resolved.kind === "VIDEO" ? (
          <video
            controls
            playsInline
            preload="metadata"
            src={resolved.src}
            className={`w-full rounded-lg bg-black ${
              compact ? "max-h-56" : "max-h-[420px]"
            }`}
          />
        ) : resolved.kind === "IFRAME" ? (
          <div className="aspect-video w-full rounded-lg overflow-hidden bg-black">
            <iframe
              src={resolved.src}
              title={title}
              className="w-full h-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          </div>
        ) : (
          <div className="py-6 text-center space-y-2">
            <p className="text-xs text-slate-300">
              Video hướng dẫn được lưu trữ ngoài hệ thống:
            </p>
            <a
              href={resolved.src}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs"
            >
              <Video className="w-3.5 h-3.5" />
              <span>Xem Video Hướng Dẫn Ngay</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
