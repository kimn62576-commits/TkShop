"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Newspaper,
  Plus,
  Edit2,
  Trash2,
  Eye,
  EyeOff,
  Save,
  X,
  Upload,
  Star,
  ExternalLink,
  RefreshCw,
} from "lucide-react";
import { compressImageFileToDataUrl } from "@/lib/image-client";

interface NewsRow {
  id: string;
  slug: string;
  title: string;
  summary: string;
  category: string;
  readTime: string;
  authorName: string;
  imageUrl: string;
  tags: string;
  contentJson: string;
  featured: boolean;
  isPublished: boolean;
  publishedAt: string;
}

const CATEGORIES = [
  "THÔNG BÁO",
  "CHANGELOG",
  "CHO NGƯỜI MỚI",
  "LẬP TRÌNH LUAU",
  "KIẾN THỨC NỀN TẢNG",
  "HƯỚNG DẪN DỊCH VỤ",
];

function extractBodyText(contentJson: string): { heading: string; bodyText: string; conclusion: string } {
  try {
    const parsed = JSON.parse(contentJson);
    const firstSec = parsed?.sections?.[0];
    const allParagraphs = Array.isArray(parsed?.sections)
      ? parsed.sections.flatMap((s: any) =>
          s.heading ? [`### ${s.heading}`, ...(s.body || [])] : s.body || []
        )
      : [];
    return {
      heading: firstSec?.heading || "Nội dung chi tiết",
      bodyText: allParagraphs.join("\n\n"),
      conclusion: parsed?.conclusion || "",
    };
  } catch {
    return { heading: "Nội dung chi tiết", bodyText: contentJson || "", conclusion: "" };
  }
}

