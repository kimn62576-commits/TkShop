"use client";

import React, { useState, useEffect } from "react";
import { Loader2, AlertCircle } from "lucide-react";

type ProviderStatus = Record<"google" | "discord" | "github" | "facebook" | "microsoft", boolean>;

export default function SocialAuthButtons() {
  const [activeProvider, setActiveProvider] = useState<string | null>(null);
  const [status, setStatus] = useState<ProviderStatus | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    fetch("/api/auth/oauth/providers", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (mounted && d?.providers) setStatus(d.providers);
      })
      .catch(() => null);
    return () => {
      mounted = false;
    };
  }, []);

  const handleOAuthLogin = (provider: keyof ProviderStatus) => {
    setNotice(null);
    if (status && !status[provider]) {
      setNotice(
        `Đăng nhập 1-Click bằng ${provider.toUpperCase()} chưa được bật Key. Admin có thể dán Client ID & Secret tại /admin/settings.`
      );
      return;
    }
    setActiveProvider(provider);
    window.location.href = `/api/auth/oauth/${provider}`;
  };

  return (
    <div className="space-y-2.5">
      {notice && (
        <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-300 flex items-start gap-2">
          <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
          <span>{notice}</span>
        </div>
      )}

      {/* Google + Discord 1-Click ưu tiên */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => handleOAuthLogin("google")}
          disabled={!!activeProvider}
          className="w-full relative flex items-center justify-center gap-2.5 py-2.5 px-3 rounded-xl bg-slate-900/90 hover:bg-slate-800/90 border border-slate-700/80 hover:border-sky-500/60 text-xs sm:text-sm font-semibold text-slate-100 transition-all duration-200 shadow-sm hover:shadow-md disabled:opacity-60 cursor-pointer"
        >
          {activeProvider === "google" ? (
            <Loader2 className="w-4 h-4 animate-spin text-sky-400" />
          ) : (
            <svg className="w-4 h-4 flex-shrink-0" viewBox="0 0 24 24">
              <path fill="#EA4335" d="M12 5c1.54 0 2.9.56 3.96 1.48l2.95-2.95C17.09 1.83 14.7 1 12 1 7.39 1 3.49 3.65 1.57 7.51l3.52 2.73C6.01 7.27 8.76 5 12 5z" />
              <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58l3.72 2.88c2.18-2.01 3.7-4.99 3.7-8.7z" />
              <path fill="#FBBC05" d="M5.09 14.76c-.24-.73-.38-1.5-.38-2.31s.14-1.58.38-2.31L1.57 7.41C.57 9.4 0 11.64 0 14.05s.57 4.65 1.57 6.64l3.52-2.73-.001-3.2z" />
              <path fill="#34A853" d="M12 23c3.24 0 5.95-1.08 7.93-2.91l-3.72-2.88c-1.07.72-2.45 1.15-4.21 1.15-3.24 0-5.99-2.27-6.91-5.24L1.57 15.85C3.49 19.71 7.39 23 12 23z" />
            </svg>
          )}
          <span>Google 1-Click</span>
          {status?.google && (
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" title="Đã kết nối" />
          )}
        </button>

        <button
          type="button"
          onClick={() => handleOAuthLogin("discord")}
          disabled={!!activeProvider}
          className="w-full relative flex items-center justify-center gap-2.5 py-2.5 px-3 rounded-xl bg-[#5865F2]/15 hover:bg-[#5865F2]/25 border border-[#5865F2]/40 hover:border-[#5865F2] text-xs sm:text-sm font-semibold text-white transition-all duration-200 shadow-sm hover:shadow-md disabled:opacity-60 cursor-pointer"
        >
          {activeProvider === "discord" ? (
            <Loader2 className="w-4 h-4 animate-spin text-[#8B97FF]" />
          ) : (
            <svg className="w-4 h-4 flex-shrink-0 fill-[#7B88FF]" viewBox="0 0 24 24">
              <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.929 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.893.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
            </svg>
          )}
          <span>Discord 1-Click</span>
          {status?.discord && (
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" title="Đã kết nối" />
          )}
        </button>
      </div>

      {/* Các nhà cung cấp phụ chỉ hiện nếu Admin đã cấu hình */}
      {status && (status.github || status.facebook || status.microsoft) && (
        <div className="flex flex-wrap gap-2">
          {status.github && (
            <button
              type="button"
              onClick={() => handleOAuthLogin("github")}
              disabled={!!activeProvider}
              className="flex-1 min-w-[90px] py-2 px-3 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 text-xs font-medium text-slate-200 cursor-pointer"
            >
              GitHub
            </button>
          )}
          {status.facebook && (
            <button
              type="button"
              onClick={() => handleOAuthLogin("facebook")}
              disabled={!!activeProvider}
              className="flex-1 min-w-[90px] py-2 px-3 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 text-xs font-medium text-slate-200 cursor-pointer"
            >
              Facebook
            </button>
          )}
          {status.microsoft && (
            <button
              type="button"
              onClick={() => handleOAuthLogin("microsoft")}
              disabled={!!activeProvider}
              className="flex-1 min-w-[90px] py-2 px-3 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 text-xs font-medium text-slate-200 cursor-pointer"
            >
              Microsoft
            </button>
          )}
        </div>
      )}
    </div>
  );
}
