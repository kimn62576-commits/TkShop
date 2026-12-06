"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  MessageSquare,
  ShieldCheck,
  Zap,
  X,
  Play,
  ExternalLink,
  Gift,
  Sparkles,
} from "lucide-react";
import MiniLiveChatWidget from "@/components/support/MiniLiveChatWidget";

export default function FloatingShopBadge() {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"CHAT" | "INFO">("CHAT");
  const [isVideoOpen, setIsVideoOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    const onOpenChat = () => {
      setActiveTab("CHAT");
      setIsOpen(true);
    };
    window.addEventListener("openLiveSupportChat", onOpenChat);
    return () => window.removeEventListener("openLiveSupportChat", onOpenChat);
  }, []);

  return (
    <>
      {/* Widget Hỗ Trợ Live Chat & Thông Tin Góc Dưới Phải */}
      <div className="fixed bottom-3 right-3 sm:bottom-5 sm:right-5 z-40 flex flex-col items-end">
        {isOpen && (
          <div className="mb-3 w-[calc(100vw-1.5rem)] max-w-[380px] rounded-2xl bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-sky-500/35 shadow-2xl overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-200">
            {/* Header Widget */}
            <div className="px-3.5 py-2.5 bg-gradient-to-r from-[#0F172A] via-[#162340] to-[#0F172A] border-b border-slate-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <img
                  src="/gifs/cyber-mascot.gif"
                  alt="TKSHOP Live"
                  className="h-7 w-7 object-contain shrink-0"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-black text-white truncate">
                      Hỗ Trợ Trực Tuyến
                    </span>
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                  </div>
                  <span className="text-[10px] font-mono text-sky-300 block">
                    Realtime · Phản hồi nhanh 24/7
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="text-slate-300 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
                aria-label="Đóng bảng hỗ trợ"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Tabs */}
            <div className="grid grid-cols-2 bg-slate-100 dark:bg-[#0D1528] border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setActiveTab("CHAT")}
                className={`py-2 flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  activeTab === "CHAT"
                    ? "bg-white dark:bg-[#0B1222] text-sky-600 dark:text-sky-400 border-b-2 border-sky-500"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Live Chat</span>
                {unreadCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[9px] font-black leading-none">
                    {unreadCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("INFO")}
                className={`py-2 flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  activeTab === "INFO"
                    ? "bg-white dark:bg-[#0B1222] text-sky-600 dark:text-sky-400 border-b-2 border-sky-500"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Về TKSHOP</span>
              </button>
            </div>

            {activeTab === "CHAT" ? (
              <MiniLiveChatWidget
                isOpen={isOpen && activeTab === "CHAT"}
                onUnreadCountChange={setUnreadCount}
              />
            ) : (
              <div className="p-3.5 space-y-3 bg-slate-50 dark:bg-[#0B1222]">
                <div className="relative aspect-[2.4/1] rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 bg-black">
                  <video
                    src="/tkshop-video.mp4"
                    autoPlay
                    loop
                    muted
                    playsInline
                    className="w-full h-full object-cover scale-[1.25] object-center"
                  />
                  <div className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/80 text-[9px] font-mono text-sky-300 border border-slate-700">
                    VIDEO HOẠT HỌA GỐC
                  </div>
                </div>

                <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                  <div className="flex items-start gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />
                    <p className="leading-relaxed">
                      <strong className="text-slate-900 dark:text-white">100% Không Backdoor:</strong> Quét mã độc thủ công trước khi đăng bán.
                    </p>
                  </div>
                  <div className="flex items-start gap-2">
                    <Zap className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
                    <p className="leading-relaxed">
                      <strong className="text-slate-900 dark:text-white">Nạp Tự Động 24/7:</strong> VietQR +20% cộng ví trong 5–15 giây.
                    </p>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsOpen(false);
                      setIsVideoOpen(true);
                    }}
                    className="w-full flex items-center justify-center gap-2 py-2 rounded-lg bg-white dark:bg-[#131E36] hover:bg-blue-50 dark:hover:bg-[#1A2947] border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-900 dark:text-white transition-colors cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 text-sky-500" />
                    <span>Xem Video Trailer TKSHOP.VN</span>
                  </button>

                  <div className="flex items-center justify-between text-[11px] px-1">
                    <Link
                      href="/gacha#giftcode"
                      onClick={() => setIsOpen(false)}
                      className="text-amber-500 font-bold hover:underline flex items-center gap-1"
                    >
                      <Gift className="w-3.5 h-3.5" />
                      Nhập Giftcode
                    </Link>
                    <Link
                      href="/dashboard/affiliate"
                      onClick={() => setIsOpen(false)}
                      className="text-sky-500 font-semibold hover:underline flex items-center gap-1"
                    >
                      Mời Bạn +5% <ExternalLink className="w-3 h-3" />
                    </Link>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Nút Kích Hoạt Góc Dưới */}
        <button
          type="button"
          onClick={() => setIsOpen((v) => !v)}
          aria-label="Mở Live Chat Hỗ Trợ TKSHOP"
          className="group relative flex items-center gap-2 p-1.5 sm:px-3.5 sm:py-2 rounded-full bg-white/95 hover:bg-blue-50 dark:bg-[#0D1528]/95 dark:hover:bg-[#162036] border border-slate-200 dark:border-sky-500/40 hover:border-[#38BDF8] shadow-2xl backdrop-blur-md transition-all duration-200 cursor-pointer"
        >
          {unreadCount > 0 && (
            <span className="absolute -top-1.5 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-rose-500 text-white text-[10px] font-black flex items-center justify-center shadow-lg animate-bounce">
              {unreadCount}
            </span>
          )}
          <img
            src="/gifs/cyber-mascot.gif"
            alt="TKSHOP Mascot"
            className="h-8 w-8 object-contain transition-transform group-hover:scale-110"
          />
          <div className="hidden sm:flex items-center gap-1.5 text-xs font-bold">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-slate-900 dark:text-white">Live Chat</span>
          </div>
          <span className="hidden sm:inline-block text-[10px] font-mono px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-400/30 text-blue-600 dark:text-sky-300 font-bold">
            24/7
          </span>
        </button>
      </div>

      {/* Modal Video Trailer */}
      {isVideoOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative w-full max-w-3xl rounded-xl bg-slate-100 dark:bg-[#0D1528] border border-slate-200 dark:border-[#263554] overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-4 py-3 bg-white dark:bg-[#090E1A] border-b border-slate-200 dark:border-[#263554]">
              <div className="flex items-center gap-2.5">
                <img src="/tkshop-logo.png" alt="TKSHOP.VN" className="h-6 w-auto object-contain" />
                <span className="text-xs font-mono font-medium text-slate-900 dark:text-white">
                  TKSHOP.VN — OFFICIAL VIDEO SHOWCASE
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsVideoOpen(false)}
                className="text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white p-1 rounded hover:bg-blue-50 dark:hover:bg-[#162036] transition-colors cursor-pointer"
                aria-label="Đóng video"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="relative aspect-video bg-black flex items-center justify-center">
              <video
                src="/tkshop-video.mp4"
                controls
                autoPlay
                className="w-full h-full object-contain"
              />
            </div>
            <div className="p-4 bg-slate-100 dark:bg-[#0D1528] flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
              <span>Cung cấp tài nguyên Roblox Studio chất lượng cao giá sinh viên</span>
              <Link
                href="/marketplace"
                onClick={() => setIsVideoOpen(false)}
                className="px-4 py-2 rounded-md bg-[#38BDF8] hover:bg-[#0EA5E9] text-[#0B111E] font-semibold transition-colors"
              >
                Khám Phá Cửa Hàng Ngay
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
