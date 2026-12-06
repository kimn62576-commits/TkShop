"use client";

import { useEffect, useRef } from "react";

const REALTIME_CHANNEL = "tkshop_realtime_v1";
const REALTIME_DOM_EVENT = "tkshop_realtime";

/**
 * Phát tín hiệu đồng bộ realtime tới mọi component đang lắng nghe trên cùng tab và các tab khác.
 */
export function emitRealtimeEvent(topic: string) {
  if (typeof window === "undefined") return;
  const payload = { topic, ts: Date.now() };
  try {
    window.dispatchEvent(new CustomEvent(REALTIME_DOM_EVENT, { detail: payload }));
  } catch {
    // ignore DOM event errors
  }
  try {
    if (typeof BroadcastChannel !== "undefined") {
      const ch = new BroadcastChannel(REALTIME_CHANNEL);
      ch.postMessage(payload);
      ch.close();
    }
  } catch {
    // ignore BroadcastChannel errors on restricted webviews
  }
}

interface UseRealtimeSyncOptions {
  intervalMs?: number;
  enabled?: boolean;
  topics?: string[];
}

/**
 * Hook đồng bộ dữ liệu tự động không giật UI:
 * - Tự chạy nền theo chu kỳ khi tab đang hiển thị (tự tạm dừng khi ẩn tab).
 * - Tự đồng bộ ngay lập tức khi quay lại tab, có mạng lại hoặc nhận sự kiện cross-tab.
 * - Chống chồng lấn request khi mạng chậm.
 */
export function useRealtimeSync(
  onSync: () => void | Promise<void>,
  options: UseRealtimeSyncOptions = {}
) {
  const { intervalMs = 5000, enabled = true, topics = [] } = options;
  const syncRef = useRef(onSync);
  const topicsKey = topics.join("|");
  const runningRef = useRef(false);

  useEffect(() => {
    syncRef.current = onSync;
  }, [onSync]);

  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;

    const topicSet = new Set(topicsKey ? topicsKey.split("|") : []);

    const runSync = async () => {
      if (document.visibilityState === "hidden") return;
      if (runningRef.current) return;
      runningRef.current = true;
      try {
        await syncRef.current();
      } catch {
        // silent background sync error
      } finally {
        runningRef.current = false;
      }
    };

    const timer = window.setInterval(runSync, intervalMs);

    const onVisibleOrFocus = () => {
      if (document.visibilityState === "visible") {
        void runSync();
      }
    };

    const onDomRealtime = (e: Event) => {
      const custom = e as CustomEvent<{ topic?: string }>;
      const t = custom.detail?.topic;
      if (!t || topicSet.size === 0 || topicSet.has("*") || topicSet.has(t)) {
        void runSync();
      }
    };

    const onRefreshUser = () => {
      if (
        topicSet.size === 0 ||
        topicSet.has("user") ||
        topicSet.has("wallet") ||
        topicSet.has("notifications")
      ) {
        void runSync();
      }
    };

    document.addEventListener("visibilitychange", onVisibleOrFocus);
    window.addEventListener("focus", onVisibleOrFocus);
    window.addEventListener("online", onVisibleOrFocus);
    window.addEventListener(REALTIME_DOM_EVENT, onDomRealtime);
    window.addEventListener("refreshUser", onRefreshUser);

    let bc: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== "undefined") {
        bc = new BroadcastChannel(REALTIME_CHANNEL);
        bc.onmessage = (msg) => {
          const t = msg?.data?.topic;
          if (!t || topicSet.size === 0 || topicSet.has("*") || topicSet.has(t)) {
            void runSync();
          }
        };
      }
    } catch {
      bc = null;
    }

    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibleOrFocus);
      window.removeEventListener("focus", onVisibleOrFocus);
      window.removeEventListener("online", onVisibleOrFocus);
      window.removeEventListener(REALTIME_DOM_EVENT, onDomRealtime);
      window.removeEventListener("refreshUser", onRefreshUser);
      if (bc) {
        try {
          bc.close();
        } catch {
          // ignore
        }
      }
    };
  }, [intervalMs, enabled, topicsKey]);
}
