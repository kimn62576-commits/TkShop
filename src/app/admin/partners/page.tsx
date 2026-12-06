"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Handshake,
  Upload,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Save,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Star,
  Eye,
  EyeOff,
  Sparkles,
  Image as ImageIcon,
  Loader2,
} from "lucide-react";
import { compressImageFileToDataUrl } from "@/lib/image-client";
import {
  createEmptyPartner,
  DEFAULT_PARTNERS_CONFIG,
  PartnerItem,
  PartnersConfig,
} from "@/lib/partner-shared";
import { emitRealtimeEvent } from "@/hooks/useRealtimeSync";
import { RealtimeLiveBadge } from "@/components/common/RealtimeLiveBadge";

export default function AdminPartnersPage() {
  const [config, setConfig] = useState<PartnersConfig>(DEFAULT_PARTNERS_CONFIG);
  const [isCustomized, setIsCustomized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const loadConfig = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/partners", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Không thể tải cấu hình đối tác");
      }
      setConfig(data.config);
      setIsCustomized(Boolean(data.isCustomized));
    } catch (error: unknown) {
      setFeedback({
        type: "error",
        text: error instanceof Error ? error.message : "Lỗi tải cấu hình đối tác",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  const updatePartner = (id: string, patch: Partial<PartnerItem>) => {
    setConfig((prev) => ({
      ...prev,
      partners: prev.partners.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    }));
  };

  const handleAddPartner = () => {
    setConfig((prev) => ({
      ...prev,
      partners: [
        ...prev.partners,
        createEmptyPartner(prev.partners.length + 1),
      ],
    }));
  };

  const handleRemovePartner = (id: string) => {
    setConfig((prev) => ({
      ...prev,
      partners: prev.partners
        .filter((p) => p.id !== id)
        .map((p, idx) => ({ ...p, sortOrder: idx + 1 })),
    }));
  };

  const handleMovePartner = (index: number, direction: -1 | 1) => {
    setConfig((prev) => {
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= prev.partners.length) return prev;
      const copy = [...prev.partners];
      const [moved] = copy.splice(index, 1);
      copy.splice(targetIndex, 0, moved);
      return {
        ...prev,
        partners: copy.map((p, idx) => ({ ...p, sortOrder: idx + 1 })),
      };
    });
  };

  const handleUploadAvatar = async (
    partnerId: string,
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setUploadingId(partnerId);
    setFeedback(null);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, {
        maxWidth: 512,
        quality: 0.88,
        maxBytes: 260 * 1024,
      });
      updatePartner(partnerId, { avatarUrl: dataUrl });
      setFeedback({
        type: "success",
        text: "Đã tải lên & tối ưu avatar đối tác. Nhấn 'Lưu & Đồng bộ' để áp dụng lên website.",
      });
    } catch (error: unknown) {
      setFeedback({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Không thể đọc tệp ảnh avatar",
      });
    } finally {
      setUploadingId(null);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/partners", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Lưu thất bại");
      }
      setConfig(data.config);
      setIsCustomized(Boolean(data.isCustomized));
      setFeedback({
        type: "success",
        text: data.message || "Đã lưu cấu hình Đối tác thành công!",
      });
      emitRealtimeEvent("partners");
    } catch (error: unknown) {
      setFeedback({
        type: "error",
        text: error instanceof Error ? error.message : "Không thể lưu cấu hình",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = async () => {
    setResetting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/partners", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "RESET_DEFAULTS" }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Khôi phục mặc định thất bại");
      }
      setConfig(data.config);
      setIsCustomized(false);
      setFeedback({
        type: "success",
        text: data.message || "Đã khôi phục cấu hình Đối tác mặc định!",
      });
      emitRealtimeEvent("partners");
    } catch (error: unknown) {
      setFeedback({
        type: "error",
        text:
          error instanceof Error ? error.message : "Không thể khôi phục mặc định",
      });
    } finally {
      setResetting(false);
    }
  };

  const activePartners = config.partners.filter((p) => p.isActive);

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-[50vh]">
        <div className="flex items-center gap-3 text-slate-400">
          <Loader2 className="w-5 h-5 animate-spin text-sky-400" />
          <span className="text-sm font-semibold">
            Đang tải cấu hình Đối tác & Hợp tác...
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-6">
      {/* Header Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-[#0D1528] border border-slate-800 rounded-2xl p-5">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400">
              <Handshake className="w-5 h-5" />
            </div>
            <h1 className="text-xl font-black text-white tracking-tight">
              Với Sự Hợp Tác Của (Đối Tác)
            </h1>
            <RealtimeLiveBadge label="Đồng bộ Realtime" onRefresh={loadConfig} />
            <span
              className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                isCustomized
                  ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                  : "bg-sky-500/10 text-sky-400 border-sky-500/30"
              }`}
            >
              {isCustomized ? "Đã tùy chỉnh trong DB" : "Cấu hình mặc định"}
            </span>
          </div>
          <p className="text-xs text-slate-400">
            Thêm, chỉnh sửa, tải lên avatar hoặc ẩn/hiện các cộng đồng và đơn vị hợp tác trên Trang Chủ &amp; Footer.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleResetDefaults}
            disabled={resetting || saving}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700 transition-colors disabled:opacity-50"
          >
            <RotateCcw className={`w-3.5 h-3.5 ${resetting ? "animate-spin" : ""}`} />
            Khôi phục mặc định
          </button>

          <button
            type="button"
            onClick={handleAddPartner}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 text-xs font-bold border border-sky-500/30 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Thêm đối tác mới
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white text-xs font-extrabold shadow-lg shadow-sky-500/20 transition-all disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            {saving ? "Đang lưu..." : "Lưu & Đồng bộ"}
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`flex items-center gap-2.5 px-4 py-3 rounded-xl border text-xs font-semibold ${
            feedback.type === "success"
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
              : "bg-rose-500/10 border-rose-500/30 text-rose-300"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Section Heading & Display Controls */}
      <div className="bg-[#0D1528] border border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div>
            <h2 className="text-sm font-bold text-white">
              Cấu Hình Khối Hiển Thị
            </h2>
            <p className="text-[11px] text-slate-400">
              Tùy chỉnh tiêu đề khu vực hợp tác và vị trí xuất hiện trên website.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 cursor-pointer text-xs font-semibold text-slate-200">
              <input
                type="checkbox"
                checked={config.enabled}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, enabled: e.target.checked }))
                }
                className="accent-sky-500 w-4 h-4"
              />
              Hiển thị Trang Chủ
            </label>
            <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 cursor-pointer text-xs font-semibold text-slate-200">
              <input
                type="checkbox"
                checked={config.showInFooter}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, showInFooter: e.target.checked }))
                }
                className="accent-sky-500 w-4 h-4"
              />
              Hiển thị trong Footer
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Nhãn nhỏ phía trên (Eyebrow)
            </label>
            <input
              type="text"
              value={config.eyebrow}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, eyebrow: e.target.value }))
              }
              placeholder="ĐỐI TÁC ĐỒNG HÀNH"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-800 focus:border-sky-500 outline-none text-sm text-white"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Tiêu đề chính
            </label>
            <input
              type="text"
              value={config.heading}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, heading: e.target.value }))
              }
              placeholder="Với Sự Hợp Tác Của"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-800 focus:border-sky-500 outline-none text-sm text-white font-bold"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
            Mô tả ngắn (Subheading)
          </label>
          <input
            type="text"
            value={config.subheading}
            onChange={(e) =>
              setConfig((prev) => ({ ...prev, subheading: e.target.value }))
            }
            placeholder="Kết nối cùng các cộng đồng và đội ngũ phát triển Roblox Studio uy tín..."
            className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 focus:border-sky-500 outline-none text-xs text-slate-200"
          />
        </div>
      </div>

      {/* Live Preview Strip */}
      <div className="bg-[#0B1222] border border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-sky-400" />
            <span className="text-xs font-extrabold uppercase tracking-wider text-sky-400">
              Xem Trước Trực Tiếp ({activePartners.length} đối tác đang bật)
            </span>
          </div>
          {!config.enabled && (
            <span className="text-[11px] font-bold text-amber-400 bg-amber-500/10 border border-amber-500/30 px-2.5 py-0.5 rounded-full">
              Đang tắt hiển thị ngoài Trang Chủ
            </span>
          )}
        </div>

        <div className="rounded-2xl bg-[#070B14] border border-slate-800/80 p-5 space-y-4">
          <div className="text-center space-y-1">
            <span className="inline-block text-[10px] font-extrabold uppercase tracking-widest text-sky-400">
              {config.eyebrow || "ĐỐI TÁC ĐỒNG HÀNH"}
            </span>
            <h3 className="text-lg font-black text-white">
              {config.heading || "Với Sự Hợp Tác Của"}
            </h3>
            {config.subheading && (
              <p className="text-xs text-slate-400 max-w-2xl mx-auto">
                {config.subheading}
              </p>
            )}
          </div>

          {activePartners.length === 0 ? (
            <div className="text-center py-6 text-xs text-slate-500 border border-dashed border-slate-800 rounded-xl">
              Chưa có đối tác nào ở trạng thái Đang Hiển Thị.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {activePartners.map((partner) => (
                <div
                  key={partner.id}
                  className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-[#0D1528] border border-slate-800 hover:border-sky-500/40 transition-colors"
                >
                  <div className="w-14 h-14 rounded-2xl overflow-hidden bg-slate-900 border border-slate-700 shrink-0 flex items-center justify-center">
                    {partner.avatarUrl ? (
                      <img
                        src={partner.avatarUrl}
                        alt={partner.name || "Partner avatar"}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <ImageIcon className="w-6 h-6 text-slate-600" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-300 border border-sky-500/30">
                        {partner.roleBadge || "Đối tác"}
                      </span>
                      {partner.featured && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                          ★ Nổi bật
                        </span>
                      )}
                    </div>
                    <div className="text-sm font-extrabold text-white truncate">
                      {partner.name || "Chưa đặt tên đối tác"}
                    </div>
                    {partner.description && (
                      <p className="text-[11px] text-slate-400 line-clamp-2">
                        {partner.description}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Partner Items Editor */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-white uppercase tracking-wider">
            Danh Sách Nhà Hợp Tác ({config.partners.length})
          </h2>
          <button
            type="button"
            onClick={handleAddPartner}
            className="text-xs font-bold text-sky-400 hover:text-sky-300 inline-flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            Thêm đối tác
          </button>
        </div>

        {config.partners.length === 0 ? (
          <div className="bg-[#0D1528] border border-dashed border-slate-700 rounded-2xl p-10 text-center space-y-3">
            <Handshake className="w-8 h-8 text-slate-500 mx-auto" />
            <p className="text-sm font-semibold text-slate-300">
              Chưa có đối tác nào trong danh sách.
            </p>
            <button
              type="button"
              onClick={handleAddPartner}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-white text-xs font-bold"
            >
              <Plus className="w-4 h-4" />
              Thêm đối tác đầu tiên
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {config.partners.map((partner, index) => (
              <div
                key={partner.id}
                className={`bg-[#0D1528] border rounded-2xl p-5 transition-colors ${
                  partner.isActive
                    ? "border-slate-800"
                    : "border-slate-800/60 opacity-75"
                }`}
              >
                <div className="flex flex-col lg:flex-row gap-5">
                  {/* Avatar Column */}
                  <div className="lg:w-48 shrink-0 flex flex-col items-center gap-2.5">
                    <div className="w-28 h-28 rounded-2xl overflow-hidden bg-slate-900 border-2 border-slate-700 flex items-center justify-center shadow-inner">
                      {partner.avatarUrl ? (
                        <img
                          src={partner.avatarUrl}
                          alt={partner.name || "Avatar"}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <ImageIcon className="w-8 h-8 text-slate-600" />
                      )}
                    </div>

                    <label className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 text-xs font-bold border border-sky-500/30 cursor-pointer transition-colors">
                      {uploadingId === partner.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {uploadingId === partner.id
                          ? "Đang nén ảnh..."
                          : "Tải ảnh avatar lên"}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleUploadAvatar(partner.id, e)}
                      />
                    </label>

                    <button
                      type="button"
                      onClick={() =>
                        updatePartner(partner.id, {
                          avatarUrl: "/partners/roblox-studio-vn.jpg",
                        })
                      }
                      className="text-[11px] font-semibold text-slate-400 hover:text-sky-300 underline"
                    >
                      Dùng logo Roblox Studio VN
                    </button>
                  </div>

                  {/* Form Fields Column */}
                  <div className="flex-1 space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800/80">
                      <span className="text-xs font-black text-slate-300">
                        Đối tác #{index + 1}
                      </span>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            updatePartner(partner.id, {
                              featured: !partner.featured,
                            })
                          }
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                            partner.featured
                              ? "bg-amber-500/15 text-amber-300 border-amber-500/30"
                              : "bg-slate-900 text-slate-400 border-slate-700"
                          }`}
                        >
                          <Star className="w-3 h-3" />
                          {partner.featured ? "Nổi bật" : "Thường"}
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            updatePartner(partner.id, {
                              isActive: !partner.isActive,
                            })
                          }
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                            partner.isActive
                              ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                              : "bg-slate-900 text-slate-400 border-slate-700"
                          }`}
                        >
                          {partner.isActive ? (
                            <Eye className="w-3 h-3" />
                          ) : (
                            <EyeOff className="w-3 h-3" />
                          )}
                          {partner.isActive ? "Đang hiện" : "Đang ẩn"}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleMovePartner(index, -1)}
                          disabled={index === 0}
                          className="p-1.5 rounded-lg bg-slate-900 text-slate-300 border border-slate-700 hover:bg-slate-800 disabled:opacity-40"
                          title="Di chuyển lên"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMovePartner(index, 1)}
                          disabled={index === config.partners.length - 1}
                          className="p-1.5 rounded-lg bg-slate-900 text-slate-300 border border-slate-700 hover:bg-slate-800 disabled:opacity-40"
                          title="Di chuyển xuống"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemovePartner(partner.id)}
                          className="p-1.5 rounded-lg bg-rose-500/10 text-rose-400 border border-rose-500/30 hover:bg-rose-500/20"
                          title="Xóa đối tác"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-400">
                          Tên Nhà Hợp Tác / Cộng Đồng *
                        </label>
                        <input
                          type="text"
                          value={partner.name}
                          onChange={(e) =>
                            updatePartner(partner.id, { name: e.target.value })
                          }
                          placeholder="Ví dụ: Hỗ Trợ Roblox Studio Việt Nam"
                          className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 focus:border-sky-500 outline-none text-sm font-bold text-white"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-400">
                          Nhãn Vai Trò (Badge)
                        </label>
                        <input
                          type="text"
                          value={partner.roleBadge}
                          onChange={(e) =>
                            updatePartner(partner.id, {
                              roleBadge: e.target.value,
                            })
                          }
                          placeholder="Đối Tác Chính Thức"
                          className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 focus:border-sky-500 outline-none text-sm text-sky-300"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-400">
                          URL Ảnh Avatar (hoặc dùng nút Tải ảnh lên)
                        </label>
                        <input
                          type="text"
                          value={
                            partner.avatarUrl.startsWith("data:image/")
                              ? `[Ảnh đã tải lên từ máy — ${(partner.avatarUrl.length / 1024).toFixed(0)} KB]`
                              : partner.avatarUrl
                          }
                          readOnly={partner.avatarUrl.startsWith("data:image/")}
                          onChange={(e) =>
                            updatePartner(partner.id, {
                              avatarUrl: e.target.value,
                            })
                          }
                          placeholder="/partners/roblox-studio-vn.jpg hoặc https://..."
                          className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 focus:border-sky-500 outline-none text-xs text-slate-300"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-400 flex items-center gap-1">
                          Link Liên Kết (Discord / Fanpage / Web — Tùy chọn)
                          <ExternalLink className="w-3 h-3 text-slate-500" />
                        </label>
                        <input
                          type="text"
                          value={partner.linkUrl}
                          onChange={(e) =>
                            updatePartner(partner.id, {
                              linkUrl: e.target.value,
                            })
                          }
                          placeholder="https://discord.gg/..."
                          className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 focus:border-sky-500 outline-none text-xs text-slate-300"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-400">
                        Mô Tả Ngắn Về Đối Tác
                      </label>
                      <textarea
                        rows={2}
                        value={partner.description}
                        onChange={(e) =>
                          updatePartner(partner.id, {
                            description: e.target.value,
                          })
                        }
                        placeholder="Giới thiệu ngắn gọn về cộng đồng / đơn vị hợp tác..."
                        className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 focus:border-sky-500 outline-none text-xs text-slate-200 resize-none"
                      />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
