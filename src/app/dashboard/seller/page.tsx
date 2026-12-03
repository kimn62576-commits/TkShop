"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Store,
  Plus,
  CheckCircle2,
  Clock,
  XCircle,
  Edit2,
  Trash2,
  Upload,
  Image as ImageIcon,
  X,
  ExternalLink,
  Wallet,
  TrendingUp,
  Package,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { formatVND, formatDate } from "@/lib/utils";

function ProductStatusBadge({ status }: { status: string }) {
  const s = (status || "").toUpperCase();
  if (s === "PUBLISHED") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20 text-[10px] font-mono text-emerald-400">
        <CheckCircle2 className="w-3 h-3" />
        ĐÃ DUYỆT · ĐANG BÁN
      </span>
    );
  }
  if (s === "PENDING_REVIEW") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/20 text-[10px] font-mono text-amber-400">
        <Clock className="w-3 h-3" />
        CHỜ ADMIN DUYỆT
      </span>
    );
  }
  if (s === "REJECTED") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-500/10 border border-rose-500/20 text-[10px] font-mono text-rose-400">
        <XCircle className="w-3 h-3" />
        BỊ TỪ CHỐI
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-500/10 border border-slate-500/20 text-[10px] font-mono text-slate-400">
      ĐÃ ẨN
    </span>
  );
}

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Không đọc được file ảnh"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("File ảnh không hợp lệ"));
      img.onload = () => {
        const maxSide = 960;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL("image/jpeg", 0.84);
        resolve(compressed);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export default function SellerPortalPage() {
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [stats, setStats] = useState<any>({});
  const [sellerInfo, setSellerInfo] = useState<any>(null);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [loading, setLoading] = useState(true);
  const [forbiddenMsg, setForbiddenMsg] = useState<string | null>(null);

  // Modal Đăng bán / Chỉnh sửa
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<any | null>(null);
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [price, setPrice] = useState<number>(50000);
  const [originalPrice, setOriginalPrice] = useState<string>("");
  const [isFree, setIsFree] = useState(false);
  const [fileFormat, setFileFormat] = useState(".rbxm");
  const [thumbnailUrl, setThumbnailUrl] = useState("");
  const [description, setDescription] = useState("");
  const [downloadUrl, setDownloadUrl] = useState("");
  const [fileName, setFileName] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const fetchCategories = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/categories");
      const data = await res.json();
      const activeCats = (data.categories || []).filter((c: any) => c.isActive !== false);
      setCategories(activeCats);
      if (activeCats.length > 0 && !categoryId) {
        setCategoryId(activeCats[0].id);
      }
    } catch (e) {
      console.error(e);
    }
  }, [categoryId]);

  const fetchSellerData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/seller/products?status=${encodeURIComponent(statusFilter)}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (res.status === 403 || res.status === 401) {
        setForbiddenMsg(
          data.error || "Tài khoản này chưa được Admin cấp quyền Seller."
        );
        return;
      }
      setForbiddenMsg(null);
      setSellerInfo(data.seller);
      setStats(data.stats || {});
      setProducts(data.products || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  useEffect(() => {
    fetchSellerData();
  }, [fetchSellerData]);

  const handleOpenCreate = () => {
    setEditingProduct(null);
    setFormError(null);
    setTitle("");
    setSubtitle("");
    setPrice(50000);
    setOriginalPrice("");
    setIsFree(false);
    setFileFormat(".rbxm");
    setThumbnailUrl("");
    setDescription("");
    setDownloadUrl("");
    setFileName("");
    if (categories.length > 0 && !categoryId) {
      setCategoryId(categories[0].id);
    }
    setModalOpen(true);
  };

  const handleOpenEdit = (p: any) => {
    setEditingProduct(p);
    setFormError(null);
    setTitle(p.title || "");
    setSubtitle(p.subtitle || "");
    setCategoryId(p.categoryId || categories[0]?.id || "");
    setPrice(p.price || 0);
    setOriginalPrice(p.originalPrice ? String(p.originalPrice) : "");
    setIsFree(Boolean(p.isFree));
    setFileFormat(p.fileFormat || ".rbxm");
    setThumbnailUrl(p.images?.[0]?.imageUrl || "");
    setDescription(p.description || "");
    setDownloadUrl(p.files?.[0]?.externalUrl || "");
    setFileName(p.files?.[0]?.fileName || "");
    setModalOpen(true);
  };

  const handleImageFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setFormError("Vui lòng chọn đúng file hình ảnh (PNG, JPG, WEBP).");
      return;
    }
    try {
      const compressed = await compressImageToDataUrl(file);
      setThumbnailUrl(compressed);
      setFormError(null);
    } catch (err: any) {
      setFormError(err.message || "Lỗi xử lý ảnh");
    }
  };

  const handleAssetFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 900 * 1024) {
      setFormError(
        "File tải lên trực tiếp tối đa 900KB. Với file lớn hơn, vui lòng dán link Google Drive / Mega vào ô Link tải Asset."
      );
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setDownloadUrl(String(reader.result || ""));
      setFileName(file.name);
      setFormError(null);
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!thumbnailUrl.trim()) {
      setFormError("Vui lòng tải ảnh sản phẩm từ máy hoặc nhập URL ảnh.");
      return;
    }

    setSaving(true);
    try {
      const method = editingProduct ? "PUT" : "POST";
      const payload = {
        ...(editingProduct ? { id: editingProduct.id } : {}),
        title: title.trim(),
        subtitle: subtitle.trim() || null,
        categoryId,
        price: isFree ? 0 : Number(price || 0),
        originalPrice:
          !isFree && originalPrice ? Number(originalPrice) : null,
        isFree,
        fileFormat,
        thumbnailUrl: thumbnailUrl.trim(),
        description:
          description.trim() || `Sản phẩm ${title.trim()} do Seller cung cấp.`,
        downloadUrl: downloadUrl.trim() || null,
        fileName: fileName.trim() || null,
      };

      const res = await fetch("/api/seller/products", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || "Không thể gửi sản phẩm");
        return;
      }

      setModalOpen(false);
      setToastMsg(data.message || "Đã gửi sản phẩm chờ Admin kiểm duyệt!");
      await fetchSellerData();
    } catch {
      setFormError("Lỗi kết nối máy chủ");
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async (id: string) => {
    if (!confirm("Bạn muốn ẩn/gỡ sản phẩm này khỏi sàn?")) return;
    try {
      const res = await fetch("/api/seller/products", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (res.ok) {
        await fetchSellerData();
      }
    } catch (e) {
      console.error(e);
    }
  };

  if (forbiddenMsg) {
    return (
      <div className="max-w-xl mx-auto p-6 rounded-xl bg-[#162036] border border-[#263554] text-center space-y-4">
        <Store className="w-10 h-10 text-amber-400 mx-auto" />
        <h1 className="text-lg font-semibold text-[#F1F3F6]">
          Kênh Người Bán (Chỉ Dành Cho Seller Được Cấp Quyền)
        </h1>
        <p className="text-xs text-[#929BAA]">{forbiddenMsg}</p>
        <p className="text-xs text-[#626D7D] font-mono">
          Vui lòng liên hệ Admin để được cấp hoặc mở khóa tài khoản Seller.
        </p>
        <Link
          href="/dashboard"
          className="inline-block px-4 py-2 rounded-lg bg-[#38BDF8] text-[#0B111E] text-xs font-semibold"
        >
          Quay về Dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-[#F1F3F6] tracking-tight flex items-center gap-2">
            <Store className="w-5 h-5 text-[#38BDF8]" />
            <span>Kênh Đăng Bán Sản Phẩm (Seller Studio)</span>
          </h1>
          <p className="text-xs text-[#929BAA] mt-1">
            Đăng bán tài nguyên Roblox (ảnh, tên, giá bán, mô tả). Mọi sản phẩm sẽ lên Marketplace ngay sau khi Admin kiểm duyệt.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={fetchSellerData}
            className="px-3 py-2 rounded-lg bg-[#162036] border border-[#263554] hover:border-[#38BDF8] text-xs font-mono text-[#CBD5E1] flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Làm mới</span>
          </button>
          <button
            onClick={handleOpenCreate}
            className="px-4 py-2 rounded-lg bg-[#38BDF8] hover:bg-[#0EA5E9] text-[#0B111E] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Đăng Bán Sản Phẩm</span>
          </button>
        </div>
      </div>

      {toastMsg && (
        <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex items-center justify-between">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            {toastMsg}
          </span>
          <button onClick={() => setToastMsg(null)} className="text-emerald-300 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* KPI */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="p-4 rounded-lg bg-[#162036] border border-[#263554] space-y-1">
          <span className="text-[10px] font-mono text-[#929BAA] uppercase">Chờ Admin Duyệt</span>
          <p className="text-xl font-bold font-mono text-amber-400">
            {stats.pendingReview || 0}
          </p>
        </div>
        <div className="p-4 rounded-lg bg-[#162036] border border-[#263554] space-y-1">
          <span className="text-[10px] font-mono text-[#929BAA] uppercase">Đang Bán Công Khai</span>
          <p className="text-xl font-bold font-mono text-emerald-400">
            {stats.published || 0}
          </p>
        </div>
        <div className="p-4 rounded-lg bg-[#162036] border border-[#263554] space-y-1">
          <span className="text-[10px] font-mono text-[#929BAA] uppercase">Bị Từ Chối</span>
          <p className="text-xl font-bold font-mono text-rose-400">
            {stats.rejected || 0}
          </p>
        </div>
        <div className="p-4 rounded-lg bg-[#162036] border border-[#263554] space-y-1">
          <span className="text-[10px] font-mono text-[#929BAA] uppercase flex items-center gap-1">
            <TrendingUp className="w-3 h-3 text-[#38BDF8]" />
            Tổng Lượt Bán
          </span>
          <p className="text-xl font-bold font-mono text-[#F1F3F6]">
            {stats.totalSales || 0}
          </p>
        </div>
        <div className="p-4 rounded-lg bg-[#162036] border border-[#263554] space-y-1 col-span-2 lg:col-span-1">
          <span className="text-[10px] font-mono text-[#929BAA] uppercase flex items-center gap-1">
            <Wallet className="w-3 h-3 text-emerald-400" />
            Doanh Thu / Số Dư Ví
          </span>
          <p className="text-lg font-bold font-mono text-emerald-400">
            {formatVND(stats.totalRevenue || 0)}
          </p>
          <span className="text-[10px] font-mono text-[#626D7D] block">
            Ví hiện tại: {formatVND(sellerInfo?.walletBalance || 0)}
          </span>
        </div>
      </div>

      {/* Bộ lọc trạng thái */}
      <div className="flex flex-wrap gap-1.5 text-xs">
        {[
          { key: "ALL", label: `Tất cả (${stats.total || 0})` },
          { key: "PENDING_REVIEW", label: `Chờ duyệt (${stats.pendingReview || 0})` },
          { key: "PUBLISHED", label: `Đang bán (${stats.published || 0})` },
          { key: "REJECTED", label: `Bị từ chối (${stats.rejected || 0})` },
          { key: "ARCHIVED", label: `Đã ẩn (${stats.archived || 0})` },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setStatusFilter(tab.key)}
            className={`px-3 py-1.5 rounded-lg font-mono transition-colors ${
              statusFilter === tab.key
                ? "bg-[#38BDF8] text-[#0B111E] font-semibold"
                : "bg-[#162036] text-[#929BAA] border border-[#263554] hover:text-white"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Danh sách sản phẩm của Seller */}
      <div className="bg-[#162036] border border-[#263554] rounded-lg overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs font-mono text-[#929BAA]">
            Đang tải sản phẩm của bạn...
          </div>
        ) : products.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <Package className="w-8 h-8 text-[#626D7D] mx-auto" />
            <p className="text-xs text-[#929BAA]">
              Chưa có sản phẩm nào trong mục này. Hãy bấm &ldquo;Đăng Bán Sản Phẩm&rdquo; để bắt đầu!
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0B111E] border-b border-[#263554] text-[10px] font-mono text-[#929BAA] uppercase">
                <tr>
                  <th className="p-3">Sản phẩm</th>
                  <th className="p-3">Danh mục</th>
                  <th className="p-3">Giá bán</th>
                  <th className="p-3">Đã bán</th>
                  <th className="p-3">Kiểm duyệt</th>
                  <th className="p-3">Ngày tạo</th>
                  <th className="p-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#263554]">
                {products.map((p) => (
                  <tr key={p.id} className="hover:bg-[#1E2B48]/40">
                    <td className="p-3">
                      <div className="flex items-center gap-3">
                        <img
                          src={
                            p.images?.[0]?.imageUrl ||
                            "https://images.unsplash.com/photo-1542751371-adc38448a05e?w=100"
                          }
                          alt={p.title}
                          className="w-11 h-11 rounded object-cover border border-[#263554] flex-shrink-0"
                        />
                        <div className="min-w-0 max-w-xs">
                          <p className="font-medium text-[#F1F3F6] truncate">{p.title}</p>
                          <p className="text-[10px] font-mono text-[#626D7D] truncate">
                            {p.fileFormat} · /{p.slug}
                          </p>
                          {p.reviewNote && (
                            <p className="text-[10px] font-mono text-amber-300 mt-0.5 truncate">
                              Ghi chú Admin: {p.reviewNote}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="p-3 text-[#CBD5E1] whitespace-nowrap">
                      {p.category?.name}
                    </td>
                    <td className="p-3 font-mono font-semibold whitespace-nowrap">
                      {p.isFree ? (
                        <span className="text-emerald-400">Miễn phí</span>
                      ) : (
                        <span className="text-[#F1F3F6]">{formatVND(p.price)}</span>
                      )}
                    </td>
                    <td className="p-3 font-mono text-[#38BDF8] whitespace-nowrap">
                      {p.salesCount} lượt
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      <ProductStatusBadge status={p.status} />
                    </td>
                    <td className="p-3 font-mono text-[10px] text-[#929BAA] whitespace-nowrap">
                      {formatDate(p.createdAt)}
                    </td>
                    <td className="p-3 text-right whitespace-nowrap space-x-1.5">
                      {p.status === "PUBLISHED" && (
                        <Link
                          href={`/product/${p.slug}`}
                          target="_blank"
                          className="inline-flex p-1.5 rounded bg-[#0B111E] hover:bg-[#1E2B48] border border-[#263554] text-[#38BDF8]"
                          title="Xem trên Marketplace"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                      )}
                      <button
                        onClick={() => handleOpenEdit(p)}
                        className="inline-flex p-1.5 rounded bg-[#0B111E] hover:bg-[#1E2B48] border border-[#263554] text-[#CBD5E1]"
                        title="Sửa & Gửi duyệt lại"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      {p.status !== "ARCHIVED" && (
                        <button
                          onClick={() => handleArchive(p.id)}
                          className="inline-flex p-1.5 rounded bg-[#0B111E] hover:bg-rose-500/20 border border-[#263554] text-rose-400"
                          title="Ẩn khỏi sàn"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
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

      {/* Modal Đăng Bán / Chỉnh Sửa */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-[#0F172A] border border-[#263554] rounded-xl p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#263554] pb-3">
              <div>
                <h3 className="text-sm font-semibold text-[#F1F3F6]">
                  {editingProduct ? "Cập Nhật & Gửi Duyệt Lại Sản Phẩm" : "Đăng Bán Sản Phẩm Mới"}
                </h3>
                <p className="text-[11px] text-[#929BAA] mt-0.5">
                  Sản phẩm sẽ chuyển vào hàng chờ Admin kiểm duyệt trước khi hiển thị công khai.
                </p>
              </div>
              <button
                onClick={() => setModalOpen(false)}
                className="text-[#929BAA] hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-4 text-xs">
              {/* Khối chọn ảnh & preview */}
              <div className="p-3.5 rounded-lg bg-[#162036] border border-[#263554] space-y-3">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-[#F1F3F6] flex items-center gap-1.5">
                    <ImageIcon className="w-4 h-4 text-[#38BDF8]" />
                    <span>Ảnh Sản Phẩm (Bắt buộc)</span>
                  </label>
                  <label className="cursor-pointer px-3 py-1 rounded bg-[#1E2B48] hover:bg-[#263554] text-[#38BDF8] font-medium flex items-center gap-1.5">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Chọn ảnh từ máy</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageFileSelect}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 items-start">
                  <div className="w-28 h-20 rounded-lg bg-[#0B111E] border border-[#263554] overflow-hidden flex items-center justify-center flex-shrink-0">
                    {thumbnailUrl ? (
                      <img
                        src={thumbnailUrl}
                        alt="Preview"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-[10px] font-mono text-[#626D7D]">
                        Chưa có ảnh
                      </span>
                    )}
                  </div>
                  <div className="flex-1 w-full space-y-1.5">
                    <input
                      type="text"
                      value={thumbnailUrl}
                      onChange={(e) => setThumbnailUrl(e.target.value)}
                      placeholder="Hoặc dán link URL ảnh (https://...)"
                      className="w-full px-3 py-2 rounded bg-[#0B111E] border border-[#263554] text-[#F1F3F6] font-mono text-[11px]"
                    />
                    <p className="text-[10px] text-[#626D7D]">
                      Có thể chọn trực tiếp ảnh từ máy tính hoặc dán URL ảnh (khuyến nghị tỉ lệ 16:9).
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-[#CBD5E1] mb-1">
                    Tên Sản Phẩm *
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="VD: Hệ Thống Kho Đồ RPG VIP..."
                    className="w-full px-3 py-2 rounded bg-[#162036] border border-[#263554] text-[#F1F3F6]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#CBD5E1] mb-1">
                    Mô Tả Ngắn
                  </label>
                  <input
                    type="text"
                    value={subtitle}
                    onChange={(e) => setSubtitle(e.target.value)}
                    placeholder="Tối ưu Mobile/PC, có hướng dẫn..."
                    className="w-full px-3 py-2 rounded bg-[#162036] border border-[#263554] text-[#F1F3F6]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-semibold text-[#CBD5E1] mb-1">
                    Danh Mục
                  </label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full px-3 py-2 rounded bg-[#162036] border border-[#263554] text-[#F1F3F6]"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-[#CBD5E1] mb-1">
                    Giá Bán (VNĐ) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    disabled={isFree}
                    value={isFree ? 0 : price}
                    onChange={(e) => setPrice(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded bg-[#162036] border border-[#263554] text-[#F1F3F6] font-mono disabled:opacity-50"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#CBD5E1] mb-1">
                    Định Dạng File
                  </label>
                  <select
                    value={fileFormat}
                    onChange={(e) => setFileFormat(e.target.value)}
                    className="w-full px-3 py-2 rounded bg-[#162036] border border-[#263554] text-[#F1F3F6] font-mono"
                  >
                    <option value=".rbxm">.rbxm (Roblox Model)</option>
                    <option value=".rbxl">.rbxl (Roblox Place)</option>
                    <option value=".luau">.luau (Luau Script)</option>
                    <option value=".zip">.zip (Source Pack)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                <label className="flex items-center gap-2 cursor-pointer text-[#CBD5E1]">
                  <input
                    type="checkbox"
                    checked={isFree}
                    onChange={(e) => setIsFree(e.target.checked)}
                    className="rounded"
                  />
                  <span>Đăng bán Miễn Phí (0đ)</span>
                </label>

                {!isFree && (
                  <div>
                    <label className="block text-[11px] text-[#929BAA] mb-1">
                      Giá gốc trước giảm (nếu có)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={originalPrice}
                      onChange={(e) => setOriginalPrice(e.target.value)}
                      placeholder="VD: 150000"
                      className="w-full px-3 py-1.5 rounded bg-[#162036] border border-[#263554] text-[#F1F3F6] font-mono"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block font-semibold text-[#CBD5E1] mb-1">
                  Mô Tả Chi Tiết Sản Phẩm *
                </label>
                <textarea
                  rows={4}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Mô tả tính năng, cách cài đặt và lưu ý cho người mua..."
                  className="w-full p-3 rounded bg-[#162036] border border-[#263554] text-[#F1F3F6]"
                />
              </div>

              {/* File tải / Link tải */}
              <div className="p-3 rounded-lg bg-[#162036] border border-[#263554] space-y-2">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-[#CBD5E1]">
                    Link Tải / Tệp Asset Giao Cho Khách (Tùy chọn)
                  </label>
                  <label className="cursor-pointer px-2.5 py-1 rounded bg-[#1E2B48] hover:bg-[#263554] text-[11px] text-[#38BDF8] flex items-center gap-1">
                    <Upload className="w-3 h-3" />
                    <span>Đính kèm file nhỏ</span>
                    <input
                      type="file"
                      onChange={handleAssetFileSelect}
                      className="hidden"
                    />
                  </label>
                </div>
                <input
                  type="text"
                  value={downloadUrl.startsWith("data:") ? `[Đã đính kèm file: ${fileName || "asset"}]` : downloadUrl}
                  onChange={(e) => setDownloadUrl(e.target.value)}
                  readOnly={downloadUrl.startsWith("data:")}
                  placeholder="Dán link Google Drive / Mega / Discord CDN hoặc bấm Đính kèm file..."
                  className="w-full px-3 py-2 rounded bg-[#0B111E] border border-[#263554] text-[#F1F3F6] font-mono text-[11px]"
                />
                {downloadUrl.startsWith("data:") && (
                  <button
                    type="button"
                    onClick={() => {
                      setDownloadUrl("");
                      setFileName("");
                    }}
                    className="text-[10px] text-rose-400 hover:underline"
                  >
                    Xóa file đính kèm
                  </button>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#263554]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded bg-[#162036] hover:bg-[#1E2B48] text-[#CBD5E1]"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded bg-[#38BDF8] hover:bg-[#0EA5E9] text-[#0B111E] font-bold disabled:opacity-50"
                >
                  {saving ? "Đang gửi duyệt..." : "Gửi Admin Kiểm Duyệt"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
