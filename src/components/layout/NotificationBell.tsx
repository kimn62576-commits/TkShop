"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck, Circle } from "lucide-react";
import { formatDate } from "@/lib/utils";

export function NotificationBell() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setItems(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch {
      // ignore network error
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 20000);
    const onRefresh = () => fetchNotifications();
    window.addEventListener("refreshUser", onRefresh);
    return () => {
      clearInterval(interval);
      window.removeEventListener("refreshUser", onRefresh);
    };
  }, [fetchNotifications]);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  const handleMarkAllRead = async () => {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAll: true }),
    });
    setItems((prev) => prev.map((it) => ({ ...it, isRead: true })));
    setUnreadCount(0);
  };

  const handleItemClick = async (item: any) => {
    if (!item.isRead) {
      fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id }),
      }).catch(() => {});
      setItems((prev) =>
        prev.map((it) => (it.id === item.id ? { ...it, isRead: true } : it))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    }
    setOpen(false);
    if (item.link) {
      router.push(item.link);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen(!open);
          if (!open) fetchNotifications();
        }}
        className="relative p-1.5 sm:p-2 rounded-full bg-slate-100 dark:bg-[#162036] hover:bg-slate-200 dark:hover:bg-[#1E2B48] border border-slate-300 dark:border-[#263554] text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
        title="Thông báo của bạn"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-rose-500 text-white text-[9px] font-mono font-bold flex items-center justify-center shadow">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 top-[4.5rem] sm:top-full sm:mt-2 w-auto sm:w-96 max-h-[75dvh] flex flex-col bg-white dark:bg-[#0E172A] border border-slate-200 dark:border-[#1E2E4E] rounded-2xl shadow-2xl overflow-hidden z-50 text-xs">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-[#1E2E4E] flex items-center justify-between bg-slate-50 dark:bg-[#162036]">
            <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Bell className="w-3.5 h-3.5 text-sky-500" />
              <span>Thông Báo ({unreadCount} chưa đọc)</span>
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="text-[11px] font-medium text-sky-600 dark:text-sky-400 hover:underline flex items-center gap-1"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Đọc tất cả</span>
              </button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 dark:divide-[#1E2E4E]">
            {items.length === 0 ? (
              <div className="p-6 text-center text-slate-500 dark:text-slate-400 font-mono">
                Bạn chưa có thông báo nào.
              </div>
            ) : (
              items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleItemClick(item)}
                  className={`w-full text-left p-3.5 hover:bg-slate-50 dark:hover:bg-[#162036]/80 transition-colors flex gap-2.5 ${
                    !item.isRead ? "bg-sky-50/70 dark:bg-sky-500/5" : ""
                  }`}
                >
                  <div className="pt-1 flex-shrink-0">
                    <Circle
                      className={`w-2 h-2 ${
                        !item.isRead
                          ? "fill-sky-500 text-sky-500"
                          : "fill-transparent text-slate-300 dark:text-slate-700"
                      }`}
                    />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="font-semibold text-slate-900 dark:text-white leading-snug">
                      {item.title}
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">
                      {item.message}
                    </p>
                    <p className="text-[10px] font-mono text-slate-400 dark:text-slate-500">
                      {formatDate(item.createdAt)}
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
