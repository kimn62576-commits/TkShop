"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Gift, Sparkles, CheckCircle2, AlertCircle, RefreshCw, History } from "lucide-react";
import { formatDate, formatVND } from "@/lib/utils";
import { emitRealtimeEvent } from "@/hooks/useRealtimeSync";

interface GiftcodeRedeemBoxProps {
  loggedIn?: boolean;
  onRedeemed?: (result: {
    code: string;
    title: string;
    rewardText: string;
    newBalance: number;
    newSpinTickets: number;
  }) => void;
  compact?: boolean;
}

export default function GiftcodeRedeemBox({
  loggedIn = true,
  onRedeemed,
  compact = false,
}: GiftcodeRedeemBoxProps) {
  const [code, setCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successResult, setSuccessResult] = useState<{
    code: string;
    title: string;
    rewardText: string;
  } | null>(null);
  const [history, setHistory] = useState<
    Array<{ id: string; code: string; rewardAmount: number; claimedAt: string }>
  >([]);

  const loadHistory = useCallback(async () => {
    try {
      const res = await fetch(`/api/giftcodes/redeem?t=${Date.now()}`, { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json.history)) {
          setHistory(json.history);
        }
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const qCode = params.get("code");
      if (qCode) {
        setCode(qCode.trim().toUpperCase());
      }
    }
    if (loggedIn) {
      loadHistory();
    }
  }, [loggedIn, loadHistory]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || submitting) return;

    setErrorMsg(null);
    setSuccessResult(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/giftcodes/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: code.trim() }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Không thể đổi mã Giftcode");
      }

      setSuccessResult({
        code: json.code,
        title: json.title,
        rewardText: json.rewardText,
      });
      setCode("");
      await loadHistory();
      window.dispatchEvent(new Event("refreshUser"));
      emitRealtimeEvent("wallet");
      emitRealtimeEvent("gacha");
      emitRealtimeEvent("notifications");
      onRedeemed?.(json);
    } catch (err: any) {
      setErrorMsg(err.message || "Lỗi đổi mã Giftcode");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      id="giftcode"
      className={`rounded-2xl bg-gradient-to-br from-[#0F172A] via-[#131F3A] to-[#0F172A] border border-amber-500/35 ${
        compact ? "p-4 sm:p-5" : "p-5 sm:p-6"
      } space-y-4 shadow-lg scroll-mt-24`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-400/35 flex items-center justify-center text-amber-400 shrink-0">
            <Gift className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-black text-white flex items-center gap-2">
              <span>Nhập Giftcode Sự Kiện</span>
              <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-mono">
                QUÀ MIỄN PHÍ
              </span>
            </h3>
            <p className="text-[11px] text-slate-300">
              Nhập mã quà tặng từ YouTube / Discord / Facebook TKSHOP để nhận tiền ví hoặc Vé Quay Free.
            </p>
          </div>
        </div>
      </div>

      {!loggedIn ? (
        <div className="p-3.5 rounded-xl bg-[#090F1E] border border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span className="text-xs text-slate-300">
            Đăng nhập tài khoản TKSHOP để quy đổi mã Giftcode nhận quà ngay!
          </span>
          <Link
            href={code ? `/login?redirect=${encodeURIComponent(`/gacha?code=${code}`)}` : "/login"}
            className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs text-center shrink-0"
          >
            Đăng Nhập Nhận Quà →
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Sparkles className="w-4 h-4 text-amber-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="Nhập mã Giftcode (VD: TKSHOPFREE, TANTHU2026)..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#090F1E] border border-slate-700 focus:border-amber-400 text-xs sm:text-sm font-mono font-bold text-white uppercase tracking-wider focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={submitting || !code.trim()}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 font-black text-xs flex items-center justify-center gap-2 shadow-lg cursor-pointer disabled:opacity-50 shrink-0"
          >
            {submitting ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <Gift className="w-4 h-4" />
            )}
            <span>{submitting ? "Đang kiểm tra..." : "Đổi Quà Ngay"}</span>
          </button>
        </form>
      )}

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/35 text-xs text-rose-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successResult && (
        <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-xs text-emerald-200 flex items-center gap-2.5 animate-in fade-in duration-200">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <div>
            <p className="font-black text-white">
              Nhận quà từ mã {successResult.code} ({successResult.title})!
            </p>
            <p className="text-emerald-300 font-semibold mt-0.5">
              Phần thưởng đã cộng ngay: {successResult.rewardText}
            </p>
          </div>
        </div>
      )}

      {loggedIn && history.length > 0 && (
        <div className="pt-2 border-t border-slate-800 space-y-2">
          <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-400">
            <History className="w-3.5 h-3.5 text-sky-400" />
            <span>Mã Giftcode Bạn Đã Đổi Gần Đây</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {history.slice(0, 6).map((item) => (
              <span
                key={item.id}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#090F1E] border border-slate-700/80 text-[11px] font-mono text-slate-300"
                title={`Đổi lúc ${formatDate(item.claimedAt)}`}
              >
                <strong className="text-amber-300">{item.code}</strong>
                {item.rewardAmount > 0 && (
                  <span className="text-emerald-400">+{formatVND(item.rewardAmount)}</span>
                )}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
