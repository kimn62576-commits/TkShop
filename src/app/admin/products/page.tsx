"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  CheckCircle,
  XCircle,
  RefreshCw,
  X,
  Clock,
  Store,
  ExternalLink,
} from "lucide-react";
import { formatVND } from "@/lib/utils";
import MultiImageUploader from "@/components/marketplace/MultiImageUploader";
import ProductFileUploader from "@/components/marketplace/ProductFileUploader";
import InstallVideoUploader, {
  DEFAULT_INSTALL_VIDEO_URL,
} from "@/components/marketplace/InstallVideoUploader";
import { emitRealtimeEvent, useRealtimeSync } from "@/hooks/useRealtimeSync";
import { RealtimeLiveBadge } from "@/components/common/RealtimeLiveBadge";

export default function AdminProductsPage() {
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [page] = useState(1);

  // Create / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<any | null>(null);

  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [price, setPrice] = useState(0);
  const [extendedPrice, setExtendedPrice] = useState<string>("");
  const [originalPrice, setOriginalPrice] = useState(0);
  const [flashSalePrice, setFlashSalePrice] = useState<string>("");
  const [flashSaleEndsAt, setFlashSaleEndsAt] = useState<string>("");
  const [demoGameUrl, setDemoGameUrl] = useState("");
  const [previewVideoUrl, setPreviewVideoUrl] = useState("");
  const [isFree, setIsFree] = useState(false);
  const [isFeatured, setIsFeatured] = useState(false);
  const [isTrending, setIsTrending] = useState(false);
  const [isBestSeller, setIsBestSeller] = useState(false);
  const [fileFormat, setFileFormat] = useState(".rbxm");
  const [robloxVersion, setRobloxVersion] = useState("Studio v0.640+");
  const [downloadUrl, setDownloadUrl] = useState("");
  const [fileName, setFileName] = useState("");
  const [fileSize, setFileSize] = useState("");
  const [installationGuide, setInstallationGuide] = useState("");
  const [installVideoUrl, setInstallVideoUrl] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [moderatingId, setModeratingId] = useState<string | null>(null);

  const fetchCategories = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/categories");
      const data = await res.json();
      setCategories(data.categories || []);
      if (data.categories?.length > 0 && !categoryId) {
        setCategoryId(data.categories[0].id);
      }
    } catch (e) {
      console.error(e);
    }
  }, [categoryId]);

  const fetchProducts = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch(
        `/api/admin/products?q=${encodeURIComponent(search)}&status=${encodeURIComponent(
          statusFilter
        )}&page=${page}&t=${Date.now()}`,
        { cache: "no-store" }
      );
      if (res.status === 423) {
        window.dispatchEvent(new Event("adminVaultLocked"));
        return;
      }
      const data = await res.json();
      setProducts(data.products || []);
      setPendingCount(data.pendingCount || 0);
    } catch (e) {
      console.error(e);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [page, search, statusFilter]);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  useEffect(() => {
    fetchProducts(false);
  }, [fetchProducts]);

  useRealtimeSync(() => fetchProducts(true), {
    intervalMs: 8000,
    topics: ["products", "orders"],
  });

  const handleOpenCreate = () => {
    setEditingProduct(null);
    setTitle("");
    setSubtitle("");
    setPrice(100000);
    setExtendedPrice("");
    setOriginalPrice(150000);
    setFlashSalePrice("");
    setFlashSaleEndsAt("");
    setDemoGameUrl("");
    setPreviewVideoUrl("");
    setIsFree(false);
    setIsFeatured(false);
    setIsTrending(false);
    setIsBestSeller(false);
    setFileFormat(".rbxm");
    setRobloxVersion("Studio v0.640+");
    setDownloadUrl("");
    setFileName("");
    setFileSize("");
    setInstallationGuide("");
    setInstallVideoUrl(DEFAULT_INSTALL_VIDEO_URL);
    setImages(["https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800"]);
    setDescription("Mô tả chi tiết và tính năng sản phẩm Roblox Studio...");
    setModalOpen(true);
  };

  const handleOpenEdit = (p: any) => {
    setEditingProduct(p);
    setTitle(p.title);
    setSubtitle(p.subtitle || "");
    setCategoryId(p.categoryId);
    setPrice(p.price);
    setExtendedPrice(p.extendedPrice != null ? String(p.extendedPrice) : "");
    setOriginalPrice(p.originalPrice || 0);
    setFlashSalePrice(p.flashSalePrice != null ? String(p.flashSalePrice) : "");
    setFlashSaleEndsAt(
      p.flashSaleEndsAt ? new Date(p.flashSaleEndsAt).toISOString().slice(0, 16) : ""
    );
    setDemoGameUrl(p.demoGameUrl || "");
    setPreviewVideoUrl(p.previewVideoUrl || "");
    setIsFree(p.isFree);
    setIsFeatured(p.isFeatured);
    setIsTrending(p.isTrending);
    setIsBestSeller(p.isBestSeller);
    const latestFile = p.files?.[0];
    setFileFormat(p.fileFormat);
    setRobloxVersion(p.robloxVersion || "Studio v0.640+");
    setDownloadUrl(latestFile?.externalUrl || "");
    setFileName(latestFile?.fileName || "");
    setFileSize(latestFile?.fileSize || "");
    setInstallationGuide(p.installationGuide || "");
    setInstallVideoUrl(p.installVideoUrl || "");
    setImages(
      Array.isArray(p.images) && p.images.length > 0
        ? p.images.map((img: any) => img.imageUrl).filter(Boolean)
        : []
    );
    setDescription(p.description);
    setModalOpen(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      const normalizedFileName =
        fileName.trim() ||
        `${title.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_") || "asset"}${fileFormat}`;
      const normalizedFileSize = fileSize.trim() || "5.0 MB";

      if (editingProduct) {
        const res = await fetch("/api/admin/products", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: editingProduct.id,
            title,
            subtitle,
            categoryId,
            price,
            extendedPrice: extendedPrice === "" ? null : Number(extendedPrice),
            originalPrice,
            flashSalePrice: flashSalePrice === "" ? null : Number(flashSalePrice),
            flashSaleEndsAt: flashSaleEndsAt ? new Date(flashSaleEndsAt).toISOString() : null,
            demoGameUrl: demoGameUrl.trim() || null,
            previewVideoUrl: previewVideoUrl.trim() || null,
            installationGuide: installationGuide.trim() || null,
            installVideoUrl: installVideoUrl.trim() || null,
            fileFormat,
            robloxVersion,
            fileName: normalizedFileName,
            fileSize: normalizedFileSize,
            downloadUrl: downloadUrl.trim() || null,
            isFree,
            isFeatured,
            isTrending,
            isBestSeller,
            description,
            thumbnailUrl: images[0] || "",
            images,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
      } else {
        const res = await fetch("/api/admin/products", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title,
            subtitle,
            categoryId,
            price,
            extendedPrice: extendedPrice === "" ? null : Number(extendedPrice),
            originalPrice,
            flashSalePrice: flashSalePrice === "" ? null : Number(flashSalePrice),
            flashSaleEndsAt: flashSaleEndsAt ? new Date(flashSaleEndsAt).toISOString() : null,
            demoGameUrl: demoGameUrl.trim() || null,
            previewVideoUrl: previewVideoUrl.trim() || null,
            installationGuide: installationGuide.trim() || null,
            installVideoUrl: installVideoUrl.trim() || null,
            isFree,
            isFeatured,
            isTrending,
            isBestSeller,
            fileFormat,
            robloxVersion,
            thumbnailUrl: images[0] || "",
            images,
            description,
            fileName: normalizedFileName,
            fileSize: normalizedFileSize,
            downloadUrl: downloadUrl.trim() || null,
            initialVersion: "1.0.0",
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
      }

      setModalOpen(false);
      await fetchProducts(true);
      emitRealtimeEvent("products");
      emitRealtimeEvent("marketplace");
      alert("Lưu sản phẩm thành công!");
    } catch (err: any) {
      alert("Lỗi: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleModerate = async (p: any, action: "APPROVE" | "REJECT") => {
    let reviewNote = "";
    if (action === "REJECT") {
      const reason = prompt(`Nhập lý do từ chối sản phẩm "${p.title}":`);
      if (reason === null) return;
      reviewNote = reason.trim() || "Chưa đạt tiêu chuẩn kiểm duyệt của TKSHOP";
    }

    setModeratingId(p.id);
    try {
      const res = await fetch("/api/admin/products", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: p.id,
          action,
          reviewNote,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Không thể xử lý kiểm duyệt");
        return;
      }
      await fetchProducts();
    } finally {
      setModeratingId(null);
    }
  };

  const handleDelete = async (p: any) => {
    if (
      !confirm(
        `Bạn có chắc chắn muốn XÓA VĨNH VIỄN sản phẩm "${p.title}"?\nThao tác này sẽ xóa hoàn toàn khỏi hệ thống và không thể hoàn tác!`
      )
    ) {
      return;
    }
    try {
      const res = await fetch("/api/admin/products", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: p.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data?.error || "Không thể xóa sản phẩm");
        return;
      }
      await fetchProducts(true);
      emitRealtimeEvent("products");
      emitRealtimeEvent("marketplace");
    } catch (e) {
      console.error(e);
      alert("Lỗi kết nối khi xóa sản phẩm");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white">
            Quản Lý & Kiểm Duyệt Sản Phẩm
          </h1>
          <p className="text-xs text-dark-muted mt-1">
            Duyệt sản phẩm Seller đăng bán, quản lý giá, ảnh và trạng thái hiển thị trên Marketplace.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <RealtimeLiveBadge label="Live · 8s" onRefresh={() => fetchProducts(true)} />
          <button
            onClick={() => fetchProducts(false)}
            className="px-3 py-2.5 bg-dark-card border border-dark-border text-xs font-mono text-dark-text rounded-xl flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Làm mới</span>
          </button>
          <button
            onClick={handleOpenCreate}
            className="px-4 py-2.5 bg-brand-primary hover:bg-brand-hover text-white text-xs font-bold rounded-xl shadow-glow transition-all flex items-center gap-2 self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm Sản Phẩm Mới</span>
          </button>
        </div>
      </div>

      {/* Tabs Trạng Thái + Tìm Kiếm */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="flex flex-wrap gap-1.5 text-xs">
          {[
            { key: "ALL", label: "Tất cả" },
            {
              key: "PENDING_REVIEW",
              label: `Chờ Kiểm Duyệt (${pendingCount})`,
              highlight: pendingCount > 0,
            },
            { key: "PUBLISHED", label: "Đang Bán" },
            { key: "REJECTED", label: "Bị Từ Chối" },
            { key: "ARCHIVED", label: "Đã Ẩn" },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setStatusFilter(tab.key)}
              className={`px-3 py-1.5 rounded-lg font-mono transition-colors ${
                statusFilter === tab.key
                  ? "bg-brand-primary text-white font-semibold"
                  : tab.highlight
                    ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                    : "bg-dark-card text-dark-muted border border-dark-border hover:text-white"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-dark-muted" />
          <input
            type="text"
            placeholder="Tìm theo tên sản phẩm, slug..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-8 pr-3 py-2 bg-dark-card border border-dark-border rounded-xl text-xs text-white placeholder-dark-muted focus:outline-none focus:border-brand-primary"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-dark-card border border-dark-border rounded-2xl overflow-hidden shadow-card">
        {loading ? (
          <div className="p-8 text-center text-xs text-dark-muted">
            Đang tải danh sách sản phẩm...
          </div>
        ) : products.length === 0 ? (
          <div className="p-8 text-center text-xs text-dark-muted">
            Không có sản phẩm nào trong mục này.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-dark-bg text-dark-muted uppercase font-semibold border-b border-dark-border">
                <tr>
                  <th className="px-4 py-3">Sản phẩm</th>
                  <th className="px-4 py-3">Người đăng (Seller)</th>
                  <th className="px-4 py-3">Danh mục</th>
                  <th className="px-4 py-3">Giá bán</th>
                  <th className="px-4 py-3">Đã bán</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-4 py-3 text-right">Kiểm duyệt & Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-dark-border/50">
                {products.map((p) => (
                  <tr key={p.id} className="hover:bg-dark-cardHover/50 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <img
                          src={
                            p.images?.[0]?.imageUrl ||
                            "https://images.unsplash.com/photo-1542751371-adc38448a05e?w=100"
                          }
                          alt={p.title}
                          className="w-11 h-11 rounded-lg object-cover border border-dark-border flex-shrink-0"
                        />
                        <div className="min-w-0 max-w-xs">
                          <p className="font-bold text-white truncate">{p.title}</p>
                          <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                            <span className="text-[10px] text-dark-muted font-mono">
                              {p.fileFormat} · {p.slug}
                            </span>
                            {p.files?.[0]?.externalUrl ? (
                              <span
                                className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${
                                  p.files[0].externalUrl.startsWith("data:")
                                    ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                                    : "bg-sky-500/15 text-sky-300 border-sky-500/30"
                                }`}
                              >
                                {p.files[0].externalUrl.startsWith("data:")
                                  ? `✓ File ${p.files[0].fileSize || ""}`
                                  : "🔗 Link tải"}
                              </span>
                            ) : (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-500/10 text-amber-300 border border-amber-500/25">
                                Chưa up file
                              </span>
                            )}
                            {p.installVideoUrl && (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                                🎥 Video HD
                              </span>
                            )}
                          </div>
                          {p.reviewNote && (
                            <p className="text-[10px] text-amber-300 font-mono truncate">
                              Note: {p.reviewNote}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {p.seller ? (
                        <div>
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-cyan-500/10 text-cyan-300 border border-cyan-500/20 text-[10px] font-mono">
                            <Store className="w-3 h-3" />
                            {p.seller.profile?.displayName || p.creatorName}
                          </span>
                          <p className="text-[10px] text-dark-muted font-mono mt-0.5">
                            {p.seller.email}
                          </p>
                        </div>
                      ) : (
                        <span className="text-[11px] font-mono text-dark-muted">
                          Admin Shop
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-dark-text whitespace-nowrap">
                      {p.category?.name}
                    </td>
                    <td className="px-4 py-3 font-mono font-bold whitespace-nowrap">
                      {p.isFree ? (
                        <span className="text-green-400">Miễn phí</span>
                      ) : (
                        <span className="text-white">{formatVND(p.price)}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-bold text-brand-light whitespace-nowrap">
                      {p.salesCount} lượt
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold ${
                          p.status === "PUBLISHED"
                            ? "bg-green-500/10 text-green-400 border border-green-500/20"
                            : p.status === "PENDING_REVIEW"
                              ? "bg-amber-500/10 text-amber-400 border border-amber-500/30"
                              : p.status === "REJECTED"
                                ? "bg-rose-500/10 text-rose-400 border border-rose-500/20"
                                : "bg-slate-500/10 text-slate-400 border border-slate-500/20"
                        }`}
                      >
                        {p.status === "PENDING_REVIEW" && <Clock className="w-3 h-3" />}
                        {p.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                      {p.status !== "PUBLISHED" && (
                        <button
                          disabled={moderatingId === p.id}
                          onClick={() => handleModerate(p, "APPROVE")}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30 text-[11px] font-semibold"
                          title="Duyệt cho phép lên sàn Marketplace"
                        >
                          <CheckCircle className="w-3.5 h-3.5" />
                          <span>Duyệt</span>
                        </button>
                      )}
                      {p.status === "PENDING_REVIEW" && (
                        <button
                          disabled={moderatingId === p.id}
                          onClick={() => handleModerate(p, "REJECT")}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/30 text-[11px] font-semibold"
                          title="Từ chối và gửi lý do cho Seller"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Từ chối</span>
                        </button>
                      )}
                      <Link
                        href={`/product/${p.slug}`}
                        target="_blank"
                        className="inline-flex p-1.5 rounded-lg bg-dark-bg hover:bg-dark-border text-sky-400 border border-dark-border transition-colors"
                        title="Xem chi tiết"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                      <button
                        onClick={() => handleOpenEdit(p)}
                        className="p-1.5 rounded-lg bg-dark-bg hover:bg-dark-border text-dark-text border border-dark-border transition-colors"
                        title="Sửa sản phẩm"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(p)}
                        className="p-1.5 rounded-lg bg-dark-bg hover:bg-red-500/20 text-red-400 border border-dark-border transition-colors"
                        title="Xóa vĩnh viễn sản phẩm"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative w-full max-w-2xl bg-dark-card border border-dark-border rounded-2xl p-6 shadow-card space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-dark-border pb-3">
              <h3 className="text-base font-bold text-white">
                {editingProduct
                  ? "Chỉnh Sửa Sản Phẩm"
                  : "Thêm Sản Phẩm Mới Vào Marketplace"}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="text-dark-muted hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-dark-text mb-1">
                  TIÊU ĐỀ SẢN PHẨM
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-xl text-white"
                />
              </div>

              <div>
                <label className="block font-semibold text-dark-text mb-1">
                  PHỤ ĐỀ / TÓM TẮT
                </label>
                <input
                  type="text"
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-xl text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-dark-text mb-1">
                    DANH MỤC
                  </label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-xl text-white"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-dark-text mb-1">
                    ĐỊNH DẠNG FILE
                  </label>
                  <select
                    value={fileFormat}
                    onChange={(e) => setFileFormat(e.target.value)}
                    className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-xl text-white font-mono"
                  >
                    <option value=".rbxm">.rbxm (Roblox Model)</option>
                    <option value=".rbxmx">.rbxmx (Roblox XML Model)</option>
                    <option value=".rbxl">.rbxl (Roblox Place)</option>
                    <option value=".luau">.luau (Luau Module)</option>
                    <option value=".zip">.zip (Full Source Pack)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-dark-text mb-1">
                    GIÁ BÁN (VND)
                  </label>
                  <input
                    type="number"
                    disabled={isFree}
                    value={price}
                    onChange={(e) => setPrice(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-xl text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-dark-text mb-1">
                    GIÁ GỐC (ĐỂ TÍNH % GIẢM)
                  </label>
                  <input
                    type="number"
                    disabled={isFree}
                    value={originalPrice}
                    onChange={(e) => setOriginalPrice(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-xl text-white"
                  />
                </div>
              </div>

              {/* Flash Sale & Giá Studio */}
              <div className="p-3.5 rounded-xl bg-rose-500/5 border border-rose-500/25 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="font-bold text-rose-400">
                    ⚡ Cấu Hình Flash Sale & Gói Studio / Demo
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (!flashSalePrice && price > 0) {
                          setFlashSalePrice(String(Math.round((price * 0.7) / 1000) * 1000));
                        }
                        setFlashSaleEndsAt(new Date(Date.now() + 24 * 3600 * 1000).toISOString().slice(0, 16));
                      }}
                      className="px-2 py-1 rounded bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 font-mono text-[10px]"
                    >
                      +24h Flash (-30%)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!flashSalePrice && price > 0) {
                          setFlashSalePrice(String(Math.round((price * 0.75) / 1000) * 1000));
                        }
                        setFlashSaleEndsAt(new Date(Date.now() + 72 * 3600 * 1000).toISOString().slice(0, 16));
                      }}
                      className="px-2 py-1 rounded bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 font-mono text-[10px]"
                    >
                      +72h Cuối Tuần
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] text-dark-muted mb-1">
                      Giá Flash Sale (VND)
                    </label>
                    <input
                      type="number"
                      placeholder="Bỏ trống nếu không sale"
                      value={flashSalePrice}
                      onChange={(e) => setFlashSalePrice(e.target.value)}
                      className="w-full px-3 py-1.5 bg-dark-bg border border-dark-border rounded-lg text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-dark-muted mb-1">
                      Kết Thúc Flash Sale
                    </label>
                    <input
                      type="datetime-local"
                      value={flashSaleEndsAt}
                      onChange={(e) => setFlashSaleEndsAt(e.target.value)}
                      className="w-full px-3 py-1.5 bg-dark-bg border border-dark-border rounded-lg text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-dark-muted mb-1">
                      Giá Bản Quyền Studio (5 Places)
                    </label>
                    <input
                      type="number"
                      placeholder="Tự tính x1.8 nếu để trống"
                      value={extendedPrice}
                      onChange={(e) => setExtendedPrice(e.target.value)}
                      className="w-full px-3 py-1.5 bg-dark-bg border border-dark-border rounded-lg text-white font-mono"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-dark-muted mb-1">
                      Link Game Roblox Test Thử (Demo Place URL)
                    </label>
                    <input
                      type="text"
                      placeholder="https://www.roblox.com/games/..."
                      value={demoGameUrl}
                      onChange={(e) => setDemoGameUrl(e.target.value)}
                      className="w-full px-3 py-1.5 bg-dark-bg border border-dark-border rounded-lg text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-dark-muted mb-1">
                      Link Video Preview (YouTube / MP4)
                    </label>
                    <input
                      type="text"
                      placeholder="https://youtube.com/watch?v=..."
                      value={previewVideoUrl}
                      onChange={(e) => setPreviewVideoUrl(e.target.value)}
                      className="w-full px-3 py-1.5 bg-dark-bg border border-dark-border rounded-lg text-white"
                    />
                  </div>
                </div>
              </div>

              {/* Toggles */}
              <div className="flex flex-wrap gap-4 pt-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isFree}
                    onChange={(e) => setIsFree(e.target.checked)}
                    className="rounded bg-dark-bg border-dark-border"
                  />
                  <span>Miễn phí (Free Download)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isFeatured}
                    onChange={(e) => setIsFeatured(e.target.checked)}
                    className="rounded bg-dark-bg border-dark-border"
                  />
                  <span>Sản phẩm tiêu biểu (Featured)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isTrending}
                    onChange={(e) => setIsTrending(e.target.checked)}
                    className="rounded bg-dark-bg border-dark-border"
                  />
                  <span>Thịnh hành (Trending)</span>
                </label>
              </div>

              <div>
                <ProductFileUploader
                  downloadUrl={downloadUrl}
                  fileName={fileName}
                  fileSize={fileSize}
                  fileFormat={fileFormat}
                  onChange={(patch) => {
                    if (patch.downloadUrl !== undefined) setDownloadUrl(patch.downloadUrl);
                    if (patch.fileName !== undefined) setFileName(patch.fileName);
                    if (patch.fileSize !== undefined) setFileSize(patch.fileSize);
                    if (patch.fileFormat !== undefined) setFileFormat(patch.fileFormat);
                  }}
                />
              </div>

              <div>
                <MultiImageUploader images={images} onChange={setImages} maxImages={8} />
              </div>

              <div>
                <InstallVideoUploader
                  value={installVideoUrl}
                  onChange={setInstallVideoUrl}
                />
              </div>

              <div>
                <label className="block font-semibold text-dark-text mb-1">
                  HƯỚNG DẪN CÀI ĐẶT VÀO STUDIO (TÙY CHỌN)
                </label>
                <textarea
                  rows={2}
                  placeholder="VD: Bật Allow HTTP Requests trong Game Settings -> Security rồi đặt script vào ServerScriptService..."
                  value={installationGuide}
                  onChange={(e) => setInstallationGuide(e.target.value)}
                  className="w-full p-2.5 bg-dark-bg border border-dark-border rounded-xl text-white"
                />
              </div>

              <div>
                <label className="block font-semibold text-dark-text mb-1">
                  MÔ TẢ CHI TIẾT (MARKDOWN)
                </label>
                <textarea
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full p-3 bg-dark-bg border border-dark-border rounded-xl text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-dark-border">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 bg-dark-bg hover:bg-dark-border text-white rounded-lg"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2 bg-brand-primary hover:bg-brand-hover text-white font-bold rounded-lg shadow-glow"
                >
                  {saving ? "Đang lưu..." : "Lưu Sản Phẩm"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