export default function AdminNewsPage() {
  const [articles, setArticles] = useState<NewsRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<NewsRow | null>(null);

  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [category, setCategory] = useState("THÔNG BÁO");
  const [readTime, setReadTime] = useState("3 phút đọc");
  const [imageUrl, setImageUrl] = useState("/news/studio-beginner.jpg");
  const [tags, setTags] = useState("TKSHOP, Roblox Studio, Changelog");
  const [sectionHeading, setSectionHeading] = useState("Chi tiết cập nhật");
  const [bodyText, setBodyText] = useState("");
  const [conclusion, setConclusion] = useState("");
  const [featured, setFeatured] = useState(false);
  const [isPublished, setIsPublished] = useState(true);
  const [saving, setSaving] = useState(false);

  const fetchArticles = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/news", { cache: "no-store" });
      if (res.status === 423) {
        window.dispatchEvent(new Event("adminVaultLocked"));
        return;
      }
      const data = await res.json();
      setArticles(data.articles || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchArticles();
  }, [fetchArticles]);

  const openCreate = () => {
    setEditing(null);
    setTitle("");
    setSummary("");
    setCategory("CHANGELOG");
    setReadTime("3 phút đọc");
    setImageUrl("https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=1200");
    setTags("Changelog, Update, TKSHOP");
    setSectionHeading("Các tính năng & thay đổi mới");
    setBodyText("");
    setConclusion("Nếu cần hỗ trợ thêm, hãy mở Ticket hỗ trợ ngay tại trang /support.");
    setFeatured(false);
    setIsPublished(true);
    setModalOpen(true);
  };

  const openEdit = (art: NewsRow) => {
    setEditing(art);
    setTitle(art.title);
    setSummary(art.summary);
    setCategory(art.category);
    setReadTime(art.readTime || "3 phút đọc");
    setImageUrl(art.imageUrl || "/news/studio-beginner.jpg");
    try {
      const parsedTags = JSON.parse(art.tags || "[]");
      setTags(Array.isArray(parsedTags) ? parsedTags.join(", ") : "");
    } catch {
      setTags("");
    }
    const extracted = extractBodyText(art.contentJson);
    setSectionHeading(extracted.heading);
    setBodyText(extracted.bodyText);
    setConclusion(extracted.conclusion);
    setFeatured(art.featured);
    setIsPublished(art.isPublished);
    setModalOpen(true);
  };

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFileToDataUrl(file, { maxWidth: 1200 });
      setImageUrl(compressed);
    } catch (err: any) {
      alert(err.message || "Không xử lý được ảnh");
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const method = editing ? "PUT" : "POST";
      const res = await fetch("/api/admin/news", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editing && { id: editing.id }),
          title,
          summary,
          category,
          readTime,
          imageUrl,
          tags,
          sectionHeading,
          bodyText,
          conclusion,
          featured,
          isPublished,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Lưu bài viết thất bại");
      setModalOpen(false);
      await fetchArticles();
    } catch (err: any) {
      alert("Lỗi: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async (art: NewsRow) => {
    await fetch("/api/admin/news", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: art.id, isPublished: !art.isPublished }),
    });
    await fetchArticles();
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Xóa bài viết này vĩnh viễn?")) return;
    await fetch(`/api/admin/news?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await fetchArticles();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
            <Newspaper className="w-6 h-6 text-sky-400" />
            <span>Quản Lý Tin Tức & Changelog Shop</span>
          </h1>
          <p className="text-xs text-dark-muted mt-1">
            Đăng bài viết hướng dẫn Roblox Studio, thông báo cập nhật hệ thống hoặc nhật ký phiên bản (Changelog).
          </p>
        </div>
        <button
          onClick={openCreate}
          className="px-4 py-2.5 bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs rounded-xl flex items-center gap-2 self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Đăng Bài Viết / Changelog</span>
        </button>
      </div>

      {loading ? (
        <div className="p-8 text-xs font-mono text-slate-400">Đang tải danh sách bài viết...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {articles.map((art) => (
            <div
              key={art.id}
              className="rounded-2xl bg-dark-card border border-dark-border overflow-hidden flex flex-col justify-between"
            >
              <div>
                <div className="relative h-36 bg-slate-950">
                  <img src={art.imageUrl} alt={art.title} className="w-full h-full object-cover" />
                  <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded bg-sky-500 text-slate-950 text-[10px] font-bold">
                      {art.category}
                    </span>
                    {art.featured && (
                      <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-bold flex items-center gap-1">
                        <Star className="w-2.5 h-2.5 fill-current" /> Ghim
                      </span>
                    )}
                  </div>
                </div>
                <div className="p-4 space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                    <span>{art.readTime}</span>
                    <span className={art.isPublished ? "text-emerald-400" : "text-amber-400"}>
                      {art.isPublished ? "ĐÃ XUẤT BẢN" : "BẢN NHÁP"}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-white line-clamp-2">{art.title}</h3>
                  <p className="text-[11px] text-slate-400 line-clamp-2">{art.summary}</p>
                </div>
              </div>

              <div className="px-4 py-3 border-t border-dark-border flex items-center justify-between text-xs">
                <Link
                  href={`/news/${art.slug}`}
                  target="_blank"
                  className="text-[11px] font-mono text-sky-400 hover:underline inline-flex items-center gap-1"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>Xem bài</span>
                </Link>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => handleTogglePublish(art)}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                    title={art.isPublished ? "Ẩn bài" : "Xuất bản"}
                  >
                    {art.isPublished ? <Eye className="w-3.5 h-3.5 text-emerald-400" /> : <EyeOff className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    onClick={() => openEdit(art)}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-400 cursor-pointer"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(art.id)}
                    className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 cursor-pointer"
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
          <div className="w-full max-w-2xl rounded-2xl bg-dark-card border border-dark-border p-5 space-y-4 max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-dark-border pb-3">
              <h3 className="text-sm font-bold text-white">
                {editing ? "Chỉnh Sửa Bài Viết" : "Đăng Bài Viết / Changelog Mới"}
              </h3>
              <button onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-300 mb-1">Tiêu đề bài viết *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-dark-bg border border-dark-border text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Chuyên mục</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-dark-bg border border-dark-border text-white"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Thời gian đọc</label>
                  <input
                    type="text"
                    value={readTime}
                    onChange={(e) => setReadTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-dark-bg border border-dark-border text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Tags (cách nhau dấu phẩy)</label>
                  <input
                    type="text"
                    value={tags}
                    onChange={(e) => setTags(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-dark-bg border border-dark-border text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1">Tóm tắt ngắn *</label>
                <textarea
                  required
                  rows={2}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-dark-bg border border-dark-border text-white"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold text-slate-300">Ảnh bìa bài viết</label>
                  <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-sky-300 cursor-pointer text-[11px]">
                    <Upload className="w-3 h-3" />
                    <span>Upload ảnh</span>
                    <input type="file" accept="image/*" className="hidden" onChange={handleUploadImage} />
                  </label>
                </div>
                <input
                  type="text"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-dark-bg border border-dark-border text-white font-mono text-[11px]"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1">Tiêu đề mục chính</label>
                <input
                  type="text"
                  value={sectionHeading}
                  onChange={(e) => setSectionHeading(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-dark-bg border border-dark-border text-white"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1">
                  Nội dung chi tiết (Xuống dòng 2 lần để tách đoạn)
                </label>
                <textarea
                  rows={6}
                  value={bodyText}
                  onChange={(e) => setBodyText(e.target.value)}
                  placeholder="Viết nội dung cập nhật, hướng dẫn cài đặt hoặc thông báo..."
                  className="w-full px-3 py-2 rounded-xl bg-dark-bg border border-dark-border text-white"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1">Kết luận / Kêu gọi hành động</label>
                <input
                  type="text"
                  value={conclusion}
                  onChange={(e) => setConclusion(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-dark-bg border border-dark-border text-white"
                />
              </div>

              <div className="flex items-center gap-5 pt-1 text-slate-300">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} />
                  <span>Ghim nổi bật (Featured)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} />
                  <span>Xuất bản công khai</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>{editing ? "Lưu Bài Viết" : "Xuất Bản Bài Viết"}</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
