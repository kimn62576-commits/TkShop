"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Wallet,
  ArrowDownLeft,
  ArrowUpRight,
  RefreshCw,
  Clock,
  QrCode,
  CreditCard,
  Sparkles,
  CheckCircle2,
  XCircle,
  ShoppingBag,
  Trash2,
  FlaskConical,
  RotateCcw,
} from "lucide-react";
import { formatVND, formatDate } from "@/lib/utils";
import DepositModal from "@/components/wallet/DepositModal";
import GiftcodeRedeemBox from "@/components/common/GiftcodeRedeemBox";
import { useRealtimeSync } from "@/hooks/useRealtimeSync";
import { isDemoTesterRole } from "@/lib/demo-tester";

function TxStatusBadge({ status }: { status: string }) {
  const s = (status || "").toUpperCase();
  if (["COMPLETED", "SUCCESS"].includes(s)) {
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
        <CheckCircle2 className="w-3 h-3" />
        Thành công
      </span>
    );
  }
  if (s === "PENDING") {
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-mono text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
        <Clock className="w-3 h-3" />
        Đang chờ
      </span>
    );
  }
  if (s === "EXPIRED") {
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-mono text-slate-400 bg-slate-500/10 px-2 py-0.5 rounded border border-slate-500/20">
        <Clock className="w-3 h-3" />
        Hết hạn
      </span>
    );
  }
  if (s === "REFUNDED") {
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-mono text-sky-400 bg-sky-500/10 px-2 py-0.5 rounded border border-sky-500/20">
        Hoàn tiền
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-[10px] font-mono text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded border border-rose-500/20">
      <XCircle className="w-3 h-3" />
      Thất bại
    </span>
  );
}

