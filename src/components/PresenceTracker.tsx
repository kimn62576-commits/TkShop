"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

const VISITOR_STORAGE_KEY = "tkshop_visitor_key_v1";

function getOrCreateVisitorKey(): string {
  try {
    const existing = window.localStorage.getItem(VISITOR_STORAGE_KEY);
    if (existing && existing.length >= 8) return existing;
    const generated =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `v_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(VISITOR_STORAGE_KEY, generated);
    return generated;
  } catch {
    return `v_${Date.now()}`;
  }
}

export function PresenceTracker() {
  const pathname = usePathname() || "/";
  const lastSentRef = useRef<number>(0);

  useEffect(() => {
    let active = true;

    const sendHeartbeat = (force = false) => {
      if (!active) return;
      if (document.visibilityState === "hidden" && !force) return;
      const now = Date.now();
      if (!force && now - lastSentRef.current < 25000) return;
      lastSentRef.current = now;

      const sessionKey = getOrCreateVisitorKey();
      fetch("/api/presence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: pathname, sessionKey }),
        keepalive: true,
      }).catch(() => {});
    };

    // Gửi ngay khi đổi trang hoặc mount lần đầu
    sendHeartbeat(true);

    // Heartbeat mỗi 45 giây khi tab đang mở
    const interval = setInterval(() => sendHeartbeat(false), 45000);

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        sendHeartbeat(false);
      }
    };
    const onUserRefresh = () => sendHeartbeat(true);

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("refreshUser", onUserRefresh);

    return () => {
      active = false;
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("refreshUser", onUserRefresh);
    };
  }, [pathname]);

  return null;
}
