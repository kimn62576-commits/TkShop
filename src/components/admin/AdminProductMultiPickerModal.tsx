"use client";

import React, { useMemo, useState } from "react";
import { Check, PackagePlus, Search, X } from "lucide-react";
import { formatVND } from "@/lib/utils";
import type { GachaRarity, ProductLite } from "@/lib/gacha-shared";

interface AdminProductMultiPickerModalProps {
  open: boolean;
  packName: string;
  products: ProductLite[];
  existingProductIds: string[];
  onClose: () => void;
  onConfirmAdd: (productIds: string[], rarity: GachaRarity, weight: number) => void;
}

const PICKER_RARITIES: Array<{ value: GachaRarity; label: string }> = [
  { value: "COMMON", label: "Thường (COMMON)" },
  { value: "RARE", label: "Hiếm (RARE)" },
  { value: "EPIC", label: "Sử Thi (EPIC)" },
  { value: "LEGENDARY", label: "Huyền Thoại (LEGENDARY)" },
  { value: "MYTHIC", label: "Thần Thoại (MYTHIC)" },
];

/**
 * Modal chọn hàng loạt nhiều Model trong Shop để bỏ vào Pack chỉ trong 1 lần bấm.
 */
export function AdminProductMultiPickerModal({
  open,
  packName,
  products,
  existingProductIds,
  onClose,
  onConfirmAdd,
}: AdminProductMultiPickerModalProps) {
  const [query, setQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [batchRarity, setBatchRarity] = useState<GachaRarity>("RARE");
  const [batchWeight, setBatchWeight] = useState<number>(20);

  const existingSet = useMemo(() => new Set(existingProductIds), [existingProductIds]);
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) => p.title.toLowerCase().includes(q) || p.fileFormat.toLowerCase().includes(q)
    );
  }, [products, query]);

  if (!open) return null;

  const toggleProduct = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const selectAllFiltered = () => {
    const missing = filtered.map((p) => p.id).filter((id) => !existingSet.has(id));
    setSelectedIds(missing);
  };

  const handleConfirm = () => {
    if (selectedIds.length === 0) return;
    onConfirmAdd(selectedIds, batchRarity, Math.max(0, Number(batchWeight || 10)));
    setSelectedIds([]);
    setQuery("");
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div>
            <h3 className="text-sm font-black text-white flex items-center gap-2">
              <PackagePlus className="w-4 h-4 text-sky-400" />
              <span>Chọn Nhiều Model Bỏ Vào Pack: {packName}</span>
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Tick chọn các Model bạn muốn đưa vào Pack này rồi bấm thêm hàng loạt.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 border-b border-slate-800 bg-slate-950/60 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
            <div className="sm:col-span-6 relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm tên Model hoặc định dạng..."
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-700 bg-slate-900 text-xs text-white"
              />
            </div>
            <div className="sm:col-span-4">
              <select
                value={batchRarity}
                onChange={(e) => setBatchRarity(e.target.value as GachaRarity)}
                className="w-full px-2.5 py-2 rounded-xl border border-slate-700 bg-slate-900 text-xs text-white"
                title="Độ hiếm mặc định cho các Model được chọn"
              >
                {PICKER_RARITIES.map((r) => (
                  <option key={r.value} value={r.value}>
                    Độ hiếm: {r.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <input
                type="number"
                min={0}
                step={1}
                value={batchWeight}
                onChange={(e) => setBatchWeight(Math.max(0, Number(e.target.value)))}
                className="w-full px-2.5 py-2 rounded-xl border border-slate-700 bg-slate-900 text-xs text-amber-300 font-mono text-center"
                title="Trọng số rơi mặc định"
                placeholder="Trọng số"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="text-slate-300 font-semibold">
              Đã chọn <strong className="text-sky-400">{selectedIds.length}</strong> / {filtered.length} Model
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={selectAllFiltered}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-300 font-semibold cursor-pointer"
              >
                Chọn tất cả Model chưa có
              </button>
              {selectedIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold cursor-pointer"
                >
                  Bỏ chọn
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {filtered.length === 0 ? (
            <div className="col-span-full py-10 text-center text-xs text-slate-400">
              Không tìm thấy Model nào phù hợp.
            </div>
          ) : (
            filtered.map((p) => {
              const isSelected = selectedSet.has(p.id);
              const alreadyInPack = existingSet.has(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => toggleProduct(p.id)}
                  className={`flex items-center gap-3 p-2.5 rounded-xl border text-left transition cursor-pointer ${
                    isSelected
                      ? "border-sky-500 bg-sky-500/15"
                      : "border-slate-800 bg-slate-950/60 hover:border-slate-700"
                  }`}
                >
                  <img
                    src={p.thumbnail}
                    alt={p.title}
                    className="w-12 h-12 rounded-lg object-cover border border-slate-700 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-white truncate">{p.title}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-[11px] font-mono text-emerald-400 font-bold">
                        {formatVND(p.price)}
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">
                        {p.fileFormat}
                      </span>
                      {alreadyInPack && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 font-semibold">
                          Đã có trong pack
                        </span>
                      )}
                    </div>
                  </div>
                  <div
                    className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                      isSelected
                        ? "border-sky-400 bg-sky-500 text-white"
                        : "border-slate-600 bg-slate-900"
                    }`}
                  >
                    {isSelected && <Check className="w-3.5 h-3.5" />}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-slate-800 bg-slate-950/80 px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-700 bg-slate-800 text-xs font-bold text-slate-200 hover:bg-slate-700 cursor-pointer"
          >
            Hủy
          </button>
          <button
            type="button"
            disabled={selectedIds.length === 0}
            onClick={handleConfirm}
            className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-xs font-black text-slate-950 cursor-pointer"
          >
            Thêm {selectedIds.length} Model Vào Pack
          </button>
        </div>
      </div>
    </div>
  );
}
