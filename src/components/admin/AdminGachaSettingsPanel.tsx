"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Sparkles,
  Package,
  Plus,
  Trash2,
  Save,
  RefreshCw,
  CheckCircle2,
  Gift,
  Ticket,
  ExternalLink,
  RotateCcw,
  Coins,
} from "lucide-react";
import { formatVND } from "@/lib/utils";
import type {
  GachaRarity,
  ModelPack,
  ModelPacksConfig,
  PackTheme,
  ProductLite,
  WheelConfig,
  WheelRewardType,
  WheelSlot,
} from "@/lib/gacha-service";

const RARITY_OPTIONS: Array<{ value: GachaRarity; label: string }> = [
  { value: "COMMON", label: "Thường (COMMON)" },
  { value: "RARE", label: "Hiếm (RARE)" },
  { value: "EPIC", label: "Sử Thi (EPIC)" },
  { value: "LEGENDARY", label: "Huyền Thoại (LEGENDARY)" },
  { value: "MYTHIC", label: "Thần Thoại (MYTHIC)" },
];

const THEME_OPTIONS: Array<{ value: PackTheme; label: string }> = [
  { value: "sky", label: "Xanh Cyber (Sky)" },
  { value: "amber", label: "Vàng Hoàng Kim (Amber)" },
  { value: "rose", label: "Đỏ Thần Thoại (Rose)" },
  { value: "purple", label: "Tím Huyền Bí (Purple)" },
  { value: "emerald", label: "Xanh Ngọc (Emerald)" },
];

