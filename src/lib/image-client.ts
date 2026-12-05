"use client";

/**
 * Nén ảnh ở trình duyệt về kích thước gọn (~100-300KB) để upload nhanh và lưu an toàn.
 */
export async function compressImageFileToDataUrl(
  file: File,
  options?: { maxWidth?: number; quality?: number; maxBytes?: number }
): Promise<string> {
  const maxWidth = options?.maxWidth ?? 1280;
  const quality = options?.quality ?? 0.82;
  const maxBytes = options?.maxBytes ?? 420 * 1024;

  if (!file.type.startsWith("image/")) {
    throw new Error("Chỉ hỗ trợ file ảnh (PNG, JPG, WebP, GIF).");
  }

  // Giữ nguyên GIF nhỏ để không mất hiệu ứng động
  if (file.type === "image/gif" && file.size <= maxBytes) {
    return fileToDataUrl(file);
  }

  const rawDataUrl = await fileToDataUrl(file);
  const img = await loadImage(rawDataUrl);

  const scale = img.width > maxWidth ? maxWidth / img.width : 1;
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return rawDataUrl;

  ctx.drawImage(img, 0, 0, width, height);

  let output = canvas.toDataURL("image/webp", quality);
  if (!output.startsWith("data:image/webp")) {
    output = canvas.toDataURL("image/jpeg", quality);
  }

  if (output.length > maxBytes * 1.37) {
    output = canvas.toDataURL("image/jpeg", 0.68);
  }

  return output;
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Không thể đọc file ảnh."));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("File ảnh bị lỗi hoặc không hợp lệ."));
    img.src = src;
  });
}
