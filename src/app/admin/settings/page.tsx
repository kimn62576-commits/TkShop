"use client";

import React, { useState, useEffect } from "react";
import { Settings, Save, QrCode, Globe, Shield, RefreshCw, CheckCircle2, Mail, Send } from "lucide-react";

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState({
    SITE_NAME: "Roblox Asset Marketplace",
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
  });

  const [bankConfig, setBankConfig] = useState({
    bankName: "MBBank",
    bankAccount: "999988886666",
    bankAccountName: "ROBLOX ASSET MARKETPLACE",
    webhookSecret: "whsec_rbxmarket_super_secure_secret_2026",
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const res = await fetch("/api/admin/settings");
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

      setSavedMsg(data.message || "Cập nhật cấu hình website và VietQR thành công!");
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

  return (
    <div className="max-w-3xl space-y-6">
      
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-white">Cấu Hình Toàn Hệ Thống</h1>
        <p className="text-xs text-dark-muted mt-1">
          Thiết lập thông tin thương hiệu, cấu hình cổng ngân hàng VietQR và Webhook bảo mật.
        </p>
      </div>

      {savedMsg && (
        <div className="p-3.5 rounded-xl bg-green-500/10 border border-green-500/20 text-xs text-green-400 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          <span>{savedMsg}</span>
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
              value={settings.SITE_NAME}
              onChange={(e) => setSettings({ ...settings, SITE_NAME: e.target.value })}
              className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-xl text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-dark-text mb-1">KÝ HIỆU TIỀN TỆ</label>
              <input
                type="text"
                value={settings.CURRENCY_SYMBOL}
                onChange={(e) => setSettings({ ...settings, CURRENCY_SYMBOL: e.target.value })}
                className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-xl text-white font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-dark-text mb-1">EMAIL HỖ TRỢ</label>
              <input
                type="email"
                value={settings.SUPPORT_EMAIL}
                onChange={(e) => setSettings({ ...settings, SUPPORT_EMAIL: e.target.value })}
                className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-xl text-white"
              />
            </div>
          </div>
        </div>

        {/* VietQR & Banking Configuration */}
        <div className="bg-dark-card border border-dark-border rounded-2xl p-6 space-y-4">
          <h3 className="font-bold text-sm text-white flex items-center gap-2 border-b border-dark-border pb-3">
            <QrCode className="w-4 h-4 text-brand-accent" />
            <span>Cấu Hình Tài Khoản VietQR Nạp Tiền</span>
          </h3>

          <div className="grid grid-cols-2 gap-4">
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

          <div>
            <label className="block font-semibold text-dark-text mb-1">PAYMENT WEBHOOK HMAC SECRET KEY</label>
            <input
              type="text"
              value={bankConfig.webhookSecret}
              onChange={(e) => setBankConfig({ ...bankConfig, webhookSecret: e.target.value })}
              className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-xl text-white font-mono text-xs"
            />
            <p className="text-[10px] text-dark-muted mt-1">Dùng để xác thực chữ ký số HMAC-SHA256 của Webhook chuyển khoản.</p>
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

        {/* Email 2FA Admin Vault & Reset Password (Resend / SMTP) */}
        <div className="bg-dark-card border border-dark-border rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dark-border pb-3">
            <h3 className="font-bold text-sm text-white flex items-center gap-2">
              <Mail className="w-4 h-4 text-sky-400" />
              <span>Email Mật Khẩu Lớp 2 Admin & Quên Mật Khẩu</span>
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

          <div>
            <label className="block font-semibold text-emerald-400 mb-1">
              EMAIL NHẬN MÃ OTP LỚP 2 KHI VÀO TRANG ADMIN (/admin)
            </label>
            <input
              type="email"
              value={settings.ADMIN_2FA_EMAIL || "kimn62576@gmail.com"}
              onChange={(e) => setSettings({ ...settings, ADMIN_2FA_EMAIL: e.target.value })}
              placeholder="kimn62576@gmail.com"
              className="w-full px-3 py-2 bg-dark-bg border border-emerald-500/40 rounded-xl text-white font-mono"
            />
            <p className="text-[10px] text-dark-muted mt-1">
              Mỗi khi vào Admin Vault hoặc có cảnh báo bảo mật, hệ thống sẽ gửi mã OTP 6 số về email này.
            </p>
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
              <label className="block font-semibold text-dark-text mb-1">SMTP HOST (NẾU DÙNG SMTP)</label>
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
            className="px-6 py-3 bg-brand-primary hover:bg-brand-hover text-white text-xs font-bold rounded-xl shadow-glow transition-all flex items-center gap-2 disabled:opacity-50"
          >
            {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>Lưu Toàn Bộ Cấu Hình</span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => saveWithOptions(true)}
            className="px-5 py-3 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl transition-all flex items-center gap-2 disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            <span>Lưu & Gửi Mail Test Lớp 2</span>
          </button>
        </div>

      </form>

    </div>
  );
}
