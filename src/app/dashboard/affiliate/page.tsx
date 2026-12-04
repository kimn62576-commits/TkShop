"use client";

import React, { useState, useEffect } from "react";
import { Gift, Copy, Check, Users, TrendingUp, Sparkles } from "lucide-react";
import { formatVND, formatDate } from "@/lib/utils";

export default function AffiliateDashboardPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch("/api/affiliate", { cache: "no-store" });
        if (res.ok) {
          setData(await res.json());
        }
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const siteOrigin =
    typeof window !== "undefined" ? window.location.origin : "https://tk-shop-sooty.vercel.app";
  const shareUrl = data?.referralCode
    ? `${siteOrigin}/register?ref=${data.referralCode}`
    : "";

  const handleCopy = () => {
    if (!shareUrl) return;
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) {
    return (
      <div className="text-xs font-mono text-[#929BAA]">
        Đang tải dữ liệu Cộng Tác Viên & Hoa Hồng...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <img src="/gifs/coin-spin.gif" alt="Affiliate" className="w-11 h-11 object-contain" />
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold text-[#F1F3F6] tracking-tight">
              Giới Thiệu Bạn Bè & Nhận 5% Hoa Hồng
            </h1>
            <p className="text-xs text-[#929BAA] mt-0.5">
              Chia sẻ link đăng ký cho bạn bè Roblox Dev — nhận ngay 5% giá trị mỗi đơn hàng bạn bè mua vào ví tiền!
            </p>
          </div>
        </div>
      </div>

      {/* Share Card */}
      <div className="bg-gradient-to-br from-[#162036] to-[#0F172A] border border-amber-500/30 rounded-xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase text-amber-400 font-bold">
              <Sparkles className="w-3.5 h-3.5" />
              Mã Giới Thiệu Độc Quyền Của Bạn
            </span>
            <p className="text-lg font-black font-mono text-white tracking-wider">
              {data?.referralCode || "TKS-REF"}
            </p>
          </div>

          <div className="flex-1 max-w-xl flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              readOnly
              value={shareUrl}
              className="flex-1 px-3 py-2 rounded-lg bg-[#0B111E] border border-[#263554] text-xs font-mono text-[#38BDF8]"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="px-4 py-2 rounded-lg bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? "Đã Sao Chép Link!" : "Sao Chép Link Mời"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl bg-[#162036] border border-[#263554] flex items-center gap-3">
          <Users className="w-8 h-8 text-sky-400 flex-shrink-0" />
          <div>
            <span className="text-[10px] font-mono uppercase text-[#929BAA] block">
              Bạn Bè Đã Mời
            </span>
            <strong className="text-lg font-mono text-white">{data?.invitedCount || 0}</strong>
          </div>
        </div>
        <div className="p-4 rounded-xl bg-[#162036] border border-[#263554] flex items-center gap-3">
          <TrendingUp className="w-8 h-8 text-emerald-400 flex-shrink-0" />
          <div>
            <span className="text-[10px] font-mono uppercase text-[#929BAA] block">
              Đơn Hàng Phát Sinh
            </span>
            <strong className="text-lg font-mono text-white">{data?.totalOrders || 0}</strong>
          </div>
        </div>
        <div className="p-4 rounded-xl bg-[#162036] border border-amber-500/30 flex items-center gap-3">
          <img src="/gifs/gift-cart.gif" alt="Reward" className="w-9 h-9 object-contain flex-shrink-0" />
          <div>
            <span className="text-[10px] font-mono uppercase text-amber-400 block">
              Tổng Hoa Hồng Đã Nhận (5%)
            </span>
            <strong className="text-lg font-mono text-amber-400">
              {formatVND(data?.totalEarned || 0)}
            </strong>
          </div>
        </div>
      </div>

      {/* History Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#162036] border border-[#263554] rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#263554] text-xs font-bold text-white flex items-center gap-2">
            <Gift className="w-4 h-4 text-amber-400" />
            <span>Lịch Sử Hoa Hồng Tự Động (+5%)</span>
          </div>
          {!data?.commissions || data.commissions.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#929BAA]">
              Chưa có hoa hồng nào. Chia sẻ link giới thiệu để bắt đầu kiếm thu nhập thụ động!
            </div>
          ) : (
            <div className="divide-y divide-[#263554] text-xs">
              {data.commissions.map((c: any) => (
                <div key={c.id} className="p-3.5 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-white">
                      {c.buyerName} · <span className="font-mono text-sky-400">{c.orderNumber}</span>
                    </p>
                    <p className="text-[10px] text-[#929BAA] font-mono">
                      Đơn {formatVND(c.orderAmount)} · {formatDate(c.createdAt)}
                    </p>
                  </div>
                  <span className="font-mono font-bold text-emerald-400">
                    +{formatVND(c.commissionAmount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-[#162036] border border-[#263554] rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#263554] text-xs font-bold text-white flex items-center gap-2">
            <Users className="w-4 h-4 text-sky-400" />
            <span>Thành Viên Đăng Ký Qua Link Của Bạn</span>
          </div>
          {!data?.invitedUsers || data.invitedUsers.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#929BAA]">
              Chưa có thành viên nào sử dụng mã mời của bạn.
            </div>
          ) : (
            <div className="divide-y divide-[#263554] text-xs">
              {data.invitedUsers.map((u: any) => (
                <div key={u.id} className="p-3.5 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-white">{u.displayName}</p>
                    <p className="text-[10px] font-mono text-[#929BAA]">{u.maskedEmail}</p>
                  </div>
                  <span className="text-[10px] font-mono text-[#626D7D]">
                    {formatDate(u.createdAt)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
