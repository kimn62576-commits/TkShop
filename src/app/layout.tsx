import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import AtmosphericBackground from "@/components/common/AtmosphericBackground";
import SmoothScroll from "@/components/motion/SmoothScroll";
import CustomCursor from "@/components/motion/CustomCursor";
import { PresenceTracker } from "@/components/PresenceTracker";
import { CartProvider } from "@/components/cart/CartContext";
import CartDrawer from "@/components/cart/CartDrawer";
import RefTracker from "@/components/common/RefTracker";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
});

const rawSiteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "").trim();
const isLocalhostUrl =
  !rawSiteUrl || rawSiteUrl.includes("localhost") || rawSiteUrl.includes("127.0.0.1");
const prodDomain = (
  process.env.VERCEL_PROJECT_PRODUCTION_URL ||
  process.env.VERCEL_URL ||
  "tk-shop-sooty.vercel.app"
).replace(/^https?:\/\//, "");
const SITE_URL =
  process.env.NODE_ENV === "production" && isLocalhostUrl
    ? `https://${prodDomain}`
    : isLocalhostUrl
      ? "https://tk-shop-sooty.vercel.app"
      : rawSiteUrl;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "TKSHOP.VN | Shop Model, Script & Map Roblox Giá Rẻ Uy Tín #1",
  description:
    "Hệ thống sàn thương mại điện tử cung cấp Framework ACS, Luau Scripts, Hệ thống RPG, UI Kits và Bản đồ chất lượng cao dành cho Roblox Studio kèm License Key chống leak.",
  openGraph: {
    title: "TKSHOP.VN | Shop Model & Script Roblox Studio Uy Tín #1",
    description:
      "ACS Frameworks, Luau Scripts, Maps & UI Kits chuẩn Roblox Studio. Nạp VietQR +20% tự động, cấp License & Watermark chống leak tức thì.",
    siteName: "TKSHOP.VN",
    locale: "vi_VN",
    type: "website",
    images: [{ url: "/api/og/site", width: 1200, height: 630, alt: "TKSHOP.VN" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "TKSHOP.VN | Shop Model & Script Roblox Studio Uy Tín #1",
    description:
      "Tải ngay Framework, Luau Scripts, Maps & UI Kits chất lượng cao cho Roblox Studio.",
    images: ["/api/og/site"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#38BDF8",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                const savedTheme = localStorage.getItem('tkshop_theme');
                if (savedTheme === 'light') {
                  document.documentElement.classList.remove('dark');
                } else {
                  document.documentElement.classList.add('dark');
                }
              } catch (e) {
                document.documentElement.classList.add('dark');
              }
            `,
          }}
        />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} font-sans antialiased text-slate-800 dark:text-slate-100 relative min-h-screen selection:bg-blue-500 selection:text-white transition-colors duration-300`}
      >
        <CartProvider>
          <RefTracker />
          <SmoothScroll>
            {/* Con trỏ chuột tương tác tuỳ biến (Custom Cursor) */}
            <CustomCursor />
            <PresenceTracker />

            {/* Nền Đồ Họa Tự Động Thích Ứng Theo Chế Độ Dark / Light Mode */}
            <AtmosphericBackground />

            {/* Nội Dung Trang Web Nằm Nổi Phía Trên */}
            <div className="relative z-10 flex flex-col min-h-[100dvh] w-full overflow-x-clip">
              {children}
            </div>
          </SmoothScroll>
          <CartDrawer />
        </CartProvider>
      </body>
    </html>
  );
}
