"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Send,
  Plus,
  ChevronLeft,
  Clock,
  CheckCircle2,
  MessageSquare,
  Sparkles,
  ExternalLink,
  RefreshCw,
} from "lucide-react";
import {
  TicketAttachmentGallery,
  TicketImagePicker,
} from "@/components/support/TicketAttachments";
import { emitRealtimeEvent, useRealtimeSync } from "@/hooks/useRealtimeSync";
import { formatDate } from "@/lib/utils";

interface LiveChatTicket {
  id: string;
  ticketNumber: string;
  subject: string;
  category: string;
  status: string;
  updatedAt: string;
  messages: Array<{
    id: string;
    senderId: string;
    senderName: string;
    senderRole: string;
    message: string;
    attachments?: string | null;
    createdAt: string;
  }>;
}

const SEEN_STORAGE_PREFIX = "tkshop_livechat_seen_";

const QUICK_TOPICS: Array<{
  label: string;
  subject: string;
  category: "TECHNICAL" | "BILLING" | "ASSET_ISSUE" | "GENERAL";
}> = [
  { label: "Cài đặt Model", subject: "Hỗ trợ cài đặt Model vào Studio", category: "TECHNICAL" },
  { label: "Nạp tiền / Ví", subject: "Hỗ trợ nạp tiền & số dư ví", category: "BILLING" },
  { label: "Tư vấn mua", subject: "Tư vấn chọn sản phẩm Roblox", category: "GENERAL" },
  { label: "Báo lỗi file", subject: "Báo lỗi tài nguyên / file tải", category: "ASSET_ISSUE" },
];

const GUEST_FAQS = [
  {
    q: "Nạp VietQR / Thẻ mất bao lâu?",
    a: "Quét VietQR SePay tự động cộng số dư +20% chỉ sau 5–15 giây 24/7. Thẻ cào duyệt tự động trong ~10–30 giây.",
  },
  {
    q: "Mua xong tải & cài thế nào?",
    a: "Vào mục Kho Asset (/dashboard/library) để tải file về máy và xem video hướng dẫn Import trực tiếp vào Roblox Studio.",
  },
  {
    q: "Code & Model có sạch không?",
    a: "100% tài nguyên trên TKSHOP.VN được kiểm tra sạch backdoor thủ công, kèm License Key & Watermark bảo vệ.",
  },
];

function countUnreadAdminReplies(tickets: LiveChatTicket[]): number {
  if (typeof window === "undefined") return 0;
  let unread = 0;
  for (const t of tickets) {
    const msgs = t.messages || [];
    const last = msgs[msgs.length - 1];
    if (!last) continue;
    const isFromAdmin =
      last.senderRole === "ADMIN" || last.senderRole === "SUPER_ADMIN";
    if (!isFromAdmin) continue;
    try {
      const seenId = window.localStorage.getItem(`${SEEN_STORAGE_PREFIX}${t.id}`);
      if (seenId !== last.id) unread += 1;
    } catch {
      unread += 1;
    }
  }
  return unread;
}

