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
  ArrowUpRight,
  Star,
  Landmark,
  Rocket,
  Gamepad2,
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

function PayoutStatusBadge({ status }: { status: string }) {
  const s = (status || "").toUpperCase();
  if (s === "PAID") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20 text-[10px] font-mono text-emerald-400">
        <CheckCircle2 className="w-3 h-3" />
        ĐÃ CHUYỂN KHOẢN
      </span>
    );
  }
  if (s === "PENDING") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/20 text-[10px] font-mono text-amber-400">
        <Clock className="w-3 h-3" />
        CHỜ ADMIN CHUYỂN
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-500/10 border border-rose-500/20 text-[10px] font-mono text-rose-400">
      <XCircle className="w-3 h-3" />
      TỪ CHỐI (ĐÃ HOÀN VÍ)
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
        const maxSide = 900;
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
        const compressed = canvas.toDataURL("image/jpeg", 0.8);
        resolve(compressed);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export default function SellerPortalPage() {
  const [sectionTab, setSectionTab] = useState<"PRODUCTS" | "PAYOUTS">("PRODUCTS");
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [stats, setStats] = useState<any>({});
  const [commission, setCommission] = useState<{ feePercent: number; sharePercent: number }>({
    feePercent: 20,
    sharePercent: 80,
  });
  const [sellerInfo, setSellerInfo] = useState<any>(null);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [loading, setLoading] = useState(true);
  const [forbiddenMsg, setForbiddenMsg] = useState<string | null>(null);

  // Payouts state
  const [payoutsData, setPayoutsData] = useState<any>({
    walletBalance: 0,
    minWithdrawal: 50000,
    pendingTotal: 0,
    paidTotal: 0,
    payouts: [],
  });
  const [withdrawAmount, setWithdrawAmount] = useState<number>(100000);
  const [bankName, setBankName] = useState("MBBank");
  const [bankAccountNumber, setBankAccountNumber] = useState("");
  const [bankAccountName, setBankAccountName] = useState("");
  const [withdrawNote, setWithdrawNote] = useState("");
  const [withdrawing, setWithdrawing] = useState(false);

  // Modal Đăng bán / Chỉnh sửa đa ảnh
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<any | null>(null);
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [price, setPrice] = useState<number>(50000);
  const [extendedPrice, setExtendedPrice] = useState<string>("");
  const [originalPrice, setOriginalPrice] = useState<string>("");
  const [isFree, setIsFree] = useState(false);
  const [fileFormat, setFileFormat] = useState(".rbxm");
  const [demoGameUrl, setDemoGameUrl] = useState("");
  const [previewVideoUrl, setPreviewVideoUrl] = useState("");
  const [installationGuide, setInstallationGuide] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [imageUrlInput, setImageUrlInput] = useState("");
  const [description, setDescription] = useState("");
  const [downloadUrl, setDownloadUrl] = useState("");
  const [fileName, setFileName] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Release Version Modal state
  const [versionTarget, setVersionTarget] = useState<any | null>(null);
  const [verNumber, setVerNumber] = useState("v1.1.0");
  const [verChangelog, setVerChangelog] = useState("");
  const [verDownloadUrl, setVerDownloadUrl] = useState("");
  const [releasingVer, setReleasingVer] = useState(false);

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
      const [prodRes, payRes] = await Promise.all([
        fetch(`/api/seller/products?status=${encodeURIComponent(statusFilter)}`, {
          cache: "no-store",
        }),
        fetch("/api/seller/payouts", { cache: "no-store" }),
      ]);

      const data = await prodRes.json();
      if (prodRes.status === 403 || prodRes.status === 401) {
        setForbiddenMsg(
          data.error || "Tài khoản này chưa được Admin cấp quyền Seller."
        );
        return;
      }
      setForbiddenMsg(null);
      setSellerInfo(data.seller);
      if (data.commission) setCommission(data.commission);
      setStats(data.stats || {});
      setProducts(data.products || []);

      if (payRes.ok) {
        const payJson = await payRes.json();
        setPayoutsData(payJson);
      }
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
    setExtendedPrice("");
    setOriginalPrice("");
    setIsFree(false);
    setFileFormat(".rbxm");
    setDemoGameUrl("");
    setPreviewVideoUrl("");
    setInstallationGuide("");
    setImages([]);
    setImageUrlInput("");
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
    setExtendedPrice(p.extendedPrice ? String(p.extendedPrice) : "");
    setOriginalPrice(p.originalPrice ? String(p.originalPrice) : "");
    setIsFree(Boolean(p.isFree));
    setFileFormat(p.fileFormat || ".rbxm");
    setDemoGameUrl(p.demoGameUrl || "");
    setPreviewVideoUrl(p.previewVideoUrl || "");
    setInstallationGuide(p.installationGuide || "");
    setImages((p.images || []).map((img: any) => img.imageUrl).filter(Boolean));
    setImageUrlInput("");
    setDescription(p.description || "");
    setDownloadUrl(p.files?.[0]?.externalUrl || "");
    setFileName(p.files?.[0]?.fileName || "");
    setModalOpen(true);
  };

  const handleMultiImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const remainingSlots = Math.max(0, 8 - images.length);
    if (remainingSlots === 0) {
      setFormError("Tối đa 8 ảnh cho mỗi sản phẩm.");
      return;
    }

    try {
      const selected = files.slice(0, remainingSlots);
      const compressedList: string[] = [];
      for (const file of selected) {
        if (!file.type.startsWith("image/")) continue;
        compressedList.push(await compressImageToDataUrl(file));
      }
      setImages((prev) => [...prev, ...compressedList].slice(0, 8));
      setFormError(null);
    } catch (err: any) {
      setFormError(err.message || "Lỗi xử lý ảnh");
    } finally {
      e.target.value = "";
    }
  };

  const handleAddImageUrl = () => {
    const trimmed = imageUrlInput.trim();
    if (!trimmed) return;
    if (images.length >= 8) {
      setFormError("Tối đa 8 ảnh cho mỗi sản phẩm.");
      return;
    }
    setImages((prev) => [...prev, trimmed]);
    setImageUrlInput("");
    setFormError(null);
  };

  const handleSetCoverImage = (idx: number) => {
    setImages((prev) => {
      if (idx <= 0 || idx >= prev.length) return prev;
      const copy = [...prev];
      const [picked] = copy.splice(idx, 1);
      return [picked, ...copy];
    });
  };

  const handleRemoveImage = (idx: number) => {
    setImages((prev) => prev.filter((_, i) => i !== idx));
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

    if (images.length === 0) {
      setFormError("Vui lòng chọn ít nhất 1 ảnh sản phẩm.");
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
        extendedPrice: !isFree && extendedPrice ? Number(extendedPrice) : null,
        originalPrice: !isFree && originalPrice ? Number(originalPrice) : null,
        isFree,
        fileFormat,
        demoGameUrl: demoGameUrl.trim() || null,
        previewVideoUrl: previewVideoUrl.trim() || null,
        installationGuide: installationGuide.trim() || null,
        thumbnailUrl: images[0],
        images,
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
      if (res.ok) await fetchSellerData();
    } catch (e) {
      console.error(e);
    }
  };

  const handleRequestPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    setWithdrawing(true);
    setToastMsg(null);
    try {
      const res = await fetch("/api/seller/payouts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: Number(withdrawAmount),
          bankName,
          bankAccountNumber,
          bankAccountName,
          note: withdrawNote,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Không thể gửi yêu cầu rút tiền");
        return;
      }
      setToastMsg(data.message || "Đã gửi yêu cầu rút tiền thành công!");
      setWithdrawNote("");
      window.dispatchEvent(new Event("refreshUser"));
      await fetchSellerData();
    } finally {
      setWithdrawing(false);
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
        <Link
          href="/dashboard"
          className="inline-block px-4 py-2 rounded-lg bg-[#38BDF8] text-[#0B111E] text-xs font-semibold"
        >
          Quay về Dashboard
        </Link>
      </div>
    );
  }

  const estimatedSellerShare = isFree
    ? 0
    : Math.round(((Number(price) || 0) * commission.sharePercent) / 100);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-[#F1F3F6] tracking-tight flex items-center gap-2">
            <Store className="w-5 h-5 text-[#38BDF8]" />
            <span>Kênh Đăng Bán & Rút Tiền Seller</span>
          </h1>
          <p className="text-xs text-[#929BAA] mt-1">
            Tỷ lệ chia doanh thu: <strong className="text-emerald-400">Seller nhận {commission.sharePercent}%</strong> · Chủ shop {commission.feePercent}%. Up tối đa 8 ảnh/sản phẩm.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto">
          {sellerInfo?.id && (
            <Link
              href={`/seller/${sellerInfo.id}`}
              target="_blank"
              className="px-3 py-2 rounded-lg bg-[#162036] border border-[#263554] hover:border-emerald-400 text-xs font-semibold text-emerald-400 flex items-center justify-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5 flex-shrink-0" />
              <span className="truncate">Gian Hàng</span>
            </Link>
          )}
          <button
            onClick={fetchSellerData}
            className="px-3 py-2 rounded-lg bg-[#162036] border border-[#263554] hover:border-[#38BDF8] text-xs font-mono text-[#CBD5E1] flex items-center justify-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5 flex-shrink-0" />
            <span>Làm mới</span>
          </button>
          <button
            onClick={handleOpenCreate}
            className="col-span-2 sm:col-span-1 px-4 py-2.5 sm:py-2 rounded-lg bg-[#38BDF8] hover:bg-[#0EA5E9] text-[#0B111E] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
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
          <span className="text-[10px] font-mono text-[#929BAA] uppercase flex items-center gap-1">
            <TrendingUp className="w-3 h-3 text-[#38BDF8]" />
            Tổng Lượt Bán
          </span>
          <p className="text-xl font-bold font-mono text-[#F1F3F6]">
            {stats.totalSales || 0}
          </p>
        </div>
        <div className="p-4 rounded-lg bg-[#162036] border border-[#263554] space-y-1">
          <span className="text-[10px] font-mono text-[#929BAA] uppercase">
            Thực Nhận ({commission.sharePercent}%)
          </span>
          <p className="text-lg font-bold font-mono text-emerald-400">
            {formatVND(stats.totalRevenue || 0)}
          </p>
        </div>
        <div className="p-4 rounded-lg bg-[#162036] border border-emerald-500/30 space-y-1 col-span-2 lg:col-span-1">
          <span className="text-[10px] font-mono text-emerald-400 uppercase flex items-center gap-1">
            <Wallet className="w-3 h-3" />
            Số Dư Có Thể Rút
          </span>
          <p className="text-lg font-bold font-mono text-[#F1F3F6]">
            {formatVND(payoutsData.walletBalance ?? sellerInfo?.walletBalance ?? 0)}
          </p>
        </div>
      </div>

      {/* Chuyển Tab: Sản Phẩm | Rút Tiền Ngân Hàng */}
      <div className="grid grid-cols-2 sm:flex gap-2 border-b border-[#263554] pb-3 text-[11px] sm:text-xs">
        <button
          onClick={() => setSectionTab("PRODUCTS")}
          className={`px-3 sm:px-4 py-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 sm:gap-2 transition-colors ${
            sectionTab === "PRODUCTS"
              ? "bg-[#38BDF8] text-[#0B111E]"
              : "bg-[#162036] text-[#929BAA] hover:text-white"
          }`}
        >
          <Package className="w-4 h-4 flex-shrink-0" />
          <span className="truncate">Sản Phẩm ({stats.total || 0})</span>
        </button>
        <button
          onClick={() => setSectionTab("PAYOUTS")}
          className={`px-3 sm:px-4 py-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 sm:gap-2 transition-colors ${
            sectionTab === "PAYOUTS"
              ? "bg-emerald-500 text-[#0B111E]"
              : "bg-[#162036] text-[#929BAA] hover:text-white"
          }`}
        >
          <Landmark className="w-4 h-4 flex-shrink-0" />
          <span className="truncate">Rút Tiền ({(payoutsData.payouts || []).length})</span>
        </button>
      </div>

      {sectionTab === "PRODUCTS" ? (
        <>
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

          <div className="bg-[#162036] border border-[#263554] rounded-lg overflow-hidden">
            {loading ? (
              <div className="p-8 text-center text-xs font-mono text-[#929BAA]">
                Đang tải sản phẩm của bạn...
              </div>
            ) : products.length === 0 ? (
              <div className="p-10 text-center space-y-3">
                <Package className="w-8 h-8 text-[#626D7D] mx-auto" />
                <p className="text-xs text-[#929BAA]">
                  Chưa có sản phẩm nào trong mục này.
                </p>
              </div>
            ) : (
              <>
                {/* Mobile Card List (tránh mất nút / trượt bảng ngang trên iPhone) */}
                <div className="md:hidden divide-y divide-[#263554]">
                  {products.map((p) => (
                    <div key={p.id} className="p-3.5 space-y-3">
                      <div className="flex items-start gap-3">
                        <img
                          src={
                            p.images?.[0]?.imageUrl ||
                            "https://images.unsplash.com/photo-1542751371-adc38448a05e?w=100"
                          }
                          alt={p.title}
                          className="w-14 h-14 rounded-lg object-cover border border-[#263554] flex-shrink-0"
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <p className="font-semibold text-xs text-[#F1F3F6] line-clamp-1">{p.title}</p>
                          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                            <span className="text-[#929BAA]">{p.category?.name}</span>
                            <span>·</span>
                            <span className="text-[#38BDF8]">{p.salesCount} lượt</span>
                          </div>
                          <ProductStatusBadge status={p.status} />
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-xs font-mono bg-[#0B111E] border border-[#263554] rounded-lg px-3 py-2">
                        <span className="text-[#929BAA]">Giá bán / Thực nhận:</span>
                        <span className="font-bold text-emerald-400">
                          {p.isFree
                            ? "Miễn phí"
                            : `${formatVND(p.price)} (${formatVND(
                                Math.round((p.price * commission.sharePercent) / 100)
                              )})`}
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-1.5 text-[11px]">
                        {p.status === "PUBLISHED" && (
                          <>
                            <button
                              onClick={() => {
                                setVersionTarget(p);
                                setVerNumber("v1.1.0");
                                setVerChangelog("");
                                setVerDownloadUrl("");
                              }}
                              className="flex-1 py-1.5 px-2.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-semibold flex items-center justify-center gap-1"
                            >
                              <Rocket className="w-3.5 h-3.5" />
                              <span>Cập nhật</span>
                            </button>
                            <Link
                              href={`/product/${p.slug}`}
                              target="_blank"
                              className="py-1.5 px-2.5 rounded bg-[#0B111E] border border-[#263554] text-[#38BDF8] font-semibold flex items-center gap-1"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>Xem</span>
                            </Link>
                          </>
                        )}
                        <button
                          onClick={() => handleOpenEdit(p)}
                          className="flex-1 py-1.5 px-2.5 rounded bg-[#0B111E] border border-[#263554] text-[#CBD5E1] font-semibold flex items-center justify-center gap-1"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                          <span>Sửa</span>
                        </button>
                        {p.status !== "ARCHIVED" && (
                          <button
                            onClick={() => handleArchive(p.id)}
                            className="py-1.5 px-2.5 rounded bg-rose-500/10 border border-rose-500/30 text-rose-400 font-semibold flex items-center gap-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Ẩn</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs">
                  <thead className="bg-[#0B111E] border-b border-[#263554] text-[10px] font-mono text-[#929BAA] uppercase">
                    <tr>
                      <th className="p-3">Sản phẩm & Ảnh</th>
                      <th className="p-3">Danh mục</th>
                      <th className="p-3">Giá bán / Thực nhận</th>
                      <th className="p-3">Đã bán</th>
                      <th className="p-3">Kiểm duyệt</th>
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
                              className="w-12 h-12 rounded object-cover border border-[#263554] flex-shrink-0"
                            />
                            <div className="min-w-0 max-w-xs">
                              <p className="font-medium text-[#F1F3F6] truncate">{p.title}</p>
                              <p className="text-[10px] font-mono text-[#626D7D] truncate">
                                {p.images?.length || 1} ảnh · {p.fileFormat}
                              </p>
                              {p.reviewNote && (
                                <p className="text-[10px] font-mono text-amber-300 mt-0.5 truncate">
                                  Admin: {p.reviewNote}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="p-3 text-[#CBD5E1] whitespace-nowrap">
                          {p.category?.name}
                        </td>
                        <td className="p-3 font-mono whitespace-nowrap">
                          {p.isFree ? (
                            <span className="text-emerald-400 font-semibold">Miễn phí</span>
                          ) : (
                            <div>
                              <span className="text-[#F1F3F6] font-semibold">
                                {formatVND(p.price)}
                              </span>
                              <span className="block text-[10px] text-emerald-400">
                                Nhận {formatVND(Math.round((p.price * commission.sharePercent) / 100))}
                              </span>
                            </div>
                          )}
                        </td>
                        <td className="p-3 font-mono text-[#38BDF8] whitespace-nowrap">
                          {p.salesCount} lượt
                        </td>
                        <td className="p-3 whitespace-nowrap">
                          <ProductStatusBadge status={p.status} />
                        </td>
                        <td className="p-3 text-right whitespace-nowrap space-x-1.5">
                          {p.status === "PUBLISHED" && (
                            <>
                              <button
                                onClick={() => {
                                  setVersionTarget(p);
                                  setVerNumber("v1.1.0");
                                  setVerChangelog("");
                                  setVerDownloadUrl("");
                                }}
                                title="Phát hành bản cập nhật mới & thông báo người mua"
                                className="inline-flex p-1.5 rounded bg-[#0B111E] hover:bg-emerald-500/20 border border-[#263554] text-emerald-400"
                              >
                                <Rocket className="w-3.5 h-3.5" />
                              </button>
                              <Link
                                href={`/product/${p.slug}`}
                                target="_blank"
                                className="inline-flex p-1.5 rounded bg-[#0B111E] hover:bg-[#1E2B48] border border-[#263554] text-[#38BDF8]"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </Link>
                            </>
                          )}
                          <button
                            onClick={() => handleOpenEdit(p)}
                            className="inline-flex p-1.5 rounded bg-[#0B111E] hover:bg-[#1E2B48] border border-[#263554] text-[#CBD5E1]"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          {p.status !== "ARCHIVED" && (
                            <button
                              onClick={() => handleArchive(p.id)}
                              className="inline-flex p-1.5 rounded bg-[#0B111E] hover:bg-rose-500/20 border border-[#263554] text-rose-400"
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
              </>
            )}
          </div>
        </>
      ) : (
        /* TAB RÚT TIỀN SELLER */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleRequestPayout}
            className="lg:col-span-5 p-5 rounded-lg bg-[#162036] border border-[#263554] space-y-4 text-xs"
          >
            <div className="border-b border-[#263554] pb-3">
              <h3 className="text-sm font-semibold text-[#F1F3F6] flex items-center gap-2">
                <ArrowUpRight className="w-4 h-4 text-emerald-400" />
                <span>Tạo Lệnh Rút Tiền Về Ngân Hàng</span>
              </h3>
              <p className="text-[11px] text-[#929BAA] mt-0.5">
                Tối thiểu {formatVND(payoutsData.minWithdrawal || 50000)}/lần. Số dư khả dụng:{" "}
                <strong className="text-emerald-400">
                  {formatVND(payoutsData.walletBalance || 0)}
                </strong>
              </p>
            </div>

            <div>
              <label className="block text-[#CBD5E1] mb-1">Số Tiền Muốn Rút (VNĐ) *</label>
              <input
                type="number"
                min={50000}
                step={1000}
                required
                value={withdrawAmount}
                onChange={(e) => setWithdrawAmount(Number(e.target.value))}
                className="w-full px-3 py-2 rounded bg-[#0B111E] border border-[#263554] text-[#F1F3F6] font-mono"
              />
            </div>

            <div>
              <label className="block text-[#CBD5E1] mb-1">Ngân Hàng / Ví Nhận *</label>
              <select
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                className="w-full px-3 py-2 rounded bg-[#0B111E] border border-[#263554] text-[#F1F3F6]"
              >
                <option value="MBBank">MBBank</option>
                <option value="Vietcombank">Vietcombank</option>
                <option value="Techcombank">Techcombank</option>
                <option value="ACB">ACB</option>
                <option value="BIDV">BIDV</option>
                <option value="VietinBank">VietinBank</option>
                <option value="VPBank">VPBank</option>
                <option value="TPBank">TPBank</option>
                <option value="Momo">Ví MoMo</option>
              </select>
            </div>

            <div>
              <label className="block text-[#CBD5E1] mb-1">Số Tài Khoản / SĐT MoMo *</label>
              <input
                type="text"
                required
                value={bankAccountNumber}
                onChange={(e) => setBankAccountNumber(e.target.value)}
                placeholder="VD: 0394063917"
                className="w-full px-3 py-2 rounded bg-[#0B111E] border border-[#263554] text-[#F1F3F6] font-mono"
              />
            </div>

            <div>
              <label className="block text-[#CBD5E1] mb-1">Tên Chủ Tài Khoản (Không Dấu) *</label>
              <input
                type="text"
                required
                value={bankAccountName}
                onChange={(e) => setBankAccountName(e.target.value)}
                placeholder="VD: NGUYEN VAN A"
                className="w-full px-3 py-2 rounded bg-[#0B111E] border border-[#263554] text-[#F1F3F6] uppercase font-mono"
              />
            </div>

            <div>
              <label className="block text-[#CBD5E1] mb-1">Ghi chú thêm (nếu có)</label>
              <input
                type="text"
                value={withdrawNote}
                onChange={(e) => setWithdrawNote(e.target.value)}
                placeholder="Chi nhánh hoặc lời nhắn tới Admin..."
                className="w-full px-3 py-2 rounded bg-[#0B111E] border border-[#263554] text-[#F1F3F6]"
              />
            </div>

            <button
              type="submit"
              disabled={withdrawing || (payoutsData.walletBalance || 0) < 50000}
              className="w-full py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-[#0B111E] font-bold uppercase tracking-wide"
            >
              {withdrawing ? "Đang gửi yêu cầu..." : "Gửi Lệnh Rút Tiền"}
            </button>
          </form>

          <div className="lg:col-span-7 p-5 rounded-lg bg-[#162036] border border-[#263554] space-y-4">
            <div className="flex items-center justify-between border-b border-[#263554] pb-3">
              <h3 className="text-xs font-semibold text-[#F1F3F6] uppercase tracking-wider">
                Lịch Sử Rút Tiền Seller
              </h3>
              <span className="text-[11px] font-mono text-[#929BAA]">
                Đã nhận: <strong className="text-emerald-400">{formatVND(payoutsData.paidTotal || 0)}</strong> · Chờ:{" "}
                <strong className="text-amber-400">{formatVND(payoutsData.pendingTotal || 0)}</strong>
              </span>
            </div>

            {(payoutsData.payouts || []).length === 0 ? (
              <p className="text-xs text-[#626D7D] py-8 text-center font-mono">
                Bạn chưa gửi yêu cầu rút tiền nào.
              </p>
            ) : (
              <>
                {/* Mobile Card List cho Lịch sử Rút tiền */}
                <div className="md:hidden divide-y divide-[#263554]">
                  {(payoutsData.payouts || []).map((p: any) => (
                    <div key={p.id} className="py-3 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-[#38BDF8]">{p.payoutCode}</span>
                        <PayoutStatusBadge status={p.status} />
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[#CBD5E1]">
                          {p.bankName} · {p.bankAccountNumber}
                        </span>
                        <span className="font-mono font-bold text-white">{formatVND(p.amount)}</span>
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-[#929BAA]">
                        <span className="truncate">{p.bankAccountName}{p.adminNote ? ` · ${p.adminNote}` : ""}</span>
                        <span className="font-mono flex-shrink-0">{formatDate(p.createdAt)}</span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#263554] text-[10px] font-mono text-[#929BAA] uppercase">
                      <th className="py-2 pr-3">Mã Lệnh</th>
                      <th className="py-2 pr-3">Ngân Hàng Nhận</th>
                      <th className="py-2 pr-3">Số Tiền</th>
                      <th className="py-2 pr-3">Trạng Thái</th>
                      <th className="py-2 text-right">Ngày Tạo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#263554]">
                    {(payoutsData.payouts || []).map((p: any) => (
                      <tr key={p.id}>
                        <td className="py-2.5 pr-3 font-mono text-[#38BDF8]">
                          {p.payoutCode}
                        </td>
                        <td className="py-2.5 pr-3">
                          <p className="text-[#F1F3F6] font-mono">
                            {p.bankName} · {p.bankAccountNumber}
                          </p>
                          <p className="text-[10px] text-[#929BAA]">
                            {p.bankAccountName}
                            {p.adminNote ? ` · ${p.adminNote}` : ""}
                          </p>
                        </td>
                        <td className="py-2.5 pr-3 font-mono font-semibold text-[#F1F3F6]">
                          {formatVND(p.amount)}
                        </td>
                        <td className="py-2.5 pr-3">
                          <PayoutStatusBadge status={p.status} />
                        </td>
                        <td className="py-2.5 text-right font-mono text-[10px] text-[#626D7D]">
                          {formatDate(p.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Modal Đăng Bán / Chỉnh Sửa Đa Ảnh */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4">
          <div className="w-full max-w-2xl bg-[#0F172A] border border-[#263554] rounded-xl p-4 sm:p-6 space-y-4 max-h-[92dvh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#263554] pb-3">
              <div>
                <h3 className="text-sm font-semibold text-[#F1F3F6]">
                  {editingProduct ? "Cập Nhật & Gửi Duyệt Lại" : "Đăng Bán Sản Phẩm Mới (Đa Ảnh)"}
                </h3>
                <p className="text-[11px] text-[#929BAA] mt-0.5">
                  Hỗ trợ tối đa 8 ảnh · Seller nhận {commission.sharePercent}% doanh thu mỗi lượt bán.
                </p>
              </div>
              <button onClick={() => setModalOpen(false)} className="text-[#929BAA] hover:text-white">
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
              {/* Khối Up Đa Ảnh */}
              <div className="p-3.5 rounded-lg bg-[#162036] border border-[#263554] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="font-semibold text-[#F1F3F6] flex items-center gap-1.5">
                    <ImageIcon className="w-4 h-4 text-[#38BDF8]" />
                    <span>Thư Viện Ảnh Sản Phẩm ({images.length}/8 ảnh)</span>
                  </label>
                  <label className="cursor-pointer px-3 py-1 rounded bg-[#38BDF8] hover:bg-[#0EA5E9] text-[#0B111E] font-bold flex items-center gap-1.5">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Chọn Nhiều Ảnh Từ Máy</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleMultiImageSelect}
                      className="hidden"
                    />
                  </label>
                </div>

                {/* Thêm ảnh bằng URL */}
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={imageUrlInput}
                    onChange={(e) => setImageUrlInput(e.target.value)}
                    placeholder="Hoặc dán URL ảnh (https://...) rồi bấm Thêm..."
                    className="flex-1 px-3 py-1.5 rounded bg-[#0B111E] border border-[#263554] text-[#F1F3F6] font-mono text-[11px]"
                  />
                  <button
                    type="button"
                    onClick={handleAddImageUrl}
                    className="px-3 py-1.5 rounded bg-[#1E2B48] hover:bg-[#263554] text-[#38BDF8] font-semibold"
                  >
                    + Thêm Ảnh
                  </button>
                </div>

                {/* Lưới Preview Đa Ảnh */}
                {images.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                    {images.map((url, idx) => (
                      <div
                        key={idx}
                        className={`relative aspect-[4/3] rounded-lg overflow-hidden border bg-[#0B111E] group ${
                          idx === 0 ? "border-[#38BDF8] ring-1 ring-[#38BDF8]" : "border-[#263554]"
                        }`}
                      >
                        <img src={url} alt={`Ảnh ${idx + 1}`} className="w-full h-full object-cover" />
                        {idx === 0 ? (
                          <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-[#38BDF8] text-[#0B111E] text-[9px] font-bold flex items-center gap-0.5">
                            <Star className="w-2.5 h-2.5 fill-current" />
                            Ảnh Bìa
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleSetCoverImage(idx)}
                            className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-black/75 text-white text-[9px] opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            Đặt bìa
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRemoveImage(idx)}
                          className="absolute top-1 right-1 p-1 rounded-full bg-rose-600/90 text-white hover:bg-rose-500"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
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
                    placeholder="Tối ưu Mobile/PC..."
                    className="w-full px-3 py-2 rounded bg-[#162036] border border-[#263554] text-[#F1F3F6]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-semibold text-[#CBD5E1] mb-1">Danh Mục</label>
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
                  {!isFree && (
                    <span className="text-[10px] font-mono text-emerald-400 block mt-0.5">
                      Thực nhận ({commission.sharePercent}%): {formatVND(estimatedSellerShare)}
                    </span>
                  )}
                </div>

                <div>
                  <label className="block font-semibold text-[#CBD5E1] mb-1">Định Dạng File</label>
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
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] text-[#929BAA] mb-1">
                        Giá gốc trước giảm
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={originalPrice}
                        onChange={(e) => setOriginalPrice(e.target.value)}
                        className="w-full px-3 py-1.5 rounded bg-[#162036] border border-[#263554] text-[#F1F3F6] font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-amber-400 mb-1">
                        Giá gói Studio (5 Places)
                      </label>
                      <input
                        type="number"
                        min={0}
                        placeholder="Mặc định x1.8"
                        value={extendedPrice}
                        onChange={(e) => setExtendedPrice(e.target.value)}
                        className="w-full px-3 py-1.5 rounded bg-[#162036] border border-[#263554] text-[#F1F3F6] font-mono"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-semibold text-[#CBD5E1] mb-1 flex items-center gap-1">
                    <Gamepad2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Link Game Roblox Demo (Nếu có)</span>
                  </label>
                  <input
                    type="text"
                    value={demoGameUrl}
                    onChange={(e) => setDemoGameUrl(e.target.value)}
                    placeholder="https://www.roblox.com/games/..."
                    className="w-full px-3 py-1.5 rounded bg-[#162036] border border-[#263554] text-[#F1F3F6] text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#CBD5E1] mb-1">
                    Link Video YouTube Showcase (Nếu có)
                  </label>
                  <input
                    type="text"
                    value={previewVideoUrl}
                    onChange={(e) => setPreviewVideoUrl(e.target.value)}
                    placeholder="https://youtube.com/watch?v=..."
                    className="w-full px-3 py-1.5 rounded bg-[#162036] border border-[#263554] text-[#F1F3F6] text-xs"
                  />
                </div>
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
                  placeholder="Mô tả tính năng nổi bật..."
                  className="w-full p-3 rounded bg-[#162036] border border-[#263554] text-[#F1F3F6]"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#CBD5E1] mb-1">
                  Hướng Dẫn Cài Đặt Vào Studio (Tùy chọn)
                </label>
                <textarea
                  rows={2}
                  value={installationGuide}
                  onChange={(e) => setInstallationGuide(e.target.value)}
                  placeholder="VD: Kéo folder ACS vào ReplicatedStorage, bật Allow HTTP Requests..."
                  className="w-full p-2.5 rounded bg-[#162036] border border-[#263554] text-[#F1F3F6]"
                />
              </div>

              <div className="p-3 rounded-lg bg-[#162036] border border-[#263554] space-y-2">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-[#CBD5E1]">
                    Link Tải / Tệp Asset Giao Cho Khách (Tùy chọn)
                  </label>
                  <label className="cursor-pointer px-2.5 py-1 rounded bg-[#1E2B48] hover:bg-[#263554] text-[11px] text-[#38BDF8] flex items-center gap-1">
                    <Upload className="w-3 h-3" />
                    <span>Đính kèm file nhỏ</span>
                    <input type="file" onChange={handleAssetFileSelect} className="hidden" />
                  </label>
                </div>
                <input
                  type="text"
                  value={
                    downloadUrl.startsWith("data:")
                      ? `[Đã đính kèm file: ${fileName || "asset"}]`
                      : downloadUrl
                  }
                  onChange={(e) => setDownloadUrl(e.target.value)}
                  readOnly={downloadUrl.startsWith("data:")}
                  placeholder="Dán link Google Drive / Mega hoặc bấm Đính kèm file..."
                  className="w-full px-3 py-2 rounded bg-[#0B111E] border border-[#263554] text-[#F1F3F6] font-mono text-[11px]"
                />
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
      {/* Modal Phát Hành Phiên Bản Cập Nhật Mới */}
      {versionTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-md bg-[#0F172A] border border-[#263554] rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#263554] pb-3">
              <div className="flex items-center gap-2">
                <Rocket className="w-4 h-4 text-emerald-400" />
                <h3 className="text-sm font-bold text-white truncate max-w-xs">
                  Phát Hành Bản Cập Nhật: {versionTarget.title}
                </h3>
              </div>
              <button
                onClick={() => setVersionTarget(null)}
                className="text-[#929BAA] hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[#CBD5E1] font-semibold mb-1">Số phiên bản *</label>
                <input
                  type="text"
                  value={verNumber}
                  onChange={(e) => setVerNumber(e.target.value)}
                  placeholder="VD: v1.2.0"
                  className="w-full px-3 py-2 rounded bg-[#162036] border border-[#263554] text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-[#CBD5E1] font-semibold mb-1">
                  Nội dung cập nhật (Changelog) *
                </label>
                <textarea
                  rows={3}
                  value={verChangelog}
                  onChange={(e) => setVerChangelog(e.target.value)}
                  placeholder="VD: Sửa lỗi lag khi đông người chơi, tối ưu 60 FPS..."
                  className="w-full p-2.5 rounded bg-[#162036] border border-[#263554] text-white"
                />
              </div>
              <div>
                <label className="block text-[#CBD5E1] font-semibold mb-1">
                  Link tải file mới (Tùy chọn, để trống nếu giữ link cũ)
                </label>
                <input
                  type="text"
                  value={verDownloadUrl}
                  onChange={(e) => setVerDownloadUrl(e.target.value)}
                  placeholder="https://drive.google.com/..."
                  className="w-full px-3 py-2 rounded bg-[#162036] border border-[#263554] text-white font-mono"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#263554] text-xs">
              <button
                type="button"
                onClick={() => setVersionTarget(null)}
                className="px-4 py-2 rounded bg-[#162036] text-[#CBD5E1]"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={releasingVer || !verNumber.trim() || verChangelog.trim().length < 5}
                onClick={async () => {
                  setReleasingVer(true);
                  try {
                    const res = await fetch("/api/seller/products/version", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        productId: versionTarget.id,
                        versionNumber: verNumber.trim(),
                        changelog: verChangelog.trim(),
                        downloadUrl: verDownloadUrl.trim() || undefined,
                      }),
                    });
                    const data = await res.json();
                    if (res.ok) {
                      setToastMsg(data.message);
                      setVersionTarget(null);
                      await fetchSellerData();
                    } else {
                      alert(data.error || "Không thể phát hành cập nhật");
                    }
                  } finally {
                    setReleasingVer(false);
                  }
                }}
                className="px-4 py-2 rounded bg-emerald-500 hover:bg-emerald-400 text-[#0B111E] font-bold disabled:opacity-50"
              >
                {releasingVer ? "Đang gửi..." : "Phát Hành & Báo Khách"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
