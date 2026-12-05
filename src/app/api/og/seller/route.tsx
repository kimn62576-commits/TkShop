import { NextRequest } from "next/server";
import { ImageResponse } from "next/og";

export const runtime = "edge";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { searchParams, origin } = new URL(req.url);
  const id = searchParams.get("id") || "";

  let data: any = null;
  if (id) {
    try {
      const res = await fetch(
        `${origin}/api/og/data?type=seller&id=${encodeURIComponent(id)}`,
        { cache: "no-store" }
      );
      if (res.ok) data = await res.json();
    } catch {
      data = null;
    }
  }

  const displayName = data?.displayName || "TKSHOP Verified Creator";
  const bio =
    data?.bio ||
    "Nhà phát triển Script, Model & Map Roblox Studio chính hãng tại TKSHOP.VN.";
  const productCount = data?.productCount ?? 0;
  const totalSales = data?.totalSales ?? 0;
  const followers = data?.followers ?? 0;
  const avgRating = data?.avgRating || "5.0";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "54px 64px",
          background: "linear-gradient(135deg, #050912 0%, #101B38 60%, #071120 100%)",
          color: "#FFFFFF",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div
            style={{
              display: "flex",
              padding: "10px 20px",
              borderRadius: "999px",
              background: "rgba(16, 185, 129, 0.16)",
              border: "1px solid rgba(16, 185, 129, 0.45)",
              color: "#34D399",
              fontSize: "19px",
              fontWeight: 800,
            }}
          >
            <span>VERIFIED CREATOR STOREFRONT · TKSHOP.VN</span>
          </div>
          {data?.robloxUsername && (
            <span style={{ fontSize: "20px", color: "#38BDF8", fontWeight: 700 }}>
              @{data.robloxUsername}
            </span>
          )}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div style={{ fontSize: "58px", fontWeight: 900, lineHeight: 1.15 }}>
            {displayName}
          </div>
          <div style={{ fontSize: "24px", color: "#94A3B8", lineHeight: 1.4 }}>
            {String(bio).slice(0, 120)}
          </div>
        </div>

        <div style={{ display: "flex", gap: "24px" }}>
          {[
            { label: "SẢN PHẨM", value: String(productCount), color: "#38BDF8" },
            { label: "LƯỢT MUA", value: String(totalSales), color: "#34D399" },
            { label: "ĐÁNH GIÁ", value: `★ ${avgRating}`, color: "#FBBF24" },
            { label: "NGƯỜI THEO DÕI", value: String(followers), color: "#A78BFA" },
          ].map((stat) => (
            <div
              key={stat.label}
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                gap: "6px",
                padding: "20px 24px",
                borderRadius: "20px",
                background: "rgba(15, 25, 45, 0.9)",
                border: "1px solid rgba(56, 189, 248, 0.25)",
              }}
            >
              <span style={{ fontSize: "14px", color: "#94A3B8", fontWeight: 700 }}>
                {stat.label}
              </span>
              <span style={{ fontSize: "34px", color: stat.color, fontWeight: 900 }}>
                {stat.value}
              </span>
            </div>
          ))}
        </div>
      </div>
    ),
    { width: 1200, height: 630 }
  );
}
