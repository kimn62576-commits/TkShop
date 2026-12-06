"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { 
  X, QrCode, Copy, Check, AlertCircle, RefreshCw, Zap 
} from "lucide-react";
import { formatVND } from "@/lib/utils";
import CardDepositTab from "./CardDepositTab";
import DepositAnimationOverlay from "./DepositAnimationOverlay";

interface DepositModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export default function DepositModal({ isOpen, onClose, onSuccess }: DepositModalProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"VIETQR" | "CARD">("CARD");
  const [step, setStep] = useState<"INPUT" | "QR">("INPUT");
  const [amount, setAmount] = useState<number>(100000);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [depositData, setDepositData] = useState<any>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [checkingNow, setCheckingNow] = useState(false);
  const [lastSyncText, setLastSyncText] = useState<string | null>(null);

  // Trạng thái Animation Đang Xử Lý & Chúc Mừng Thành Công
  const [animStatus, setAnimStatus] = useState<"idle" | "processing" | "success" | "error">("idle");
  const [animAmount, setAnimAmount] = useState<number>(100000);
  const [animBonus, setAnimBonus] = useState<number>(20000);
  const [animMsg, setAnimMsg] = useState<string>("Giao dịch nạp tiền đã hoàn tất thành công!");
  const [animError, setAnimError] = useState<string>("");
  const [hadSuccess, setHadSuccess] = useState(false);

  const quickAmounts = [50000, 100000, 200000, 500000, 1000000];

  const handleCreateDeposit = async () => {
    if (amount < 20000) {
      setError("Số tiền nạp tối thiểu là 20.000đ");
      return;
    }
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/wallet/deposit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Tạo yêu cầu nạp tiền thất bại");
      }

      setDepositData(data.deposit);
      setStep("QR");
    } catch (err: any) {
      setError(err.message || "Đã xảy ra lỗi trong quá trình tạo mã");
    } finally {
      setLoading(false);
    }
  };

  // Tự động kiểm tra trạng thái thanh toán real-time theo chu kỳ 2.5 giây khi đang hiển thị mã QR
  useEffect(() => {
    if (!isOpen || step !== "QR" || !depositData?.transactionCode || animStatus !== "idle") return;

    let isCancelled = false;
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/wallet/deposit?code=${encodeURIComponent(depositData.transactionCode)}`);
        const data = await res.json();
        if (data.isCompleted && !isCancelled) {
          clearInterval(interval);
          const targetAmount = depositData.amount || amount;
          const bonus = Math.round(targetAmount * 0.2);
          setAnimAmount(targetAmount);
          setAnimBonus(bonus);
          setAnimMsg(`Hệ thống TKSHOP đã ghi nhận giao dịch chuyển khoản ${formatVND(targetAmount)}. Số dư ví và +20% khuyến mãi đã được nạp tự động!`);
          setAnimStatus("success");
          setHadSuccess(true);
          window.dispatchEvent(new Event("refreshUser"));
        }
      } catch (e) {
        // Tự động tiếp tục kiểm tra
      }
    }, 2500);

    return () => {
      isCancelled = true;
      clearInterval(interval);
    };
  }, [isOpen, step, depositData, animStatus, amount]);

  const handleCheckDepositNow = async () => {
    if (!depositData?.transactionCode || checkingNow) return;
    setCheckingNow(true);
    try {
      const res = await fetch(
        `/api/wallet/deposit?code=${encodeURIComponent(depositData.transactionCode)}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      const timeStr = new Date().toLocaleTimeString("vi-VN", { hour12: false });
      if (data.isCompleted) {
        const targetAmount = depositData.amount || amount;
        const bonus = Math.round(targetAmount * 0.2);
        setAnimAmount(targetAmount);
        setAnimBonus(bonus);
        setAnimMsg(
          `Hệ thống TKSHOP đã ghi nhận giao dịch chuyển khoản ${formatVND(targetAmount)}. Số dư ví và +20% khuyến mãi đã được nạp tự động!`
        );
        setAnimStatus("success");
        setHadSuccess(true);
        window.dispatchEvent(new Event("refreshUser"));
      } else if (data?.deposit?.status === "EXPIRED") {
        setLastSyncText(`Lúc ${timeStr}: Mã QR đã hết hạn (15 phút), vui lòng tạo mã mới.`);
      } else {
        setLastSyncText(`Đã đối soát SePay lúc ${timeStr} — chưa thấy tiền vào.`);
      }
    } catch {
      setLastSyncText("Không thể kết nối máy chủ đối soát, sẽ tự thử lại sau vài giây.");
    } finally {
      setCheckingNow(false);
    }
  };

  const copyToClipboard = (text: string, field: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleClose = () => {
    const shouldNotifySuccess = hadSuccess;
    setStep("INPUT");
    setError(null);
    setDepositData(null);
    setAnimStatus("idle");
    setHadSuccess(false);
    if (shouldNotifySuccess && onSuccess) {
      onSuccess();
    } else {
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm overflow-y-auto">
        <div className="relative w-full max-w-xl bg-white dark:bg-[#0D1528] border border-slate-200 dark:border-[#263554] rounded-2xl shadow-2xl overflow-hidden my-auto animate-in zoom-in-95 duration-200">
          
          {/* Header with Title & Close */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-[#263554] bg-slate-50/80 dark:bg-[#090E1A]">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 flex items-center justify-center shadow-sm p-1 flex-shrink-0">
                <img src="/money-vnd-sm.png" alt="Tiền Việt Nam" className="w-8 h-auto object-contain drop-shadow" />
              </div>
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white">Nạp Tiền Vào Ví TKSHOP</h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Hệ thống gạch thẻ & VietQR tự động 24/7 tức thì</p>
              </div>
            </div>

            <button
              onClick={handleClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-[#162036] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* 2 Tabs Chuyển Phương Thức Nạp */}
          <div className="grid grid-cols-2 border-b border-slate-100 dark:border-[#263554] bg-slate-50/50 dark:bg-[#090E1A]/70 p-2 gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-bold">
            <button
              type="button"
              onClick={() => setActiveTab("CARD")}
              className={`py-2 px-2 sm:px-3 rounded-xl flex items-center justify-center gap-1.5 sm:gap-2 transition-all cursor-pointer ${
                activeTab === "CARD"
                  ? "bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-[#162036]"
              }`}
            >
              <Zap className="w-3.5 h-3.5 fill-current flex-shrink-0" />
              <span className="truncate">Nạp Thẻ Cào</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("VIETQR")}
              className={`py-2 px-2 sm:px-3 rounded-xl flex items-center justify-center gap-1.5 sm:gap-2 transition-all cursor-pointer ${
                activeTab === "VIETQR"
                  ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-[#162036]"
              }`}
            >
              <QrCode className="w-3.5 h-3.5 flex-shrink-0" />
              <span className="truncate">VietQR (+20%)</span>
            </button>
          </div>

          {/* Nội dung Tab */}
          <div className="p-4 sm:p-5 max-h-[80dvh] overflow-y-auto">
            
            {/* TAB 1: GẠCH THẺ CÀO */}
            {activeTab === "CARD" && (
              <CardDepositTab 
                onSuccess={onSuccess}
                onStartProcessing={(amt, bns, msg) => {
                  setAnimAmount(amt);
                  setAnimBonus(bns);
                  if (msg) setAnimMsg(msg);
                  setAnimStatus("processing");
                }}
                onStopProcessing={() => {
                  setAnimStatus("idle");
                }}
                onFinishSuccess={(amt, bns, msg) => {
                  setAnimAmount(amt);
                  setAnimBonus(bns);
                  if (msg) setAnimMsg(msg);
                  setAnimStatus("success");
                  setHadSuccess(true);
                  window.dispatchEvent(new Event("refreshUser"));
                }}
                onFinishError={(errMsg) => {
                  setAnimError(errMsg);
                  setAnimStatus("error");
                }}
              />
            )}

            {/* TAB 2: VIETQR / MOMO */}
            {activeTab === "VIETQR" && (
              <div>
                {error && (
                  <div className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                {step === "INPUT" ? (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-2 uppercase tracking-wider">
                        Chọn nhanh số tiền nạp
                      </label>
                      <div className="grid grid-cols-3 gap-2">
                        {quickAmounts.map((qAmount) => (
                          <button
                            key={qAmount}
                            type="button"
                            onClick={() => setAmount(qAmount)}
                            className={`py-2 px-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                              amount === qAmount
                                ? "border-blue-600 dark:border-sky-400 bg-blue-50 dark:bg-sky-500/15 text-blue-700 dark:text-sky-300 shadow-xs ring-2 ring-blue-500/20"
                                : "border-slate-200 dark:border-[#263554] bg-white dark:bg-[#090E1A] text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-sky-500/40 hover:bg-slate-50 dark:hover:bg-[#162036]"
                            }`}
                          >
                            {formatVND(qAmount)}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                        Hoặc nhập số tiền tùy ý (VNĐ)
                      </label>
                      <input
                        type="number"
                        step={1}
                        min={20000}
                        value={amount}
                        onChange={(e) => setAmount(Number(e.target.value))}
                        className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-[#263554] rounded-xl text-sm font-bold text-slate-900 dark:text-white focus:bg-white dark:focus:bg-[#090E1A] focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10"
                      />
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                        Tối thiểu: 20.000đ · Nạp qua VietQR/MoMo nhận thêm <strong>+20% khuyến mại</strong> vào tài khoản.
                      </p>
                    </div>

                    {/* Nút Tạo Mã QR Thanh Toán Lấp Lánh */}
                    <button
                      onClick={handleCreateDeposit}
                      disabled={loading}
                      className="relative overflow-hidden group w-full py-3.5 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-600 hover:from-blue-500 hover:to-indigo-500 active:scale-[0.98] text-white font-black text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <div className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-1000 bg-gradient-to-r from-transparent via-white/30 to-transparent pointer-events-none" />

                      {loading ? (
                        <RefreshCw className="w-4 h-4 animate-spin" />
                      ) : (
                        <Zap className="w-4 h-4 fill-current text-amber-300" />
                      )}
                      <span>Tạo Mã QR Thanh Toán ({formatVND(amount)})</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {depositData?.qrUrl && (
                      <div className="flex flex-col items-center justify-center p-3 bg-white border border-slate-200 rounded-xl shadow-xs">
                        <img
                          src={depositData.qrUrl}
                          alt="VietQR"
                          className="w-56 h-auto rounded"
                        />
                        <span className="text-[11px] text-slate-500 mt-2 font-medium">
                          Quét mã bằng app ngân hàng hoặc MoMo
                        </span>
                      </div>
                    )}

                    <div className="p-3 bg-slate-50 dark:bg-[#090E1A] rounded-xl border border-slate-200/80 dark:border-[#263554] space-y-2 text-xs">
                      <div className="flex justify-between items-center">
                        <span className="text-slate-500 dark:text-slate-400">Ngân hàng:</span>
                        <span className="font-bold text-slate-800 dark:text-white">{depositData?.bankName}</span>
                      </div>
                      {depositData?.bankAccountName && (
                        <div className="flex justify-between items-center">
                          <span className="text-slate-500 dark:text-slate-400">Chủ tài khoản:</span>
                          <span className="font-bold text-slate-800 dark:text-white uppercase">{depositData?.bankAccountName}</span>
                        </div>
                      )}
                      <div className="flex justify-between items-center">
                        <span className="text-slate-500 dark:text-slate-400">Số tài khoản:</span>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-bold text-blue-600 dark:text-sky-400">{depositData?.bankAccountNumber}</span>
                          <button
                            onClick={() => copyToClipboard(depositData?.bankAccountNumber, "acc")}
                            className="p-1 hover:bg-slate-200 dark:hover:bg-[#162036] rounded cursor-pointer"
                          >
                            {copiedField === "acc" ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />}
                          </button>
                        </div>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-slate-500 dark:text-slate-400">Số tiền:</span>
                        <span className="font-bold text-slate-900 dark:text-white">{formatVND(depositData?.amount)}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-slate-500 dark:text-slate-400">Nội dung chuyển khoản:</span>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-bold text-amber-600 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/15 px-2 py-0.5 rounded border border-amber-200 dark:border-amber-500/30">
                            {depositData?.transferContent}
                          </span>
                          <button
                            onClick={() => copyToClipboard(depositData?.transferContent, "content")}
                            className="p-1 hover:bg-slate-200 dark:hover:bg-[#162036] rounded cursor-pointer"
                          >
                            {copiedField === "content" ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Huy hiệu chờ thanh toán live + nút kiểm tra ngay */}
                    <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/25 space-y-1.5 text-center">
                      <div className="flex items-center justify-center gap-2 text-amber-700 dark:text-amber-400 text-[11px] font-medium">
                        <span className="relative flex h-2 w-2">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
                        </span>
                        <span>Hệ thống đang tự động lắng nghe SePay mỗi 2.5 giây...</span>
                      </div>
                      {lastSyncText && (
                        <p className="text-[10px] font-mono text-slate-600 dark:text-slate-300">{lastSyncText}</p>
                      )}
                    </div>

                    {/* Trạng thái lắng nghe giao dịch tự động */}
                    <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setStep("INPUT");
                          setLastSyncText(null);
                        }}
                        className="text-xs text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white font-semibold transition-colors cursor-pointer"
                      >
                        ← Đổi số tiền khác
                      </button>
                      <button
                        type="button"
                        onClick={handleCheckDepositNow}
                        disabled={checkingNow}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 hover:bg-emerald-100 dark:hover:bg-emerald-500/25 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${checkingNow ? "animate-spin" : ""}`} />
                        <span>{checkingNow ? "Đang đối soát..." : "Đã chuyển khoản? Kiểm tra ngay"}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

          </div>

        </div>
      </div>

      {/* OVERLAY ANIMATION ĐANG XỬ LÝ & CHÚC MỪNG THÀNH CÔNG */}
      <DepositAnimationOverlay
        status={animStatus}
        amount={animAmount}
        bonusAmount={animBonus}
        message={animMsg}
        errorMessage={animError}
        onClose={() => {
          setAnimStatus("idle");
          handleClose();
        }}
        onGoToMarketplace={() => {
          setAnimStatus("idle");
          handleClose();
          router.push("/marketplace");
        }}
      />
    </>
  );
}
