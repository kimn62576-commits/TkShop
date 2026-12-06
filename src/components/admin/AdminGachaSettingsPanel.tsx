"use client";

import React, { useEffect, useMemo, useState } from "react";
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
  Copy,
  ArrowUp,
  ArrowDown,
  PackagePlus,
  Image as ImageIcon,
} from "lucide-react";
import { formatVND } from "@/lib/utils";
import {
  DEFAULT_GACHA_THUMBNAILS,
  DEFAULT_PACK_COVERS,
  resolvePackItemMeta,
  type GachaRarity,
  type ModelPack,
  type ModelPacksConfig,
  type PackItemType,
  type PackPoolItem,
  type PackTheme,
  type ProductLite,
  type WheelConfig,
  type WheelRewardType,
  type WheelSlot,
} from "@/lib/gacha-shared";
import { AdminWheelPreview } from "@/components/admin/AdminWheelPreview";
import { AdminProductMultiPickerModal } from "@/components/admin/AdminProductMultiPickerModal";

const RARITY_OPTIONS: Array<{ value: GachaRarity; label: string }> = [
  { value: "COMMON", label: "Thường (COMMON)" },
  { value: "RARE", label: "Hiếm (RARE)" },
  { value: "EPIC", label: "Sử Thi (EPIC)" },
  { value: "LEGENDARY", label: "Huyền Thoại (LEGENDARY)" },
  { value: "MYTHIC", label: "Thần Thoại (MYTHIC)" },
];

const THEME_OPTIONS: Array<{ value: PackTheme; label: string }> = [
  { value: "emerald", label: "Xanh Lá Pack Thường (Emerald)" },
  { value: "sky", label: "Xanh Lam Pack Hiếm (Sky)" },
  { value: "diamond", label: "Kim Cương Crystal (Diamond)" },
  { value: "amber", label: "Vàng Hoàng Kim (Amber)" },
  { value: "rose", label: "Đỏ Thần Thoại (Rose)" },
  { value: "purple", label: "Tím Huyền Bí (Purple)" },
];

const WHEEL_PRESET_COLORS = [
  "#0EA5E9",
  "#10B981",
  "#A855F7",
  "#F59E0B",
  "#F43F5E",
  "#6366F1",
  "#EC4899",
  "#334155",
];

const WHEEL_QUICK_TEMPLATES: Array<{
  type: WheelRewardType;
  label: string;
  defaultLabel: string;
  rarity: GachaRarity;
  color: string;
  weight: number;
  walletAmount?: number;
  couponPercent?: number;
  ticketCount?: number;
  customRewardValue?: string;
}> = [
  {
    type: "PRODUCT",
    label: "+ Model Shop",
    defaultLabel: "Model VIP",
    rarity: "EPIC",
    color: "#6366F1",
    weight: 8,
  },
  {
    type: "WALLET",
    label: "+ Tiền Ví",
    defaultLabel: "+10.000đ Ví",
    rarity: "RARE",
    color: "#10B981",
    weight: 18,
    walletAmount: 10000,
  },
  {
    type: "COUPON",
    label: "+ Voucher %",
    defaultLabel: "Giảm 20%",
    rarity: "RARE",
    color: "#A855F7",
    weight: 18,
    couponPercent: 20,
  },
  {
    type: "TICKET",
    label: "+ Vé Quay",
    defaultLabel: "+1 Vé Quay",
    rarity: "COMMON",
    color: "#F59E0B",
    weight: 20,
    ticketCount: 1,
  },
  {
    type: "CUSTOM",
    label: "+ Quà Tự Nhập",
    defaultLabel: "Model Bí Mật",
    rarity: "LEGENDARY",
    color: "#EC4899",
    weight: 5,
    customRewardValue: "",
  },
  {
    type: "NONE",
    label: "+ Ô Hụt",
    defaultLabel: "Chúc May Mắn",
    rarity: "COMMON",
    color: "#334155",
    weight: 30,
  },
];

