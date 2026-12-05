"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Image as ImageIcon,
  Plus,
  Edit2,
  Trash2,
  Eye,
  EyeOff,
  Save,
  X,
  Upload,
  ExternalLink,
  RefreshCw,
} from "lucide-react";
import { compressImageFileToDataUrl } from "@/lib/image-client";

interface BannerItem {
  id: string;
  title: string;
  subtitle?: string | null;
  link?: string | null;
  imageUrl: string;
  badgeText?: string | null;
  placement: string;
  isActive: boolean;
  sortOrder: number;
}

export default function AdminBannersPage() {
  const [banners, setBanners] = useState<BannerItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<BannerItem | null>(null);

  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [link, setLink] = useState("/marketplace");
  const [imageUrl, setImageUrl] = useState("");
  const [badgeText, setBadgeText] = useState("SỰ KIỆN HOT");
  const [placement, setPlacement] = useState<"HERO" | "TOP_BAR">("HERO");
  const [sortOrder, setSortOrder] = useState(0);
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const fetchBanners = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/banners", { cache: "no-store" });
      if (res.status === 423) {
        window.dispatchEvent(new Event("adminVaultLocked"));
        return;
      }
      const data = await res.json();
      setBanners(data.banners || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBanners();
  }, [fetchBanners]);

  const openCreate = () => {
    setEditing(null);
    setTitle("");
    setSubtitle("");
    setLink("/marketplace");
    setImageUrl("https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=1200");
    setBadgeText("KHUYẾN MÃI +20%");
    setPlacement("HERO");
    setSortOrder(banners.length);
    setIsActive(true);
    setModalOpen(true);
  };

  const openEdit = (b: BannerItem) => {
    setEditing(b);
    setTitle(b.title);
    setSubtitle(b.subtitle || "");
    setLink(b.link || "/marketplace");
    setImageUrl(b.imageUrl);
    setBadgeText(b.badgeText || "");
    setPlacement(b.placement === "TOP_BAR" ? "TOP_BAR" : "HERO");
    setSortOrder(b.sortOrder || 0);
    setIsActive(b.isActive);
    setModalOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFileToDataUrl(file, { maxWidth: 1400 });
      setImageUrl(compressed);
    } catch (err: any) {
      alert(err.message || "Không đọc được ảnh");
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const method = editing ? "PUT" : "POST";
      const res = await fetch("/api/admin/banners", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editing && { id: editing.id }),
          title,
          subtitle,
          link,
          imageUrl,
          badgeText,
          placement,
          sortOrder: Number(sortOrder) || 0,
          isActive,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Lưu banner thất bại");
      setModalOpen(false);
      await fetchBanners();
    } catch (err: any) {
      alert("Lỗi: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (b: BannerItem) => {
    await fetch("/api/admin/banners", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: b.id, isActive: !b.isActive }),
    });
    await fetchBanners();
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Xóa banner này?")) return;
    await fetch(`/api/admin/banners?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await fetchBanners();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
            <ImageIcon className="w-6 h-6 text-sky-400" />
            <span>Quản Lý Banner Quảng Cáo & Thông Báo</span>
          </h1>
          <p className="text-xs text-dark-muted mt-1">
            Banner kích hoạt sẽ hiển thị ngay trên trang chủ TKSHOP.VN (Hero Promo hoặc Top Bar).
          </p>
        </div>
        <button
          onClick={openCreate}
          className="px-4 py-2.5 bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs rounded-xl flex items-center gap-2 self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Thêm Banner Mới</span>
        </button>
      </div>

      {loading ? (
        <div className="p-8 text-xs font-mono text-slate-400">Đang tải danh sách banner...</div>
      ) : banners.length === 0 ? (
        <div className="p-10 rounded-2xl bg-dark-card border border-dark-border text-center text-xs text-slate-400">
          Chưa có banner nào. Bấm &quot;Thêm Banner Mới&quot; để tạo sự kiện đầu tiên!
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {banners.map((b) => (
            <div
              key={b.id}
              className="rounded-2xl bg-dark-card border border-dark-border overflow-hidden flex flex-col justify-between"
            >
              <div>
                <div className="relative h-44 bg-slate-950">
                  <img src={b.imageUrl} alt={b.title} className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                  <div className="absolute top-3 left-3 flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-sky-500 text-slate-950 font-bold text-[10px] font-mono">
                      {b.placement}
                    </span>
                    {b.badgeText && (
                      <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 font-bold text-[10px]">
                        {b.badgeText}
                      </span>
                    )}
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                        b.isActive ? "bg-emerald-500/80 text-white" : "bg-slate-700 text-slate-300"
                      }`}
                    >
                      {b.isActive ? "ĐANG BẬT" : "ĐANG ẨN"}
                    </span>
                  </div>
                  <div className="absolute bottom-3 left-3 right-3">
                    <h3 className="text-sm font-bold text-white line-clamp-1">{b.title}</h3>
                    {b.subtitle && (
                      <p className="text-[11px] text-slate-300 line-clamp-1 mt-0.5">{b.subtitle}</p>
                    )}
                  </div>
                </div>
              </div>

              <div className="p-3.5 border-t border-dark-border flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-[11px] text-slate-400 font-mono truncate">
                  <span>Thứ tự: #{b.sortOrder}</span>
                  {b.link && (
                    <span className="inline-flex items-center gap-1 text-sky-400 truncate">
                      <ExternalLink className="w-3 h-3" />
                      {b.link}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <button
                    onClick={() => handleToggleActive(b)}
                    className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                    title={b.isActive ? "Ẩn Banner" : "Bật Banner"}
                  >
                    {b.isActive ? <Eye className="w-3.5 h-3.5 text-emerald-400" /> : <EyeOff className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    onClick={() => openEdit(b)}
                    className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-400 cursor-pointer"
                    title="Chỉnh sửa"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(b.id)}
                    className="p-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 cursor-pointer"
                    title="Xóa"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-dark-card border border-dark-border p-5 space-y-4 max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-dark-border pb-3">
              <h3 className="text-sm font-bold text-white">
                {editing ? "Cập Nhật Banner" : "Tạo Banner Mới"}
              </h3>
              <button onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-300 mb-1">Tiêu đề Banner *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="VD: Siêu Sale Cuối Tuần — Giảm Đến 40% Mọi Script"
                  className="w-full px-3 py-2 rounded-xl bg-dark-bg border border-dark-border text-white"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1">Mô tả ngắn</label>
                <input
                  type="text"
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="Nạp VietQR tặng thêm +20% vào ví tức thì..."
                  className="w-full px-3 py-2 rounded-xl bg-dark-bg border border-dark-border text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Vị trí hiển thị</label>
                  <select
                    value={placement}
                    onChange={(e) => setPlacement(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl bg-dark-bg border border-dark-border text-white"
                  >
                    <option value="HERO">HERO (Card lớn Trang chủ)</option>
                    <option value="TOP_BAR">TOP_BAR (Thanh thông báo)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Nhãn nổi bật</label>
                  <input
                    type="text"
                    value={badgeText}
                    onChange={(e) => setBadgeText(e.target.value)}
                    placeholder="HOT DEAL"
                    className="w-full px-3 py-2 rounded-xl bg-dark-bg border border-dark-border text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block font-semibold text-slate-300 mb-1">Link đích khi bấm vào</label>
                  <input
                    type="text"
                    value={link}
                    onChange={(e) => setLink(e.target.value)}
                    placeholder="/marketplace"
                    className="w-full px-3 py-2 rounded-xl bg-dark-bg border border-dark-border text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Thứ tự</label>
                  <input
                    type="number"
                    value={sortOrder}
                    onChange={(e) => setSortOrder(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-dark-bg border border-dark-border text-white font-mono"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold text-slate-300">URL Ảnh hoặc Upload Ảnh *</label>
                  <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-sky-300 cursor-pointer text-[11px]">
                    <Upload className="w-3 h-3" />
                    <span>Chọn file ảnh</span>
                    <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                  </label>
                </div>
                <input
                  type="text"
                  required
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-dark-bg border border-dark-border text-white font-mono text-[11px]"
                />
                {imageUrl && (
                  <img
                    src={imageUrl}
                    alt="Preview"
                    className="mt-2 h-28 w-full object-cover rounded-xl border border-dark-border"
                  />
                )}
              </div>

              <label className="flex items-center gap-2 text-slate-300 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
                <span>Hiển thị công khai ngoài trang chủ ngay</span>
              </label>

              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>{editing ? "Lưu Thay Đổi" : "Tạo Banner"}</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
