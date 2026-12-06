"use client";

import React, { useRef, useState } from "react";
import {
  Upload,
  Link2,
  FileArchive,
  CheckCircle2,
  X,
  AlertCircle,
} from "lucide-react";

const MAX_DIRECT_FILE_BYTES = Math.floor(2.5 * 1024 * 1024); // 2.5 MB (safe inside Vercel 4.5MB JSON limit)
const SUPPORTED_EXTS = [".rbxm", ".rbxmx", ".rbxl", ".luau", ".lua", ".zip"];

export function formatFileBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

interface ProductFileUploaderProps {
  downloadUrl: string;
  fileName: string;
  fileSize: string;
  fileFormat: string;
  onChange: (patch: {
    downloadUrl?: string;
    fileName?: string;
    fileSize?: string;
    fileFormat?: string;
  }) => void;
}

export default function ProductFileUploader({
  downloadUrl,
  fileName,
  fileSize,
  fileFormat,
  onChange,
}: ProductFileUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const isUploadedData = downloadUrl.startsWith("data:");
  const isExternalLink =
    downloadUrl.startsWith("https://") || downloadUrl.startsWith("http://");

  const handleSelectedFile = (file: File | undefined) => {
    if (!file) return;
    setUploadError(null);

    if (file.size > MAX_DIRECT_FILE_BYTES) {
      setUploadError(
        `File "${file.name}" (${formatFileBytes(file.size)}) vượt quá mức tải trực tiếp 2.5 MB. Vui lòng upload lên Google Drive / Mega / MediaFire rồi dán link tải vào ô bên dưới.`
      );
      return;
    }

    const lower = file.name.toLowerCase();
    const matchedExt = SUPPORTED_EXTS.find((ext) => lower.endsWith(ext));
    const normalizedExt = matchedExt === ".lua" ? ".luau" : matchedExt;

    const reader = new FileReader();
    reader.onload = () => {
      onChange({
        downloadUrl: String(reader.result || ""),
        fileName: file.name,
        fileSize: formatFileBytes(file.size),
        ...(normalizedExt ? { fileFormat: normalizedExt } : {}),
      });
    };
    reader.onerror = () => {
      setUploadError("Không thể đọc tệp từ thiết bị.");
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="p-4 rounded-xl bg-sky-500/5 border border-sky-500/30 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-bold text-sky-300 flex items-center gap-1.5">
            <FileArchive className="w-4 h-4" />
            <span>File Sản Phẩm / Link Download Giao Cho Khách</span>
          </span>
          <p className="text-[11px] text-dark-muted mt-0.5">
            Upload trực tiếp file (.rbxm, .rbxmx, .rbxl, .luau, .zip tối đa 2.5 MB) hoặc dán link Google Drive / Mega.
          </p>
        </div>

        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs cursor-pointer transition-colors shadow-sm">
          <Upload className="w-3.5 h-3.5" />
          <span>Chọn File Từ Máy</span>
          <input
            ref={inputRef}
            type="file"
            accept=".rbxm,.rbxmx,.rbxl,.lua,.luau,.zip,.rar,.7z"
            className="hidden"
            onChange={(e) => {
              handleSelectedFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
      </div>

      {/* Drag & drop / Status box */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleSelectedFile(e.dataTransfer.files?.[0]);
        }}
        onClick={() => {
          if (!isUploadedData) inputRef.current?.click();
        }}
        className={`rounded-xl border border-dashed p-3 transition-colors ${
          dragging
            ? "border-sky-400 bg-sky-500/15"
            : isUploadedData
              ? "border-emerald-500/45 bg-emerald-500/10"
              : isExternalLink
                ? "border-sky-500/45 bg-sky-500/10"
                : "border-slate-700 bg-dark-bg/80 hover:border-sky-500/60 cursor-pointer"
        }`}
      >
        {isUploadedData ? (
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-bold text-emerald-300 truncate">
                  Đã đính kèm file: {fileName || `asset${fileFormat}`}
                </p>
                <p className="text-[10px] font-mono text-emerald-400/80">
                  Dung lượng: {fileSize || "Đã mã hóa"} · Khách bấm Tải về sẽ nhận đúng file này
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChange({ downloadUrl: "", fileSize: "" });
              }}
              className="px-2 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 border border-rose-500/30 text-[11px] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <X className="w-3 h-3" />
              <span>Gỡ file</span>
            </button>
          </div>
        ) : isExternalLink ? (
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Link2 className="w-4 h-4 text-sky-400 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-bold text-sky-300 truncate">
                  Đang dùng Link tải ngoài: {downloadUrl}
                </p>
                <p className="text-[10px] text-sky-400/80">
                  Tên hiển thị: {fileName || `asset${fileFormat}`} · Dung lượng: {fileSize || "Link ngoài"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChange({ downloadUrl: "" });
              }}
              className="px-2 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 border border-rose-500/30 text-[11px] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <X className="w-3 h-3" />
              <span>Gỡ link</span>
            </button>
          </div>
        ) : (
          <p className="text-[11px] text-center text-slate-400 py-1">
            Kéo &amp; thả tệp <strong>{fileFormat}</strong> vào đây hoặc bấm{" "}
            <strong className="text-sky-300">Chọn File Từ Máy</strong> (tối đa 2.5 MB).
          </p>
        )}
      </div>

      {uploadError && (
        <div className="p-2.5 rounded-lg bg-rose-500/15 border border-rose-500/35 text-rose-300 text-[11px] flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{uploadError}</span>
        </div>
      )}

      {/* External Download Link + File Metadata */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
        <div className="sm:col-span-6">
          <label className="block text-[11px] text-dark-muted mb-1">
            Hoặc Dán Link Tải (Google Drive, Mega, Discord...)
          </label>
          <input
            type="text"
            value={isUploadedData ? "" : downloadUrl}
            onChange={(e) =>
              onChange({ downloadUrl: e.target.value.trim() })
            }
            placeholder={
              isUploadedData
                ? "Đang dùng file upload trực tiếp ở trên"
                : "https://drive.google.com/file/d/..."
            }
            className="w-full px-3 py-1.5 bg-dark-bg border border-dark-border rounded-lg text-white text-xs"
          />
        </div>
        <div className="sm:col-span-4">
          <label className="block text-[11px] text-dark-muted mb-1">
            Tên File Tải Về
          </label>
          <input
            type="text"
            value={fileName}
            onChange={(e) => onChange({ fileName: e.target.value })}
            placeholder={`vd: tru_so_cong_an${fileFormat}`}
            className="w-full px-3 py-1.5 bg-dark-bg border border-dark-border rounded-lg text-white font-mono text-xs"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-[11px] text-dark-muted mb-1">
            Dung Lượng
          </label>
          <input
            type="text"
            value={fileSize}
            onChange={(e) => onChange({ fileSize: e.target.value })}
            placeholder="15 MB"
            className="w-full px-3 py-1.5 bg-dark-bg border border-dark-border rounded-lg text-white font-mono text-xs"
          />
        </div>
      </div>
    </div>
  );
}
