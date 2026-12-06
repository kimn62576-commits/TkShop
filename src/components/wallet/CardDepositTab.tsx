"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  CheckCircle2,
  XCircle,
  Clock,
  RefreshCw,
  Zap,
  ShieldAlert,
  Check,
  TableProperties,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { formatVND } from "@/lib/utils";
import TelcoIcon from "./TelcoIcon";

interface TelcoItem {
  code: string;
  name: string;
  color: string;
  badge: string;
}

interface DiscountItem {
  telco: string;
  amount: number;
  gatewayFee?: number;
  shopTax?: number;
  discount: number;
  penalty?: number;
  receivedAmount?: number;
}

const DEFAULT_TELCOS: TelcoItem[] = [
  { code: "VIETTEL", name: "Viettel", color: "from-red-600 to-rose-700", badge: "Viettel" },
  { code: "VINAPHONE", name: "VinaPhone", color: "from-blue-600 to-sky-600", badge: "VinaPhone" },
  { code: "MOBIFONE", name: "MobiFone", color: "from-blue-700 to-indigo-700", badge: "MobiFone" },
  { code: "GARENA", name: "Thẻ Garena", color: "from-red-700 to-rose-900", badge: "Garena" },
  { code: "ZING", name: "Thẻ Zing (VNG)", color: "from-emerald-600 to-teal-700", badge: "Zing" },
  { code: "VCOIN", name: "Thẻ Vcoin (VTC)", color: "from-sky-600 to-indigo-700", badge: "Vcoin" },
  { code: "APPOTA", name: "Thẻ Appota", color: "from-emerald-600 to-green-700", badge: "Appota" },
  { code: "VNMOBI", name: "Vietnamobile", color: "from-orange-500 to-amber-600", badge: "Vietnamobile" },
  { code: "SCOIN", name: "Thẻ Scoin", color: "from-purple-600 to-fuchsia-700", badge: "Scoin" },
];

const DEFAULT_AMOUNTS = [10000, 20000, 30000, 50000, 100000, 200000, 300000, 500000, 1000000];

interface CardDepositTabProps {
  onSuccess?: () => void;
  onStartProcessing?: (amount: number, bonus: number, message?: string) => void;
  onStopProcessing?: () => void;
  onFinishSuccess?: (amount: number, bonus: number, message?: string) => void;
  onFinishError?: (errorMsg: string) => void;
}

