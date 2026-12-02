"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Clock,
  RefreshCw,
  Zap,
  ShieldAlert,
  Check,
} from "lucide-react";
import { formatVND } from "@/lib/utils";

interface TelcoItem {
  code: string;
  name: string;
  color: string;
  badge: string;
}

const DEFAULT_TELCOS: TelcoItem[] = [
  { code: "VIETTEL", name: "Viettel", color: "from-red-600 to-rose-700", badge: "Viettel" },
  { code: "VINAPHONE", name: "VinaPhone", color: "from-blue-600 to-sky-600", badge: "Vina" },
  { code: "MOBIFONE", name: "MobiFone", color: "from-blue-700 to-indigo-700", badge: "Mobi" },
  { code: "GARENA", name: "Thẻ Garena", color: "from-red-700 to-rose-900", badge: "Garena" },
  { code: "ZING", name: "Thẻ Zing (VNG)", color: "from-emerald-600 to-teal-700", badge: "Zing" },
  { code: "VCOIN", name: "Thẻ Vcoin (VTC)", color: "from-sky-600 to-indigo-700", badge: "Vcoin" },
  { code: "APPOTA", name: "Thẻ Appota", color: "from-emerald-600 to-green-700", badge: "Appota" },
  { code: "VNMOBI", name: "Vietnamobile", color: "from-orange-500 to-amber-600", badge: "VNM" },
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
  const [discountRates, setDiscountRates] = useState<Record<string, number>>({});

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Lịch sử & theo dõi thẻ PENDING real-time
  const [history, setHistory] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const trackingRequestIdRef = useRef<string | null>(null);

  useEffect(() => {
    fetchRates();
    fetchHistory(true);
  }, []);

  const fetchRates = async () => {
    try {
      const res = await fetch("/api/cards/rates", { cache: "no-store" });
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
        if (Array.isArray(data.discounts)) {
          const rateMap: Record<string, number> = {};
          data.discounts.forEach((d: any) => {
            rateMap[`${d.telco}_${d.amount}`] = d.discount;
          });
          setDiscountRates(rateMap);
        }
      }
    } catch (e) {
      console.error("Failed to load card rates:", e);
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

        // Nếu thẻ đang theo dõi vừa hoàn tất hoặc thất bại -> bật thông báo & cập nhật ví ngay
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
                `Thẻ ${tracked.telco} (${formatVND(tracked.realAmount || tracked.declaredAmount)}) đã gạch thành công! Đã cộng +${formatVND(tracked.receivedAmount)} vào ví.`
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

  // Tự động đồng bộ mỗi 3 giây khi đang có thẻ PENDING chờ nhà mạng
  const hasPending = history.some((c) => c.status === "PENDING");
  useEffect(() => {
    if (!hasPending) return;
    const interval = setInterval(() => {
      fetchHistory(true);
    }, 3000);
    return () => clearInterval(interval);
  }, [hasPending]);

  // Danh sách mệnh giá hợp lệ cho nhà mạng đang chọn
  const availableAmounts =
    amountsByTelco[selectedTelco] && amountsByTelco[selectedTelco].length > 0
      ? amountsByTelco[selectedTelco]
      : DEFAULT_AMOUNTS;

  // Tự động chuyển sang mệnh giá hợp lệ nếu đổi nhà mạng không có mệnh giá cũ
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
  const currentDiscount = discountRates[currentKey] !== undefined ? discountRates[currentKey] : 19.5;
  const receivedAmount = Math.round(selectedAmount - (selectedAmount * currentDiscount) / 100);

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
        `Đang chuyển mã thẻ ${selectedTelco} mệnh giá ${formatVND(selectedAmount)} lên cổng Doithecao.com...`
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
        // Thẻ đang ở trạng thái PENDING (status 99 từ Doithecao.com) -> đóng màn chờ chắn toàn màn hình & bật polling 3s
        if (onStopProcessing) onStopProcessing();
        trackingRequestIdRef.current = data.deposit?.requestId || null;
        setSuccessMsg(
          data.message ||
            "Thẻ đã gửi lên hệ thống Doithecao.com! Đang chờ nhà mạng duyệt (5-30 giây), hệ thống sẽ tự cộng tiền vào ví..."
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
    <div className="space-y-5">
      {/* 01. BẢNG CHỌN NHÀ MẠNG */}
      <div>
        <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
          1. Chọn nhà mạng / Loại thẻ
        </label>
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          {telcos.map((telco) => (
            <button
              key={telco.code}
              type="button"
              onClick={() => setSelectedTelco(telco.code)}
              className={`p-2.5 rounded-xl border text-left transition-all relative overflow-hidden flex flex-col justify-between cursor-pointer ${
                selectedTelco === telco.code
                  ? "border-blue-600 bg-blue-50/80 shadow-xs ring-2 ring-blue-500/20"
                  : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
              }`}
            >
              <div className="flex items-center justify-between w-full">
                <span className="text-xs font-black text-slate-800">{telco.badge}</span>
                {selectedTelco === telco.code && <Check className="w-3.5 h-3.5 text-blue-600" />}
              </div>
              <span className="text-[10px] text-slate-500 mt-1 truncate">{telco.name}</span>
            </button>
          ))}
        </div>
      </div>

      {/* 02. BẢNG CHỌN MỆNH GIÁ */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
            2. Chọn mệnh giá thẻ
          </label>
          <span className="text-[11px] font-semibold text-blue-600 bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200">
            Phí: -{currentDiscount}% · Thực nhận: {formatVND(receivedAmount)}
          </span>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          {availableAmounts.map((amt) => {
            const isSelected = selectedAmount === amt;
            const itemKey = `${selectedTelco}_${amt}`;
            const itemDiscount = discountRates[itemKey] !== undefined ? discountRates[itemKey] : 19.5;
            const itemReceived = Math.round(amt - (amt * itemDiscount) / 100);

            return (
              <button
                key={amt}
                type="button"
                onClick={() => setSelectedAmount(amt)}
                className={`p-2 rounded-xl border text-center transition-all cursor-pointer ${
                  isSelected
                    ? "border-amber-500 bg-amber-50/80 shadow-xs ring-2 ring-amber-500/20"
                    : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                }`}
              >
                <div className={`text-xs font-black ${isSelected ? "text-amber-800" : "text-slate-800"}`}>
                  {formatVND(amt)}
                </div>
                <div className="text-[9px] text-slate-500 font-mono mt-0.5">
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
            <label className="block text-xs font-bold text-slate-700 mb-1">Số Seri Thẻ:</label>
            <input
              type="text"
              placeholder="Nhập số seri trên thẻ cào"
              value={serial}
              onChange={(e) => setSerial(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-slate-900 focus:bg-white focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 uppercase"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Mã Thẻ (Mã PIN):</label>
            <input
              type="text"
              placeholder="Nhập mã thẻ cào dưới lớp tráng bạc"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-slate-900 focus:bg-white focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 uppercase"
            />
          </div>
        </div>

        <div className="flex items-center justify-between text-xs pt-0.5">
          <span className="text-[11px] text-slate-500">
            Cổng gạch thẻ tự động <strong>Doithecao.com</strong> xử lý trong <strong>5 - 30 giây</strong>.
          </span>
          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            API Trực Tuyến
          </span>
        </div>

        {/* Cảnh Báo Quy Định Chống Sai Mệnh Giá */}
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200/80 text-[11px] text-amber-900 space-y-1">
          <div className="flex items-center gap-1.5 font-bold text-amber-800">
            <ShieldAlert className="w-4 h-4 text-amber-600 flex-shrink-0" />
            <span>QUY ĐỊNH GẠCH THẺ CHỐNG NUỐT THẺ:</span>
          </div>
          <p className="leading-relaxed pl-5 text-amber-700">
            Quý khách vui lòng chọn <strong>đúng mệnh giá thẻ</strong>. Trường hợp khai sai mệnh giá, nhà mạng sẽ áp dụng <strong>phạt 50% thực nhận</strong> hoặc hủy thẻ theo quy định của cổng gạch thẻ!
          </p>
        </div>

        {/* Thông Báo Lỗi / Đang Xử Lý */}
        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium flex items-center gap-2">
            <XCircle className="w-4 h-4 text-rose-500 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 font-medium flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-600 animate-spin flex-shrink-0" />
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
              <span>Đang gửi thẻ lên Doithecao.com...</span>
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
      <div className="pt-2 border-t border-slate-200/90">
        <div className="flex items-center justify-between mb-2.5">
          <span className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-slate-500" />
            <span>Lịch sử gửi thẻ gần đây</span>
          </span>
          <button
            type="button"
            onClick={() => fetchHistory(true)}
            disabled={loadingHistory}
            className="text-[11px] font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className={`w-3 h-3 ${loadingHistory || hasPending ? "animate-spin" : ""}`} />
            <span>{hasPending ? "Đang đồng bộ..." : "Làm mới"}</span>
          </button>
        </div>

        {history.length === 0 ? (
          <div className="text-center py-4 bg-slate-50 rounded-xl border border-slate-100 text-xs text-slate-400">
            Bạn chưa gửi thẻ cào nào
          </div>
        ) : (
          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {history.map((item) => (
              <div
                key={item.id}
                className="p-2.5 bg-slate-50/80 hover:bg-slate-50 rounded-xl border border-slate-200/80 text-xs flex flex-col gap-1.5 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 font-black text-[10px]">
                      {item.telco}
                    </span>
                    <span className="font-bold text-slate-800">{formatVND(item.declaredAmount)}</span>
                  </div>

                  <div>
                    {item.status === "SUCCESS" && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>+{formatVND(item.receivedAmount)}</span>
                      </span>
                    )}
                    {item.status === "PENDING" && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                        <Clock className="w-3 h-3 animate-spin" />
                        <span>Đang duyệt</span>
                      </span>
                    )}
                    {item.status === "FAILED" && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200">
                        <XCircle className="w-3 h-3" />
                        <span>Thất bại</span>
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono">
                  <span>Seri: {item.serial}</span>
                  <span className="text-[10px] text-slate-400">
                    {new Date(item.createdAt).toLocaleTimeString("vi-VN", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>

                {item.note && (
                  <div className="text-[10px] text-slate-600 italic bg-white/80 p-1.5 rounded border border-slate-100">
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
