import { NextRequest } from "next/server";
import { ImageResponse } from "next/og";

export const runtime = "edge";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { searchParams, origin } = new URL(req.url);
  const slug = searchParams.get("slug") || "";

  let data: any = null;
  if (slug) {
    try {
      const res = await fetch(
        `${origin}/api/og/data?type=product&slug=${encodeURIComponent(slug)}`,
        { cache: "no-store" }
      );
      if (res.ok) data = await res.json();
    } catch {
      data = null;
    }
  }

  if (!data?.found) {
    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: "16px",
            background: "linear-gradient(135deg, #050912 0%, #0F1A33 100%)",
            color: "#FFFFFF",
            fontFamily: "sans-serif",
          }}
        >
          <span style={{ fontSize: "48px", fontWeight: 900 }}>TKSHOP.VN</span>
          <span style={{ fontSize: "24px", color: "#38BDF8" }}>
            ROBLOX STUDIO SCRIPTS & MODELS MARKETPLACE
          </span>
        </div>
      ),
      { width: 1200, height: 630 }
    );
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "48px 54px",
          background: "linear-gradient(135deg, #050912 0%, #0F1A33 60%, #091326 100%)",
          color: "#F8FAFC",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div
              style={{
                display: "flex",
                padding: "8px 16px",
                borderRadius: "999px",
                background: "rgba(56, 189, 248, 0.16)",
                border: "1px solid rgba(56, 189, 248, 0.45)",
                color: "#38BDF8",
                fontSize: "18px",
                fontWeight: 700,
              }}
            >
              <span>TKSHOP.VN · {data.categoryName}</span>
            </div>
            {data.flash && (
              <div
                style={{
                  display: "flex",
                  padding: "8px 16px",
                  borderRadius: "999px",
                  background: "#E11D48",
                  color: "#FFFFFF",
                  fontSize: "18px",
                  fontWeight: 800,
                }}
              >
                <span>FLASH SALE</span>
              </div>
            )}
          </div>
          <div
            style={{
              display: "flex",
              padding: "8px 16px",
              borderRadius: "999px",
              background: "rgba(16, 185, 129, 0.15)",
              border: "1px solid rgba(16, 185, 129, 0.4)",
              color: "#34D399",
              fontSize: "17px",
              fontWeight: 700,
            }}
          >
            <span>{data.fileFormat} · ANTI-LEAK DRM</span>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "36px",
            flex: 1,
            marginTop: "24px",
            marginBottom: "24px",
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              flex: 1,
              gap: "16px",
            }}
          >
            <div style={{ fontSize: "46px", fontWeight: 900, lineHeight: 1.15, color: "#FFFFFF" }}>
              {String(data.title).slice(0, 72)}
            </div>
            <div style={{ fontSize: "22px", color: "#94A3B8", lineHeight: 1.35 }}>
              {String(data.subtitle).slice(0, 110)}
            </div>
            <div style={{ display: "flex", alignItems: "baseline", gap: "18px", marginTop: "8px" }}>
              <span
                style={{
                  fontSize: "48px",
                  fontWeight: 900,
                  color: data.flash ? "#FB7185" : "#38BDF8",
                }}
              >
                {data.priceText}
              </span>
              {data.strikeText && (
                <span style={{ fontSize: "26px", color: "#64748B", textDecoration: "line-through" }}>
                  {data.strikeText}
                </span>
              )}
            </div>
          </div>

          <div
            style={{
              width: "390px",
              height: "280px",
              borderRadius: "24px",
              overflow: "hidden",
              border: "2px solid rgba(56, 189, 248, 0.35)",
              background: "#0B1222",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            {data.thumbDataUrl ? (
              <img
                src={data.thumbDataUrl}
                alt={data.title}
                style={{ width: "100%", height: "100%", objectFit: "contain" }}
              />
            ) : (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: "10px",
                  color: "#38BDF8",
                  fontSize: "26px",
                  fontWeight: 800,
                }}
              >
                <span>{data.fileFormat}</span>
                <span style={{ fontSize: "16px", color: "#94A3B8" }}>VERIFIED ASSET</span>
              </div>
            )}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(148, 163, 184, 0.25)",
            paddingTop: "20px",
            fontSize: "19px",
            color: "#CBD5E1",
          }}
        >
          <span>
            Creator: {data.creatorName} · Đánh giá: ★ {data.ratingAverage} · Đã bán:{" "}
            {data.salesCount}
          </span>
          <span style={{ color: "#38BDF8", fontWeight: 700 }}>TKSHOP.VN</span>
        </div>
      </div>
    ),
    { width: 1200, height: 630 }
  );
}