export default function WalletPage() {
  const [userData, setUserData] = useState<any>(null);
  const [rewardsData, setRewardsData] = useState<any>(null);
  const [claimingKey, setClaimingKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [depositModalOpen, setDepositModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"ALL" | "WALLET" | "VIETQR" | "CARD" | "ORDERS">("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "SUCCESS" | "PENDING" | "FAILED">("ALL");
  const [cancellingCode, setCancellingCode] = useState<string | null>(null);
  const [syncingPending, setSyncingPending] = useState(false);
  const [demoBusy, setDemoBusy] = useState(false);
  const [demoNotice, setDemoNotice] = useState<string | null>(null);

  const fetchUserData = useCallback(async () => {
    try {
      const [profRes, rewRes] = await Promise.all([
        fetch("/api/user/profile", { cache: "no-store" }),
        fetch("/api/rewards", { cache: "no-store" }),
      ]);
      const data = await profRes.json();
      setUserData(data.user);
      if (rewRes.ok) {
        const rewJson = await rewRes.json();
        setRewardsData(rewJson);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleClaimReward = async (milestoneKey: string) => {
    setClaimingKey(milestoneKey);
    try {
      const res = await fetch("/api/rewards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ milestoneKey }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Không thể nhận quà");
        return;
      }
      alert(data.message);
      window.dispatchEvent(new Event("refreshUser"));
      await fetchUserData();
    } finally {
      setClaimingKey(null);
    }
  };

  useEffect(() => {
    fetchUserData();
  }, [fetchUserData]);

  useRealtimeSync(fetchUserData, {
    intervalMs: 6000,
    topics: ["wallet", "deposits", "cards", "orders"],
  });

  const syncPendingTransactions = useCallback(async (showSpinner = false) => {
    if (!userData) return;
    const pendingDeposits = (userData.deposits || []).filter((d: any) => d.status === "PENDING").slice(0, 3);
    const hasPendingCards = (userData.cardDeposits || []).some((c: any) => c.status === "PENDING");
    if (pendingDeposits.length === 0 && !hasPendingCards && !showSpinner) return;

    if (showSpinner) setSyncingPending(true);
    try {
      let updated = false;
      for (const d of pendingDeposits) {
        const res = await fetch(`/api/wallet/deposit?code=${encodeURIComponent(d.transactionCode)}`, { cache: "no-store" });
        const json = await res.json().catch(() => ({}));
        if (json.isCompleted || (json.deposit && json.deposit.status !== "PENDING")) {
          updated = true;
        }
      }
      if (hasPendingCards) {
        const cRes = await fetch("/api/cards/history?sync=1", { cache: "no-store" });
        if (cRes.ok) updated = true;
      }
      if (updated || showSpinner) {
        await fetchUserData();
        window.dispatchEvent(new Event("refreshUser"));
      }
    } finally {
      if (showSpinner) setSyncingPending(false);
    }
  }, [userData, fetchUserData]);

  const hasAnyPending = Boolean(
    userData?.deposits?.some((d: any) => d.status === "PENDING") ||
      userData?.cardDeposits?.some((c: any) => c.status === "PENDING")
  );

  useEffect(() => {
    if (!hasAnyPending) return;
    const timer = setInterval(() => {
      syncPendingTransactions(false);
    }, 4500);
    return () => clearInterval(timer);
  }, [hasAnyPending, syncPendingTransactions]);

  const handleCancelDeposit = async (code: string) => {
    setCancellingCode(code);
    try {
      await fetch(`/api/wallet/deposit?code=${encodeURIComponent(code)}`, {
        method: "DELETE",
      });
      await fetchUserData();
    } catch (e) {
      console.error(e);
    } finally {
      setCancellingCode(null);
    }
  };

  const wallet = userData?.wallet;
  const transactions = wallet?.transactions || [];
  const deposits = userData?.deposits || [];
  const cardDeposits = userData?.cardDeposits || [];
  const orders = userData?.orders || [];

  // Tổng hợp tất cả giao dịch của tài khoản (Thành công + Chờ + Thất bại + Hết hạn + Hoàn tiền)
  const combinedHistory = [
    ...transactions.map((tx: any) => ({
      id: `wtx_${tx.id}`,
      source: "WALLET",
      channelLabel:
        tx.type === "DEPOSIT"
          ? "CỘNG VÍ"
          : tx.type === "PURCHASE"
            ? "TRỪ VÍ MUA"
            : tx.type === "REFUND"
              ? "HOÀN TIỀN"
              : "ĐIỀU CHỈNH",
      code: tx.referenceId || tx.id.slice(-8).toUpperCase(),
      description: tx.description,
      note: `Số dư sau: ${formatVND(tx.balanceAfter)}`,
      amount: tx.amount,
      isSigned: true,
      status: tx.status,
      createdAt: tx.createdAt,
      canCancel: false,
    })),
    ...deposits.map((d: any) => ({
      id: `dep_${d.id}`,
      source: "VIETQR",
      channelLabel: "VIETQR SEPAY",
      code: d.transactionCode,
      description: `Nạp VietQR qua ${d.bankName || "MBBank"} (${d.bankAccountNumber || ""})`,
      note: d.adminNotes || (d.status === "PENDING" ? "Đang chờ chuyển khoản" : null),
      amount: d.amount,
      isSigned: false,
      status: d.status,
      createdAt: d.createdAt,
      canCancel: d.status === "PENDING",
    })),
    ...cardDeposits.map((c: any) => ({
      id: `crd_${c.id}`,
      source: "CARD",
      channelLabel: `THẺ ${c.telco}`,
      code: c.requestId,
      description: `Nạp thẻ ${c.telco} ${formatVND(c.declaredAmount)} (Seri: ${c.serial})`,
      note:
        c.status === "SUCCESS"
          ? `Thực nhận: ${formatVND(c.receivedAmount)} · ${c.note || ""}`
          : c.note || "Đang xử lý",
      amount: c.receivedAmount > 0 ? c.receivedAmount : c.declaredAmount,
      isSigned: false,
      status: c.status,
      createdAt: c.createdAt,
      canCancel: false,
    })),
    ...orders.map((o: any) => ({
      id: `ord_${o.id}`,
      source: "ORDERS",
      channelLabel: "ĐƠN HÀNG",
      code: o.orderNumber,
      description:
        o.items?.map((i: any) => i.product?.title).filter(Boolean).join(", ") ||
        "Đơn hàng sản phẩm",
      note: o.adminNotes || (o.status === "COMPLETED" ? "Đã giao file tự động" : null),
      amount: o.totalAmount,
      isSigned: false,
      status: o.status,
      createdAt: o.createdAt,
      canCancel: false,
    })),
  ].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  const visibleItems = combinedHistory.filter((item) => {
    if (activeTab !== "ALL" && item.source !== activeTab) return false;
    const s = (item.status || "").toUpperCase();
    if (statusFilter === "SUCCESS") return ["COMPLETED", "SUCCESS"].includes(s);
    if (statusFilter === "PENDING") return s === "PENDING";
    if (statusFilter === "FAILED") {
      return ["FAILED", "EXPIRED", "CANCELLED", "REFUNDED"].includes(s);
    }
    return true;
  });

  const failedTotalCount = combinedHistory.filter((i) =>
    ["FAILED", "EXPIRED", "CANCELLED"].includes((i.status || "").toUpperCase())
  ).length;
  const successTotalCount = combinedHistory.filter((i) =>
    ["COMPLETED", "SUCCESS"].includes((i.status || "").toUpperCase())
  ).length;

  const isDemoTester = isDemoTesterRole(userData?.role);

  const handleDemoSandbox = async (action: "TOPUP" | "RESET_SANDBOX") => {
    if (
      action === "RESET_SANDBOX" &&
      !confirm("Đặt lại Sandbox sẽ xóa các đơn test/lịch sử gacha demo của bạn và reset ví về 5.000.000đ + 10 Vé Quay. Tiếp tục?")
    ) {
      return;
    }
    setDemoBusy(true);
    setDemoNotice(null);
    try {
      const res = await fetch("/api/demo/topup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const json = await res.json();
      setDemoNotice(json.message || json.error || "Đã cập nhật Sandbox");
      if (res.ok) {
        await fetchUserData();
        window.dispatchEvent(new Event("refreshUser"));
      }
    } finally {
      setDemoBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Bảng Điều Khiển Sandbox Riêng Cho Tài Khoản Demo Tester */}
      {isDemoTester && (
        <div className="p-4 sm:p-5 rounded-2xl bg-amber-500/10 border border-amber-400/40 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-400/20 border border-amber-400/40 flex items-center justify-center text-amber-300 shrink-0">
              <FlaskConical className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-black text-amber-300">
                Chế Độ Tài Khoản Demo Tester (Sandbox)
              </h2>
              <p className="text-xs text-amber-100/80 mt-0.5">
                Cấp tiền ảo &amp; vé quay để test mua hàng, Combo giỏ, Vòng Quay, Mở Pack, Giftcode. Tài khoản bị khóa tải file sản phẩm thật và không cộng doanh thu Seller.
              </p>
              {demoNotice && (
                <p className="text-xs font-bold text-emerald-300 mt-1.5">{demoNotice}</p>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={demoBusy}
              onClick={() => handleDemoSandbox("TOPUP")}
              className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs cursor-pointer disabled:opacity-50"
            >
              🧪 +1.000.000đ &amp; +5 Vé Test
            </button>
            <button
              type="button"
              disabled={demoBusy}
              onClick={() => handleDemoSandbox("RESET_SANDBOX")}
              className="px-3.5 py-2 rounded-xl bg-[#0F172A] hover:bg-[#1E2B48] border border-slate-700 text-slate-200 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Sandbox</span>
            </button>
          </div>
        </div>
      )}

      {/* Tiêu đề trang */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-[#F1F3F6] tracking-tight">
            Ví Tiền & Toàn Bộ Lịch Sử Giao Dịch
          </h1>
          <p className="text-xs text-[#929BAA] mt-1">
            Lưu trữ đầy đủ lịch sử VietQR, Thẻ cào, Biến động ví và Đơn hàng (Thành công · Đang chờ · Thất bại · Hết hạn).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => syncPendingTransactions(true)}
            disabled={syncingPending}
            className="px-3 py-2 bg-[#162036] hover:bg-[#1E2B48] border border-[#263554] text-xs font-mono text-[#CBD5E1] rounded-xl flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncingPending || hasAnyPending ? "animate-spin text-sky-400" : ""}`} />
            <span>{syncingPending ? "Đang đối soát..." : hasAnyPending ? "Đang theo dõi realtime" : "Đồng bộ"}</span>
          </button>
          <button
            onClick={() => setDepositModalOpen(true)}
            className="relative overflow-hidden group px-4 py-2 bg-gradient-to-r from-amber-400 via-orange-500 to-amber-400 hover:from-amber-300 hover:to-orange-400 text-slate-950 text-xs font-black rounded-xl transition-all shadow-[0_0_20px_rgba(245,158,11,0.35)] flex items-center gap-2 self-start sm:self-auto cursor-pointer active:scale-95 border border-amber-300"
          >
            <Sparkles className="w-3.5 h-3.5 fill-slate-950 text-slate-950" />
            <span>Nạp Tiền Vào Ví</span>
          </button>
        </div>
      </div>

      {/* Thẻ Chỉ Số Tài Chính */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-5 rounded-lg bg-[#162036] border border-[#263554] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-[#929BAA] uppercase">Số Dư Khả Dụng</span>
            <div className="w-7 h-7 rounded bg-[#1E2B48] border border-[#263554] flex items-center justify-center text-[#38BDF8]">
              <Wallet className="w-3.5 h-3.5" />
            </div>
          </div>
          <p className="text-2xl font-semibold text-[#F1F3F6] font-mono">
            {formatVND(wallet?.balance || 0)}
          </p>
          <span className="text-[11px] text-emerald-400 font-mono block">
            Khả dụng để mua ngay
          </span>
        </div>

        <div className="p-5 rounded-lg bg-[#162036] border border-[#263554] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-[#929BAA] uppercase">Tổng Tiền Đã Nạp</span>
            <div className="w-7 h-7 rounded bg-[#1E2B48] border border-[#263554] flex items-center justify-center text-emerald-400">
              <ArrowDownLeft className="w-3.5 h-3.5" />
            </div>
          </div>
          <p className="text-2xl font-semibold text-[#F1F3F6] font-mono">
            {formatVND(wallet?.totalDeposited || 0)}
          </p>
          <span className="text-[11px] text-[#626D7D] font-mono block">
            VietQR + Thẻ cào tự động
          </span>
        </div>

        <div className="p-5 rounded-lg bg-[#162036] border border-[#263554] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-[#929BAA] uppercase">Tổng Tiền Đã Chi</span>
            <div className="w-7 h-7 rounded bg-[#1E2B48] border border-[#263554] flex items-center justify-center text-amber-400">
              <ArrowUpRight className="w-3.5 h-3.5" />
            </div>
          </div>
          <p className="text-2xl font-semibold text-[#F1F3F6] font-mono">
            {formatVND(wallet?.totalSpent || 0)}
          </p>
          <span className="text-[11px] text-[#626D7D] font-mono block">
            Mua bản quyền tài nguyên
          </span>
        </div>

        <div className="p-5 rounded-lg bg-[#162036] border border-[#263554] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-[#929BAA] uppercase">Tổng Bản Ghi Lịch Sử</span>
            <div className="w-7 h-7 rounded bg-[#1E2B48] border border-[#263554] flex items-center justify-center text-sky-400">
              <Clock className="w-3.5 h-3.5" />
            </div>
          </div>
          <p className="text-2xl font-semibold text-[#F1F3F6] font-mono">
            {combinedHistory.length}
          </p>
          <span className="text-[11px] font-mono block text-[#929BAA]">
            <span className="text-emerald-400">{successTotalCount} thành công</span> ·{" "}
            <span className="text-rose-400">{failedTotalCount} lỗi/hết hạn</span>
          </span>
        </div>
      </div>

      {/* Nhập Giftcode Sự Kiện */}
      <GiftcodeRedeemBox
        loggedIn={true}
        compact={true}
        onRedeemed={() => {
          fetchUserData();
        }}
      />

      {/* Khối Hạng VIP Member & Quà Nạp Tích Lũy */}
      {rewardsData?.vip && (
        <div className="bg-[#162036] border border-amber-500/30 rounded-lg p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#263554] pb-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-400" />
                <h3 className="text-sm font-semibold text-[#F1F3F6] uppercase tracking-wider">
                  Đặc Quyền VIP Member & Quà Tích Lũy Nạp
                </h3>
                <span className="px-2.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/40 text-amber-300 text-[11px] font-mono font-bold">
                  {rewardsData.vip.label}
                </span>
              </div>
              <p className="text-xs text-[#929BAA]">
                Giảm tự động{" "}
                <strong className="text-emerald-400">
                  {rewardsData.vip.discountPercent}%
                </strong>{" "}
                khi mua mọi sản phẩm · Thưởng thêm{" "}
                <strong className="text-amber-300">
                  +{rewardsData.vip.depositBonusPercent}%
                </strong>{" "}
                khi nạp VietQR
                {rewardsData.vip.nextTier
                  ? ` · Cần nạp thêm ${formatVND(
                      rewardsData.vip.remainingToNext
                    )} để lên ${rewardsData.vip.nextTier.label}`
                  : " · Đã đạt hạng cao nhất!"}
              </p>
            </div>
            <div className="w-full sm:w-52 space-y-1">
              <div className="flex justify-between text-[10px] font-mono text-[#929BAA]">
                <span>Tiến độ lên hạng</span>
                <span>{rewardsData.vip.progressPercent}%</span>
              </div>
              <div className="h-2 rounded-full bg-[#0B111E] overflow-hidden border border-[#263554]">
                <div
                  style={{ width: `${rewardsData.vip.progressPercent}%` }}
                  className="h-full bg-gradient-to-r from-amber-400 to-sky-400"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {(rewardsData.milestones || []).map((m: any) => (
              <div
                key={m.key}
                className={`p-3.5 rounded-lg border space-y-2 flex flex-col justify-between ${
                  m.claimed
                    ? "bg-[#0B111E]/60 border-emerald-500/30"
                    : m.eligible
                      ? "bg-amber-500/10 border-amber-400/50"
                      : "bg-[#0B111E] border-[#263554]"
                }`}
              >
                <div>
                  <p className="text-xs font-semibold text-[#F1F3F6]">{m.title}</p>
                  <p className="text-[11px] font-mono text-amber-300 font-bold mt-0.5">
                    Thưởng +{formatVND(m.rewardAmount)}
                  </p>
                  <p className="text-[10px] text-[#929BAA] mt-1">
                    Điều kiện: Tổng nạp {formatVND(m.requiredDeposited)}
                  </p>
                </div>

                {m.claimed ? (
                  <span className="text-center py-1.5 rounded bg-emerald-500/10 text-emerald-400 text-[11px] font-mono font-semibold">
                    ✓ Đã Nhận Quà
                  </span>
                ) : m.eligible ? (
                  <button
                    type="button"
                    disabled={claimingKey === m.key}
                    onClick={() => handleClaimReward(m.key)}
                    className="py-1.5 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-bold transition-colors cursor-pointer"
                  >
                    {claimingKey === m.key ? "Đang nhận..." : "Nhận Ngay"}
                  </button>
                ) : (
                  <span className="text-center py-1.5 rounded bg-[#162036] text-[#626D7D] text-[10px] font-mono">
                    Chưa đủ mốc nạp
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Bảng Lịch Sử Hợp Nhất Toàn Diện */}
      <div className="bg-[#162036] border border-[#263554] rounded-lg p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#263554] pb-4">
          <div className="flex gap-1.5 flex-wrap">
            {[
              { val: "ALL", label: `Tất Cả (${combinedHistory.length})`, icon: Wallet },
              { val: "VIETQR", label: `Nạp VietQR (${deposits.length})`, icon: QrCode },
              { val: "CARD", label: `Thẻ Cào (${cardDeposits.length})`, icon: CreditCard },
              { val: "ORDERS", label: `Đơn Hàng (${orders.length})`, icon: ShoppingBag },
              { val: "WALLET", label: `Biến Động Ví (${transactions.length})`, icon: ArrowDownLeft },
            ].map((tabItem) => {
              const Icon = tabItem.icon;
              return (
                <button
                  key={tabItem.val}
                  onClick={() => setActiveTab(tabItem.val as any)}
                  className={`px-3 py-1.5 text-xs rounded-lg transition-colors flex items-center gap-1.5 ${
                    activeTab === tabItem.val
                      ? "bg-[#38BDF8] text-[#0B111E] font-semibold"
                      : "bg-[#0B111E] text-[#929BAA] hover:text-white border border-[#263554]"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tabItem.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex gap-1.5 flex-wrap">
            {[
              { val: "ALL", label: "Mọi trạng thái" },
              { val: "SUCCESS", label: "Thành công" },
              { val: "PENDING", label: "Đang chờ" },
              { val: "FAILED", label: "Thất bại / Hết hạn" },
            ].map((st) => (
              <button
                key={st.val}
                onClick={() => setStatusFilter(st.val as any)}
                className={`px-2.5 py-1 text-[11px] font-mono rounded transition-colors ${
                  statusFilter === st.val
                    ? "bg-[#1E2B48] text-[#F1F3F6] border border-[#38BDF8]/50"
                    : "bg-[#0B111E] text-[#929BAA] hover:text-white border border-[#263554]"
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="text-xs font-mono text-[#929BAA] py-6">
            Đang tải lịch sử giao dịch...
          </div>
        ) : visibleItems.length === 0 ? (
          <div className="text-center py-12 text-xs text-[#929BAA]">
            Không có giao dịch nào phù hợp với bộ lọc hiện tại.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0B111E] text-[#929BAA] uppercase font-mono text-[11px] border-b border-[#263554]">
                <tr>
                  <th className="px-4 py-2.5">Thời gian</th>
                  <th className="px-4 py-2.5">Kênh / Loại</th>
                  <th className="px-4 py-2.5">Nội dung & Chi tiết</th>
                  <th className="px-4 py-2.5">Số tiền</th>
                  <th className="px-4 py-2.5">Trạng thái</th>
                  <th className="px-4 py-2.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#263554]">
                {visibleItems.map((tx: any) => (
                  <tr key={tx.id} className="hover:bg-[#1E2B48]/40 transition-colors">
                    <td className="px-4 py-3 font-mono text-[#929BAA] whitespace-nowrap">
                      {formatDate(tx.createdAt)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-medium bg-[#0B111E] text-[#38BDF8] border border-[#263554]">
                        {tx.channelLabel}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[#F1F3F6] max-w-md">
                      <p className="font-medium">{tx.description}</p>
                      <p className="text-[10px] text-[#929BAA] font-mono mt-0.5">
                        Mã: {tx.code}
                        {tx.note ? ` · ${tx.note}` : ""}
                      </p>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap font-mono font-semibold">
                      <span
                        className={
                          tx.isSigned && tx.amount > 0
                            ? "text-emerald-400"
                            : "text-[#F1F3F6]"
                        }
                      >
                        {tx.isSigned && tx.amount > 0
                          ? `+${formatVND(tx.amount)}`
                          : formatVND(tx.amount || 0)}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <TxStatusBadge status={tx.status} />
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {tx.canCancel && (
                        <button
                          onClick={() => handleCancelDeposit(tx.code)}
                          disabled={cancellingCode === tx.code}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 text-[10px] font-mono"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>{cancellingCode === tx.code ? "Đang hủy..." : "Hủy lệnh"}</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Nạp Tiền VietQR */}
      <DepositModal
        isOpen={depositModalOpen}
        onClose={() => setDepositModalOpen(false)}
        onSuccess={() => {
          fetchUserData();
          setDepositModalOpen(false);
        }}
      />
    </div>
  );
}
