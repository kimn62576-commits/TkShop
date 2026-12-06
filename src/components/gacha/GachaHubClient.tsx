"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Sparkles,
  Ticket,
  Wallet,
  Gift,
  Copy,
  Check,
  X,
  Trophy,
  History,
  Download,
  RefreshCw,
  ExternalLink,
} from "lucide-react";
import { formatVND } from "@/lib/utils";
import DepositModal from "@/components/wallet/DepositModal";
import LuckyWheelView from "./LuckyWheelView";
import ModelPackOpener from "./ModelPackOpener";

export default function GachaHubClient() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [depositOpen, setDepositOpen] = useState(false);
  const [rewardModal, setRewardModal] = useState<any>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [checkingIn, setCheckingIn] = useState(false);
  const [checkinToast, setCheckinToast] = useState<string | null>(null);

  const loadGacha = useCallback(async () => {
    try {
      const res = await fetch(`/api/gacha?t=${Date.now()}`, { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGacha();
    const onRefresh = () => loadGacha();
    window.addEventListener("refreshUser", onRefresh);
    return () => window.removeEventListener("refreshUser", onRefresh);
  }, [loadGacha]);

  const handleCopy = (val: string) => {
    navigator.clipboard.writeText(val);
    setCopiedCode(val);
    setTimeout(() => setCopiedCode(null), 1800);
  };

  const handleCheckIn = async () => {
    if (checkingIn) return;
    setCheckingIn(true);
    try {
      const res = await fetch("/api/rewards/checkin", { method: "POST" });
      const json = await res.json();
      setCheckinToast(json.message || json.error || "Hoàn tất");
      if (res.ok) {
        await loadGacha();
        window.dispatchEvent(new Event("refreshUser"));
      }
    } catch {
      setCheckinToast("Lỗi kết nối máy chủ");
    } finally {
      setCheckingIn(false);
      setTimeout(() => setCheckinToast(null), 4500);
    }
  };

  const handleOutcome = (res: any) => {
    setRewardModal(res);
    loadGacha();
    window.dispatchEvent(new Event("refreshUser"));
  };

  if (loading || !data) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center text-xs font-mono text-slate-400">
        Đang tải Vòng Quay May Mắn & Hòm Pack Model...
      </div>
    );
  }

  const userState = data.userState || {
    loggedIn: false,
    walletBalance: 0,
    spinTickets: 0,
    ownedProductIds: [],
    myPlays: [],
  };

  const rarityMap = data.rarityMeta || {};

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-10">
      {/* Header Banner & Số Dư / Vé Quay */}
      <div className="rounded-3xl bg-gradient-to-r from-[#0F172A] via-[#15203B] to-[#0F172A] border border-sky-500/30 p-5 sm:p-7 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/40 text-amber-300 text-[11px] font-black uppercase tracking-wider">
            <Trophy className="w-3.5 h-3.5" />
            <span>TKSHOP Arcade · Trúng Thật 100%</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            Vòng Quay May Mắn & Mở Pack Model
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
            Quay thưởng rinh Asset Roblox bản quyền, Tiền mặt cộng thẳng Ví, Mã giảm giá — hoặc khui Pack Model để săn siêu phẩm giá hời!
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {userState.loggedIn ? (
            <>
              <div className="px-4 py-2.5 rounded-2xl bg-[#090F1E] border border-slate-700 flex items-center gap-2.5">
                <Ticket className="w-5 h-5 text-amber-400" />
                <div>
                  <span className="text-[10px] font-mono text-slate-400 block">VÉ QUAY FREE</span>
                  <strong className="text-sm font-black font-mono text-amber-300">
                    {userState.spinTickets} Vé
                  </strong>
                </div>
              </div>

              <div className="px-4 py-2.5 rounded-2xl bg-[#090F1E] border border-slate-700 flex items-center gap-2.5">
                <Wallet className="w-5 h-5 text-sky-400" />
                <div>
                  <span className="text-[10px] font-mono text-slate-400 block">SỐ DƯ VÍ</span>
                  <strong className="text-sm font-black font-mono text-white">
                    {formatVND(userState.walletBalance)}
                  </strong>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCheckIn}
                disabled={checkingIn}
                className="px-4 py-3 rounded-2xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-emerald-300 text-xs font-black flex items-center gap-1.5 cursor-pointer"
              >
                <Gift className="w-4 h-4" />
                <span>{checkingIn ? "Đang nhận..." : "Điểm Danh (+Vé)"}</span>
              </button>

              <button
                type="button"
                onClick={() => setDepositOpen(true)}
                className="px-4 py-3 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 text-xs font-black shadow-lg cursor-pointer"
              >
                + Nạp Ví
              </button>
            </>
          ) : (
            <Link
              href="/login?redirect=/gacha"
              className="px-5 py-3 rounded-2xl bg-gradient-to-r from-sky-500 to-blue-600 text-white text-xs font-black shadow-lg"
            >
              Đăng Nhập Tham Gia Ngay →
            </Link>
          )}
        </div>
      </div>

      {checkinToast && (
        <div className="p-3.5 rounded-2xl bg-amber-500/15 border border-amber-400/40 text-amber-200 text-xs font-semibold flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-amber-400 flex-shrink-0" />
          <span>{checkinToast}</span>
        </div>
      )}

      {/* Bảng Tin Trúng Thưởng Mới Nhất */}
      {Array.isArray(data.recentWins) && data.recentWins.length > 0 && (
        <div className="rounded-2xl bg-white dark:bg-[#0D1528] border border-slate-200 dark:border-slate-800 px-4 py-3 flex items-center gap-3 overflow-x-auto no-scrollbar">
          <span className="px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-500 dark:text-rose-300 text-[10px] font-black uppercase whitespace-nowrap flex items-center gap-1">
            <Sparkles className="w-3 h-3" />
            <span>Nổ Hũ Gần Đây</span>
          </span>
          <div className="flex items-center gap-4 text-xs whitespace-nowrap">
            {data.recentWins.slice(0, 8).map((w: any) => (
              <span key={w.id} className="text-slate-600 dark:text-slate-300">
                <strong className="text-slate-900 dark:text-white">{w.userName}</strong> vừa trúng{" "}
                <strong className="text-amber-500">{w.rewardLabel}</strong>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* KHU VỰC 1: VÒNG QUAY MAY MẮN */}
      <LuckyWheelView
        wheel={data.wheel}
        loggedIn={userState.loggedIn}
        walletBalance={userState.walletBalance}
        spinTickets={userState.spinTickets}
        onSpinSuccess={handleOutcome}
        onOpenDeposit={() => setDepositOpen(true)}
      />

      {/* KHU VỰC 2: MỞ PACK MODEL */}
      <ModelPackOpener
        enabled={data.packsEnabled}
        packs={data.packs}
        loggedIn={userState.loggedIn}
        walletBalance={userState.walletBalance}
        spinTickets={userState.spinTickets}
        ownedProductIds={userState.ownedProductIds}
        onPackOpened={handleOutcome}
        onOpenDeposit={() => setDepositOpen(true)}
      />

      {/* KHU VỰC 3: LỊCH SỬ CÁ NHÂN */}
      {userState.loggedIn && (
        <div className="rounded-3xl bg-white dark:bg-[#0D1528] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <History className="w-4 h-4 text-sky-400" />
              <span>Lịch Sử Quay & Mở Pack Của Bạn</span>
            </h3>
            <button
              type="button"
              onClick={loadGacha}
              className="text-xs text-sky-500 hover:text-sky-400 font-bold flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Làm mới</span>
            </button>
          </div>

          {userState.myPlays.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">
              Bạn chưa tham gia lượt quay hoặc mở Pack nào. Thử vận may ngay ở trên nhé!
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-900/70 text-slate-500 dark:text-slate-400 font-mono text-[10px] uppercase">
                  <tr>
                    <th className="p-3">Hoạt động</th>
                    <th className="p-3">Chi phí</th>
                    <th className="p-3">Phần thưởng</th>
                    <th className="p-3">Độ hiếm</th>
                    <th className="p-3">Mã / License</th>
                    <th className="p-3 text-right">Thời gian</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {userState.myPlays.map((p: any) => {
                    const rm = rarityMap[p.rarity] || {};
                    const codeVal = p.licenseKey || p.couponCode;
                    return (
                      <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/40">
                        <td className="p-3 font-bold text-slate-800 dark:text-slate-100">
                          {p.playType === "WHEEL" ? "🎡 Vòng Quay May Mắn" : `📦 ${p.packName}`}
                        </td>
                        <td className="p-3 font-mono text-amber-500">
                          {p.usedTicket ? "Vé Quay Free" : formatVND(p.costAmount)}
                        </td>
                        <td className="p-3 font-bold text-emerald-600 dark:text-emerald-400">
                          {p.rewardLabel}
                        </td>
                        <td className="p-3">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                              rm.badgeClass || "bg-slate-700 text-slate-200"
                            }`}
                          >
                            {rm.label || p.rarity}
                          </span>
                        </td>
                        <td className="p-3 font-mono">
                          {codeVal ? (
                            <div className="inline-flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleCopy(codeVal)}
                                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-sky-500/10 border border-sky-500/30 text-sky-500 dark:text-sky-300 text-[11px] cursor-pointer max-w-[200px]"
                              >
                                <span className="truncate">{codeVal}</span>
                                {copiedCode === codeVal ? (
                                  <Check className="w-3 h-3 text-emerald-400 shrink-0" />
                                ) : (
                                  <Copy className="w-3 h-3 shrink-0" />
                                )}
                              </button>
                              {/^https?:\/\//i.test(codeVal) && (
                                <a
                                  href={codeVal}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[10px] font-bold hover:bg-emerald-500/25"
                                >
                                  <span>Mở</span>
                                  <ExternalLink className="w-2.5 h-2.5" />
                                </a>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="p-3 text-right font-mono text-[11px] text-slate-500">
                          {new Date(p.createdAt).toLocaleString("vi-VN")}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Modal Thông Báo Kết Quả Trúng Thưởng */}
      {rewardModal?.play && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150"
          onClick={() => setRewardModal(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-[#0D1528] border-2 border-amber-400/60 p-6 space-y-5 shadow-[0_0_55px_rgba(245,158,11,0.35)] text-center relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setRewardModal(null)}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="space-y-2">
              <span
                className={`inline-block px-3 py-1 rounded-full text-[11px] font-black uppercase border ${
                  (rarityMap[rewardModal.play.rarity]?.badgeClass) ||
                  "bg-amber-500/20 text-amber-300 border-amber-400/50"
                }`}
              >
                {rarityMap[rewardModal.play.rarity]?.label || rewardModal.play.rarity}
              </span>
              <h3 className="text-xl font-black text-white">
                {rewardModal.play.rewardType === "NONE"
                  ? "Chưa Trúng Lần Này!"
                  : rewardModal.play.isDuplicate
                    ? "Trùng Model — Đã Hoàn Tiền Ví!"
                    : "Chúc Mừng Bạn Đã Trúng!"}
              </h3>
              <p className="text-sm font-bold text-amber-300">{rewardModal.play.rewardLabel}</p>
            </div>

            {(rewardModal.wonProduct?.thumbnail || rewardModal.productThumbnail) && (
              <div className="rounded-2xl overflow-hidden bg-slate-950 border border-slate-800 p-2">
                <img
                  src={rewardModal.wonProduct?.thumbnail || rewardModal.productThumbnail}
                  alt={rewardModal.play.rewardLabel}
                  className="w-full max-h-52 object-contain mx-auto rounded-xl"
                />
              </div>
            )}

            {(rewardModal.play.licenseKey || rewardModal.play.couponCode) && (
              <div className="p-3 rounded-2xl bg-[#090F1E] border border-slate-800 flex items-center justify-between gap-2 text-xs font-mono">
                <span className="text-slate-400 shrink-0">
                  {rewardModal.play.licenseKey
                    ? "License Key:"
                    : rewardModal.play.rewardType === "CUSTOM"
                      ? "Link / Mã Quà:"
                      : "Mã Voucher:"}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    handleCopy(rewardModal.play.licenseKey || rewardModal.play.couponCode)
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-500/15 border border-sky-500/30 text-sky-300 font-bold cursor-pointer max-w-[230px]"
                >
                  <span className="truncate">
                    {rewardModal.play.licenseKey || rewardModal.play.couponCode}
                  </span>
                  {copiedCode ===
                  (rewardModal.play.licenseKey || rewardModal.play.couponCode) ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 shrink-0" />
                  )}
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              {rewardModal.play.rewardType === "PRODUCT" && !rewardModal.play.isDuplicate && (
                <Link
                  href="/dashboard/library"
                  className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Vào Thư Viện Tải Ngay</span>
                </Link>
              )}
              {rewardModal.play.rewardType === "CUSTOM" &&
                rewardModal.play.couponCode &&
                /^https?:\/\//i.test(rewardModal.play.couponCode) && (
                  <a
                    href={rewardModal.play.couponCode}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Mở Link Quà Ngay</span>
                  </a>
                )}
              <button
                type="button"
                onClick={() => setRewardModal(null)}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 text-xs font-black cursor-pointer"
              >
                Tiếp Tục Chơi
              </button>
            </div>
          </div>
        </div>
      )}

      <DepositModal
        isOpen={depositOpen}
        onClose={() => setDepositOpen(false)}
        onSuccess={() => {
          loadGacha();
          window.dispatchEvent(new Event("refreshUser"));
        }}
      />
    </div>
  );
}
