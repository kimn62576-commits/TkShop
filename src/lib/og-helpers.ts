export async function fetchSafeOgImageDataUrl(
  rawUrl?: string | null
): Promise<string | null> {
  const url = (rawUrl || "").trim();
  if (!url) return null;

  // Satori hỗ trợ PNG/JPEG/GIF/WebP data URI hoặc HTTP(S)
  if (url.startsWith("data:image/png") || url.startsWith("data:image/jpeg")) {
    return url.length <= 450000 ? url : null;
  }

  if (!url.startsWith("https://") && !url.startsWith("http://")) {
    return null;
  }

  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(2500),
      headers: { "User-Agent": "TKSHOP-OG-Generator/1.0" },
    });
    if (!res.ok) return null;
    const ct = (res.headers.get("content-type") || "").toLowerCase();
    if (!ct.includes("png") && !ct.includes("jpeg") && !ct.includes("jpg")) {
      return null;
    }
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.byteLength === 0 || buf.byteLength > 900 * 1024) return null;
    const mime = ct.includes("png") ? "image/png" : "image/jpeg";
    return `data:${mime};base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}

export function formatOgVnd(amount: number): string {
  return `${Math.round(amount).toLocaleString("en-US").replace(/,/g, ".")}đ`;
}
