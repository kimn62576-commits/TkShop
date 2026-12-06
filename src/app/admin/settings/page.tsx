"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  Save,
  QrCode,
  Globe,
  Shield,
  RefreshCw,
  CheckCircle2,
  Mail,
  Send,
  CreditCard,
  Copy,
  Check,
  KeyRound,
  Activity,
  Sparkles,
} from "lucide-react";
import AdminGachaSettingsPanel from "@/components/admin/AdminGachaSettingsPanel";

function SettingsTabSync({ onChange }: { onChange: (tab: "general" | "gacha") => void }) {
  const searchParams = useSearchParams();
  const tab = searchParams.get("tab");
  useEffect(() => {
    onChange(tab === "gacha" ? "gacha" : "general");
  }, [tab, onChange]);
  return null;
}

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState<Record<string, string>>({
    SITE_NAME: "TKSHOP.VN",
    CURRENCY_SYMBOL: "đ",
    SUPPORT_EMAIL: "support@robloxmarket.dev",
    MAINTENANCE_MODE: "false",
    SELLER_FEE_PERCENT: "20",
    ADMIN_2FA_EMAIL: "kimn62576@gmail.com",
    DISCORD_WEBHOOK_URL: "",
    RESEND_API_KEY: "",
    EMAIL_FROM: "TKSHOP.VN <onboarding@resend.dev>",
    SMTP_HOST: "",
    SMTP_PORT: "587",
    SMTP_USER: "",
    SMTP_PASS: "",
    BANK_BIN: "970422",
    SEPAY_USER_API_TOKEN: "",
    CARD_PARTNER_ID: "",
    CARD_PARTNER_KEY: "",
    CARD_GATEWAY_URL: "https://doithecao.com/chargingws/v2",
    CARD_TAX_PERCENT: "0",
    OAUTH_GOOGLE_CLIENT_ID: "",
    OAUTH_GOOGLE_CLIENT_SECRET: "",
    OAUTH_DISCORD_CLIENT_ID: "",
    OAUTH_DISCORD_CLIENT_SECRET: "",
  });

  const [bankConfig, setBankConfig] = useState({
    bankName: "MBBank",
    bankAccount: "",
    bankAccountName: "",
    webhookSecret: "",
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [testingTarget, setTestingTarget] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [origin, setOrigin] = useState("https://tk-shop-sooty.vercel.app");
  const [activeTab, setActiveTab] = useState<"general" | "gacha">("general");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin);
      const params = new URLSearchParams(window.location.search);
      if (params.get("tab") === "gacha") {
        setActiveTab("gacha");
      }
    }
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const res = await fetch("/api/admin/settings", { cache: "no-store" });
      if (res.status === 423) {
        window.dispatchEvent(new Event("adminVaultLocked"));
        return;
      }
      const data = await res.json();
      if (data.settings) {
        setSettings((prev) => ({ ...prev, ...data.settings }));
      }
      if (data.bankConfig) {
        setBankConfig(data.bankConfig);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const copyText = (val: string, key: string) => {
    navigator.clipboard.writeText(val);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleTestGateway = async (target: "SEPAY" | "CARD") => {
    setTestingTarget(target);
    setTestResult(null);
    try {
      const res = await fetch("/api/admin/payments/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Test kết nối thất bại");
      const r = target === "SEPAY" ? data.results?.sepay : data.results?.card;
      setTestResult({
        ok: Boolean(r?.ok),
        text: r?.message || "Kiểm tra hoàn tất.",
      });
    } catch (err: any) {
      setTestResult({ ok: false, text: err.message || "Lỗi kết nối" });
    } finally {
      setTestingTarget(null);
    }
  };

  const saveWithOptions = async (testAdmin2faEmail = false) => {
    setSaving(true);
    setSavedMsg(null);

    try {
      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          settings,
          bankConfig,
          testAdmin2faEmail,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setSavedMsg(data.message || "Cập nhật cấu hình website thành công!");
      setTimeout(() => setSavedMsg(null), 5000);
    } catch (err: any) {
      alert("Lỗi: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveWithOptions(false);
  };

  if (loading) {
    return (
      <div className="p-8 text-xs font-mono text-slate-400">
        Đang tải cấu hình hệ thống...
      </div>
    );
  }

  return (
    <div className="max-w-5xl space-y-6">
      <Suspense fallback={null}>
        <SettingsTabSync onChange={setActiveTab} />
      </Suspense>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white">Cấu Hình Toàn Hệ Thống</h1>
          <p className="text-xs text-dark-muted mt-1">
            Thiết lập thanh toán SePay + Gạch Thẻ, OAuth, Email hệ thống và Vòng Quay / Mở Pack Model.
          </p>
        </div>

        {/* Bộ chuyển Tab ngay trong Cấu Hình Hệ Thống */}
        <div className="inline-flex p-1 rounded-xl bg-dark-card border border-dark-border gap-1 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setActiveTab("general")}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
              activeTab === "general"
                ? "bg-brand-primary text-white shadow-sm"
                : "text-dark-muted hover:text-white"
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Thanh Toán & Hệ Thống</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("gacha")}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
              activeTab === "gacha"
                ? "bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-black shadow-sm"
                : "text-amber-300 hover:bg-slate-800/70"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Vòng Quay & Mở Pack Model</span>
          </button>
        </div>
      </div>

      {activeTab === "gacha" ? (
        <AdminGachaSettingsPanel />
      ) : (
        <>
          {savedMsg && (
            <div className="p-3.5 rounded-xl bg-green-500/10 border border-green-500/20 text-xs text-green-400 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              <span>{savedMsg}</span>
            </div>
          )}

          {testResult && (
            <div
              className={`p-3.5 rounded-xl border text-xs flex items-center gap-2 ${
                testResult.ok
                  ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                  : "bg-rose-500/10 border-rose-500/30 text-rose-300"
              }`}
            >
              <Activity className="w-4 h-4 flex-shrink-0" />
              <span>{testResult.text}</span>
            </div>
          )}

          <form onSubmit={handleSave} className="space-y-6 text-xs">
        {/* General Settings */}
        <div className="bg-dark-card border border-dark-border rounded-2xl p-6 space-y-4">
          <h3 className="font-bold text-sm text-white flex items-center gap-2 border-b border-dark-border pb-3">
            <Globe className="w-4 h-4 text-brand-primary" />
            <span>Thông Tin Website Chung</span>
          </h3>

          <div>
            <label className="block font-semibold text-dark-text mb-1">TÊN SÀN THƯƠNG MẠI</label>
            <input
              type="text"
              value={settings.SITE_NAME || ""}
              onChange={(e) => setSettings({ ...settings, SITE_NAME: e.target.value })}
              className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-xl text-white"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-dark-text mb-1">KÝ HIỆU TIỀN TỆ</label>
              <input
                type="text"
                value={settings.CURRENCY_SYMBOL || "đ"}
                onChange={(e) => setSettings({ ...settings, CURRENCY_SYMBOL: e.target.value })}
                className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-xl text-white font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-dark-text mb-1">EMAIL HỖ TRỢ</label>
              <input
                type="email"
                value={settings.SUPPORT_EMAIL || ""}
                onChange={(e) => setSettings({ ...settings, SUPPORT_EMAIL: e.target.value })}
                className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-xl text-white"
              />
            </div>
          </div>
        </div>

        {/* SePay + VietQR Configuration */}
        <div className="bg-dark-card border border-dark-border rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dark-border pb-3">
            <h3 className="font-bold text-sm text-white flex items-center gap-2">
              <QrCode className="w-4 h-4 text-brand-accent" />
              <span>Thanh Toán Thật VietQR & SePay Tự Động</span>
            </h3>
            <button
              type="button"
              disabled={testingTarget === "SEPAY"}
              onClick={() => handleTestGateway("SEPAY")}
              className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 font-semibold text-[11px] flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3 h-3 ${testingTarget === "SEPAY" ? "animate-spin" : ""}`} />
              <span>Test Kết Nối SePay Live</span>
            </button>
          </div>

          <div className="p-3 rounded-xl bg-dark-bg border border-dark-border flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-[10px] text-dark-muted uppercase block">SePay Webhook URL (Dán vào my.sepay.vn → Webhooks)</span>
              <code className="text-sky-300 font-mono text-[11px] break-all">
                {`${origin}/api/payments/webhook`}
              </code>
            </div>
            <button
              type="button"
              onClick={() => copyText(`${origin}/api/payments/webhook`, "sepay_wh")}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-[11px] flex items-center gap-1 cursor-pointer"
            >
              {copiedKey === "sepay_wh" ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedKey === "sepay_wh" ? "Đã Copy" : "Copy"}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block font-semibold text-dark-text mb-1">TÊN NGÂN HÀNG</label>
              <input
                type="text"
                value={bankConfig.bankName}
                onChange={(e) => setBankConfig({ ...bankConfig, bankName: e.target.value })}
                className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-xl text-white"
              />
            </div>
            <div>
              <label className="block font-semibold text-dark-text mb-1">MÃ BIN NGÂN HÀNG (VD: 970422)</label>
              <input
                type="text"
                value={settings.BANK_BIN || "970422"}
                onChange={(e) => setSettings({ ...settings, BANK_BIN: e.target.value })}
                className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-xl text-white font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-dark-text mb-1">SỐ TÀI KHOẢN NGÂN HÀNG</label>
              <input
                type="text"
                value={bankConfig.bankAccount}
                onChange={(e) => setBankConfig({ ...bankConfig, bankAccount: e.target.value })}
                className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-xl text-white font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-dark-text mb-1">CHỦ TÀI KHOẢN (IN HOA KHÔNG DẤU)</label>
            <input
              type="text"
              value={bankConfig.bankAccountName}
              onChange={(e) => setBankConfig({ ...bankConfig, bankAccountName: e.target.value })}
              className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-xl text-white uppercase font-mono"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-dark-text mb-1">SEPAY WEBHOOK API KEY</label>
              <input
                type="password"
                value={bankConfig.webhookSecret}
                onChange={(e) => setBankConfig({ ...bankConfig, webhookSecret: e.target.value })}
                placeholder="spsk_live_..."
                className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-xl text-white font-mono text-xs"
              />
            </div>
            <div>
              <label className="block font-semibold text-dark-text mb-1">SEPAY USER API TOKEN (ĐỐI SOÁT REALTIME)</label>
              <input
                type="password"
                value={settings.SEPAY_USER_API_TOKEN || ""}
                onChange={(e) => setSettings({ ...settings, SEPAY_USER_API_TOKEN: e.target.value })}
                placeholder="Token my.sepay.vn UserAPI..."
                className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-xl text-white font-mono text-xs"
              />
            </div>
          </div>
        </div>

        {/* Doithecao Card Gateway */}
        <div className="bg-dark-card border border-dark-border rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dark-border pb-3">
            <h3 className="font-bold text-sm text-white flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-amber-400" />
              <span>Cổng Gạch Thẻ Cào Thật (Doithecao / Thesieure)</span>
            </h3>
            <button
              type="button"
              disabled={testingTarget === "CARD"}
              onClick={() => handleTestGateway("CARD")}
              className="px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 font-semibold text-[11px] flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3 h-3 ${testingTarget === "CARD" ? "animate-spin" : ""}`} />
              <span>Test Bảng Phí Gạch Thẻ</span>
            </button>
          </div>

          <div className="p-3 rounded-xl bg-dark-bg border border-dark-border flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-[10px] text-dark-muted uppercase block">Callback URL (Dán vào cấu hình API trên Doithecao.com)</span>
              <code className="text-amber-300 font-mono text-[11px] break-all">
                {`${origin}/api/cards/callback`}
              </code>
            </div>
            <button
              type="button"
              onClick={() => copyText(`${origin}/api/cards/callback`, "card_cb")}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-[11px] flex items-center gap-1 cursor-pointer"
            >
              {copiedKey === "card_cb" ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedKey === "card_cb" ? "Đã Copy" : "Copy"}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-dark-text mb-1">CARD PARTNER ID</label>
              <input
                type="text"
                value={settings.CARD_PARTNER_ID || ""}
                onChange={(e) => setSettings({ ...settings, CARD_PARTNER_ID: e.target.value })}
                className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-xl text-white font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-dark-text mb-1">CARD PARTNER KEY</label>
              <input
                type="password"
                value={settings.CARD_PARTNER_KEY || ""}
                onChange={(e) => setSettings({ ...settings, CARD_PARTNER_KEY: e.target.value })}
                className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-xl text-white font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block font-semibold text-dark-text mb-1">ENDPOINT API GẠCH THẺ</label>
              <input
                type="url"
                value={settings.CARD_GATEWAY_URL || ""}
                onChange={(e) => setSettings({ ...settings, CARD_GATEWAY_URL: e.target.value })}
                placeholder="https://doithecao.com/chargingws/v2"
                className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-xl text-white font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-dark-text mb-1">PHỤ THU PHÍ SHOP (%)</label>
              <input
                type="number"
                min={0}
                max={30}
                value={settings.CARD_TAX_PERCENT ?? "0"}
                onChange={(e) => setSettings({ ...settings, CARD_TAX_PERCENT: e.target.value })}
                className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-xl text-white font-mono"
              />
            </div>
          </div>
        </div>

        {/* OAuth 1-Click Login (Google / Discord) */}
        <div className="bg-dark-card border border-dark-border rounded-2xl p-6 space-y-4">
          <h3 className="font-bold text-sm text-white flex items-center gap-2 border-b border-dark-border pb-3">
            <KeyRound className="w-4 h-4 text-sky-400" />
            <span>Đăng Nhập OAuth 1-Click (Google & Discord)</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-dark-bg border border-dark-border flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[10px] text-dark-muted uppercase block">Google Redirect URI</span>
                <code className="text-sky-300 font-mono text-[10px] block truncate">
                  {`${origin}/api/auth/callback/google`}
                </code>
              </div>
              <button
                type="button"
                onClick={() => copyText(`${origin}/api/auth/callback/google`, "gg_cb")}
                className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-white text-[10px] flex-shrink-0 cursor-pointer"
              >
                {copiedKey === "gg_cb" ? "OK" : "Copy"}
              </button>
            </div>
            <div className="p-3 rounded-xl bg-dark-bg border border-dark-border flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[10px] text-dark-muted uppercase block">Discord Redirect URI</span>
                <code className="text-[#8B97FF] font-mono text-[10px] block truncate">
                  {`${origin}/api/auth/callback/discord`}
                </code>
              </div>
              <button
                type="button"
                onClick={() => copyText(`${origin}/api/auth/callback/discord`, "dc_cb")}
                className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-white text-[10px] flex-shrink-0 cursor-pointer"
              >
                {copiedKey === "dc_cb" ? "OK" : "Copy"}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-dark-text mb-1">GOOGLE CLIENT ID</label>
              <input
                type="text"
                value={settings.OAUTH_GOOGLE_CLIENT_ID || ""}
                onChange={(e) => setSettings({ ...settings, OAUTH_GOOGLE_CLIENT_ID: e.target.value })}
                placeholder="xxxx.apps.googleusercontent.com"
                className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-xl text-white font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-dark-text mb-1">GOOGLE CLIENT SECRET</label>
              <input
                type="password"
                value={settings.OAUTH_GOOGLE_CLIENT_SECRET || ""}
                onChange={(e) => setSettings({ ...settings, OAUTH_GOOGLE_CLIENT_SECRET: e.target.value })}
                placeholder="GOCSPX-..."
                className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-xl text-white font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-dark-text mb-1">DISCORD CLIENT ID</label>
              <input
                type="text"
                value={settings.OAUTH_DISCORD_CLIENT_ID || ""}
                onChange={(e) => setSettings({ ...settings, OAUTH_DISCORD_CLIENT_ID: e.target.value })}
                placeholder="1234567890123456789"
                className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-xl text-white font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-dark-text mb-1">DISCORD CLIENT SECRET</label>
              <input
                type="password"
                value={settings.OAUTH_DISCORD_CLIENT_SECRET || ""}
                onChange={(e) => setSettings({ ...settings, OAUTH_DISCORD_CLIENT_SECRET: e.target.value })}
                placeholder="••••••••••••"
                className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-xl text-white font-mono"
              />
            </div>
          </div>
        </div>

        {/* Discord Webhook & Seller Revenue Split */}
        <div className="bg-dark-card border border-dark-border rounded-2xl p-6 space-y-4">
          <h3 className="font-bold text-sm text-white flex items-center gap-2 border-b border-dark-border pb-3">
            <Shield className="w-4 h-4 text-[#5865F2]" />
            <span>Discord Webhook & Chia Doanh Thu Seller</span>
          </h3>

          <div>
            <label className="block font-semibold text-dark-text mb-1">
              DISCORD WEBHOOK URL (NHẬN THÔNG BÁO ĐƠN / RÚT TIỀN / DUYỆT BÀI)
            </label>
            <input
              type="url"
              value={settings.DISCORD_WEBHOOK_URL || ""}
              onChange={(e) => setSettings({ ...settings, DISCORD_WEBHOOK_URL: e.target.value })}
              placeholder="https://discord.com/api/webhooks/..."
              className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-xl text-white font-mono text-xs"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-dark-text mb-1">
                PHÍ SÀN CHỦ SHOP THU (%) - MẶC ĐỊNH 20%
              </label>
              <input
                type="number"
                min={0}
                max={50}
                value={settings.SELLER_FEE_PERCENT ?? "20"}
                onChange={(e) => setSettings({ ...settings, SELLER_FEE_PERCENT: e.target.value })}
                className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-xl text-white font-mono"
              />
              <p className="text-[10px] text-emerald-400 mt-1">
                Seller nhận {Math.max(0, 100 - (Number(settings.SELLER_FEE_PERCENT) || 0))}% giá trị đơn hàng.
              </p>
            </div>
          </div>
        </div>

        {/* Email Optional (Resend / SMTP) */}
        <div className="bg-dark-card border border-dark-border rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dark-border pb-3">
            <h3 className="font-bold text-sm text-white flex items-center gap-2">
              <Mail className="w-4 h-4 text-sky-400" />
              <span>Email Tùy Chọn (Resend / SMTP Cho Quên Mật Khẩu & OTP)</span>
            </h3>
            <button
              type="button"
              onClick={() =>
                setSettings((prev) => ({
                  ...prev,
                  ADMIN_2FA_EMAIL: "kimn62576@gmail.com",
                  SMTP_HOST: "smtp.gmail.com",
                  SMTP_PORT: "587",
                  SMTP_USER: "kimn62576@gmail.com",
                  EMAIL_FROM: "TKSHOP.VN <kimn62576@gmail.com>",
                }))
              }
              className="px-3 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-300 font-semibold text-[11px]"
            >
              Điền nhanh Gmail SMTP (kimn62576@gmail.com)
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-dark-text mb-1">RESEND API KEY</label>
              <input
                type="password"
                value={settings.RESEND_API_KEY || ""}
                onChange={(e) => setSettings({ ...settings, RESEND_API_KEY: e.target.value })}
                placeholder="re_xxxxxxxx..."
                className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-xl text-white font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-dark-text mb-1">EMAIL NGƯỜI GỬI (FROM)</label>
              <input
                type="text"
                value={settings.EMAIL_FROM || ""}
                onChange={(e) => setSettings({ ...settings, EMAIL_FROM: e.target.value })}
                placeholder="TKSHOP.VN <no-reply@domain.com>"
                className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-xl text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="block font-semibold text-dark-text mb-1">SMTP HOST</label>
              <input
                type="text"
                value={settings.SMTP_HOST || ""}
                onChange={(e) => setSettings({ ...settings, SMTP_HOST: e.target.value })}
                placeholder="smtp.gmail.com"
                className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-xl text-white font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-dark-text mb-1">SMTP PORT</label>
              <input
                type="text"
                value={settings.SMTP_PORT || "587"}
                onChange={(e) => setSettings({ ...settings, SMTP_PORT: e.target.value })}
                className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-xl text-white font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-dark-text mb-1">SMTP USER</label>
              <input
                type="text"
                value={settings.SMTP_USER || ""}
                onChange={(e) => setSettings({ ...settings, SMTP_USER: e.target.value })}
                placeholder="email@gmail.com"
                className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-xl text-white"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-dark-text mb-1">SMTP APP PASSWORD</label>
            <input
              type="password"
              value={settings.SMTP_PASS || ""}
              onChange={(e) => setSettings({ ...settings, SMTP_PASS: e.target.value })}
              placeholder="••••••••••••"
              className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-xl text-white font-mono"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-3 bg-brand-primary hover:bg-brand-hover text-white text-xs font-bold rounded-xl shadow-glow transition-all flex items-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>Lưu Toàn Bộ Cấu Hình</span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => saveWithOptions(true)}
            className="px-5 py-3 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl transition-all flex items-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>Lưu & Gửi Mail Test</span>
          </button>
        </div>
      </form>
        </>
      )}
    </div>
  );
}