const PACK_ITEM_TEMPLATES: Array<{
  type: PackItemType;
  label: string;
  badgeClass: string;
}> = [
  {
    type: "PRODUCT",
    label: "+ 1 Model Shop",
    badgeClass: "bg-sky-500/15 hover:bg-sky-500/25 border-sky-500/30 text-sky-300",
  },
  {
    type: "WALLET",
    label: "+ Tiền Ví",
    badgeClass: "bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-500/30 text-emerald-300",
  },
  {
    type: "COUPON",
    label: "+ Voucher %",
    badgeClass: "bg-purple-500/15 hover:bg-purple-500/25 border-purple-500/30 text-purple-300",
  },
  {
    type: "TICKET",
    label: "+ Vé Quay",
    badgeClass: "bg-amber-500/15 hover:bg-amber-500/25 border-amber-500/30 text-amber-300",
  },
  {
    type: "CUSTOM",
    label: "+ Quà Tự Nhập",
    badgeClass: "bg-pink-500/15 hover:bg-pink-500/25 border-pink-500/30 text-pink-300",
  },
];

export function AdminGachaSettingsPanel() {
  const [wheel, setWheel] = useState<WheelConfig | null>(null);
  const [packs, setPacks] = useState<ModelPacksConfig | null>(null);
  const [products, setProducts] = useState<ProductLite[]>([]);
  const [recentPlays, setRecentPlays] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [activeSlotIdx, setActiveSlotIdx] = useState<number | null>(null);
  const [pickerPackIdx, setPickerPackIdx] = useState<number | null>(null);

  const [grantEmail, setGrantEmail] = useState("");
  const [grantTickets, setGrantTickets] = useState(5);
  const [granting, setGranting] = useState(false);

  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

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

  const addWheelSlotFromTemplate = (tpl: (typeof WHEEL_QUICK_TEMPLATES)[number]) => {
    if (!wheel) return;
    const newSlot: WheelSlot = {
      id: `slot-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      label: tpl.defaultLabel,
      type: tpl.type,
      rarity: tpl.rarity,
      color: tpl.color,
      weight: tpl.weight,
      productId: tpl.type === "PRODUCT" ? products[0]?.id || null : null,
      walletAmount: tpl.walletAmount,
      couponPercent: tpl.couponPercent,
      ticketCount: tpl.ticketCount,
      customRewardValue: tpl.customRewardValue || null,
    };
    const nextSlots = [...wheel.slots, newSlot];
    setWheel({ ...wheel, slots: nextSlots });
    setActiveSlotIdx(nextSlots.length - 1);
  };

  const moveWheelSlot = (idx: number, dir: -1 | 1) => {
    if (!wheel) return;
    const target = idx + dir;
    if (target < 0 || target >= wheel.slots.length) return;
    const next = [...wheel.slots];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    setWheel({ ...wheel, slots: next });
    setActiveSlotIdx(target);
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
    setActiveSlotIdx(null);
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
          theme: "emerald",
          coverImageUrl: DEFAULT_PACK_COVERS.THUONG,
          price: 49000,
          acceptTicketCost: 2,
          duplicateCashbackPercent: 60,
          isActive: true,
          items: firstProd
            ? [
                {
                  id: `pi-${Date.now()}`,
                  itemType: "PRODUCT",
                  productId: firstProd.id,
                  rarity: "RARE",
                  weight: 100,
                },
              ]
            : [],
        },
      ],
    });
  };

  const clonePack = (packIdx: number) => {
    if (!packs) return;
    const src = packs.packs[packIdx];
    const cloned: ModelPack = {
      ...src,
      id: `pack-${Date.now()}`,
      name: `${src.name} (Bản Sao)`,
      items: src.items.map((it, idx) => ({
        ...it,
        id: `pi-${Date.now()}-${idx}`,
      })),
    };
    const next = [...packs.packs];
    next.splice(packIdx + 1, 0, cloned);
    setPacks({ ...packs, packs: next });
    showToast(true, `Đã nhân bản "${src.name}". Hãy chỉnh sửa rồi nhấn Lưu!`);
  };

  const removePack = (packIdx: number) => {
    if (!packs) return;
    setPacks({ ...packs, packs: packs.packs.filter((_, i) => i !== packIdx) });
  };

  const addPackItemByType = (packIdx: number, itemType: PackItemType) => {
    if (!packs) return;
    const pk = packs.packs[packIdx];
    const uid = `pi-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

    let newItem: PackPoolItem;
    if (itemType === "PRODUCT") {
      if (products.length === 0) {
        showToast(false, "Shop chưa có sản phẩm nào đang PUBLISHED. Hãy chọn Quà Tự Nhập hoặc đăng sản phẩm trước!");
        return;
      }
      const used = new Set(pk.items.map((it) => it.productId));
      const fallbackProd = products.find((p) => !used.has(p.id)) || products[0];
      newItem = {
        id: uid,
        itemType: "PRODUCT",
        productId: fallbackProd.id,
        rarity: "RARE",
        weight: 20,
      };
    } else if (itemType === "WALLET") {
      newItem = {
        id: uid,
        itemType: "WALLET",
        productId: "",
        rarity: "COMMON",
        weight: 25,
        walletAmount: 15000,
        customTitle: "+15.000đ Tiền Ví",
        customImageUrl: DEFAULT_GACHA_THUMBNAILS.WALLET,
      };
    } else if (itemType === "COUPON") {
      newItem = {
        id: uid,
        itemType: "COUPON",
        productId: "",
        rarity: "RARE",
        weight: 20,
        couponPercent: 25,
        customTitle: "Voucher Giảm 25%",
        customImageUrl: DEFAULT_GACHA_THUMBNAILS.COUPON,
      };
    } else if (itemType === "TICKET") {
      newItem = {
        id: uid,
        itemType: "TICKET",
        productId: "",
        rarity: "COMMON",
        weight: 20,
        ticketCount: 2,
        customTitle: "+2 Vé Quay Free",
        customImageUrl: DEFAULT_GACHA_THUMBNAILS.TICKET,
      };
    } else {
      newItem = {
        id: uid,
        itemType: "CUSTOM",
        productId: "",
        rarity: "LEGENDARY",
        weight: 10,
        customTitle: "Model Độc Quyền Ngoài Shop",
        customImageUrl: DEFAULT_GACHA_THUMBNAILS.CUSTOM,
        customRewardValue: "",
      };
    }

    updatePack(packIdx, { items: [...pk.items, newItem] });
  };

  const handleBulkAddProductsToPack = (
    productIds: string[],
    rarity: GachaRarity,
    weight: number
  ) => {
    if (!packs || pickerPackIdx === null) return;
    const pk = packs.packs[pickerPackIdx];
    const now = Date.now();
    const added: PackPoolItem[] = productIds.map((pid, i) => ({
      id: `pi-${now}-${i}`,
      itemType: "PRODUCT",
      productId: pid,
      rarity,
      weight,
    }));
    updatePack(pickerPackIdx, { items: [...pk.items, ...added] });
    showToast(true, `Đã thêm ${added.length} Model vào "${pk.name}". Nhớ bấm Lưu Cấu Hình!`);
  };

  const updatePackItem = (
    packIdx: number,
    itemIdx: number,
    patch: Partial<PackPoolItem>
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
        Đang tải cấu hình Vòng Quay &amp; Pack Model...
      </div>
    );
  }

  const totalWheelWeight = wheel.slots.reduce((s, x) => s + Math.max(0, Number(x.weight || 0)), 0);
  const pickerPack = pickerPackIdx !== null ? packs.packs[pickerPackIdx] : null;

  return (
    <div className="space-y-6 text-xs">
      {/* Thanh hành động nhanh */}
      <div className="sticky top-3 z-20 flex flex-wrap items-center justify-between gap-3 bg-dark-card/95 backdrop-blur-md border border-slate-700/80 rounded-2xl p-4 shadow-xl">
        <div>
          <h2 className="text-sm font-black text-white flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span>Quản Lý Vòng Quay May Mắn &amp; Mở Pack Model</span>
          </h2>
          <p className="text-[11px] text-dark-muted mt-0.5">
            Chỉnh trực tiếp các ô trên vòng quay và thêm/bớt Model, Tiền Ví, Voucher hoặc Quà Tự Nhập vào từng Pack.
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

      {/* PHẦN 1: SETUP VÒNG QUAY MAY MẮN + LIVE PREVIEW */}
      <div className="bg-dark-card border border-dark-border rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-dark-border pb-3">
          <h3 className="font-black text-sm text-white flex items-center gap-2">
            <Gift className="w-4 h-4 text-pink-400" />
            <span>1. Custom Vòng Quay May Mắn ({wheel.slots.length} Ô)</span>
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

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Cột trái: Xem trước vòng quay trực tiếp */}
          <div className="lg:col-span-4 space-y-4 lg:sticky lg:top-24">
            <AdminWheelPreview
              slots={wheel.slots}
              highlightedIndex={activeSlotIdx}
              onSelectSlice={(idx) => setActiveSlotIdx(idx)}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3 rounded-2xl border border-slate-800 bg-dark-bg p-4">
              <div>
                <label className="block font-semibold text-dark-text mb-1">TIÊU ĐỀ VÒNG QUAY</label>
                <input
                  type="text"
                  value={wheel.title}
                  onChange={(e) => setWheel({ ...wheel, title: e.target.value })}
                  className="w-full px-3 py-2 bg-[#0F172A] border border-dark-border rounded-xl text-white"
                />
              </div>
              <div>
                <label className="block font-semibold text-dark-text mb-1">MÔ TẢ NGẮN</label>
                <input
                  type="text"
                  value={wheel.subtitle}
                  onChange={(e) => setWheel({ ...wheel, subtitle: e.target.value })}
                  className="w-full px-3 py-2 bg-[#0F172A] border border-dark-border rounded-xl text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-dark-text mb-1">GIÁ 1 LƯỢT (VNĐ)</label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={wheel.spinCost}
                    onChange={(e) =>
                      setWheel({ ...wheel, spinCost: Math.max(0, Number(e.target.value)) })
                    }
                    className="w-full px-3 py-2 bg-[#0F172A] border border-dark-border rounded-xl text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-dark-text mb-1">HOÀN TRÙNG (%)</label>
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
                    className="w-full px-3 py-2 bg-[#0F172A] border border-dark-border rounded-xl text-white font-mono"
                  />
                </div>
              </div>
              <label className="inline-flex items-center gap-2 cursor-pointer text-slate-200 font-semibold pt-1">
                <input
                  type="checkbox"
                  checked={wheel.allowWalletPurchase}
                  onChange={(e) => setWheel({ ...wheel, allowWalletPurchase: e.target.checked })}
                  className="w-4 h-4 accent-sky-500"
                />
                <span>Cho quay bằng Ví khi hết vé</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer text-slate-200 font-semibold">
                <input
                  type="checkbox"
                  checked={wheel.freeTicketOnCheckin}
                  onChange={(e) => setWheel({ ...wheel, freeTicketOnCheckin: e.target.checked })}
                  className="w-4 h-4 accent-amber-500"
                />
                <span>+1 Vé Quay khi Điểm Danh</span>
              </label>
            </div>
          </div>

          {/* Cột phải: Custom danh sách các ô trên vòng quay */}
          <div className="lg:col-span-8 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-slate-300">
                CÁC Ô TRÊN VÒNG QUAY (Tổng trọng số: {totalWheelWeight})
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {WHEEL_QUICK_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.type}
                    type="button"
                    onClick={() => addWheelSlotFromTemplate(tpl)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold cursor-pointer transition"
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              {wheel.slots.map((slot, idx) => {
                const pct =
                  totalWheelWeight > 0
                    ? ((Math.max(0, Number(slot.weight || 0)) / totalWheelWeight) * 100).toFixed(1)
                    : "0.0";
                const isSelected = activeSlotIdx === idx;
                return (
                  <div
                    key={slot.id}
                    onClick={() => setActiveSlotIdx(idx)}
                    className={`p-3 rounded-xl border transition space-y-2 ${
                      isSelected
                        ? "bg-sky-950/30 border-amber-400/70"
                        : "bg-dark-bg border-dark-border hover:border-slate-700"
                    }`}
                  >
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
                      <div className="md:col-span-3 flex items-center gap-2">
                        <span className="w-5 text-[10px] font-mono text-slate-400 text-center">
                          #{idx + 1}
                        </span>
                        <input
                          type="color"
                          value={slot.color}
                          onChange={(e) => updateSlot(idx, { color: e.target.value })}
                          className="w-7 h-7 rounded border border-slate-700 bg-transparent cursor-pointer flex-shrink-0"
                          title="Chọn màu múi quay"
                        />
                        <input
                          type="text"
                          value={slot.label}
                          onChange={(e) => updateSlot(idx, { label: e.target.value })}
                          placeholder="Tên hiển thị"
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
                          <option value="CUSTOM">Quà Tự Nhập</option>
                          <option value="NONE">Chúc May Mắn</option>
                        </select>
                      </div>

                      <div className="md:col-span-3">
                        {slot.type === "PRODUCT" && (
                          <select
                            value={slot.productId || ""}
                            onChange={(e) => updateSlot(idx, { productId: e.target.value || null })}
                            className="w-full px-2 py-1.5 bg-[#0F172A] border border-dark-border rounded-lg text-sky-300"
                          >
                            <option value="">🎲 Ngẫu nhiên Model Shop</option>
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
                            min={1}
                            step="any"
                            value={slot.walletAmount ?? ""}
                            onChange={(e) =>
                              updateSlot(idx, {
                                walletAmount:
                                  e.target.value === "" ? 0 : Math.max(0, Number(e.target.value)),
                              })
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
                              updateSlot(idx, {
                                couponPercent: Math.min(95, Math.max(1, Number(e.target.value))),
                              })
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
                        {slot.type === "CUSTOM" && (
                          <input
                            type="text"
                            value={slot.customRewardValue || ""}
                            onChange={(e) =>
                              updateSlot(idx, { customRewardValue: e.target.value })
                            }
                            className="w-full px-2.5 py-1.5 bg-[#0F172A] border border-pink-500/40 rounded-lg text-pink-200"
                            placeholder="Link quà / Mã code / Ghi chú..."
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
                          onChange={(e) =>
                            updateSlot(idx, { rarity: e.target.value as GachaRarity })
                          }
                          className="w-full px-2 py-1.5 bg-[#0F172A] border border-dark-border rounded-lg text-white"
                        >
                          {RARITY_OPTIONS.map((r) => (
                            <option key={r.value} value={r.value}>
                              {r.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="md:col-span-2 flex items-center gap-1">
                        <input
                          type="number"
                          min={0}
                          step={0.5}
                          value={slot.weight}
                          onChange={(e) =>
                            updateSlot(idx, { weight: Math.max(0, Number(e.target.value)) })
                          }
                          className="w-12 px-1.5 py-1.5 bg-[#0F172A] border border-dark-border rounded-lg text-white font-mono text-center"
                          title="Trọng số rơi"
                        />
                        <span className="text-[10px] font-mono text-amber-300 whitespace-nowrap flex-1 text-center">
                          {pct}%
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            moveWheelSlot(idx, -1);
                          }}
                          disabled={idx === 0}
                          className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 disabled:opacity-30 cursor-pointer"
                          title="Đưa lên"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            moveWheelSlot(idx, 1);
                          }}
                          disabled={idx === wheel.slots.length - 1}
                          className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 disabled:opacity-30 cursor-pointer"
                          title="Đưa xuống"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            removeWheelSlot(idx);
                          }}
                          className="p-1 rounded bg-rose-500/15 hover:bg-rose-500/30 text-rose-400 cursor-pointer"
                          title="Xóa ô"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {isSelected && (
                      <div className="flex flex-wrap items-center gap-2 pt-1.5 border-t border-slate-800/80 text-[10px] text-slate-400">
                        <span>Màu nhanh:</span>
                        {WHEEL_PRESET_COLORS.map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => updateSlot(idx, { color: hex })}
                            style={{ backgroundColor: hex }}
                            className={`w-4 h-4 rounded-full border cursor-pointer ${
                              slot.color === hex ? "border-white scale-110" : "border-slate-700"
                            }`}
                            title={hex}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* PHẦN 2: CUSTOM MỞ PACK MODEL */}
      <div className="bg-dark-card border border-dark-border rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-dark-border pb-3">
          <h3 className="font-black text-sm text-white flex items-center gap-2">
            <Package className="w-4 h-4 text-sky-400" />
            <span>2. Custom Pack Model &amp; Vật Phẩm Bên Trong ({packs.packs.length} Pack)</span>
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
          <div className="space-y-6">
            {packs.packs.map((pk, packIdx) => {
              const totalPackWeight = pk.items.reduce(
                (s, it) => s + Math.max(0, Number(it.weight || 0)),
                0
              );
              const coverThumbs = Array.from(
                new Set<string>([
                  DEFAULT_PACK_COVERS.THUONG,
                  DEFAULT_PACK_COVERS.HIEM,
                  DEFAULT_PACK_COVERS.KIM_CUONG,
                  ...pk.items.map((it) => resolvePackItemMeta(it, productMap).product.thumbnail),
                  ...products.slice(0, 4).map((p) => p.thumbnail),
                ])
              ).slice(0, 8);

              return (
                <div
                  key={pk.id}
                  className="p-4 sm:p-5 rounded-2xl bg-dark-bg border border-slate-700/80 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                    <div className="flex items-center gap-2">
                      {pk.coverImageUrl && (
                        <img
                          src={pk.coverImageUrl}
                          alt={pk.name}
                          className="w-8 h-8 rounded-lg object-cover border border-slate-700"
                        />
                      )}
                      <span className="px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 font-mono font-bold text-[10px]">
                        #{packIdx + 1}
                      </span>
                      <span className="font-black text-white text-sm">{pk.name}</span>
                      <span className="text-[11px] text-slate-400">
                        ({pk.items.length} vật phẩm)
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5">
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
                        onClick={() => clonePack(packIdx)}
                        className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-300 font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>Nhân Bản</span>
                      </button>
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
                        step="any"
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

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-dark-text mb-1">MÔ TẢ PACK</label>
                      <input
                        type="text"
                        value={pk.description}
                        onChange={(e) => updatePack(packIdx, { description: e.target.value })}
                        className="w-full px-3 py-2 bg-[#0F172A] border border-dark-border rounded-xl text-white"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-dark-text mb-1 flex items-center gap-1.5">
                        <ImageIcon className="w-3.5 h-3.5 text-sky-400" />
                        <span>ẢNH BÌA PACK (Dán URL hoặc bấm chọn nhanh bên dưới)</span>
                      </label>
                      <input
                        type="text"
                        value={pk.coverImageUrl || ""}
                        onChange={(e) =>
                          updatePack(packIdx, { coverImageUrl: e.target.value || null })
                        }
                        placeholder="/packs/pack-thuong.png hoặc https://..."
                        className="w-full px-3 py-2 bg-[#0F172A] border border-dark-border rounded-xl text-white"
                      />
                      {coverThumbs.length > 0 && (
                        <div className="flex items-center gap-1.5 mt-1.5 overflow-x-auto">
                          <span className="text-[10px] text-slate-400 whitespace-nowrap">Chọn nhanh:</span>
                          {coverThumbs.map((thumb) => (
                            <button
                              key={thumb}
                              type="button"
                              onClick={() => updatePack(packIdx, { coverImageUrl: thumb })}
                              className={`w-8 h-6 rounded border overflow-hidden shrink-0 cursor-pointer ${
                                pk.coverImageUrl === thumb
                                  ? "border-amber-400 ring-1 ring-amber-400"
                                  : "border-slate-700 opacity-75 hover:opacity-100"
                              }`}
                            >
                              <img src={thumb} alt="cover" className="w-full h-full object-cover" />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Vật phẩm bên trong Pack */}
                  <div className="space-y-3 pt-3 border-t border-slate-800">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-slate-300">
                        VẬT PHẨM BÊN TRONG PACK ({pk.items.length} món · Tổng trọng số:{" "}
                        {totalPackWeight})
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setPickerPackIdx(packIdx)}
                          className="px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-black flex items-center gap-1.5 cursor-pointer"
                        >
                          <PackagePlus className="w-3.5 h-3.5" />
                          <span>Chọn Nhiều Model Shop</span>
                        </button>
                        {PACK_ITEM_TEMPLATES.map((tpl) => (
                          <button
                            key={tpl.type}
                            type="button"
                            onClick={() => addPackItemByType(packIdx, tpl.type)}
                            className={`px-2.5 py-1.5 rounded-lg border font-bold cursor-pointer ${tpl.badgeClass}`}
                          >
                            {tpl.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {pk.items.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-700 p-6 text-center text-slate-400">
                        Pack chưa có vật phẩm nào. Bấm &quot;Chọn Nhiều Model Shop&quot; hoặc các nút thêm quà bên trên!
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {pk.items.map((it, itemIdx) => {
                          const resolved = resolvePackItemMeta(it, productMap);
                          const pct =
                            totalPackWeight > 0
                              ? ((Math.max(0, Number(it.weight || 0)) / totalPackWeight) * 100).toFixed(
                                  1
                                )
                              : "0.0";

                          return (
                            <div
                              key={it.id}
                              className="p-2.5 rounded-xl bg-[#0F172A] border border-slate-800 space-y-2"
                            >
                              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                                {/* Ảnh + Loại vật phẩm */}
                                <div className="sm:col-span-3 flex items-center gap-2">
                                  <img
                                    src={resolved.product.thumbnail}
                                    alt={resolved.product.title}
                                    className="w-9 h-9 rounded-lg object-cover border border-slate-700 shrink-0"
                                  />
                                  <select
                                    value={resolved.itemType}
                                    onChange={(e) => {
                                      const nextType = e.target.value as PackItemType;
                                      updatePackItem(packIdx, itemIdx, {
                                        itemType: nextType,
                                        productId:
                                          nextType === "PRODUCT"
                                            ? it.productId || products[0]?.id || ""
                                            : "",
                                        walletAmount: nextType === "WALLET" ? it.walletAmount || 15000 : it.walletAmount,
                                        couponPercent: nextType === "COUPON" ? it.couponPercent || 25 : it.couponPercent,
                                        ticketCount: nextType === "TICKET" ? it.ticketCount || 2 : it.ticketCount,
                                      });
                                    }}
                                    className="w-full px-2 py-1.5 bg-dark-bg border border-dark-border rounded-lg text-white font-semibold"
                                  >
                                    <option value="PRODUCT">Model Shop</option>
                                    <option value="WALLET">Cộng Tiền Ví</option>
                                    <option value="COUPON">Voucher %</option>
                                    <option value="TICKET">Vé Quay Free</option>
                                    <option value="CUSTOM">Quà Tự Nhập</option>
                                  </select>
                                </div>

                                {/* Chi tiết phần thưởng theo loại */}
                                <div className="sm:col-span-4">
                                  {resolved.itemType === "PRODUCT" && (
                                    <select
                                      value={it.productId}
                                      onChange={(e) =>
                                        updatePackItem(packIdx, itemIdx, {
                                          productId: e.target.value,
                                        })
                                      }
                                      className="w-full px-2.5 py-1.5 bg-dark-bg border border-dark-border rounded-lg text-sky-300 font-semibold"
                                    >
                                      {products.map((p) => (
                                        <option key={p.id} value={p.id}>
                                          {p.title} ({formatVND(p.price)})
                                        </option>
                                      ))}
                                    </select>
                                  )}

                                  {resolved.itemType === "WALLET" && (
                                    <div className="grid grid-cols-2 gap-1.5">
                                      <input
                                        type="number"
                                        min={1}
                                        step="any"
                                        value={it.walletAmount ?? ""}
                                        onChange={(e) =>
                                          updatePackItem(packIdx, itemIdx, {
                                            walletAmount:
                                              e.target.value === ""
                                                ? 0
                                                : Math.max(0, Number(e.target.value)),
                                          })
                                        }
                                        className="w-full px-2 py-1.5 bg-dark-bg border border-dark-border rounded-lg text-emerald-300 font-mono"
                                        placeholder="Số tiền VNĐ"
                                      />
                                      <input
                                        type="text"
                                        value={it.customTitle || ""}
                                        onChange={(e) =>
                                          updatePackItem(packIdx, itemIdx, {
                                            customTitle: e.target.value,
                                          })
                                        }
                                        className="w-full px-2 py-1.5 bg-dark-bg border border-dark-border rounded-lg text-white"
                                        placeholder="Tên hiển thị..."
                                      />
                                    </div>
                                  )}

                                  {resolved.itemType === "COUPON" && (
                                    <div className="grid grid-cols-2 gap-1.5">
                                      <input
                                        type="number"
                                        min={1}
                                        max={95}
                                        value={it.couponPercent || 25}
                                        onChange={(e) =>
                                          updatePackItem(packIdx, itemIdx, {
                                            couponPercent: Math.min(
                                              95,
                                              Math.max(1, Number(e.target.value))
                                            ),
                                          })
                                        }
                                        className="w-full px-2 py-1.5 bg-dark-bg border border-dark-border rounded-lg text-purple-300 font-mono"
                                        placeholder="% Giảm"
                                      />
                                      <input
                                        type="text"
                                        value={it.customTitle || ""}
                                        onChange={(e) =>
                                          updatePackItem(packIdx, itemIdx, {
                                            customTitle: e.target.value,
                                          })
                                        }
                                        className="w-full px-2 py-1.5 bg-dark-bg border border-dark-border rounded-lg text-white"
                                        placeholder="Tên voucher..."
                                      />
                                    </div>
                                  )}

                                  {resolved.itemType === "TICKET" && (
                                    <div className="grid grid-cols-2 gap-1.5">
                                      <input
                                        type="number"
                                        min={1}
                                        value={it.ticketCount || 2}
                                        onChange={(e) =>
                                          updatePackItem(packIdx, itemIdx, {
                                            ticketCount: Math.max(1, Number(e.target.value)),
                                          })
                                        }
                                        className="w-full px-2 py-1.5 bg-dark-bg border border-dark-border rounded-lg text-amber-300 font-mono"
                                        placeholder="Số vé"
                                      />
                                      <input
                                        type="text"
                                        value={it.customTitle || ""}
                                        onChange={(e) =>
                                          updatePackItem(packIdx, itemIdx, {
                                            customTitle: e.target.value,
                                          })
                                        }
                                        className="w-full px-2 py-1.5 bg-dark-bg border border-dark-border rounded-lg text-white"
                                        placeholder="Tên vé..."
                                      />
                                    </div>
                                  )}

                                  {resolved.itemType === "CUSTOM" && (
                                    <input
                                      type="text"
                                      value={it.customTitle || ""}
                                      onChange={(e) =>
                                        updatePackItem(packIdx, itemIdx, {
                                          customTitle: e.target.value,
                                        })
                                      }
                                      className="w-full px-2.5 py-1.5 bg-dark-bg border border-pink-500/40 rounded-lg text-pink-200 font-semibold"
                                      placeholder="Tên Model / Quà tự nhập (bắt buộc)..."
                                    />
                                  )}
                                </div>

                                <div className="sm:col-span-2">
                                  <select
                                    value={it.rarity}
                                    onChange={(e) =>
                                      updatePackItem(packIdx, itemIdx, {
                                        rarity: e.target.value as GachaRarity,
                                      })
                                    }
                                    className="w-full px-2 py-1.5 bg-dark-bg border border-dark-border rounded-lg text-white"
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
                                    title="Bỏ vật phẩm"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>

                              {/* Hàng mở rộng cho Quà Tự Nhập hoặc ảnh riêng */}
                              {resolved.itemType === "CUSTOM" && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pl-11 pt-1">
                                  <input
                                    type="url"
                                    value={it.customImageUrl || ""}
                                    onChange={(e) =>
                                      updatePackItem(packIdx, itemIdx, {
                                        customImageUrl: e.target.value,
                                      })
                                    }
                                    placeholder="Link ảnh đại diện riêng (tùy chọn)..."
                                    className="w-full px-2.5 py-1.5 bg-dark-bg border border-dark-border rounded-lg text-slate-200 text-[11px]"
                                  />
                                  <input
                                    type="text"
                                    value={it.customRewardValue || ""}
                                    onChange={(e) =>
                                      updatePackItem(packIdx, itemIdx, {
                                        customRewardValue: e.target.value,
                                      })
                                    }
                                    placeholder="Link tải file / Mã Giftcode / Hướng dẫn nhận gửi khách..."
                                    className="w-full px-2.5 py-1.5 bg-dark-bg border border-pink-500/30 rounded-lg text-pink-200 text-[11px]"
                                  />
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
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
            <span>Lịch Sử Quay &amp; Mở Pack Gần Nhất (Toàn Sàn)</span>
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

      <AdminProductMultiPickerModal
        open={Boolean(pickerPack)}
        packName={pickerPack?.name || ""}
        products={products}
        existingProductIds={
          pickerPack?.items
            .filter((it) => (it.itemType || "PRODUCT") === "PRODUCT")
            .map((it) => it.productId) || []
        }
        onClose={() => setPickerPackIdx(null)}
        onConfirmAdd={handleBulkAddProductsToPack}
      />
    </div>
  );
}

export default AdminGachaSettingsPanel;