export default function AdminGachaSettingsPanel() {
  const [wheel, setWheel] = useState<WheelConfig | null>(null);
  const [packs, setPacks] = useState<ModelPacksConfig | null>(null);
  const [products, setProducts] = useState<ProductLite[]>([]);
  const [recentPlays, setRecentPlays] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [grantEmail, setGrantEmail] = useState("");
  const [grantTickets, setGrantTickets] = useState(5);
  const [granting, setGranting] = useState(false);

  const fetchAdminGacha = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/gacha", { cache: "no-store" });
      if (res.status === 423) {
        window.dispatchEvent(new Event("adminVaultLocked"));
        return;
      }
      const data = await res.json();
      if (data.wheel) setWheel(data.wheel);
      if (data.packs) setPacks(data.packs);
      if (Array.isArray(data.products)) setProducts(data.products);
      if (Array.isArray(data.recentPlays)) setRecentPlays(data.recentPlays);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdminGacha();
  }, []);

  const showToast = (ok: boolean, text: string) => {
    setMsg({ ok, text });
    setTimeout(() => setMsg(null), 5000);
  };

  const handleSaveAll = async () => {
    if (!wheel || !packs) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/gacha", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ wheel, packs }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Lưu thất bại");
      if (data.wheel) setWheel(data.wheel);
      if (data.packs) setPacks(data.packs);
      showToast(true, data.message || "Đã lưu cấu hình Vòng Quay & Pack Model!");
    } catch (e: any) {
      showToast(false, e.message || "Lỗi lưu cấu hình");
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = async () => {
    if (!confirm("Khôi phục Vòng Quay & Pack Model về cấu hình mẫu theo danh sách sản phẩm hiện tại?")) {
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/admin/gacha", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "RESET_DEFAULTS" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Khôi phục thất bại");
      if (data.wheel) setWheel(data.wheel);
      if (data.packs) setPacks(data.packs);
      showToast(true, data.message);
    } catch (e: any) {
      showToast(false, e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleGrantTickets = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!grantEmail.trim()) return;
    setGranting(true);
    try {
      const res = await fetch("/api/admin/gacha", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "GRANT_TICKETS",
          email: grantEmail.trim(),
          tickets: grantTickets,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Cấp vé thất bại");
      showToast(true, data.message);
      setGrantEmail("");
    } catch (e: any) {
      showToast(false, e.message);
    } finally {
      setGranting(false);
    }
  };

  const updateSlot = (idx: number, patch: Partial<WheelSlot>) => {
    if (!wheel) return;
    const next = [...wheel.slots];
    next[idx] = { ...next[idx], ...patch };
    setWheel({ ...wheel, slots: next });
  };

  const addWheelSlot = () => {
    if (!wheel) return;
    setWheel({
      ...wheel,
      slots: [
        ...wheel.slots,
        {
          id: `slot-${Date.now()}`,
          label: "+10.000đ Ví",
          type: "WALLET",
          rarity: "RARE",
          color: "#0EA5E9",
          weight: 10,
          walletAmount: 10000,
        },
      ],
    });
  };

  const removeWheelSlot = (idx: number) => {
    if (!wheel || wheel.slots.length <= 2) {
      showToast(false, "Vòng quay phải có tối thiểu 2 ô!");
      return;
    }
    setWheel({
      ...wheel,
      slots: wheel.slots.filter((_, i) => i !== idx),
    });
  };

  const updatePack = (packIdx: number, patch: Partial<ModelPack>) => {
    if (!packs) return;
    const next = [...packs.packs];
    next[packIdx] = { ...next[packIdx], ...patch };
    setPacks({ ...packs, packs: next });
  };

  const addNewPack = () => {
    if (!packs) return;
    const firstProd = products[0];
    setPacks({
      ...packs,
      packs: [
        ...packs.packs,
        {
          id: `pack-${Date.now()}`,
          name: `Pack Model Mới #${packs.packs.length + 1}`,
          description: "Mở hòm săn model Roblox cực chất với tỉ lệ rơi minh bạch.",
          badgeText: "MỚI",
          theme: "purple",
          coverImageUrl: firstProd?.thumbnail || null,
          price: 49000,
          acceptTicketCost: 2,
          duplicateCashbackPercent: 60,
          isActive: true,
          items: firstProd
            ? [{ id: `pi-${Date.now()}`, productId: firstProd.id, rarity: "RARE", weight: 100 }]
            : [],
        },
      ],
    });
  };

  const removePack = (packIdx: number) => {
    if (!packs) return;
    setPacks({ ...packs, packs: packs.packs.filter((_, i) => i !== packIdx) });
  };

  const addPackItem = (packIdx: number) => {
    if (!packs || products.length === 0) return;
    const pk = packs.packs[packIdx];
    const used = new Set(pk.items.map((it) => it.productId));
    const fallbackProd = products.find((p) => !used.has(p.id)) || products[0];
    updatePack(packIdx, {
      items: [
        ...pk.items,
        {
          id: `pi-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          productId: fallbackProd.id,
          rarity: "RARE",
          weight: 20,
        },
      ],
    });
  };

  const updatePackItem = (
    packIdx: number,
    itemIdx: number,
    patch: Partial<ModelPack["items"][number]>
  ) => {
    if (!packs) return;
    const pk = packs.packs[packIdx];
    const nextItems = [...pk.items];
    nextItems[itemIdx] = { ...nextItems[itemIdx], ...patch };
    updatePack(packIdx, { items: nextItems });
  };

  const removePackItem = (packIdx: number, itemIdx: number) => {
    if (!packs) return;
    const pk = packs.packs[packIdx];
    updatePack(packIdx, { items: pk.items.filter((_, i) => i !== itemIdx) });
  };

  if (loading || !wheel || !packs) {
    return (
      <div className="p-8 text-xs font-mono text-slate-400">
        Đang tải cấu hình Vòng Quay & Pack Model...
      </div>
    );
  }

  const totalWheelWeight = wheel.slots.reduce((s, x) => s + Math.max(0, Number(x.weight || 0)), 0);

  return (
    <div className="space-y-6 text-xs">
      {/* Thanh hành động nhanh */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-dark-card border border-dark-border rounded-2xl p-4">
        <div>
          <h2 className="text-sm font-black text-white flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span>Quản Lý Vòng Quay May Mắn & Mở Pack Model</span>
          </h2>
          <p className="text-[11px] text-dark-muted mt-0.5">
            Tùy chỉnh giải thưởng, giá quay, tỉ lệ rơi từng Model trong Pack và tặng vé quay ngay tại đây.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/gacha"
            target="_blank"
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-sky-300 font-bold flex items-center gap-1.5"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Xem Trang /gacha</span>
          </Link>
          <button
            type="button"
            onClick={handleResetDefaults}
            disabled={saving}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300 font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Nạp Mẫu Tự Động</span>
          </button>
          <button
            type="button"
            onClick={handleSaveAll}
            disabled={saving}
            className="px-4 py-2 rounded-xl bg-brand-primary hover:bg-brand-hover text-white font-bold flex items-center gap-1.5 shadow-glow cursor-pointer disabled:opacity-50"
          >
            {saving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>Lưu Cấu Hình Gacha</span>
          </button>
        </div>
      </div>

      {msg && (
        <div
          className={`p-3.5 rounded-xl border flex items-center gap-2 ${
            msg.ok
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
              : "bg-rose-500/10 border-rose-500/30 text-rose-300"
          }`}
        >
          <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          <span>{msg.text}</span>
        </div>
      )}

      {/* Cấp Vé Quay Nhanh */}
      <form
        onSubmit={handleGrantTickets}
        className="bg-dark-card border border-dark-border rounded-2xl p-5 space-y-3"
      >
        <div className="flex items-center gap-2 font-bold text-sm text-white">
          <Ticket className="w-4 h-4 text-amber-400" />
          <span>Cấp / Tặng Vé Quay Miễn Phí Cho Tài Khoản</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <input
            type="email"
            required
            value={grantEmail}
            onChange={(e) => setGrantEmail(e.target.value)}
            placeholder="Nhập email khách hàng hoặc email admin để test..."
            className="sm:col-span-6 px-3 py-2 bg-dark-bg border border-dark-border rounded-xl text-white"
          />
          <input
            type="number"
            value={grantTickets}
            onChange={(e) => setGrantTickets(Number(e.target.value))}
            className="sm:col-span-3 px-3 py-2 bg-dark-bg border border-dark-border rounded-xl text-white font-mono"
            placeholder="Số vé (+ hoặc -)"
          />
          <button
            type="submit"
            disabled={granting}
            className="sm:col-span-3 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black cursor-pointer disabled:opacity-50"
          >
            {granting ? "Đang cấp..." : "Tặng Vé Quay"}
          </button>
        </div>
      </form>

      {/* PHẦN 1: SETUP VÒNG QUAY MAY MẮN */}
      <div className="bg-dark-card border border-dark-border rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-dark-border pb-3">
          <h3 className="font-black text-sm text-white flex items-center gap-2">
            <Gift className="w-4 h-4 text-pink-400" />
            <span>1. Setup Vòng Quay May Mắn ({wheel.slots.length} Ô)</span>
          </h3>
          <label className="inline-flex items-center gap-2 cursor-pointer font-bold text-slate-200">
            <input
              type="checkbox"
              checked={wheel.enabled}
              onChange={(e) => setWheel({ ...wheel, enabled: e.target.checked })}
              className="w-4 h-4 accent-sky-500"
            />
            <span>Đang Bật Vòng Quay</span>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block font-semibold text-dark-text mb-1">TIÊU ĐỀ VÒNG QUAY</label>
            <input
              type="text"
              value={wheel.title}
              onChange={(e) => setWheel({ ...wheel, title: e.target.value })}
              className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-xl text-white"
            />
          </div>
          <div>
            <label className="block font-semibold text-dark-text mb-1">MÔ TẢ NGẮN</label>
            <input
              type="text"
              value={wheel.subtitle}
              onChange={(e) => setWheel({ ...wheel, subtitle: e.target.value })}
              className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-xl text-white"
            />
          </div>
          <div>
            <label className="block font-semibold text-dark-text mb-1">GIÁ 1 LƯỢT QUAY BẰNG VÍ (VNĐ)</label>
            <input
              type="number"
              min={0}
              step={1000}
              value={wheel.spinCost}
              onChange={(e) => setWheel({ ...wheel, spinCost: Math.max(0, Number(e.target.value)) })}
              className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-xl text-white font-mono"
            />
          </div>
          <div>
            <label className="block font-semibold text-dark-text mb-1">
              HOÀN TIỀN KHI QUAY TRÚNG MODEL ĐÃ SỞ HỮU (%)
            </label>
            <input
              type="number"
              min={0}
              max={100}
              value={wheel.duplicateCashbackPercent}
              onChange={(e) =>
                setWheel({
                  ...wheel,
                  duplicateCashbackPercent: Math.min(100, Math.max(0, Number(e.target.value))),
                })
              }
              className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-xl text-white font-mono"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-6 pt-1">
          <label className="inline-flex items-center gap-2 cursor-pointer text-slate-200 font-semibold">
            <input
              type="checkbox"
              checked={wheel.allowWalletPurchase}
              onChange={(e) => setWheel({ ...wheel, allowWalletPurchase: e.target.checked })}
              className="w-4 h-4 accent-sky-500"
            />
            <span>Cho phép khách dùng số dư Ví để quay khi hết vé</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer text-slate-200 font-semibold">
            <input
              type="checkbox"
              checked={wheel.freeTicketOnCheckin}
              onChange={(e) => setWheel({ ...wheel, freeTicketOnCheckin: e.target.checked })}
              className="w-4 h-4 accent-amber-500"
            />
            <span>Tặng +1 Vé Quay mỗi khi Điểm Danh hằng ngày</span>
          </label>
        </div>

        {/* Danh sách các ô trên vòng quay */}
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-300">
              CÁC Ô THƯỞNG TRÊN VÒNG QUAY (Tổng trọng số: {totalWheelWeight})
            </span>
            <button
              type="button"
              onClick={addWheelSlot}
              className="px-3 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-300 font-bold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Thêm Ô</span>
            </button>
          </div>

          <div className="space-y-2.5">
            {wheel.slots.map((slot, idx) => {
              const pct =
                totalWheelWeight > 0
                  ? ((Math.max(0, Number(slot.weight || 0)) / totalWheelWeight) * 100).toFixed(1)
                  : "0.0";
              return (
                <div
                  key={slot.id}
                  className="p-3 rounded-xl bg-dark-bg border border-dark-border grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center"
                >
                  <div className="md:col-span-3 flex items-center gap-2">
                    <input
                      type="color"
                      value={slot.color}
                      onChange={(e) => updateSlot(idx, { color: e.target.value })}
                      className="w-8 h-8 rounded border border-slate-700 bg-transparent cursor-pointer flex-shrink-0"
                      title="Màu múi quay"
                    />
                    <input
                      type="text"
                      value={slot.label}
                      onChange={(e) => updateSlot(idx, { label: e.target.value })}
                      placeholder="Tên hiển thị trên vòng quay"
                      className="w-full px-2.5 py-1.5 bg-[#0F172A] border border-dark-border rounded-lg text-white font-semibold"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <select
                      value={slot.type}
                      onChange={(e) =>
                        updateSlot(idx, { type: e.target.value as WheelRewardType })
                      }
                      className="w-full px-2 py-1.5 bg-[#0F172A] border border-dark-border rounded-lg text-white"
                    >
                      <option value="PRODUCT">Model trong Shop</option>
                      <option value="WALLET">Cộng Tiền Ví</option>
                      <option value="COUPON">Mã Giảm Giá %</option>
                      <option value="TICKET">Tặng Vé Quay</option>
                      <option value="NONE">Chúc May Mắn (Hụt)</option>
                    </select>
                  </div>

                  <div className="md:col-span-3">
                    {slot.type === "PRODUCT" && (
                      <select
                        value={slot.productId || ""}
                        onChange={(e) => updateSlot(idx, { productId: e.target.value || null })}
                        className="w-full px-2 py-1.5 bg-[#0F172A] border border-dark-border rounded-lg text-sky-300"
                      >
                        <option value="">🎲 Ngẫu nhiên Model trong Shop</option>
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.title} ({formatVND(p.price)})
                          </option>
                        ))}
                      </select>
                    )}
                    {slot.type === "WALLET" && (
                      <input
                        type="number"
                        min={1000}
                        step={1000}
                        value={slot.walletAmount || 5000}
                        onChange={(e) =>
                          updateSlot(idx, { walletAmount: Math.max(0, Number(e.target.value)) })
                        }
                        className="w-full px-2.5 py-1.5 bg-[#0F172A] border border-dark-border rounded-lg text-emerald-300 font-mono"
                        placeholder="Số tiền VNĐ"
                      />
                    )}
                    {slot.type === "COUPON" && (
                      <input
                        type="number"
                        min={1}
                        max={95}
                        value={slot.couponPercent || 15}
                        onChange={(e) =>
                          updateSlot(idx, { couponPercent: Math.min(95, Math.max(1, Number(e.target.value))) })
                        }
                        className="w-full px-2.5 py-1.5 bg-[#0F172A] border border-dark-border rounded-lg text-purple-300 font-mono"
                        placeholder="% Giảm giá"
                      />
                    )}
                    {slot.type === "TICKET" && (
                      <input
                        type="number"
                        min={1}
                        value={slot.ticketCount || 1}
                        onChange={(e) =>
                          updateSlot(idx, { ticketCount: Math.max(1, Number(e.target.value)) })
                        }
                        className="w-full px-2.5 py-1.5 bg-[#0F172A] border border-dark-border rounded-lg text-amber-300 font-mono"
                        placeholder="Số vé tặng"
                      />
                    )}
                    {slot.type === "NONE" && (
                      <span className="text-[11px] text-slate-500 italic block px-2">
                        Không cộng thưởng
                      </span>
                    )}
                  </div>

                  <div className="md:col-span-2">
                    <select
                      value={slot.rarity}
                      onChange={(e) => updateSlot(idx, { rarity: e.target.value as GachaRarity })}
                      className="w-full px-2 py-1.5 bg-[#0F172A] border border-dark-border rounded-lg text-white"
                    >
                      {RARITY_OPTIONS.map((r) => (
                        <option key={r.value} value={r.value}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="md:col-span-2 flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      step={0.5}
                      value={slot.weight}
                      onChange={(e) =>
                        updateSlot(idx, { weight: Math.max(0, Number(e.target.value)) })
                      }
                      className="w-16 px-2 py-1.5 bg-[#0F172A] border border-dark-border rounded-lg text-white font-mono text-center"
                      title="Trọng số rơi"
                    />
                    <span className="text-[11px] font-mono text-amber-300 whitespace-nowrap flex-1">
                      {pct}%
                    </span>
                    <button
                      type="button"
                      onClick={() => removeWheelSlot(idx)}
                      className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 text-rose-400 cursor-pointer"
                      title="Xóa ô"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* PHẦN 2: SETUP MỞ PACK MODEL */}
      <div className="bg-dark-card border border-dark-border rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-dark-border pb-3">
          <h3 className="font-black text-sm text-white flex items-center gap-2">
            <Package className="w-4 h-4 text-sky-400" />
            <span>2. Setup Mở Pack Model ({packs.packs.length} Pack)</span>
          </h3>

          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-2 cursor-pointer font-bold text-slate-200">
              <input
                type="checkbox"
                checked={packs.enabled}
                onChange={(e) => setPacks({ ...packs, enabled: e.target.checked })}
                className="w-4 h-4 accent-sky-500"
              />
              <span>Đang Bật Mở Pack</span>
            </label>
            <button
              type="button"
              onClick={addNewPack}
              className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 font-bold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tạo Pack Mới</span>
            </button>
          </div>
        </div>

        {packs.packs.length === 0 ? (
          <div className="py-8 text-center text-slate-400">
            Chưa có Pack Model nào. Bấm &quot;Tạo Pack Mới&quot; để bắt đầu.
          </div>
        ) : (
          <div className="space-y-5">
            {packs.packs.map((pk, packIdx) => {
              const totalPackWeight = pk.items.reduce(
                (s, it) => s + Math.max(0, Number(it.weight || 0)),
                0
              );
              return (
                <div
                  key={pk.id}
                  className="p-4 sm:p-5 rounded-2xl bg-dark-bg border border-slate-700/80 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 font-mono font-bold text-[10px]">
                        #{packIdx + 1}
                      </span>
                      <span className="font-black text-white text-sm">{pk.name}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-300 font-semibold">
                        <input
                          type="checkbox"
                          checked={pk.isActive}
                          onChange={(e) => updatePack(packIdx, { isActive: e.target.checked })}
                          className="w-4 h-4 accent-emerald-500"
                        />
                        <span>Hiển Thị</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => removePack(packIdx)}
                        className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 text-rose-400 font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Xóa Pack</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block font-semibold text-dark-text mb-1">TÊN PACK</label>
                      <input
                        type="text"
                        value={pk.name}
                        onChange={(e) => updatePack(packIdx, { name: e.target.value })}
                        className="w-full px-3 py-2 bg-[#0F172A] border border-dark-border rounded-xl text-white font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-dark-text mb-1">NHÃN NỔI BẬT (BADGE)</label>
                      <input
                        type="text"
                        value={pk.badgeText}
                        onChange={(e) => updatePack(packIdx, { badgeText: e.target.value })}
                        placeholder="HOT / VIP / GIÁ HỜI"
                        className="w-full px-3 py-2 bg-[#0F172A] border border-dark-border rounded-xl text-white"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-dark-text mb-1">CHỦ ĐỀ MÀU</label>
                      <select
                        value={pk.theme}
                        onChange={(e) => updatePack(packIdx, { theme: e.target.value as PackTheme })}
                        className="w-full px-3 py-2 bg-[#0F172A] border border-dark-border rounded-xl text-white"
                      >
                        {THEME_OPTIONS.map((t) => (
                          <option key={t.value} value={t.value}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block font-semibold text-dark-text mb-1">GIÁ MỞ BẰNG VÍ (VNĐ)</label>
                      <input
                        type="number"
                        min={0}
                        step={1000}
                        value={pk.price}
                        onChange={(e) =>
                          updatePack(packIdx, { price: Math.max(0, Number(e.target.value)) })
                        }
                        className="w-full px-3 py-2 bg-[#0F172A] border border-dark-border rounded-xl text-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-dark-text mb-1">
                        ĐỔI BẰNG VÉ QUAY (0 = TẮT)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={pk.acceptTicketCost}
                        onChange={(e) =>
                          updatePack(packIdx, {
                            acceptTicketCost: Math.max(0, Math.floor(Number(e.target.value))),
                          })
                        }
                        className="w-full px-3 py-2 bg-[#0F172A] border border-dark-border rounded-xl text-amber-300 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-dark-text mb-1">
                        HOÀN TIỀN NẾU TRÙNG MODEL (%)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={pk.duplicateCashbackPercent}
                        onChange={(e) =>
                          updatePack(packIdx, {
                            duplicateCashbackPercent: Math.min(
                              100,
                              Math.max(0, Number(e.target.value))
                            ),
                          })
                        }
                        className="w-full px-3 py-2 bg-[#0F172A] border border-dark-border rounded-xl text-emerald-300 font-mono"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-dark-text mb-1">MÔ TẢ PACK</label>
                    <input
                      type="text"
                      value={pk.description}
                      onChange={(e) => updatePack(packIdx, { description: e.target.value })}
                      className="w-full px-3 py-2 bg-[#0F172A] border border-dark-border rounded-xl text-white"
                    />
                  </div>

                  {/* Pool Model trong Pack */}
                  <div className="space-y-2.5 pt-2 border-t border-slate-800">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-300">
                        DANH SÁCH MODEL TRONG PACK ({pk.items.length} món · Tổng trọng số:{" "}
                        {totalPackWeight})
                      </span>
                      <button
                        type="button"
                        onClick={() => addPackItem(packIdx)}
                        className="px-2.5 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-300 font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Thêm Model</span>
                      </button>
                    </div>

                    <div className="space-y-2">
                      {pk.items.map((it, itemIdx) => {
                        const pct =
                          totalPackWeight > 0
                            ? ((Math.max(0, Number(it.weight || 0)) / totalPackWeight) * 100).toFixed(1)
                            : "0.0";
                        return (
                          <div
                            key={it.id}
                            className="p-2.5 rounded-xl bg-[#0F172A] border border-slate-800 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                          >
                            <div className="sm:col-span-6">
                              <select
                                value={it.productId}
                                onChange={(e) =>
                                  updatePackItem(packIdx, itemIdx, { productId: e.target.value })
                                }
                                className="w-full px-2.5 py-1.5 bg-dark-bg border border-dark-border rounded-lg text-white font-semibold"
                              >
                                {products.map((p) => (
                                  <option key={p.id} value={p.id}>
                                    {p.title} ({formatVND(p.price)})
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div className="sm:col-span-3">
                              <select
                                value={it.rarity}
                                onChange={(e) =>
                                  updatePackItem(packIdx, itemIdx, {
                                    rarity: e.target.value as GachaRarity,
                                  })
                                }
                                className="w-full px-2.5 py-1.5 bg-dark-bg border border-dark-border rounded-lg text-white"
                              >
                                {RARITY_OPTIONS.map((r) => (
                                  <option key={r.value} value={r.value}>
                                    {r.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div className="sm:col-span-3 flex items-center gap-2">
                              <input
                                type="number"
                                min={0}
                                step={0.5}
                                value={it.weight}
                                onChange={(e) =>
                                  updatePackItem(packIdx, itemIdx, {
                                    weight: Math.max(0, Number(e.target.value)),
                                  })
                                }
                                className="w-16 px-2 py-1.5 bg-dark-bg border border-dark-border rounded-lg text-white font-mono text-center"
                              />
                              <span className="text-[11px] font-mono text-amber-300 flex-1">
                                {pct}%
                              </span>
                              <button
                                type="button"
                                onClick={() => removePackItem(packIdx, itemIdx)}
                                className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 text-rose-400 cursor-pointer"
                                title="Bỏ model"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Lịch sử gần nhất */}
      {recentPlays.length > 0 && (
        <div className="bg-dark-card border border-dark-border rounded-2xl p-5 space-y-3">
          <h3 className="font-black text-sm text-white flex items-center gap-2">
            <Coins className="w-4 h-4 text-emerald-400" />
            <span>Lịch Sử Quay & Mở Pack Gần Nhất (Toàn Sàn)</span>
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[11px]">
              <thead className="bg-dark-bg text-slate-400 uppercase font-mono">
                <tr>
                  <th className="p-2.5">Người chơi</th>
                  <th className="p-2.5">Loại</th>
                  <th className="p-2.5">Chi phí</th>
                  <th className="p-2.5">Kết quả trúng</th>
                  <th className="p-2.5">Thời gian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {recentPlays.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-800/40">
                    <td className="p-2.5 font-semibold text-white">
                      {row.user?.profile?.displayName || row.user?.email}
                    </td>
                    <td className="p-2.5 font-mono text-sky-300">
                      {row.playType === "WHEEL" ? "🎡 Vòng Quay" : `📦 ${row.packName || "Pack"}`}
                    </td>
                    <td className="p-2.5 font-mono text-amber-300">
                      {row.usedTicket ? "Vé Quay" : formatVND(row.costAmount)}
                    </td>
                    <td className="p-2.5 font-bold text-emerald-300">{row.rewardLabel}</td>
                    <td className="p-2.5 font-mono text-slate-400">
                      {new Date(row.createdAt).toLocaleString("vi-VN")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
