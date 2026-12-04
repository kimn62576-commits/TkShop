"use client";

import { useEffect } from "react";

export const REF_STORAGE_KEY = "tkshop_ref_code";

export default function RefTracker() {
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const ref = params.get("ref");
      if (ref && ref.trim().length >= 3 && ref.trim().length <= 32) {
        localStorage.setItem(REF_STORAGE_KEY, ref.trim().toUpperCase());
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  return null;
}
