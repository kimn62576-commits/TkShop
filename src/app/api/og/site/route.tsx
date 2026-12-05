import { ImageResponse } from "next/og";

export const runtime = "edge";
export const dynamic = "force-dynamic";

export async function GET() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px",
          background: "linear-gradient(135deg, #050912 0%, #0D182F 55%, #071120 100%)",
          color: "#F8FAFC",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              padding: "10px 20px",
              borderRadius: "999px",
              background: "rgba(56, 189, 248, 0.14)",
              border: "1px solid rgba(56, 189, 248, 0.45)",
              color: "#38BDF8",
              fontSize: "20px",
              fontWeight: 700,
            }}
          >
            <span>TKSHOP.VN · ROBLOX ASSET MARKETPLACE</span>
          </div>
          <div
            style={{
              display: "flex",
              padding: "10px 18px",
              borderRadius: "999px",
              background: "rgba(16, 185, 129, 0.14)",
              border: "1px solid rgba(16, 185, 129, 0.4)",
              color: "#34D399",
              fontSize: "18px",
              fontWeight: 700,
            }}
          >
            <span>DRM ANTI-LEAK + VIETQR 24/7</span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div style={{ fontSize: "60px", fontWeight: 900, lineHeight: 1.12, color: "#FFFFFF" }}>
            SÀN ASSET, SCRIPT & MODEL ROBLOX UY TÍN #1
          </div>
          <div style={{ fontSize: "26px", color: "#94A3B8", lineHeight: 1.4 }}>
            ACS Combat Frameworks · Luau Scripts · Cyberpunk Maps · UI Kits · Cấp License Key & Watermark tự động tức thì.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(148, 163, 184, 0.25)",
            paddingTop: "24px",
            fontSize: "20px",
            color: "#CBD5E1",
          }}
        >
          <span>Nạp VietQR +20% · Gạch thẻ cào tự động · Hoa hồng Seller 80%</span>
          <span style={{ color: "#38BDF8", fontWeight: 700 }}>tk-shop-sooty.vercel.app</span>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
    }
  );
}