export default function MiniLiveChatWidget({
  isOpen,
  onUnreadCountChange,
}: {
  isOpen: boolean;
  onUnreadCountChange?: (count: number) => void;
}) {
  const [user, setUser] = useState<any>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [tickets, setTickets] = useState<LiveChatTicket[]>([]);
  const [loadingTickets, setLoadingTickets] = useState(false);
  const [viewMode, setViewMode] = useState<"CHAT" | "LIST" | "NEW">("CHAT");
  const [activeTicketId, setActiveTicketId] = useState<string | null>(null);

  // Composer for active ticket
  const [replyText, setReplyText] = useState("");
  const [replyImages, setReplyImages] = useState<string[]>([]);
  const [sendingReply, setSendingReply] = useState(false);

  // Composer for new live chat
  const [newSubject, setNewSubject] = useState("Cần hỗ trợ trực tiếp trên TKSHOP");
  const [newCategory, setNewCategory] = useState<"TECHNICAL" | "BILLING" | "ASSET_ISSUE" | "GENERAL">("GENERAL");
  const [newMessage, setNewMessage] = useState("");
  const [newImages, setNewImages] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Guest instant FAQ chat log
  const [guestMessages, setGuestMessages] = useState<Array<{ from: "BOT" | "GUEST"; text: string }>>([
    {
      from: "BOT",
      text: "Chào bạn! Mình là trợ lý hỗ trợ nhanh của TKSHOP.VN. Bạn cần hỏi nhanh vấn đề nào bên dưới hoặc đăng nhập để chat trực tiếp với Admin nhé!",
    },
  ]);

  const scrollRef = useRef<HTMLDivElement>(null);

  const markTicketSeen = useCallback(
    (ticket: LiveChatTicket | null, allTickets: LiveChatTicket[]) => {
      if (!ticket || typeof window === "undefined") return;
      const last = ticket.messages?.[ticket.messages.length - 1];
      if (!last) return;
      try {
        window.localStorage.setItem(`${SEEN_STORAGE_PREFIX}${ticket.id}`, last.id);
      } catch {}
      onUnreadCountChange?.(countUnreadAdminReplies(allTickets));
    },
    [onUnreadCountChange]
  );

  const loadTickets = useCallback(
    async (silent = false) => {
      if (!silent) setLoadingTickets(true);
      try {
        const res = await fetch(`/api/tickets?t=${Date.now()}`, { cache: "no-store" });
        if (res.status === 401) {
          setUser(null);
          setTickets([]);
          onUnreadCountChange?.(0);
          setAuthChecked(true);
          return;
        }
        const data = await res.json();
        if (res.ok) {
          const list: LiveChatTicket[] = Array.isArray(data.tickets) ? data.tickets : [];
          setTickets(list);
          onUnreadCountChange?.(countUnreadAdminReplies(list));
          setActiveTicketId((prevId) => {
            if (prevId && list.some((t) => t.id === prevId)) return prevId;
            const preferred =
              list.find((t) => t.status === "OPEN" || t.status === "IN_PROGRESS") || list[0];
            return preferred ? preferred.id : null;
          });
          if (list.length === 0) {
            setViewMode((prev) => (prev === "LIST" ? "LIST" : "NEW"));
          }
        }
      } catch {
        // ignore network hiccup
      } finally {
        if (!silent) setLoadingTickets(false);
        setAuthChecked(true);
      }
    },
    [onUnreadCountChange]
  );

  useEffect(() => {
    const checkMeAndTickets = async () => {
      try {
        const meRes = await fetch("/api/auth/me", { cache: "no-store" });
        const meData = await meRes.json();
        setUser(meData?.user || null);
        if (meData?.user) {
          await loadTickets(true);
        } else {
          setAuthChecked(true);
          onUnreadCountChange?.(0);
        }
      } catch {
        setAuthChecked(true);
      }
    };
    checkMeAndTickets();

    const onRefresh = () => checkMeAndTickets();
    window.addEventListener("refreshUser", onRefresh);
    return () => window.removeEventListener("refreshUser", onRefresh);
  }, [loadTickets, onUnreadCountChange]);

  useEffect(() => {
    if (isOpen && user) {
      loadTickets(tickets.length > 0);
    }
  }, [isOpen, user, loadTickets, tickets.length]);

  useRealtimeSync(
    () => {
      if (user) {
        return loadTickets(true);
      }
    },
    {
      enabled: Boolean(user),
      intervalMs: isOpen ? 3500 : 15000,
      topics: ["tickets", "notifications"],
    }
  );

  const activeTicket = tickets.find((t) => t.id === activeTicketId) || null;

  useEffect(() => {
    if (isOpen && viewMode === "CHAT" && activeTicket) {
      markTicketSeen(activeTicket, tickets);
      scrollRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [isOpen, viewMode, activeTicket, activeTicket?.messages?.length, tickets, markTicketSeen]);

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicket || sendingReply) return;
    if (!replyText.trim() && replyImages.length === 0) return;

    setErrorMsg(null);
    setSendingReply(true);
    try {
      const res = await fetch("/api/tickets", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ticketId: activeTicket.id,
          message: replyText.trim(),
          attachments: replyImages,
          status: "OPEN",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Không gửi được tin nhắn");
      setReplyText("");
      setReplyImages([]);
      await loadTickets(true);
      emitRealtimeEvent("tickets");
      emitRealtimeEvent("notifications");
    } catch (err: any) {
      setErrorMsg(err.message || "Lỗi gửi tin");
    } finally {
      setSendingReply(false);
    }
  };

  const handleCreateLiveChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creating) return;
    if (!newMessage.trim()) {
      setErrorMsg("Vui lòng nhập nội dung cần hỗ trợ.");
      return;
    }

    setErrorMsg(null);
    setCreating(true);
    try {
      const res = await fetch("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: newSubject.trim() || "Hỗ trợ nhanh qua Live Chat",
          category: newCategory,
          priority: "NORMAL",
          message: newMessage.trim(),
          attachments: newImages,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Không tạo được hội thoại");

      setNewMessage("");
      setNewImages([]);
      const createdId = data?.ticket?.id;
      await loadTickets(true);
      if (createdId) setActiveTicketId(createdId);
      setViewMode("CHAT");
      emitRealtimeEvent("tickets");
      emitRealtimeEvent("notifications");
    } catch (err: any) {
      setErrorMsg(err.message || "Không thể tạo yêu cầu hỗ trợ");
    } finally {
      setCreating(false);
    }
  };

  // Guest Mode
  if (authChecked && !user) {
    return (
      <div className="flex flex-col h-[340px]">
        <div className="flex-1 overflow-y-auto p-3 space-y-2.5 bg-slate-50 dark:bg-[#070C18]">
          {guestMessages.map((m, idx) => (
            <div
              key={idx}
              className={`flex ${m.from === "GUEST" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-3 py-2 text-[11px] leading-relaxed ${
                  m.from === "GUEST"
                    ? "bg-sky-500 text-white rounded-br-sm"
                    : "bg-white dark:bg-[#131E36] border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 rounded-bl-sm shadow-sm"
                }`}
              >
                {m.text}
              </div>
            </div>
          ))}

          <div className="pt-1 flex flex-wrap gap-1.5">
            {GUEST_FAQS.map((faq) => (
              <button
                key={faq.q}
                type="button"
                onClick={() =>
                  setGuestMessages((prev) => [
                    ...prev,
                    { from: "GUEST", text: faq.q },
                    { from: "BOT", text: faq.a },
                  ])
                }
                className="text-left px-2.5 py-1.5 rounded-xl bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/30 text-[10px] font-semibold text-sky-700 dark:text-sky-300 transition-colors cursor-pointer"
              >
                {faq.q}
              </button>
            ))}
          </div>
        </div>

        <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] space-y-2">
          <Link
            href="/login"
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-md"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Đăng Nhập Để Chat Với Admin</span>
          </Link>
          <Link
            href="/support"
            className="block text-center text-[10px] text-slate-500 dark:text-slate-400 hover:text-sky-500"
          >
            Mở trang Trung Tâm Trợ Giúp →
          </Link>
        </div>
      </div>
    );
  }

  // Logged-in User View
  return (
    <div className="flex flex-col h-[370px] bg-slate-50 dark:bg-[#070C18]">
      {/* Sub-toolbar */}
      <div className="px-3 py-2 bg-white dark:bg-[#0D1528] border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px]">
        {viewMode === "LIST" ? (
          <span className="font-bold text-slate-800 dark:text-white flex items-center gap-1.5">
            <MessageSquare className="w-3.5 h-3.5 text-sky-500" />
            Hội Thoại Hỗ Trợ ({tickets.length})
          </span>
        ) : viewMode === "NEW" ? (
          <button
            type="button"
            onClick={() => setViewMode(tickets.length > 0 ? "LIST" : "NEW")}
            className="font-bold text-slate-700 dark:text-slate-200 hover:text-sky-500 flex items-center gap-1 cursor-pointer"
          >
            {tickets.length > 0 && <ChevronLeft className="w-3.5 h-3.5" />}
            <span>Tạo Hội Thoại Nhanh</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setViewMode("LIST")}
            className="font-bold text-slate-700 dark:text-slate-200 hover:text-sky-500 flex items-center gap-1 truncate cursor-pointer"
            title="Xem danh sách hội thoại"
          >
            <ChevronLeft className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {activeTicket ? `${activeTicket.ticketNumber} · ${activeTicket.subject}` : "Live Chat"}
            </span>
          </button>
        )}

        <div className="flex items-center gap-1.5 shrink-0">
          {viewMode !== "NEW" && (
            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setViewMode("NEW");
              }}
              className="px-2 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 text-sky-600 dark:text-sky-300 font-bold text-[10px] inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              <span>Chat Mới</span>
            </button>
          )}
          <Link
            href="/support"
            className="p-1 text-slate-400 hover:text-sky-500"
            title="Mở toàn màn hình (/support)"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {errorMsg && (
        <div className="px-3 py-1.5 bg-rose-500/15 border-b border-rose-500/30 text-[10px] text-rose-500 font-medium">
          {errorMsg}
        </div>
      )}

      {/* VIEW: LIST */}
      {viewMode === "LIST" && (
        <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
          {loadingTickets && tickets.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400 font-mono">
              Đang tải tin nhắn...
            </div>
          ) : tickets.length === 0 ? (
            <div className="py-10 text-center space-y-2 text-xs text-slate-400">
              <p>Chưa có cuộc trò chuyện nào.</p>
              <button
                type="button"
                onClick={() => setViewMode("NEW")}
                className="px-3 py-1.5 rounded-lg bg-sky-500 text-white font-bold text-xs cursor-pointer"
              >
                Bắt Đầu Chat Ngay
              </button>
            </div>
          ) : (
            tickets.map((t) => {
              const lastMsg = t.messages?.[t.messages.length - 1];
              const isAdminLast =
                lastMsg &&
                (lastMsg.senderRole === "ADMIN" || lastMsg.senderRole === "SUPER_ADMIN");
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setActiveTicketId(t.id);
                    setViewMode("CHAT");
                    markTicketSeen(t, tickets);
                  }}
                  className={`w-full text-left p-2.5 rounded-xl border transition-colors cursor-pointer ${
                    t.id === activeTicketId
                      ? "bg-sky-500/10 border-sky-500/40"
                      : "bg-white dark:bg-[#111A30] border-slate-200 dark:border-slate-800 hover:border-sky-400"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[10px] font-mono mb-1">
                    <span className="text-sky-500 font-bold">{t.ticketNumber}</span>
                    <span
                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-bold ${
                        t.status === "RESOLVED"
                          ? "bg-emerald-500/15 text-emerald-500"
                          : isAdminLast
                            ? "bg-amber-500/15 text-amber-500"
                            : "bg-slate-500/15 text-slate-400"
                      }`}
                    >
                      {t.status === "RESOLVED" ? (
                        <CheckCircle2 className="w-2.5 h-2.5" />
                      ) : (
                        <Clock className="w-2.5 h-2.5" />
                      )}
                      {isAdminLast && t.status !== "RESOLVED" ? "Admin đã trả lời" : t.status}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {t.subject}
                  </p>
                  {lastMsg && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {isAdminLast ? "Admin: " : "Bạn: "}
                      {lastMsg.message}
                    </p>
                  )}
                </button>
              );
            })
          )}
        </div>
      )}

      {/* VIEW: NEW CHAT */}
      {viewMode === "NEW" && (
        <form onSubmit={handleCreateLiveChat} className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
            <div className="p-2.5 rounded-xl bg-sky-500/10 border border-sky-500/20 text-[11px] text-slate-700 dark:text-sky-200 flex items-start gap-2">
              <Sparkles className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
              <span>
                Chọn nhanh chủ đề hoặc nhắn trực tiếp, Admin nhận thông báo realtime & phản hồi ngay tại đây!
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {QUICK_TOPICS.map((qt) => (
                <button
                  key={qt.label}
                  type="button"
                  onClick={() => {
                    setNewSubject(qt.subject);
                    setNewCategory(qt.category);
                  }}
                  className={`px-2 py-1 rounded-lg border text-[10px] font-bold transition-colors cursor-pointer ${
                    newSubject === qt.subject
                      ? "bg-sky-500 text-white border-sky-500"
                      : "bg-white dark:bg-[#111A30] border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                  }`}
                >
                  {qt.label}
                </button>
              ))}
            </div>

            <input
              type="text"
              value={newSubject}
              onChange={(e) => setNewSubject(e.target.value)}
              placeholder="Chủ đề ngắn..."
              className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-[#0D1528] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
            />

            <textarea
              rows={3}
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              placeholder="Nhập câu hỏi hoặc vấn đề bạn đang gặp..."
              className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0D1528] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500 resize-none"
            />

            <TicketImagePicker compact images={newImages} onChange={setNewImages} />
          </div>

          <div className="p-2.5 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528]">
            <button
              type="submit"
              disabled={creating}
              className="w-full py-2 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              {creating ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              <span>{creating ? "Đang gửi..." : "Gửi Tin Cho Admin"}</span>
            </button>
          </div>
        </form>
      )}

      {/* VIEW: ACTIVE CHAT THREAD */}
      {viewMode === "CHAT" && activeTicket && (
        <>
          <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
            {(activeTicket.messages || []).map((m) => {
              const isAdmin =
                m.senderRole === "ADMIN" || m.senderRole === "SUPER_ADMIN";
              return (
                <div
                  key={m.id}
                  className={`flex flex-col ${isAdmin ? "items-start" : "items-end"}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                      isAdmin
                        ? "bg-white dark:bg-[#131E36] border border-amber-500/30 text-slate-800 dark:text-slate-100 rounded-bl-sm shadow-sm"
                        : "bg-gradient-to-r from-sky-500 to-blue-600 text-white rounded-br-sm"
                    }`}
                  >
                    <div className="flex items-center gap-1.5 mb-0.5 text-[9px] font-mono opacity-80">
                      <span className="font-bold">
                        {isAdmin ? "🛡️ Admin TKSHOP" : m.senderName}
                      </span>
                      <span>·</span>
                      <span>{formatDate(m.createdAt)}</span>
                    </div>
                    <p className="whitespace-pre-wrap break-words">{m.message}</p>
                    <TicketAttachmentGallery rawAttachments={m.attachments} />
                  </div>
                </div>
              );
            })}
            <div ref={scrollRef} />
          </div>

          <form
            onSubmit={handleSendReply}
            className="p-2.5 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] space-y-2"
          >
            {replyImages.length > 0 && (
              <TicketImagePicker compact images={replyImages} onChange={setReplyImages} />
            )}
            <div className="flex items-center gap-1.5">
              {replyImages.length === 0 && (
                <label
                  title="Đính kèm ảnh"
                  className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-sky-500 text-slate-500 dark:text-sky-300 cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      e.currentTarget.value = "";
                      if (!f) return;
                      try {
                        const { compressImageFileToDataUrl } = await import("@/lib/image-client");
                        const url = await compressImageFileToDataUrl(f, { maxWidth: 1280 });
                        setReplyImages([url]);
                      } catch {}
                    }}
                  />
                </label>
              )}
              <input
                type="text"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Nhắn tin với Admin..."
                className="flex-1 px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#070C18] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
              />
              <button
                type="submit"
                disabled={sendingReply || (!replyText.trim() && replyImages.length === 0)}
                className="p-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-white disabled:opacity-50 cursor-pointer shrink-0"
                aria-label="Gửi tin nhắn"
              >
                {sendingReply ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
              </button>
            </div>
          </form>
        </>
      )}
    </div>
  );
}
