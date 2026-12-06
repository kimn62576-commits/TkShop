"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { MessageSquare, Send, CheckCircle2, AlertCircle, RefreshCw, X, Trash2 } from "lucide-react";
import { formatDate } from "@/lib/utils";
import {
  TicketAttachmentGallery,
  TicketImagePicker,
} from "@/components/support/TicketAttachments";
import { emitRealtimeEvent, useRealtimeSync } from "@/hooks/useRealtimeSync";
import { RealtimeLiveBadge } from "@/components/common/RealtimeLiveBadge";

export default function AdminTicketsPage() {
  const [tickets, setTickets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTicket, setActiveTicket] = useState<any | null>(null);
  const [replyMessage, setReplyMessage] = useState("");
  const [replyImages, setReplyImages] = useState<string[]>([]);
  const [targetStatus, setTargetStatus] = useState("IN_PROGRESS");
  const [sending, setSending] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const fetchTickets = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch(`/api/tickets?t=${Date.now()}`, { cache: "no-store" });
      if (res.status === 423) {
        window.dispatchEvent(new Event("adminVaultLocked"));
        return;
      }
      const data = await res.json();
      const list = data.tickets || [];
      setTickets(list);
      setActiveTicket((prev: any) => {
        if (!prev) {
          if (list[0]) setTargetStatus(list[0].status);
          return list[0] || null;
        }
        return list.find((t: any) => t.id === prev.id) || prev;
      });
    } catch (e) {
      console.error(e);
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTickets(false);
  }, [fetchTickets]);

  useRealtimeSync(() => fetchTickets(true), {
    intervalMs: 3000,
    topics: ["tickets", "notifications"],
  });

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [activeTicket?.id, activeTicket?.messages?.length]);

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicket) return;
    setSending(true);

    try {
      const res = await fetch("/api/tickets", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ticketId: activeTicket.id,
          message: replyMessage.trim() || undefined,
          attachments: replyImages,
          status: targetStatus,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setActiveTicket(data.ticket);
      setReplyMessage("");
      setReplyImages([]);
      await fetchTickets(true);
      emitRealtimeEvent("tickets");
      emitRealtimeEvent("notifications");
      setStatusNotice("Đã gửi phản hồi & đẩy thông báo realtime cho khách!");
      setTimeout(() => setStatusNotice(null), 3500);
    } catch (err: any) {
      setStatusNotice("Lỗi: " + err.message);
    } finally {
      setSending(false);
    }
  };

  const handleDeleteTicket = async (ticket: any) => {
    if (
      !confirm(
        `Bạn có chắc chắn muốn XÓA VĨNH VIỄN ticket ${ticket.ticketNumber} ("${ticket.subject}")?`
      )
    ) {
      return;
    }
    try {
      const res = await fetch("/api/tickets", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: ticket.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data?.error || "Không thể xóa ticket");
        return;
      }
      if (activeTicket?.id === ticket.id) {
        setActiveTicket(null);
      }
      await fetchTickets(true);
      emitRealtimeEvent("tickets");
      setStatusNotice(data?.message || "Đã xóa ticket thành công!");
      setTimeout(() => setStatusNotice(null), 3000);
    } catch {
      alert("Lỗi kết nối khi xóa ticket");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold text-white">
              Quản Lý Yêu Cầu Hỗ Trợ (Tickets)
            </h1>
            <RealtimeLiveBadge
              label="Tickets Live · 3s"
              onRefresh={() => fetchTickets(true)}
            />
          </div>
          <p className="text-xs text-dark-muted mt-1">
            Tự động nhận ticket mới và tin nhắn phản hồi từ khách hàng mà không cần F5.
          </p>
        </div>
        {statusNotice && (
          <div className="px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-xs font-semibold">
            {statusNotice}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Tickets List */}
        <div className="lg:col-span-5 bg-dark-card border border-dark-border rounded-2xl p-5 space-y-4">
          <h3 className="font-bold text-sm text-white border-b border-dark-border pb-3">
            Tất Cả Yêu Cầu ({tickets.length})
          </h3>

          {loading ? (
            <div className="text-xs text-dark-muted py-6">Đang tải tickets...</div>
          ) : tickets.length === 0 ? (
            <div className="text-xs text-dark-muted py-10 text-center">Chưa có ticket nào.</div>
          ) : (
            <div className="space-y-2.5 max-h-[550px] overflow-y-auto pr-1">
              {tickets.map((t) => (
                <div
                  key={t.id}
                  onClick={() => {
                    setActiveTicket(t);
                    setTargetStatus(t.status);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      setActiveTicket(t);
                      setTargetStatus(t.status);
                    }
                  }}
                  className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                    activeTicket?.id === t.id
                      ? "bg-dark-bg border-brand-primary shadow-glow"
                      : "bg-dark-bg/60 border-dark-border hover:border-dark-muted"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-mono text-[10px] text-brand-light font-bold">{t.ticketNumber}</span>
                    <div className="flex items-center gap-1.5">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        t.status === "OPEN"
                          ? "bg-yellow-500/10 text-yellow-400"
                          : t.status === "RESOLVED"
                          ? "bg-green-500/10 text-green-400"
                          : "bg-blue-500/10 text-blue-400"
                      }`}>
                        {t.status}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteTicket(t);
                        }}
                        title="Xóa vĩnh viễn ticket"
                        className="p-1 rounded bg-dark-card hover:bg-red-500/20 text-red-400 border border-dark-border transition-colors"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  <h4 className="text-xs font-bold text-white truncate">{t.subject}</h4>
                  <div className="flex items-center justify-between text-[10px] text-dark-muted mt-2">
                    <span>{t.user?.email}</span>
                    <span>{formatDate(t.updatedAt)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Thread View & Reply */}
        <div className="lg:col-span-7 bg-dark-card border border-dark-border rounded-2xl p-6 flex flex-col justify-between min-h-[550px]">
          {activeTicket ? (
            <div className="flex flex-col h-full space-y-4">
              
              {/* Header */}
              <div className="border-b border-dark-border pb-3 flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-brand-light">{activeTicket.ticketNumber}</span>
                    <span className="text-xs text-dark-muted">Khách hàng: {activeTicket.user?.email}</span>
                  </div>
                  <h3 className="text-base font-bold text-white mt-1">{activeTicket.subject}</h3>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs text-dark-muted">Trạng thái:</span>
                  <select
                    value={targetStatus}
                    onChange={(e) => setTargetStatus(e.target.value)}
                    className="px-2.5 py-1 bg-dark-bg border border-dark-border rounded-lg text-xs font-bold text-white"
                  >
                    <option value="OPEN">OPEN (Đang mở)</option>
                    <option value="IN_PROGRESS">IN_PROGRESS (Đang xử lý)</option>
                    <option value="RESOLVED">RESOLVED (Đã giải quyết)</option>
                    <option value="CLOSED">CLOSED (Đóng ticket)</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => handleDeleteTicket(activeTicket)}
                    title="Xóa ticket này"
                    className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/25 text-red-400 border border-red-500/30 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Thread */}
              <div className="flex-1 space-y-4 overflow-y-auto p-2">
                {activeTicket.messages?.map((m: any) => {
                  const isAdmin = m.senderRole === "ADMIN" || m.senderRole === "SUPER_ADMIN";
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${isAdmin ? "items-end" : "items-start"}`}
                    >
                      <div className="flex items-center gap-2 text-[10px] text-dark-muted mb-1">
                        <span className="font-bold text-white">{m.senderName}</span>
                        {isAdmin && <span className="text-brand-primary font-bold">(Admin)</span>}
                        <span>{formatDate(m.createdAt)}</span>
                      </div>
                      <div className={`p-3.5 rounded-2xl text-xs max-w-lg leading-relaxed ${
                        isAdmin
                          ? "bg-brand-primary/20 border border-brand-primary/30 text-white rounded-tr-none"
                          : "bg-dark-bg border border-dark-border text-dark-text rounded-tl-none"
                      }`}>
                        <p className="whitespace-pre-line">{m.message}</p>
                        <TicketAttachmentGallery rawAttachments={m.attachments} />
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>

              {/* Reply Form */}
              <form onSubmit={handleSendReply} className="pt-3 border-t border-dark-border space-y-3">
                <TicketImagePicker images={replyImages} onChange={setReplyImages} compact />
                <textarea
                  rows={3}
                  placeholder="Nhập nội dung phản hồi chính thức cho khách hàng..."
                  value={replyMessage}
                  onChange={(e) => setReplyMessage(e.target.value)}
                  className="w-full p-3 bg-dark-bg border border-dark-border rounded-xl text-xs text-white focus:outline-none focus:border-brand-primary"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="submit"
                    disabled={sending}
                    className="px-5 py-2 bg-brand-primary hover:bg-brand-hover text-white text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 shadow-glow disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{sending ? "Đang gửi..." : "Gửi Phản Hồi & Cập Nhật"}</span>
                  </button>
                </div>
              </form>

            </div>
          ) : (
            <div className="text-center py-24 text-xs text-dark-muted">
              Chọn một yêu cầu hỗ trợ bên trái để xem cuộc trò chuyện.
            </div>
          )}
        </div>

      </div>

    </div>
  );
}