export default function CardDepositTab({
  onSuccess,
  onStartProcessing,
  onStopProcessing,
  onFinishSuccess,
  onFinishError,
}: CardDepositTabProps) {
  const [telcos, setTelcos] = useState<TelcoItem[]>(DEFAULT_TELCOS);
  const [amountsByTelco, setAmountsByTelco] = useState<Record<string, number[]>>({});
  const [selectedTelco, setSelectedTelco] = useState<string>("VIETTEL");
  const [selectedAmount, setSelectedAmount] = useState<number>(100000);
  const [pin, setPin] = useState<string>("");
  const [serial, setSerial] = useState<string>("");
  const [discountMap, setDiscountMap] = useState<Record<string, DiscountItem>>({});
  const [globalTaxRate, setGlobalTaxRate] = useState<number>(0);
  const [ratesUpdatedAt, setRatesUpdatedAt] = useState<string | null>(null);
  const [refreshingRates, setRefreshingRates] = useState<boolean>(false);
  const [showRateTable, setShowRateTable] = useState<boolean>(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [history, setHistory] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const trackingRequestIdRef = useRef<string | null>(null);

  useEffect(() => {
    fetchRates();
    fetchHistory(true);
  }, []);

  const fetchRates = async () => {
    setRefreshingRates(true);
    try {
      const res = await fetch(`/api/cards/rates?t=${Date.now()}`, { cache: "no-store" });
      const data = await res.json();
      if (data.success) {
        if (Array.isArray(data.telcos) && data.telcos.length > 0) {
          setTelcos(data.telcos);
          if (!data.telcos.some((t: TelcoItem) => t.code === selectedTelco)) {
            setSelectedTelco(data.telcos[0].code);
          }
        }
        if (data.amountsByTelco) {
          setAmountsByTelco(data.amountsByTelco);
        }
        if (typeof data.taxRate === "number") {
          setGlobalTaxRate(data.taxRate);
        }
        if (data.updatedAt) {
          setRatesUpdatedAt(data.updatedAt);
        }
        if (Array.isArray(data.discounts)) {
          const map: Record<string, DiscountItem> = {};
          data.discounts.forEach((d: DiscountItem) => {
            map[`${d.telco}_${d.amount}`] = d;
          });
          setDiscountMap(map);
        }
      }
    } catch (e) {
      console.error("Failed to load card rates:", e);
    } finally {
      setRefreshingRates(false);
    }
  };

  const fetchHistory = async (syncWithGateway = false) => {
    if (!syncWithGateway) setLoadingHistory(true);
    try {
      const url = syncWithGateway ? "/api/cards/history?sync=1" : "/api/cards/history";
      const res = await fetch(url, { cache: "no-store" });
      const data = await res.json();
      if (data.success) {
        const list = data.cards || [];
        setHistory(list);

        if (trackingRequestIdRef.current) {
          const tracked = list.find((c: any) => c.requestId === trackingRequestIdRef.current);
          if (tracked && tracked.status === "SUCCESS") {
            trackingRequestIdRef.current = null;
            setSuccessMsg(null);
            window.dispatchEvent(new Event("refreshUser"));
            if (onFinishSuccess) {
              onFinishSuccess(
                tracked.receivedAmount,
                0,
                `Thẻ ${tracked.telco} (${formatVND(tracked.realAmount || tracked.declaredAmount)}) đã nạp thành công! Đã cộng +${formatVND(tracked.receivedAmount)} vào ví.`
              );
            } else if (onSuccess) {
              onSuccess();
            }
          } else if (tracked && tracked.status === "FAILED") {
            trackingRequestIdRef.current = null;
            setSuccessMsg(null);
            const failMsg = tracked.note || "Thẻ cào không hợp lệ hoặc đã qua sử dụng";
            setError(failMsg);
            if (onFinishError) {
              onFinishError(failMsg);
            }
          }
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingHistory(false);
    }
  };

  const hasPending = history.some((c) => c.status === "PENDING");
  useEffect(() => {
    if (!hasPending) return;
    const interval = setInterval(() => {
      fetchHistory(true);
    }, 3000);
    return () => clearInterval(interval);
  }, [hasPending]);

  const availableAmounts =
    amountsByTelco[selectedTelco] && amountsByTelco[selectedTelco].length > 0
      ? amountsByTelco[selectedTelco]
      : DEFAULT_AMOUNTS;

  useEffect(() => {
    if (availableAmounts.length > 0 && !availableAmounts.includes(selectedAmount)) {
      const preferred = availableAmounts.includes(100000)
        ? 100000
        : availableAmounts.includes(50000)
        ? 50000
        : availableAmounts[0];
      setSelectedAmount(preferred);
    }
  }, [selectedTelco, availableAmounts, selectedAmount]);

  const currentKey = `${selectedTelco}_${selectedAmount}`;
  const currentRateInfo = discountMap[currentKey];
  const currentDiscount = currentRateInfo?.discount ?? 19.5;
  const currentGatewayFee = currentRateInfo?.gatewayFee ?? currentDiscount;
  const currentShopTax = currentRateInfo?.shopTax ?? globalTaxRate;
  const currentPenalty = currentRateInfo?.penalty ?? 50;
  const receivedAmount =
    currentRateInfo?.receivedAmount ??
    Math.round(selectedAmount - (selectedAmount * currentDiscount) / 100);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pin.trim() || !serial.trim()) {
      setError("Vui lòng nhập đầy đủ Mã thẻ (PIN) và Số Seri");
      return;
    }
    if (pin.trim().length < 5 || serial.trim().length < 5) {
      setError("Mã thẻ hoặc số Seri không đúng định dạng!");
      return;
    }

    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);

    if (onStartProcessing) {
      onStartProcessing(
        receivedAmount,
        0,
        `Đang chuyển mã thẻ ${selectedTelco} mệnh giá ${formatVND(selectedAmount)} lên hệ thống xử lý...`
      );
    }

    try {
      const res = await fetch("/api/cards/charge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          telco: selectedTelco,
          declaredAmount: selectedAmount,
          pin: pin.trim(),
          serial: serial.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gửi thẻ cào thất bại");
      }

      setPin("");
      setSerial("");

      if (data.deposit?.status === "SUCCESS") {
        window.dispatchEvent(new Event("refreshUser"));
        fetchHistory(false);
        if (onFinishSuccess) {
          onFinishSuccess(
            data.deposit.receivedAmount,
            0,
            `Thẻ ${selectedTelco} mệnh giá ${formatVND(data.deposit.realAmount || selectedAmount)} đã nạp thành công!`
          );
        }
      } else {
        if (onStopProcessing) onStopProcessing();
        trackingRequestIdRef.current = data.deposit?.requestId || null;
        setSuccessMsg(
          data.message ||
            "Thẻ đã được tiếp nhận! Đang chờ nhà mạng duyệt (5 - 30 giây), hệ thống sẽ tự cộng tiền vào ví..."
        );
        fetchHistory(true);
      }
    } catch (err: any) {
      const msg = err.message || "Gửi thẻ thất bại";
      setError(msg);
      fetchHistory(false);
      if (onFinishError) {
        onFinishError(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* 01. BẢNG CHỌN NHÀ MẠNG CÓ ICON THƯƠNG HIỆU */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider">
            1. Chọn nhà mạng / Loại thẻ
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchRates}
              disabled={refreshingRates}
              className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-sky-400 flex items-center gap-1 cursor-pointer transition-colors"
              title="Cập nhật bảng giá & thuế mới nhất"
            >
              <RefreshCw className={`w-3 h-3 ${refreshingRates ? "animate-spin text-blue-600 dark:text-sky-400" : ""}`} />
              <span>Cập nhật giá</span>
            </button>
            <button
              type="button"
              onClick={() => setShowRateTable((v) => !v)}
              className="text-[11px] font-bold text-blue-600 dark:text-sky-300 hover:text-blue-700 bg-blue-50 dark:bg-sky-500/15 hover:bg-blue-100 dark:hover:bg-sky-500/25 border border-blue-200 dark:border-sky-500/30 px-2 py-0.5 rounded-full flex items-center gap-1 cursor-pointer transition-colors"
            >
              <TableProperties className="w-3 h-3" />
              <span>Bảng giá & Thuế</span>
              {showRateTable ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {telcos.map((telco) => {
            const isSelected = selectedTelco === telco.code;
            return (
              <button
                key={telco.code}
                type="button"
                onClick={() => setSelectedTelco(telco.code)}
                className={`p-2 rounded-xl border text-left transition-all relative flex items-center gap-2.5 cursor-pointer ${
                  isSelected
                    ? "border-blue-600 dark:border-sky-400 bg-blue-50/90 dark:bg-sky-500/15 shadow-xs ring-2 ring-blue-500/20"
                    : "border-slate-200 dark:border-[#263554] bg-white dark:bg-[#090E1A] hover:border-slate-300 dark:hover:border-sky-500/40 hover:bg-slate-50 dark:hover:bg-[#162036]"
                }`}
              >
                <TelcoIcon code={telco.code} size="md" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-black text-slate-800 dark:text-white truncate">{telco.badge}</span>
                    {isSelected && <Check className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400 flex-shrink-0" />}
                  </div>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 block truncate">{telco.name}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* BẢNG GIÁ & THUẾ CHI TIẾT (CÓ THỂ ĐÓNG/MỞ) */}
      {showRateTable && (
        <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-[#263554] space-y-2.5 animate-in fade-in duration-150">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <TelcoIcon code={selectedTelco} size="sm" />
              <div>
                <div className="text-xs font-black text-slate-800 dark:text-white">
                  Bảng Giá & Thuế Thẻ {telcos.find((t) => t.code === selectedTelco)?.badge || selectedTelco}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400">
                  Cập nhật lúc:{" "}
                  {ratesUpdatedAt
                    ? new Date(ratesUpdatedAt).toLocaleTimeString("vi-VN")
                    : "vừa xong"}
                </div>
              </div>
            </div>

            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30">
              {currentShopTax > 0
                ? `Thuế DV: ${currentShopTax}%`
                : "Miễn thuế dịch vụ (0%)"}
            </span>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-[#263554] bg-white dark:bg-[#0D1528]">
            <table className="w-full text-left text-[11px]">
              <thead className="bg-slate-100 dark:bg-[#162036] text-slate-600 dark:text-slate-300 font-bold uppercase text-[10px]">
                <tr>
                  <th className="px-2.5 py-1.5">Mệnh giá</th>
                  <th className="px-2.5 py-1.5 text-center">Phí thẻ</th>
                  <th className="px-2.5 py-1.5 text-center">Thuế</th>
                  <th className="px-2.5 py-1.5 text-center">Phạt sai MG</th>
                  <th className="px-2.5 py-1.5 text-right">Thực nhận</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#263554] font-mono">
                {availableAmounts.map((amt) => {
                  const item = discountMap[`${selectedTelco}_${amt}`];
                  const disc = item?.discount ?? 19.5;
                  const gwFee = item?.gatewayFee ?? disc;
                  const sTax = item?.shopTax ?? globalTaxRate;
                  const pen = item?.penalty ?? 50;
                  const recv = item?.receivedAmount ?? Math.round(amt - (amt * disc) / 100);

                  return (
                    <tr
                      key={amt}
                      onClick={() => setSelectedAmount(amt)}
                      className={`cursor-pointer hover:bg-blue-50/60 dark:hover:bg-[#162036] transition-colors ${
                        selectedAmount === amt ? "bg-amber-50/70 dark:bg-amber-500/10 font-bold" : ""
                      }`}
                    >
                      <td className="px-2.5 py-1.5 text-slate-800 dark:text-white font-bold">{formatVND(amt)}</td>
                      <td className="px-2.5 py-1.5 text-center text-rose-600 dark:text-rose-400">-{gwFee}%</td>
                      <td className="px-2.5 py-1.5 text-center text-slate-600 dark:text-slate-300">
                        {sTax > 0 ? `-${sTax}%` : "0%"}
                      </td>
                      <td className="px-2.5 py-1.5 text-center text-amber-700 dark:text-amber-400">-{pen}%</td>
                      <td className="px-2.5 py-1.5 text-right text-emerald-600 dark:text-emerald-400 font-bold">
                        {formatVND(recv)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 02. BẢNG CHỌN MỆNH GIÁ */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-1 mb-2">
          <label className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider">
            2. Chọn mệnh giá thẻ
          </label>
          <span className="text-[11px] font-semibold text-blue-700 dark:text-sky-300 bg-blue-50 dark:bg-sky-500/15 px-2.5 py-0.5 rounded-full border border-blue-200 dark:border-sky-500/30">
            Phí {currentGatewayFee}%{currentShopTax > 0 ? ` + Thuế ${currentShopTax}%` : ""} · Nhận:{" "}
            {formatVND(receivedAmount)}
          </span>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          {availableAmounts.map((amt) => {
            const isSelected = selectedAmount === amt;
            const itemInfo = discountMap[`${selectedTelco}_${amt}`];
            const itemDiscount = itemInfo?.discount ?? 19.5;
            const itemReceived =
              itemInfo?.receivedAmount ?? Math.round(amt - (amt * itemDiscount) / 100);

            return (
              <button
                key={amt}
                type="button"
                onClick={() => setSelectedAmount(amt)}
                className={`p-2 rounded-xl border text-center transition-all relative cursor-pointer ${
                  isSelected
                    ? "border-amber-500 bg-amber-50/90 dark:bg-amber-500/15 shadow-xs ring-2 ring-amber-500/20"
                    : "border-slate-200 dark:border-[#263554] bg-white dark:bg-[#090E1A] hover:border-slate-300 dark:hover:border-sky-500/40 hover:bg-slate-50 dark:hover:bg-[#162036]"
                }`}
              >
                <span
                  className={`inline-block text-[9px] font-bold px-1.5 py-0.2 rounded-full mb-0.5 ${
                    isSelected ? "bg-amber-200/80 dark:bg-amber-500/30 text-amber-900 dark:text-amber-200" : "bg-slate-100 dark:bg-[#162036] text-slate-500 dark:text-slate-400"
                  }`}
                >
                  -{itemDiscount}%
                </span>
                <div className={`text-xs font-black ${isSelected ? "text-amber-900 dark:text-amber-300" : "text-slate-800 dark:text-white"}`}>
                  {formatVND(amt)}
                </div>
                <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-mono font-bold mt-0.5">
                  Nhận {formatVND(itemReceived)}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 03. FORM NHẬP MÃ THẺ & SỐ SERI */}
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Số Seri Thẻ:</label>
            <input
              type="text"
              placeholder="Nhập số seri trên thẻ cào"
              value={serial}
              onChange={(e) => setSerial(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-[#263554] rounded-xl text-xs font-mono text-slate-900 dark:text-white placeholder-slate-400 focus:bg-white dark:focus:bg-[#090E1A] focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 uppercase"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Mã Thẻ (Mã PIN):</label>
            <input
              type="text"
              placeholder="Nhập mã thẻ cào dưới lớp tráng bạc"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-[#263554] rounded-xl text-xs font-mono text-slate-900 dark:text-white placeholder-slate-400 focus:bg-white dark:focus:bg-[#090E1A] focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 uppercase"
            />
          </div>
        </div>

        <div className="flex items-center justify-between text-xs pt-0.5">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Hệ thống xử lý thẻ tự động trong <strong>5 - 30 giây</strong>.
          </span>
          <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 px-2.5 py-0.5 rounded-full">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Trực tuyến
          </span>
        </div>

        {/* Cảnh Báo Quy Định Chống Sai Mệnh Giá */}
        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/30 text-[11px] text-amber-900 dark:text-amber-200 space-y-1">
          <div className="flex items-center gap-1.5 font-bold text-amber-800 dark:text-amber-300">
            <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0" />
            <span>QUY ĐỊNH GẠCH THẺ CHỐNG NUỐT THẺ:</span>
          </div>
          <p className="leading-relaxed pl-5 text-amber-700 dark:text-amber-200/90">
            Quý khách vui lòng chọn <strong>đúng mệnh giá thẻ</strong>. Trường hợp khai sai mệnh giá, nhà mạng sẽ áp dụng{" "}
            <strong>phạt {currentPenalty > 0 ? `${currentPenalty}%` : "50%"} thực nhận</strong> hoặc hủy thẻ theo quy định của nhà mạng!
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300 font-medium flex items-center gap-2">
            <XCircle className="w-4 h-4 text-rose-500 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-xs text-amber-800 dark:text-amber-300 font-medium flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 animate-spin flex-shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Nút Bấm Gửi Thẻ */}
        <button
          type="submit"
          disabled={submitting}
          className="relative overflow-hidden group w-full py-3.5 rounded-xl bg-gradient-to-r from-amber-400 via-orange-500 to-amber-400 hover:from-amber-300 hover:via-orange-400 hover:to-yellow-400 active:scale-[0.98] text-slate-950 font-black text-sm shadow-[0_0_25px_rgba(245,158,11,0.4)] hover:shadow-[0_0_35px_rgba(245,158,11,0.6)] border border-amber-300/80 transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
        >
          <div className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-1000 bg-gradient-to-r from-transparent via-white/40 to-transparent pointer-events-none" />

          {submitting ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin text-slate-950" />
              <span>Đang gửi thẻ lên hệ thống...</span>
            </>
          ) : (
            <>
              <div className="w-5 h-5 rounded-full bg-slate-950 text-amber-300 flex items-center justify-center shadow-inner group-hover:scale-110 transition-transform">
                <Zap className="w-3.5 h-3.5 fill-current" />
              </div>
              <span>Nạp Thẻ Ngay · Thực Nhận {formatVND(receivedAmount)}</span>
            </>
          )}
        </button>
      </form>

      {/* 04. LỊCH SỬ THẺ CÀO GẦN ĐÂY */}
      <div className="pt-2 border-t border-slate-200/90 dark:border-[#263554]">
        <div className="flex items-center justify-between mb-2.5">
          <span className="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
            <span>Lịch sử gửi thẻ gần đây</span>
          </span>
          <button
            type="button"
            onClick={() => fetchHistory(true)}
            disabled={loadingHistory}
            className="text-[11px] font-semibold text-blue-600 dark:text-sky-400 hover:text-blue-700 flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className={`w-3 h-3 ${loadingHistory || hasPending ? "animate-spin" : ""}`} />
            <span>{hasPending ? "Đang đồng bộ..." : "Làm mới"}</span>
          </button>
        </div>

        {history.length === 0 ? (
          <div className="text-center py-4 bg-slate-50 dark:bg-[#090E1A] rounded-xl border border-slate-100 dark:border-[#263554] text-xs text-slate-400">
            Bạn chưa gửi thẻ cào nào
          </div>
        ) : (
          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {history.map((item) => (
              <div
                key={item.id}
                className="p-2.5 bg-slate-50/80 dark:bg-[#090E1A] hover:bg-slate-50 dark:hover:bg-[#162036] rounded-xl border border-slate-200/80 dark:border-[#263554] text-xs flex flex-col gap-1.5 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <TelcoIcon code={item.telco} size="sm" />
                    <span className="px-2 py-0.5 rounded bg-blue-100 dark:bg-sky-500/20 text-blue-800 dark:text-sky-300 font-black text-[10px]">
                      {item.telco}
                    </span>
                    <span className="font-bold text-slate-800 dark:text-white">{formatVND(item.declaredAmount)}</span>
                  </div>

                  <div>
                    {item.status === "SUCCESS" && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/15 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-500/30">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>+{formatVND(item.receivedAmount)}</span>
                      </span>
                    )}
                    {item.status === "PENDING" && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-600 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/15 px-2 py-0.5 rounded-full border border-amber-200 dark:border-amber-500/30">
                        <Clock className="w-3 h-3 animate-spin" />
                        <span>Đang duyệt</span>
                      </span>
                    )}
                    {item.status === "FAILED" && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 dark:text-rose-300 bg-rose-50 dark:bg-rose-500/15 px-2 py-0.5 rounded-full border border-rose-200 dark:border-rose-500/30">
                        <XCircle className="w-3 h-3" />
                        <span>Thất bại</span>
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                  <span>Seri: {item.serial}</span>
                  <span className="text-[10px] text-slate-400">
                    {new Date(item.createdAt).toLocaleTimeString("vi-VN", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>

                {item.note && (
                  <div className="text-[10px] text-slate-600 dark:text-slate-300 italic bg-white/80 dark:bg-[#162036] p-1.5 rounded border border-slate-100 dark:border-[#263554]">
                    {item.note}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
