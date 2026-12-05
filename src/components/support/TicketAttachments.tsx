"use client";

import React, { useState } from "react";
import { ImagePlus, X, ZoomIn } from "lucide-react";
import { compressImageFileToDataUrl } from "@/lib/image-client";

export function parseMessageAttachments(raw?: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((s) => typeof s === "string" && s.length > 0)
      : [];
  } catch {
    return [];
  }
}

export function TicketAttachmentGallery({ rawAttachments }: { rawAttachments?: string | null }) {
  const [zoomSrc, setZoomSrc] = useState<string | null>(null);
  const images = parseMessageAttachments(rawAttachments);
  if (images.length === 0) return null;

  return (
    <>
      <div className="flex flex-wrap gap-2 pt-2">
        {images.map((src, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => setZoomSrc(src)}
            className="group relative w-24 h-20 rounded-lg overflow-hidden border border-white/15 bg-black/40 cursor-pointer"
          >
            <img src={src} alt={`Ảnh đính kèm ${idx + 1}`} className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
              <ZoomIn className="w-4 h-4 text-white" />
            </div>
          </button>
        ))}
      </div>

      {zoomSrc && (
        <div
          onClick={() => setZoomSrc(null)}
          className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4 cursor-zoom-out"
        >
          <button
            type="button"
            onClick={() => setZoomSrc(null)}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={zoomSrc}
            alt="Ảnh phóng to"
            className="max-w-full max-h-[90dvh] object-contain rounded-xl shadow-2xl"
          />
        </div>
      )}
    </>
  );
}

export function TicketImagePicker({
  images,
  onChange,
  compact = false,
}: {
  images: string[];
  onChange: (next: string[]) => void;
  compact?: boolean;
}) {
  const [compressing, setCompressing] = useState(false);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setCompressing(true);
    try {
      const next = [...images];
      for (const f of Array.from(files)) {
        if (next.length >= 4) break;
        const dataUrl = await compressImageFileToDataUrl(f, { maxWidth: 1280 });
        next.push(dataUrl);
      }
      onChange(next);
    } catch (err: any) {
      alert(err.message || "Không thể xử lý file ảnh.");
    } finally {
      setCompressing(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <label
          className={`inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-dark-bg hover:border-sky-500/60 text-sky-300 cursor-pointer transition-colors ${
            compact ? "px-2.5 py-1.5 text-[11px]" : "px-3 py-2 text-xs"
          }`}
        >
          <ImagePlus className="w-3.5 h-3.5" />
          <span>{compressing ? "Đang nén ảnh..." : `Đính kèm ảnh (${images.length}/4)`}</span>
          <input
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            disabled={compressing || images.length >= 4}
            onChange={(e) => {
              handleFiles(e.target.files);
              e.currentTarget.value = "";
            }}
          />
        </label>
        <span className="text-[10px] text-dark-muted">Hỗ trợ PNG/JPG/WebP/GIF</span>
      </div>

      {images.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {images.map((src, idx) => (
            <div key={idx} className="relative w-16 h-14 rounded-lg overflow-hidden border border-slate-700">
              <img src={src} alt={`Upload ${idx + 1}`} className="w-full h-full object-cover" />
              <button
                type="button"
                onClick={() => onChange(images.filter((_, i) => i !== idx))}
                className="absolute top-0.5 right-0.5 p-0.5 rounded-full bg-black/80 text-white hover:bg-rose-600 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
