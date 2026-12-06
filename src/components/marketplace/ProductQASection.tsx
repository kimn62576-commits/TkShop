"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  MessageCircleQuestion,
  Send,
  Pin,
  Trash2,
  ShieldCheck,
  Store,
  RefreshCw,
} from "lucide-react";
import { formatDate } from "@/lib/utils";
import { emitRealtimeEvent, useRealtimeSync } from "@/hooks/useRealtimeSync";

interface ProductQASectionProps {
  productId: string;
  sellerId?: string | null;
  currentUser: any;
}

export default function ProductQASection({
  productId,
  sellerId,
  currentUser,
}: ProductQASectionProps) {
  const [questions, setQuestions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [questionText, setQuestionText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [replyingId, setReplyingId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");

  const canAnswer = Boolean(
    currentUser &&
      (currentUser.role === "ADMIN" ||
        currentUser.role === "SUPER_ADMIN" ||
        (sellerId && currentUser.id === sellerId))
  );

  const loadQuestions = useCallback(async () => {
    try {
      const res = await fetch(`/api/products/${encodeURIComponent(productId)}/questions`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.questions)) {
        setQuestions(data.questions);
      }
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    loadQuestions();
  }, [loadQuestions]);

  useRealtimeSync(loadQuestions, {
    intervalMs: 5000,
    topics: ["qa"],
  });

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!questionText.trim() || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/products/${encodeURIComponent(productId)}/questions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: questionText.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Không gửi được câu hỏi");
        return;
      }
      setQuestionText("");
      await loadQuestions();
    } finally {
      setSubmitting(false);
    }
  };

  const handleAnswer = async (qId: string) => {
    if (!replyText.trim()) return;
    const res = await fetch(`/api/products/${encodeURIComponent(productId)}/questions`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId: qId, answer: replyText.trim() }),
    });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error || "Lỗi gửi câu trả lời");
      return;
    }
    setReplyingId(null);
    setReplyText("");
    await loadQuestions();
  };

  const handleTogglePin = async (q: any) => {
    await fetch(`/api/products/${encodeURIComponent(productId)}/questions`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId: q.id, isPinned: !q.isPinned }),
    });
    await loadQuestions();
  };

  const handleDelete = async (qId: string) => {
    if (!confirm("Xóa câu hỏi này?")) return;
    await fetch(
      `/api/products/${encodeURIComponent(productId)}/questions?questionId=${encodeURIComponent(qId)}`,
      { method: "DELETE" }
    );
    await loadQuestions();
  };

  return (
    <section id="qa" className="space-y-5 scroll-mt-24">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-[#263554]">
        <div>
          <h2 className="text-xl sm:text-2xl font-semibold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <MessageCircleQuestion className="w-5 h-5 text-blue-600 dark:text-sky-400" />
            <span>Hỏi Đáp Kỹ Thuật (Q&A)</span>
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
            Hỏi trực tiếp Seller hoặc Admin về tương thích R6/R15, Knit, DataStore hay hướng dẫn cài đặt trước khi mua.
          </p>
        </div>
        <span className="text-xs font-mono text-blue-600 dark:text-sky-400">{questions.length} Câu Hỏi</span>
      </div>

      {/* Form đặt câu hỏi */}
      {currentUser ? (
        <form
          onSubmit={handleAsk}
          className="p-4 rounded-xl bg-white/95 dark:bg-[#0D1528]/95 border border-slate-200 dark:border-[#263554] flex flex-col sm:flex-row gap-2.5"
        >
          <input
            type="text"
            value={questionText}
            onChange={(e) => setQuestionText(e.target.value)}
            placeholder="Đặt câu hỏi về sản phẩm (VD: Script này có dùng được cho game R15 và ProfileService không?)..."
            className="flex-1 px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-[#263554] text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-blue-500"
          />
          <button
            type="submit"
            disabled={submitting || questionText.trim().length < 5}
            className="px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-sky-500 hover:bg-slate-800 dark:hover:bg-sky-400 disabled:opacity-50 text-white dark:text-slate-950 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {submitting ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            <span>Gửi Câu Hỏi</span>
          </button>
        </form>
      ) : (
        <div className="p-4 rounded-xl bg-white/95 dark:bg-[#0D1528]/95 border border-slate-200 dark:border-[#263554] flex items-center justify-between gap-3 text-xs">
          <span className="text-slate-600 dark:text-slate-300">Đăng nhập để gửi câu hỏi kỹ thuật cho Seller & Admin.</span>
          <Link
            href="/login"
            className="px-3.5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold"
          >
            Đăng Nhập
          </Link>
        </div>
      )}

      {/* Danh sách câu hỏi */}
      {loading ? (
        <p className="text-xs font-mono text-slate-500 dark:text-slate-400">Đang tải hỏi đáp...</p>
      ) : questions.length === 0 ? (
        <div className="p-6 rounded-xl bg-white/95 dark:bg-[#0D1528]/95 border border-slate-200 dark:border-[#263554] text-center text-xs text-slate-500 dark:text-slate-400">
          Chưa có câu hỏi nào. Hãy là người đầu tiên đặt thắc mắc kỹ thuật cho tài nguyên này!
        </div>
      ) : (
        <div className="space-y-3">
          {questions.map((q) => {
            const canDelete =
              canAnswer || (currentUser && q.userId === currentUser.id);
            return (
              <div
                key={q.id}
                className={`p-4 rounded-xl bg-white/95 dark:bg-[#0D1528]/95 border space-y-3 ${
                  q.isPinned ? "border-sky-400 shadow-sm" : "border-slate-200 dark:border-[#263554]"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      {q.isPinned && (
                        <span className="px-2 py-0.5 rounded-full bg-sky-500/10 border border-sky-500/30 text-sky-700 dark:text-sky-300 font-bold inline-flex items-center gap-1">
                          <Pin className="w-3 h-3" /> Ghim FAQ
                        </span>
                      )}
                      <span className="font-bold text-slate-900 dark:text-white">
                        {q.user?.profile?.displayName || "Thành viên TKSHOP"}
                      </span>
                      <span className="text-slate-400 font-mono">{formatDate(q.createdAt)}</span>
                    </div>
                    <p className="text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100">{q.question}</p>
                  </div>

                  <div className="flex items-center gap-1 flex-shrink-0">
                    {canAnswer && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleTogglePin(q)}
                          className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-[#162036] text-slate-500 dark:text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 cursor-pointer"
                          title={q.isPinned ? "Bỏ ghim" : "Ghim lên đầu"}
                        >
                          <Pin className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setReplyingId(q.id);
                            setReplyText(q.answer || "");
                          }}
                          className="px-2 py-1 rounded bg-sky-50 dark:bg-sky-500/15 hover:bg-sky-100 dark:hover:bg-sky-500/25 text-sky-700 dark:text-sky-300 text-[11px] font-bold cursor-pointer"
                        >
                          {q.answer ? "Sửa trả lời" : "Trả lời"}
                        </button>
                      </>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => handleDelete(q.id)}
                        className="p-1.5 rounded hover:bg-rose-50 dark:hover:bg-rose-500/15 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                        title="Xóa"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {q.answer && (
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-[#263554] space-y-1">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold">
                      {q.answeredByRole === "ADMIN" ? (
                        <span className="text-sky-700 dark:text-sky-400 inline-flex items-center gap-1">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          {q.answeredByName || "Admin TKSHOP"} (Admin)
                        </span>
                      ) : (
                        <span className="text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1">
                          <Store className="w-3.5 h-3.5" />
                          {q.answeredByName || "Tác giả"} (Seller)
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-200 whitespace-pre-line">{q.answer}</p>
                  </div>
                )}

                {replyingId === q.id && (
                  <div className="flex gap-2 pt-1">
                    <input
                      type="text"
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Nhập câu trả lời kỹ thuật chính thức..."
                      className="flex-1 px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#090E1A] border border-slate-300 dark:border-[#263554] text-xs text-slate-900 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => handleAnswer(q.id)}
                      className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer"
                    >
                      Lưu Trả Lời
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
