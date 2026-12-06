"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Layers,
  Plus,
  Edit2,
  Trash2,
  Eye,
  EyeOff,
  Save,
  X,
  RefreshCw,
  Check,
  Sparkles,
} from "lucide-react";
import { formatVND } from "@/lib/utils";
import {
  DEFAULT_AUTO_COMBO_CONFIG,
  type AutoComboConfig,
} from "@/lib/combo-shared";

export default function AdminBundlesPage() {
  const [bundles, setBundles] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [autoComboConfig, setAutoComboConfig] = useState<AutoComboConfig>(
    DEFAULT_AUTO_COMBO_CONFIG
  );
  const [savingAutoCombo, setSavingAutoCombo] = useState(false);
  const [autoComboSavedMsg, setAutoComboSavedMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [badgeText, setBadgeText] = useState("COMBO TIẾT KIỆM");
  const [discountPercent, setDiscountPercent] = useState(25);
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [endsAt, setEndsAt] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [isFeatured, setIsFeatured] = useState(true);
  const [saving, setSaving] = useState(false);

  const fetchBundles = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/bundles", { cache: "no-store" });
      if (res.status === 423) {
        window.dispatchEvent(new Event("adminVaultLocked"));
        return;
      }
      const data = await res.json();
      setBundles(data.bundles || []);
      setProducts(data.products || []);
      if (data.autoComboConfig) {
        setAutoComboConfig(data.autoComboConfig);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBundles();
  }, [fetchBundles]);

  const openCreate = () => {
    setEditing(null);
    setTitle("");
    setDescription("Mua trọn bộ combo này để tiết kiệm hơn so với mua lẻ từng tài nguyên.");
    setBadgeText("COMBO SIÊU HỜI");
    setDiscountPercent(25);
    setSelectedProductIds([]);
    setEndsAt("");
    setIsActive(true);
    setIsFeatured(true);
    setModalOpen(true);
  };

  const openEdit = (b: any) => {
    setEditing(b);
    setTitle(b.title);
    setDescription(b.description || "");
    setBadgeText(b.badgeText || "COMBO TIẾT KIỆM");
    setDiscountPercent(b.discountPercent || 20);
    setSelectedProductIds((b.items || []).map((it: any) => it.productId));
    setEndsAt(b.endsAt ? new Date(b.endsAt).toISOString().slice(0, 16) : "");
    setIsActive(Boolean(b.isActive));
    setIsFeatured(Boolean(b.isFeatured));
    setModalOpen(true);
  };

  const toggleProduct = (pid: string) => {
    setSelectedProductIds((prev) =>
      prev.includes(pid) ? prev.filter((id) => id !== pid) : [...prev, pid]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedProductIds.length < 2) {
      alert("Vui lòng chọn ít nhất 2 sản phẩm vào Combo!");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/admin/bundles", {
        method: editing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editing && { id: editing.id }),
          title,
          description,
          badgeText,
          discountPercent: Number(discountPercent) || 20,
          productIds: selectedProductIds,
          endsAt: endsAt || null,
          isActive,
          isFeatured,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Lưu combo thất bại");
      setModalOpen(false);
      await fetchBundles();
    } catch (err: any) {
      alert("Lỗi: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (b: any) => {
    await fetch("/api/admin/bundles", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: b.id, isActive: !b.isActive }),
    });
    await fetchBundles();
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Xóa Combo này?")) return;
    await fetch(`/api/admin/bundles?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await fetchBundles();
  };

  const handleSaveAutoCombo = async () => {
    setSavingAutoCombo(true);
    setAutoComboSavedMsg(null);
    try {
      const res = await fetch("/api/admin/bundles", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "AUTO_COMBO",
          autoComboConfig,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Lưu cấu hình thất bại");
      if (data.autoComboConfig) setAutoComboConfig(data.autoComboConfig);
      setAutoComboSavedMsg("Đã lưu cấu hình Combo tự chọn trong giỏ hàng!");
      setTimeout(() => setAutoComboSavedMsg(null), 3500);
    } catch (err: any) {
      alert("Lỗi: " + err.message);
    } finally {
      setSavingAutoCombo(false);
    }
  };

  const selectedSum = products
    .filter((p) => selectedProductIds.includes(p.id))
    .reduce((sum, p) => sum + (p.isFree ? 0 : Number(p.price || 0)), 0);
  const previewPrice = Math.max(0, Math.round(selectedSum * (1 - discountPercent / 100)));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
            <Layers className="w-6 h-6 text-indigo-400" />
            <span>Quản Lý Combo Mua Gói (Bundle Deals)</span>
          </h1>
          <p className="text-xs text-dark-muted mt-1">
            Tạo các gói kết hợp nhiều sản phẩm giảm giá sâu. Khi khách thêm đủ combo vào giỏ sẽ tự động áp mức giảm này!
          </p>
        </div>
        <button
          onClick={openCreate}
          className="px-4 py-2.5 bg-indigo-500 hover:bg-indigo-400 text-white font-bold text-xs rounded-xl flex items-center gap-2 self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Tạo Combo Mới</span>
        </button>
      </div>

      {/* Cấu hình Giảm Giá Tự Động Khi Mua Nhiều (Combo Tự Chọn Trong Giỏ) */}
      <div className="rounded-2xl bg-dark-card border border-sky-500/30 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-dark-border pb-3">
          <div>
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>Giảm Giá Tự Động Khi Mua Nhiều (Combo Tự Chọn Trong Giỏ)</span>
            </h2>
            <p className="text-[11px] text-dark-muted mt-0.5">
              Khách chọn bất kỳ đủ số lượng sản phẩm có phí vào giỏ sẽ tự động giảm theo các mốc dưới đây.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={autoComboConfig.enabled}
                onChange={(e) =>
                  setAutoComboConfig((prev) => ({ ...prev, enabled: e.target.checked }))
                }
                className="rounded"
              />
              <span>{autoComboConfig.enabled ? "Đang bật" : "Đang tắt"}</span>
            </label>
            <button
              type="button"
              disabled={savingAutoCombo}
              onClick={handleSaveAutoCombo}
              className="px-3.5 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-black text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              {savingAutoCombo ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              <span>{savingAutoCombo ? "Đang lưu..." : "Lưu Mốc Giảm"}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {autoComboConfig.tiers.map((tier, idx) => (
            <div
              key={idx}
              className="p-3 rounded-xl bg-dark-bg border border-dark-border space-y-2 text-xs"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] text-sky-400 font-bold">
                  MỐC #{idx + 1}
                </span>
                {autoComboConfig.tiers.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setAutoComboConfig((prev) => ({
                        ...prev,
                        tiers: prev.tiers.filter((_, i) => i !== idx),
                      }))
                    }
                    className="text-rose-400 hover:text-rose-300 text-[10px] font-bold cursor-pointer"
                  >
                    Xóa mốc
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] text-dark-muted font-mono mb-1">
                    TỪ SỐ MÓN
                  </label>
                  <input
                    type="number"
                    min={2}
                    max={20}
                    value={tier.minItems}
                    onChange={(e) => {
                      const val = Math.max(2, Number(e.target.value) || 2);
                      setAutoComboConfig((prev) => ({
                        ...prev,
                        tiers: prev.tiers.map((t, i) =>
                          i === idx ? { ...t, minItems: val } : t
                        ),
                      }));
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-dark-card border border-dark-border text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-dark-muted font-mono mb-1">
                    GIẢM (%)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={80}
                    value={tier.discountPercent}
                    onChange={(e) => {
                      const val = Math.min(80, Math.max(1, Number(e.target.value) || 1));
                      setAutoComboConfig((prev) => ({
                        ...prev,
                        tiers: prev.tiers.map((t, i) =>
                          i === idx ? { ...t, discountPercent: val } : t
                        ),
                      }));
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-dark-card border border-dark-border text-emerald-400 font-mono font-bold"
                  />
                </div>
              </div>
              <input
                type="text"
                value={tier.label || ""}
                placeholder={`Combo ${tier.minItems}+ Món`}
                onChange={(e) => {
                  const val = e.target.value;
                  setAutoComboConfig((prev) => ({
                    ...prev,
                    tiers: prev.tiers.map((t, i) =>
                      i === idx ? { ...t, label: val } : t
                    ),
                  }));
                }}
                className="w-full px-2.5 py-1.5 rounded-lg bg-dark-card border border-dark-border text-white text-[11px]"
              />
            </div>
          ))}

          {autoComboConfig.tiers.length < 5 && (
            <button
              type="button"
              onClick={() => {
                const maxCur = autoComboConfig.tiers.reduce(
                  (m, t) => Math.max(m, t.minItems),
                  1
                );
                const maxPct = autoComboConfig.tiers.reduce(
                  (m, t) => Math.max(m, t.discountPercent),
                  10
                );
                setAutoComboConfig((prev) => ({
                  ...prev,
                  tiers: [
                    ...prev.tiers,
                    {
                      minItems: maxCur + 1,
                      discountPercent: Math.min(80, maxPct + 5),
                      label: `Combo ${maxCur + 1}+ Món`,
                    },
                  ],
                }));
              }}
              className="p-4 rounded-xl border border-dashed border-slate-700 hover:border-sky-400 text-xs font-bold text-slate-400 hover:text-sky-300 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Thêm Mốc Giảm Giá</span>
            </button>
          )}
        </div>

        {autoComboSavedMsg && (
          <p className="text-xs font-semibold text-emerald-400 flex items-center gap-1.5">
            <Check className="w-4 h-4" />
            <span>{autoComboSavedMsg}</span>
          </p>
        )}
      </div>

      {loading ? (
        <div className="p-8 text-xs font-mono text-slate-400">Đang tải danh sách combo...</div>
      ) : bundles.length === 0 ? (
        <div className="p-10 rounded-2xl bg-dark-card border border-dark-border text-center text-xs text-slate-400">
          Chưa có Combo nào. Hãy tạo Combo đầu tiên để tăng giá trị đơn hàng!
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {bundles.map((b) => {
            const sumPrice = (b.items || []).reduce(
              (s: number, it: any) => s + (it.product?.isFree ? 0 : Number(it.product?.price || 0)),
              0
            );
            const finalPrice = Math.max(0, Math.round(sumPrice * (1 - b.discountPercent / 100)));
            return (
              <div
                key={b.id}
                className="rounded-2xl bg-dark-card border border-dark-border p-5 space-y-4 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="px-2 py-0.5 rounded bg-indigo-500/20 border border-indigo-500/40 text-indigo-300 font-bold text-[10px]">
                          -{b.discountPercent}%
                        </span>
                        {b.badgeText && (
                          <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 font-black text-[10px]">
                            {b.badgeText}
                          </span>
                        )}
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-mono ${
                            b.isActive ? "bg-emerald-500/15 text-emerald-400" : "bg-slate-700 text-slate-300"
                          }`}
                        >
                          {b.isActive ? "ĐANG BẬT" : "ĐÃ ẨN"}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-white">{b.title}</h3>
                    </div>
                  </div>

                  {b.description && <p className="text-xs text-slate-400">{b.description}</p>}

                  <div className="space-y-1.5 bg-dark-bg p-3 rounded-xl border border-dark-border">
                    <div className="text-[10px] font-mono text-slate-400 uppercase mb-1">
                      Bao gồm {(b.items || []).length} sản phẩm:
                    </div>
                    {(b.items || []).map((it: any) => (
                      <div key={it.id} className="flex items-center justify-between text-xs">
                        <span className="text-slate-200 truncate">{it.product?.title}</span>
                        <span className="font-mono text-slate-400 flex-shrink-0">
                          {it.product?.isFree ? "Free" : formatVND(it.product?.price || 0)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-dark-border flex items-center justify-between gap-2">
                  <div>
                    <span className="text-base font-black font-mono text-emerald-400">
                      {formatVND(finalPrice)}
                    </span>
                    <span className="text-xs font-mono text-slate-500 line-through ml-2">
                      {formatVND(sumPrice)}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => handleToggle(b)}
                      className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                    >
                      {b.isActive ? <Eye className="w-3.5 h-3.5 text-emerald-400" /> : <EyeOff className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      onClick={() => openEdit(b)}
                      className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-400 cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(b.id)}
                      className="p-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-xl rounded-2xl bg-dark-card border border-dark-border p-5 space-y-4 max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-dark-border pb-3">
              <h3 className="text-sm font-bold text-white">
                {editing ? "Cập Nhật Combo Mua Gói" : "Tạo Combo Mua Gói Mới"}
              </h3>
              <button onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-300 mb-1">Tên Combo *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="VD: Combo Full Hệ Thống RPG Game Roblox"
                  className="w-full px-3 py-2 rounded-xl bg-dark-bg border border-dark-border text-white"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Giảm Giá (%)</label>
                  <input
                    type="number"
                    min={5}
                    max={80}
                    value={discountPercent}
                    onChange={(e) => setDiscountPercent(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-dark-bg border border-dark-border text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Badge hiển thị</label>
                  <input
                    type="text"
                    value={badgeText}
                    onChange={(e) => setBadgeText(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-dark-bg border border-dark-border text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Hạn Combo (tùy chọn)</label>
                  <input
                    type="datetime-local"
                    value={endsAt}
                    onChange={(e) => setEndsAt(e.target.value)}
                    className="w-full px-2 py-2 rounded-xl bg-dark-bg border border-dark-border text-white font-mono text-[11px]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1">Mô tả Combo</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-dark-bg border border-dark-border text-white"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1.5">
                  Chọn Sản Phẩm Trong Combo ({selectedProductIds.length} đã chọn · Tối thiểu 2)
                </label>
                <div className="max-h-48 overflow-y-auto space-y-1.5 p-2 rounded-xl bg-dark-bg border border-dark-border">
                  {products.map((p) => {
                    const checked = selectedProductIds.includes(p.id);
                    return (
                      <button
                        type="button"
                        key={p.id}
                        onClick={() => toggleProduct(p.id)}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                          checked
                            ? "bg-indigo-500/20 border-indigo-500 text-white"
                            : "bg-dark-card/60 border-transparent text-slate-300 hover:border-slate-700"
                        }`}
                      >
                        <span className="flex items-center gap-2 truncate">
                          <span
                            className={`w-4 h-4 rounded flex items-center justify-center border ${
                              checked ? "bg-indigo-500 border-indigo-400" : "border-slate-600"
                            }`}
                          >
                            {checked && <Check className="w-3 h-3 text-white" />}
                          </span>
                          <span className="truncate">{p.title}</span>
                        </span>
                        <span className="font-mono text-[11px] text-slate-400 flex-shrink-0">
                          {p.isFree ? "Miễn phí" : formatVND(p.price)}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {selectedProductIds.length >= 2 && (
                  <p className="text-[11px] text-emerald-400 font-mono mt-1.5">
                    Giá bán lẻ: {formatVND(selectedSum)} → Giá Combo (-{discountPercent}%):{" "}
                    <strong>{formatVND(previewPrice)}</strong>
                  </p>
                )}
              </div>

              <div className="flex items-center gap-5 text-slate-300">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
                  <span>Kích hoạt</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={isFeatured} onChange={(e) => setIsFeatured(e.target.checked)} />
                  <span>Nổi bật trang chủ</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>{editing ? "Lưu Combo" : "Tạo Combo"}</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
