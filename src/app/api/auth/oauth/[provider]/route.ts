import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import {
  getOAuthProviderCredentials,
  OAUTH_PROVIDERS,
  OAuthProvider,
} from "@/lib/oauth-config";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: { provider: string } }
) {
  const provider = params.provider.toLowerCase() as OAuthProvider;

  if (!OAUTH_PROVIDERS.includes(provider)) {
    return NextResponse.redirect(
      new URL(`/login?error=${encodeURIComponent(`Nhà cung cấp đăng nhập "${params.provider}" không được hỗ trợ.`)}`, req.url)
    );
  }

  // Tự động nhận diện host / domain (Hỗ trợ cả localhost lẫn domain production có HTTPS)
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || "localhost:3000";
  const proto = req.headers.get("x-forwarded-proto") || (host.includes("localhost") ? "http" : "https");
  const baseUrl = `${proto}://${host}`;
  const callbackUrl = `${baseUrl}/api/auth/callback/${provider}`;

  // Tạo CSRF State ngẫu nhiên bằng mật mã học (Cryptographically Secure)
  const state = crypto.randomBytes(24).toString("hex");
  const { clientId, configured } = await getOAuthProviderCredentials(provider);

  let authUrl: string | null = null;
  let missingConfigMessage: string | null = null;

  if (!configured) {
    missingConfigMessage = `Chức năng đăng nhập nhanh ${provider.toUpperCase()} chưa được bật. Quản trị viên cần điền Client ID & Secret trong Cài Đặt Hệ Thống (/admin/settings).`;
  } else {
    switch (provider) {
      case "google": {
        const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
        url.searchParams.set("client_id", clientId);
        url.searchParams.set("redirect_uri", callbackUrl);
        url.searchParams.set("response_type", "code");
        url.searchParams.set("scope", "openid email profile");
        url.searchParams.set("access_type", "offline");
        url.searchParams.set("prompt", "select_account");
        url.searchParams.set("state", state);
        authUrl = url.toString();
        break;
      }

      case "discord": {
        const url = new URL("https://discord.com/api/oauth2/authorize");
        url.searchParams.set("client_id", clientId);
        url.searchParams.set("redirect_uri", callbackUrl);
        url.searchParams.set("response_type", "code");
        url.searchParams.set("scope", "identify email");
        url.searchParams.set("prompt", "consent");
        url.searchParams.set("state", state);
        authUrl = url.toString();
        break;
      }

      case "facebook": {
        const url = new URL("https://www.facebook.com/v19.0/dialog/oauth");
        url.searchParams.set("client_id", clientId);
        url.searchParams.set("redirect_uri", callbackUrl);
        url.searchParams.set("response_type", "code");
        url.searchParams.set("scope", "email,public_profile");
        url.searchParams.set("state", state);
        authUrl = url.toString();
        break;
      }

      case "github": {
        const url = new URL("https://github.com/login/oauth/authorize");
        url.searchParams.set("client_id", clientId);
        url.searchParams.set("redirect_uri", callbackUrl);
        url.searchParams.set("scope", "read:user user:email");
        url.searchParams.set("state", state);
        authUrl = url.toString();
        break;
      }

      case "microsoft": {
        const url = new URL("https://login.microsoftonline.com/common/oauth2/v2.0/authorize");
        url.searchParams.set("client_id", clientId);
        url.searchParams.set("redirect_uri", callbackUrl);
        url.searchParams.set("response_type", "code");
        url.searchParams.set("scope", "openid email profile User.Read");
        url.searchParams.set("prompt", "select_account");
        url.searchParams.set("state", state);
        authUrl = url.toString();
        break;
      }
    }
  }

  // Nếu chưa cấu hình thông tin định danh, chuyển hướng về trang đăng nhập với thông báo hướng dẫn
  if (missingConfigMessage || !authUrl) {
    return NextResponse.redirect(
      new URL(`/login?error=${encodeURIComponent(missingConfigMessage || "Thiếu thông tin cấu hình nhà cung cấp OAuth.")}`, req.url)
    );
  }

  // Tạo phản hồi chuyển hướng tới trang xác thực chính thức của nhà cung cấp
  const response = NextResponse.redirect(authUrl);

  // Lưu state vào HttpOnly cookie bảo vệ chống CSRF (hết hạn sau 10 phút)
  // Chỉ bật Secure khi chạy trên kết nối HTTPS thực tế để cookie hoạt động trơn tru trên cả http://localhost
  const isSecure = proto === "https";
  response.cookies.set(`oauth_state_${provider}`, state, {
    httpOnly: true,
    secure: isSecure,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 10,
  });

  return response;
}
