"use client";

import Link from "next/link";
import { Sparkles, ExternalLink, Settings } from "lucide-react";
import { AdminGachaSettingsPanel } from "@/components/admin/AdminGachaSettingsPanel";

export default function AdminGachaPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-2xl border border-indigo-500/30 bg-gradient-to-r from-slate-900 via-indigo-950/60 to-slate-900 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-amber-500 text-white shadow-lg shadow-indigo-500/25">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-black text-white sm:text-xl">
              Custom Vòng Quay &amp; Pack Model
            </h1>
            <p className="mt-0.5 text-xs text-slate-300">
              Tự thiết lập từng ô thưởng trên Vòng Quay (xem trước trực tiếp), chọn nhiều Model Shop
              vào từng Pack hoặc tự nhập quà/voucher/tiền ví riêng.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/settings?tab=general"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-bold text-slate-200 transition hover:bg-slate-800"
          >
            <Settings className="h-3.5 w-3.5" /> Cấu hình chung
          </Link>
          <Link
            href="/gacha"
            target="_blank"
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-black text-slate-950 transition hover:bg-amber-400"
          >
            Xem Trang Khách /gacha <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      <AdminGachaSettingsPanel />
    </div>
  );
}
