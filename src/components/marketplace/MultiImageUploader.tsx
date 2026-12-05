"use client";

import React, { useState } from "react";
import { Image as ImageIcon, Upload, Star, X, ChevronLeft, ChevronRight, RefreshCw } from "lucide-react";
import { compressImageFileToDataUrl } from "@/lib/image-client";
import { AdaptiveAspectImage } from "@/components/ui/AutoFitImage";

interface MultiImageUploaderProps {
  images: string[];
  onChange: (next: string[]) => void;
  maxImages?: number;
}

export default function MultiImageUploader({
  images,
  onChange,
  maxImages = 8,
}: MultiImageUploaderProps) {
  const [urlInput, setUrlInput] = useState("");
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);

  const processFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      const next = [...images];
      for (const file of Array.from(files)) {
        if (next.length >= maxImages) break;
        const compressed = await compressImageFileToDataUrl(file, {
          maxWidth: 1100,
          quality: 0.8,
          maxBytes: 350 * 1024,
        });
        next.push(compressed);
      }
      onChange(next);
    } catch (err: any) {
      alert(err?.message || "Không thể đọc file ảnh.");
    } finally {
      setUploading(false);
    }
  };

  const handleAddUrl = () => {
    const clean = urlInput.trim();
    if (!clean) return;
    if (images.length >= maxImages) {
      alert(`Tối đa ${maxImages} ảnh mỗi sản phẩm.`);
      return;
    }
    onChange([...images, clean]);
    setUrlInput("");
  };

  const handleSetCover = (idx: number) => {
    if (idx <= 0 || idx >= images.length) return;
    const next = [...images];
    const [picked] = next.splice(idx, 1);
    next.unshift(picked);
    onChange(next);
  };

  const handleMove = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= images.length) return;
    const next = [...images];
    const tmp = next[idx];
    next[idx] = next[target];
    next[target] = tmp;
    onChange(next);
  };

  const handleRemove = (idx: number) => {
    onChange(images.filter((_, i) => i !== idx));
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        processFiles(e.dataTransfer.files);
      }}
      className={`p-3.5 rounded-xl border transition-colors space-y-3 ${
        dragging
          ? "bg-sky-500/10 border-sky-400"
          : "bg-[#162036] border-[#263554]"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <label className="font-semibold text-[#F1F3F6] flex items-center gap-1.5 text-xs">
            <ImageIcon className="w-4 h-4 text-[#38BDF8]" />
            <span>Thư Viện Đa Ảnh Sản Phẩm ({images.length}/{maxImages} ảnh)</span>
          </label>
          <p className="text-[10px] text-[#929BAA]">
            Kéo &amp; thả nhiều ảnh vào đây hoặc chọn hàng loạt từ máy · Ảnh đầu tiên là Ảnh Bìa.
          </p>
        </div>

        <label className="cursor-pointer px-3 py-1.5 rounded-lg bg-[#38BDF8] hover:bg-[#0EA5E9] text-[#0B111E] text-xs font-bold flex items-center gap-1.5">
          {uploading ? (
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Upload className="w-3.5 h-3.5" />
          )}
          <span>{uploading ? "Đang nén ảnh..." : "Upload Nhiều Ảnh"}</span>
          <input
            type="file"
            accept="image/*"
            multiple
            disabled={uploading || images.length >= maxImages}
            onChange={(e) => {
              processFiles(e.target.files);
              e.currentTarget.value = "";
            }}
            className="hidden"
          />
        </label>
      </div>

      <div className="flex gap-2">
        <input
          type="text"
          value={urlInput}
          onChange={(e) => setUrlInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleAddUrl();
            }
          }}
          placeholder="Hoặc dán URL ảnh (https://...) rồi bấm Thêm..."
          className="flex-1 px-3 py-1.5 rounded-lg bg-[#0B111E] border border-[#263554] text-[#F1F3F6] font-mono text-[11px]"
        />
        <button
          type="button"
          onClick={handleAddUrl}
          className="px-3 py-1.5 rounded-lg bg-[#1E2B48] hover:bg-[#263554] text-[#38BDF8] text-xs font-semibold cursor-pointer"
        >
          + Thêm URL
        </button>
      </div>

      {images.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1 items-start">
          {images.map((url, idx) => (
            <AdaptiveAspectImage
              key={`${idx}-${url.slice(0, 24)}`}
              src={url}
              alt={`Ảnh ${idx + 1}`}
              defaultRatio={16 / 10}
              minRatio={0.85}
              maxRatio={2.05}
              containerClassName={`rounded-lg border bg-[#0B111E] group ${
                idx === 0 ? "border-[#38BDF8] ring-1 ring-[#38BDF8]" : "border-[#263554]"
              }`}
            >
              {idx === 0 ? (
                <span className="absolute top-1 left-1 z-10 px-1.5 py-0.5 rounded bg-[#38BDF8] text-[#0B111E] text-[9px] font-bold flex items-center gap-0.5">
                  <Star className="w-2.5 h-2.5 fill-current" />
                  Ảnh Bìa
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => handleSetCover(idx)}
                  className="absolute top-1 left-1 z-10 px-1.5 py-0.5 rounded bg-black/75 text-white text-[9px] sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer"
                >
                  Đặt bìa
                </button>
              )}

              <button
                type="button"
                onClick={() => handleRemove(idx)}
                className="absolute top-1 right-1 z-10 p-1 rounded-full bg-rose-600/90 text-white hover:bg-rose-500 cursor-pointer"
                title="Xóa ảnh"
              >
                <X className="w-3 h-3" />
              </button>

              {images.length > 1 && (
                <div className="absolute bottom-1 right-1 z-10 flex items-center gap-1 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                  {idx > 0 && (
                    <button
                      type="button"
                      onClick={() => handleMove(idx, -1)}
                      className="p-0.5 rounded bg-black/75 text-white hover:bg-sky-500 cursor-pointer"
                      title="Đưa lên trước"
                    >
                      <ChevronLeft className="w-3 h-3" />
                    </button>
                  )}
                  {idx < images.length - 1 && (
                    <button
                      type="button"
                      onClick={() => handleMove(idx, 1)}
                      className="p-0.5 rounded bg-black/75 text-white hover:bg-sky-500 cursor-pointer"
                      title="Đưa ra sau"
                    >
                      <ChevronRight className="w-3 h-3" />
                    </button>
                  )}
                </div>
              )}
            </AdaptiveAspectImage>
          ))}
        </div>
      )}
    </div>
  );
}
