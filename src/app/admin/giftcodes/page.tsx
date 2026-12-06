"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Gift,
  Plus,
  Trash2,
  X,
  RefreshCw,
  Copy,
  Check,
  Ticket,
  Wallet,
  Sparkles,
  Power,
} from "lucide-react";
import { formatDate, formatVND } from "@/lib/utils";

interface AdminGiftcodeItem {
  code: string;
  title: string;
  description?: string;
  rewardType: "WALLET" | "SPIN_TICKET" | "BOTH";
  walletAmount: number;
  spinTickets: number;
  maxUses: number;
  usedCount: number;
  minDepositedRequired: number;
  expiresAt: string;
  isActive: boolean;
  createdAt: string;
}

export default function AdminGiftcodesPage() {
  const [giftcodes, setGiftcodes] = useState<AdminGiftcodeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [rewardType, setRewardType] = useState<"WALLET" | "SPIN_TICKET" | "BOTH">("BOTH");
  const [walletAmount, setWalletAmount] = useState(10000);
  const [spinTickets, setSpinTickets] = useState(1);
  const [maxUses, setMaxUses] = useState(100);
  const [minDepositedRequired, setMinDepositedRequired] = useState(0);
  const [expiresDays, setExpiresDays] = useState(30);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchGiftcodes = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/giftcodes?t=${Date.now()}`, { cache: "no-store" });
      if (res.status === 423) {
        window.dispatchEvent(new Event("adminVaultLocked"));
        return;
      }
      const data = await res.json();
      setGiftcodes(data.giftcodes || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchGiftcodes();
  }, [fetchGiftcodes]);

  const applyPreset = (preset: "NEWBIE" | "EVENT10K" | "VIP_PACK") => {
    const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
    if (preset === "NEWBIE") {
      setCode(`TANTHU${suffix}`);
      setTitle("Quà Tân Thủ Khai Trương");
      setDescription("Tặng ngay 1 Vé Quay May Mắn cho người chơi mới từ YouTube/Discord");
      setRewardType("SPIN_TICKET");
      setWalletAmount(0);
      setSpinTickets(1);
      setMaxUses(200);
      setMinDepositedRequired(0);
    } else if (preset === "EVENT10K") {
      setCode(`TKSHOP10K`);
      setTitle("Giftcode Sự Kiện +10.000đ");
      setDescription("Cộng thẳng 10.000đ vào ví mua Model & Pack");
      setRewardType("WALLET");
      setWalletAmount(10000);
      setSpinTickets(0);
      setMaxUses(100);
      setMinDepositedRequired(0);
    } else {
      setCode(`VIPCOMBO${suffix}`);
      setTitle("Combo Sự Kiện +15k & +2 Vé");
      setDescription("Quà tri ân thành viên đã ủng hộ TKSHOP");
      setRewardType("BOTH");
      setWalletAmount(15000);
      setSpinTickets(2);
      setMaxUses(50);
      setMinDepositedRequired(50000);
    }
  };

  const openCreateModal = () => {
    setErrorMsg(null);
    applyPreset("NEWBIE");
    setExpiresDays(30);
    setModalOpen(true);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSaving(true);
    try {
      const expiresAt = new Date(Date.now() + expiresDays * 24 * 60 * 60 * 1000).toISOString();
      const res = await fetch("/api/admin/giftcodes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          title,
          description,
          rewardType,
          walletAmount: Number(walletAmount) || 0,
          spinTickets: Number(spinTickets) || 0,
          maxUses: Number(maxUses) || 100,
          minDepositedRequired: Number(minDepositedRequired) || 0,
          expiresAt,
          isActive: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Tạo Giftcode thất bại");
      setModalOpen(false);
      await fetchGiftcodes();
    } catch (err: any) {
      setErrorMsg(err.message || "Lỗi tạo Giftcode");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (g: AdminGiftcodeItem) => {
    await fetch("/api/admin/giftcodes", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: g.code, isActive: !g.isActive }),
    });
    await fetchGiftcodes();
  };

  const handleDelete = async (targetCode: string) => {
    if (!confirm(`Xóa vĩnh viễn Giftcode ${targetCode}?`)) return;
    await fetch("/api/admin/giftcodes", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: targetCode }),
    });
    await fetchGiftcodes();
  };

  const handleCopyShareLink = (targetCode: string) => {
    const shareUrl = `${window.location.origin}/gacha?code=${encodeURIComponent(targetCode)}`;
    navigator.clipboard.writeText(shareUrl);
    setCopiedCode(targetCode);
    setTimeout(() => setCopiedCode(null), 1800);
  };

  const totalClaims = giftcodes.reduce((s, g) => s + (g.usedCount || 0), 0);
  const activeCount = giftcodes.filter(
    (g) => g.isActive && new Date(g.expiresAt) > new Date() && g.usedCount < g.maxUses
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
            <Gift className="w-6 h-6 text-amber-400" />
            <span>Quản Lý Giftcode Sự Kiện</span>
          </h1>
          <p className="text-xs text-dark-muted mt-1">
            Tạo mã quà tặng cộng thẳng Tiền Ví hoặc Vé Quay May Mắn để gắn vào video YouTube, Facebook & Discord.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/coupons"
            className="px-3.5 py-2 bg-dark-card hover:bg-dark-border text-xs font-semibold text-dark-text rounded-xl border border-dark-border"
          >
            Xem Coupon Thanh Toán
          </Link>
          <button
            type="button"
            onClick={openCreateModal}
            className="px-4 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs rounded-xl flex items-center gap-2 shadow-lg cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Tạo Giftcode Mới</span>
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl bg-dark-card border border-dark-border">
          <span className="text-[11px] font-mono text-dark-muted uppercase">Tổng Số Mã</span>
          <p className="text-2xl font-black text-white font-mono mt-1">{giftcodes.length}</p>
        </div>
        <div className="p-4 rounded-xl bg-dark-card border border-dark-border">
          <span className="text-[11px] font-mono text-dark-muted uppercase">Đang Khả Dụng</span>
          <p className="text-2xl font-black text-emerald-400 font-mono mt-1">{activeCount}</p>
        </div>
        <div className="p-4 rounded-xl bg-dark-card border border-dark-border">
          <span className="text-[11px] font-mono text-dark-muted uppercase">Tổng Lượt Đã Đổi</span>
          <p className="text-2xl font-black text-amber-400 font-mono mt-1">{totalClaims}</p>
        </div>
      </div>

      {/* Table */}
      <div className="bg-dark-card border border-dark-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-dark-bg border-b border-dark-border text-dark-muted font-mono uppercase text-[10px]">
              <tr>
                <th className="p-4">Mã Giftcode & Sự Kiện</th>
                <th className="p-4">Phần Thưởng</th>
                <th className="p-4">Điều Kiện</th>
                <th className="p-4">Lượt Quy Đổi</th>
                <th className="p-4">Hết Hạn</th>
                <th className="p-4">Trạng Thái</th>
                <th className="p-4 text-right">Thao Tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dark-border">
              {loading ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-dark-muted font-mono">
                    Đang tải danh sách Giftcode...
                  </td>
                </tr>
              ) : giftcodes.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-dark-muted">
                    Chưa có mã Giftcode sự kiện nào. Hãy bấm &quot;Tạo Giftcode Mới&quot; để tạo mã đầu tiên!
                  </td>
                </tr>
              ) : (
                giftcodes.map((g) => {
                  const expired = new Date(g.expiresAt) < new Date();
                  const depleted = g.usedCount >= g.maxUses;
                  const pct = Math.min(100, Math.round((g.usedCount / Math.max(1, g.maxUses)) * 100));
                  return (
                    <tr key={g.code} className="hover:bg-dark-border/20">
                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-black text-amber-300 text-sm bg-amber-500/10 border border-amber-500/25 px-2.5 py-1 rounded-lg">
                            {g.code}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopyShareLink(g.code)}
                            className="p-1.5 rounded-lg bg-dark-bg border border-dark-border hover:border-sky-400 text-sky-300 cursor-pointer"
                            title="Copy link nhận quà nhanh (/gacha?code=...)"
                          >
                            {copiedCode === g.code ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                        <p className="text-white font-semibold mt-1">{g.title}</p>
                        {g.description && (
                          <p className="text-[11px] text-dark-muted line-clamp-1">{g.description}</p>
                        )}
                      </td>
                      <td className="p-4 space-y-1">
                        {g.walletAmount > 0 && (
                          <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-mono font-bold mr-1.5">
                            <Wallet className="w-3 h-3" />+{formatVND(g.walletAmount)}
                          </div>
                        )}
                        {g.spinTickets > 0 && (
                          <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/15 text-sky-300 font-mono font-bold">
                            <Ticket className="w-3 h-3" />+{g.spinTickets} Vé Quay
                          </div>
                        )}
                      </td>
                      <td className="p-4 font-mono text-dark-muted">
                        {g.minDepositedRequired > 0
                          ? `Đã nạp ≥ ${formatVND(g.minDepositedRequired)}`
                          : "Mọi thành viên"}
                      </td>
                      <td className="p-4 min-w-[130px]">
                        <div className="flex items-center justify-between text-[11px] font-mono mb-1">
                          <span className="text-white font-bold">
                            {g.usedCount} / {g.maxUses}
                          </span>
                          <span className="text-dark-muted">{pct}%</span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-dark-bg overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-amber-400 to-emerald-400"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </td>
                      <td className="p-4 text-[11px] font-mono text-dark-muted">
                        {formatDate(g.expiresAt)}
                      </td>
                      <td className="p-4">
                        {expired ? (
                          <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-400 font-bold text-[10px]">
                            HẾT HẠN
                          </span>
                        ) : depleted ? (
                          <span className="px-2 py-0.5 rounded bg-slate-500/20 text-slate-300 font-bold text-[10px]">
                            HẾT LƯỢT
                          </span>
                        ) : g.isActive ? (
                          <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 font-bold text-[10px]">
                            HOẠT ĐỘNG
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 font-bold text-[10px]">
                            TẠM TẮT
                          </span>
                        )}
                      </td>
                      <td className="p-4 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(g)}
                          className="p-1.5 rounded bg-dark-bg border border-dark-border hover:border-amber-400 text-amber-300 cursor-pointer"
                          title={g.isActive ? "Tạm tắt mã" : "Kích hoạt lại mã"}
                        >
                          <Power className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(g.code)}
                          className="p-1.5 rounded bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-400 cursor-pointer"
                          title="Xóa mã Giftcode"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="relative w-full max-w-lg bg-dark-card border border-dark-border rounded-2xl p-6 shadow-2xl space-y-4 max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-dark-border pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-400" />
                <span>Tạo Giftcode Sự Kiện Mới</span>
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-dark-muted hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => applyPreset("NEWBIE")}
                className="px-2.5 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-[11px] font-bold text-sky-300 cursor-pointer"
              >
                Mẫu: Tân Thủ (+1 Vé Quay)
              </button>
              <button
                type="button"
                onClick={() => applyPreset("EVENT10K")}
                className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-[11px] font-bold text-emerald-300 cursor-pointer"
              >
                Mẫu: Sự Kiện (+10.000đ)
              </button>
              <button
                type="button"
                onClick={() => applyPreset("VIP_PACK")}
                className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-[11px] font-bold text-amber-300 cursor-pointer"
              >
                Mẫu: VIP (+15k & +2 Vé)
              </button>
            </div>

            {errorMsg && (
              <div className="p-2.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-xs text-rose-300">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleCreate} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-mono text-dark-muted mb-1">
                    MÃ GIFTCODE (IN HOA)
                  </label>
                  <input
                    required
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="TKSHOPFREE"
                    className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-lg text-white font-mono uppercase font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono text-dark-muted mb-1">
                    LOẠI PHẦN THƯỞNG
                  </label>
                  <select
                    value={rewardType}
                    onChange={(e) => setRewardType(e.target.value as any)}
                    className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-lg text-white"
                  >
                    <option value="SPIN_TICKET">Vé Quay May Mắn</option>
                    <option value="WALLET">Tiền Ví (VNĐ)</option>
                    <option value="BOTH">Cả Tiền Ví + Vé Quay</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-mono text-dark-muted mb-1">
                  TÊN SỰ KIỆN / MÔ TẢ NGẮN
                </label>
                <input
                  required
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Quà tặng video YouTube / Discord..."
                  className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-lg text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(rewardType === "WALLET" || rewardType === "BOTH") && (
                  <div>
                    <label className="block text-[11px] font-mono text-dark-muted mb-1">
                      TIỀN THƯỞNG VÍ (VNĐ)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      value={walletAmount}
                      onChange={(e) => setWalletAmount(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-lg text-white font-mono"
                    />
                  </div>
                )}
                {(rewardType === "SPIN_TICKET" || rewardType === "BOTH") && (
                  <div>
                    <label className="block text-[11px] font-mono text-dark-muted mb-1">
                      SỐ VÉ QUAY FREE
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={spinTickets}
                      onChange={(e) => setSpinTickets(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-lg text-white font-mono"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-mono text-dark-muted mb-1">
                    GIỚI HẠN LƯỢT
                  </label>
                  <input
                    required
                    type="number"
                    min={1}
                    value={maxUses}
                    onChange={(e) => setMaxUses(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-lg text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono text-dark-muted mb-1">
                    NẠP TỐI THIỂU (VNĐ)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={10000}
                    value={minDepositedRequired}
                    onChange={(e) => setMinDepositedRequired(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-lg text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono text-dark-muted mb-1">
                    HẠN (NGÀY)
                  </label>
                  <input
                    required
                    type="number"
                    min={1}
                    max={365}
                    value={expiresDays}
                    onChange={(e) => setExpiresDays(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-lg text-white font-mono"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-dark-border flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg bg-dark-bg border border-dark-border text-dark-text hover:text-white cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {saving && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  <span>{saving ? "Đang tạo..." : "Phát Hành Giftcode"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
