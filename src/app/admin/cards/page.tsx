"use client";

import React, { useState, useEffect, useCallback } from "react";
import { 
  CreditCard, Search, Filter, CheckCircle2, XCircle, Clock, 
  RefreshCw, Settings, ShieldCheck, Zap, AlertTriangle, ArrowUpRight, Copy, Check, Trash2
} from "lucide-react";
import { formatVND } from "@/lib/utils";
import TelcoIcon from "@/components/wallet/TelcoIcon";
import { emitRealtimeEvent, useRealtimeSync } from "@/hooks/useRealtimeSync";
import { RealtimeLiveBadge } from "@/components/common/RealtimeLiveBadge";

export default function AdminCardsPage() {
  const [activeTab, setActiveTab] = useState<"CARDS" | "GATEWAY" | "DISCOUNTS">("CARDS");
  const [cards, setCards] = useState<any[]>([]);
  const [discounts, setDiscounts] = useState<any[]>([]);
  const [stats, setStats] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [filterTelco, setFilterTelco] = useState("ALL");
  const [search, setSearch] = useState("");

  // Gateway state
  const [copiedWebhook, setCopiedWebhook] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [syncingFees, setSyncingFees] = useState(false);
  const [taxRateInput, setTaxRateInput] = useState<string>("0");
  const [gatewayConfig, setGatewayConfig] = useState<{
    partnerId: string;
    endpoint: string;
    isConfigured: boolean;
  } | null>(null);

  const fetchCards = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch(`/api/admin/cards?status=${filterStatus}&telco=${filterTelco}&t=${Date.now()}`, {
        cache: "no-store",
      });
      if (res.status === 423) {
        window.dispatchEvent(new Event("adminVaultLocked"));
        return;
      }
      const data = await res.json();
      if (data.success) {
        setCards(data.cards || []);
        setDiscounts(data.discounts || []);
        setStats(data.stats || []);
        if (!silent && typeof data.taxRate === "number") setTaxRateInput(String(data.taxRate));
        if (data.gatewayConfig) setGatewayConfig(data.gatewayConfig);
      }
    } catch (e) {
      console.error(e);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [filterStatus, filterTelco]);

  useEffect(() => {
    fetchCards(false);
  }, [fetchCards]);

  useRealtimeSync(() => fetchCards(true), {
    intervalMs: 5000,
    topics: ["cards", "wallet"],
  });

  const handleSyncDoithecaoFees = async () => {
    setSyncingFees(true);
    try {
      const parsedTax = Math.max(0, Math.min(50, parseFloat(taxRateInput) || 0));
      const res = await fetch("/api/admin/cards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "SYNC_FEES", taxPercent: parsedTax }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      alert(data.message || "Đã đồng bộ bảng giá & thuế thành công!");
      fetchCards();
    } catch (err: any) {
      alert("Lỗi đồng bộ: " + err.message);
    } finally {
      setSyncingFees(false);
    }
  };

  const handleAction = async (cardId: string, action: "APPROVE" | "REJECT" | "WRONG_AMOUNT" | "CHECK_GATEWAY") => {
    setProcessingId(cardId);
    try {
      const res = await fetch("/api/admin/cards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cardId, action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      if (action === "CHECK_GATEWAY" && data.message) {
        alert(data.message);
      }
      fetchCards();
    } catch (err: any) {
      alert("Lỗi: " + err.message);
    } finally {
      setProcessingId(null);
    }
  };

  const handleDeleteCard = async (item: any) => {
    if (
      !confirm(
        `Bạn có chắc chắn muốn XÓA giao dịch thẻ ${item.telco} (${item.requestId})?`
      )
    ) {
      return;
    }
    setProcessingId(item.id);
    try {
      const res = await fetch("/api/admin/cards", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      await fetchCards(true);
      emitRealtimeEvent("cards");
      emitRealtimeEvent("logs");
    } catch (err: any) {
      alert("Lỗi: " + err.message);
    } finally {
      setProcessingId(null);
    }
  };

  const handleUpdateDiscount = async (discountId: string, discount: number, isActive: boolean) => {
    try {
      const res = await fetch("/api/admin/cards", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ discountId, discount, isActive }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      fetchCards();
    } catch (err: any) {
      alert("Lỗi: " + err.message);
    }
  };

  const filteredCards = cards.filter((c) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      c.requestId.toLowerCase().includes(q) ||
      c.serial.toLowerCase().includes(q) ||
      c.pin.toLowerCase().includes(q) ||
      c.user?.profile?.displayName?.toLowerCase().includes(q) ||
      c.user?.email?.toLowerCase().includes(q)
    );
  });

  const totalSuccess = stats.find((s) => s.status === "SUCCESS")?._sum?.receivedAmount || 0;
  const countPending = stats.find((s) => s.status === "PENDING")?._count?._all || 0;
  const countSuccess = stats.find((s) => s.status === "SUCCESS")?._count?._all || 0;
  const countFailed = stats.find((s) => s.status === "FAILED")?._count?._all || 0;

  const webhookUrl = typeof window !== "undefined" 
    ? `${window.location.origin}/api/cards/callback` 
    : "http://localhost:3000/api/cards/callback";

  return (
    <div className="space-y-6">
      
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#263554] pb-5">
        <div>
          <h1 className="text-xl font-bold text-[#F1F3F6] flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-[#38BDF8]" />
            <span>Hệ Thống Gạch Thẻ Cào Tự Động</span>
          </h1>
          <p className="text-xs text-[#929BAA] mt-1">
            Gạch thẻ tự động 24/7 theo chuẩn TheSieuRe / TrumThe / Doithecao v2 & CardVIP
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <RealtimeLiveBadge label="Live · 5s" onRefresh={() => fetchCards(true)} />
          <button
            onClick={() => fetchCards(false)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#162036] hover:bg-[#1E2B48] border border-[#263554] text-xs font-mono text-[#F1F3F6] transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Làm Mới</span>
          </button>
        </div>
      </div>

      {/* 4 Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        
        <div className="p-4 bg-[#0F172A] border border-[#263554] rounded-lg">
          <span className="text-[10px] font-mono uppercase text-[#929BAA]">Doanh Thu Thẻ Cào</span>
          <div className="text-lg font-bold text-emerald-400 mt-1 font-mono">
            {formatVND(totalSuccess)}
          </div>
          <span className="text-[10px] text-[#626D7D] mt-1 block">Đã cộng vào ví user</span>
        </div>

        <div className="p-4 bg-[#0F172A] border border-[#263554] rounded-lg">
          <span className="text-[10px] font-mono uppercase text-[#929BAA]">Thẻ Chờ Duyệt</span>
          <div className="text-lg font-bold text-amber-400 mt-1 font-mono">
            {countPending}
          </div>
          <span className="text-[10px] text-amber-400/80 mt-1 block">Cần kiểm tra nhà mạng</span>
        </div>

        <div className="p-4 bg-[#0F172A] border border-[#263554] rounded-lg">
          <span className="text-[10px] font-mono uppercase text-[#929BAA]">Thẻ Thành Công</span>
          <div className="text-lg font-bold text-[#38BDF8] mt-1 font-mono">
            {countSuccess}
          </div>
          <span className="text-[10px] text-[#626D7D] mt-1 block">Giao dịch hợp lệ</span>
        </div>

        <div className="p-4 bg-[#0F172A] border border-[#263554] rounded-lg">
          <span className="text-[10px] font-mono uppercase text-[#929BAA]">Thẻ Thất Bại / Lỗi</span>
          <div className="text-lg font-bold text-rose-400 mt-1 font-mono">
            {countFailed}
          </div>
          <span className="text-[10px] text-[#626D7D] mt-1 block">Sai mã hoặc đã dùng</span>
        </div>

      </div>

      {/* Tabs */}
      <div className="flex border-b border-[#263554] gap-2 text-xs font-semibold">
        <button
          onClick={() => setActiveTab("CARDS")}
          className={`py-2 px-4 border-b-2 transition-colors ${
            activeTab === "CARDS"
              ? "border-[#38BDF8] text-[#38BDF8]"
              : "border-transparent text-[#929BAA] hover:text-white"
          }`}
        >
          Danh Sách Giao Dịch Thẻ
        </button>

        <button
          onClick={() => setActiveTab("GATEWAY")}
          className={`py-2 px-4 border-b-2 transition-colors ${
            activeTab === "GATEWAY"
              ? "border-[#38BDF8] text-[#38BDF8]"
              : "border-transparent text-[#929BAA] hover:text-white"
          }`}
        >
          Cấu Hình Đối Tác API & Webhook
        </button>

        <button
          onClick={() => setActiveTab("DISCOUNTS")}
          className={`py-2 px-4 border-b-2 transition-colors ${
            activeTab === "DISCOUNTS"
              ? "border-[#38BDF8] text-[#38BDF8]"
              : "border-transparent text-[#929BAA] hover:text-white"
          }`}
        >
          Bảng Chiết Khấu Nhà Mạng
        </button>
      </div>

      {/* TAB 1: DANH SÁCH THẺ */}
      {activeTab === "CARDS" && (
        <div className="space-y-4">
          
          {/* Filters Bar */}
          <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#626D7D]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm mã giao dịch, pin, seri..."
                className="w-full pl-8 pr-3 py-1.5 bg-[#162036] border border-[#263554] rounded text-xs text-[#F1F3F6] placeholder-[#626D7D] focus:outline-none focus:border-[#38BDF8]"
              />
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="px-3 py-1.5 bg-[#162036] border border-[#263554] rounded text-xs text-[#F1F3F6] focus:outline-none focus:border-[#38BDF8]"
              >
                <option value="ALL">Tất cả trạng thái</option>
                <option value="PENDING">Đang chờ xử lý</option>
                <option value="SUCCESS">Thành công</option>
                <option value="FAILED">Thất bại</option>
              </select>

              <select
                value={filterTelco}
                onChange={(e) => setFilterTelco(e.target.value)}
                className="px-3 py-1.5 bg-[#162036] border border-[#263554] rounded text-xs text-[#F1F3F6] focus:outline-none focus:border-[#38BDF8]"
              >
                <option value="ALL">Tất cả nhà mạng</option>
                <option value="VIETTEL">Viettel</option>
                <option value="VINAPHONE">VinaPhone</option>
                <option value="MOBIFONE">MobiFone</option>
                <option value="GARENA">Garena</option>
                <option value="ZING">Zing</option>
                <option value="VCOIN">Vcoin</option>
                <option value="APPOTA">Appota</option>
                <option value="VNMOBI">Vietnamobile (VNMOBI)</option>
                <option value="SCOIN">Scoin</option>
              </select>
            </div>
          </div>

          {/* Cards Table */}
          <div className="border border-[#263554] rounded-lg overflow-x-auto bg-[#0F172A]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#162036] text-[#929BAA] font-mono uppercase text-[10px] border-b border-[#263554]">
                <tr>
                  <th className="p-3">Mã GD / Thời Gian</th>
                  <th className="p-3">Khách Hàng</th>
                  <th className="p-3">Nhà Mạng</th>
                  <th className="p-3">Mã Thẻ (PIN)</th>
                  <th className="p-3">Số Seri</th>
                  <th className="p-3">Khai Báo</th>
                  <th className="p-3">Thực Nhận</th>
                  <th className="p-3">Trạng Thái</th>
                  <th className="p-3 text-right">Thao Tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#263554] font-mono">
                {filteredCards.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="p-8 text-center text-[#626D7D] font-sans">
                      Không có giao dịch thẻ cào nào
                    </td>
                  </tr>
                ) : (
                  filteredCards.map((item) => (
                    <tr key={item.id} className="hover:bg-[#162036]/40 transition-colors">
                      <td className="p-3 font-sans">
                        <div className="font-bold text-[#F1F3F6] font-mono text-[11px]">{item.requestId}</div>
                        <div className="text-[10px] text-[#626D7D]">
                          {new Date(item.createdAt).toLocaleString("vi-VN")}
                        </div>
                      </td>

                      <td className="p-3 font-sans">
                        <div className="font-bold text-[#F1F3F6]">{item.user?.profile?.displayName || "Khách hàng"}</div>
                        <div className="text-[10px] text-[#626D7D] truncate max-w-[120px]">{item.user?.email}</div>
                      </td>

                      <td className="p-3">
                        <div className="flex items-center gap-2">
                          <TelcoIcon code={item.telco} size="sm" />
                          <span className="px-2 py-0.5 rounded bg-blue-500/10 border border-blue-500/20 text-[#38BDF8] font-bold text-[10px]">
                            {item.telco}
                          </span>
                        </div>
                      </td>

                      <td className="p-3 text-rose-400 font-bold">{item.pin}</td>
                      <td className="p-3 text-[#F1F3F6]">{item.serial}</td>

                      <td className="p-3 text-[#F1F3F6] font-bold">
                        {formatVND(item.declaredAmount)}
                      </td>

                      <td className="p-3 text-emerald-400 font-bold">
                        {formatVND(item.receivedAmount)}
                      </td>

                      <td className="p-3 font-sans">
                        {item.status === "SUCCESS" && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                            <CheckCircle2 className="w-3 h-3" /> Thành công
                          </span>
                        )}
                        {item.status === "PENDING" && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                            <Clock className="w-3 h-3 animate-spin" /> Đang xử lý
                          </span>
                        )}
                        {item.status === "FAILED" && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded border border-rose-500/20">
                            <XCircle className="w-3 h-3" /> Thất bại
                          </span>
                        )}
                        {item.note && (
                          <div className="text-[10px] text-[#929BAA] italic mt-0.5 max-w-[150px] truncate" title={item.note}>
                            {item.note}
                          </div>
                        )}
                      </td>

                      <td className="p-3 text-right font-sans">
                        <div className="flex items-center justify-end gap-1.5">
                          {item.status === "PENDING" ? (
                            <>
                              <button
                                disabled={processingId === item.id}
                                onClick={() => handleAction(item.id, "CHECK_GATEWAY")}
                                className="px-2 py-1 rounded bg-sky-600 hover:bg-sky-700 text-white font-bold text-[10px] transition-colors"
                              >
                                Check API
                              </button>
                              <button
                                disabled={processingId === item.id}
                                onClick={() => handleAction(item.id, "APPROVE")}
                                className="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] transition-colors"
                              >
                                Duyệt
                              </button>
                              <button
                                disabled={processingId === item.id}
                                onClick={() => handleAction(item.id, "WRONG_AMOUNT")}
                                className="px-2 py-1 rounded bg-amber-600 hover:bg-amber-700 text-white font-bold text-[10px] transition-colors"
                              >
                                Sai MG
                              </button>
                              <button
                                disabled={processingId === item.id}
                                onClick={() => handleAction(item.id, "REJECT")}
                                className="px-2 py-1 rounded bg-rose-600 hover:bg-rose-700 text-white font-bold text-[10px] transition-colors"
                              >
                                Hủy
                              </button>
                            </>
                          ) : (
                            <span className="text-[10px] text-[#626D7D] mr-1">Đã duyệt</span>
                          )}
                          <button
                            disabled={processingId === item.id}
                            onClick={() => handleDeleteCard(item)}
                            title="Xóa giao dịch thẻ"
                            className="p-1.5 rounded bg-[#0B111E] hover:bg-rose-500/20 text-rose-400 border border-[#263554] transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

        </div>
      )}

      {/* TAB 2: CẤU HÌNH CỔNG ĐỐI TÁC GẠCH THẺ */}
      {activeTab === "GATEWAY" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 font-sans">
          
          <div className="p-5 bg-[#0F172A] border border-[#263554] rounded-lg space-y-4">
            <h3 className="font-bold text-sm text-[#F1F3F6] flex items-center gap-2">
              <Zap className="w-4 h-4 text-[#38BDF8]" />
              <span>Cấu Hình Đối Tác Gạch Thẻ (Doithecao.com v2)</span>
            </h3>

            <p className="text-xs text-[#929BAA]">
              Hệ thống đã kết nối trực tiếp tới cổng <strong>Doithecao.com Charging v2</strong> (hỗ trợ ghi đè qua biến môi trường trên Vercel):
            </p>

            <div className="space-y-3 text-xs font-mono">
              <div className="p-3 bg-[#162036] rounded border border-[#263554] text-[#F1F3F6] space-y-1">
                <div className="text-[#626D7D]"># Thông số kết nối đang hoạt động</div>
                <div className="text-emerald-400">
                  CARD_PARTNER_ID=&quot;{gatewayConfig?.partnerId || "40212429656"}&quot;
                </div>
                <div className="text-emerald-400">CARD_PARTNER_KEY=&quot;********&quot; (Đã cấu hình)</div>
                <div className="text-amber-400">
                  CARD_GATEWAY_URL=&quot;{gatewayConfig?.endpoint || "https://doithecao.com/chargingws/v2"}&quot;
                </div>
              </div>

              <button
                type="button"
                onClick={handleSyncDoithecaoFees}
                disabled={syncingFees}
                className="w-full py-2.5 px-4 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-sans font-bold text-xs flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncingFees ? "animate-spin" : ""}`} />
                <span>{syncingFees ? "Đang đồng bộ từ Doithecao..." : "Đồng bộ Bảng Phí từ Doithecao.com"}</span>
              </button>
            </div>
          </div>

          <div className="p-5 bg-[#0F172A] border border-[#263554] rounded-lg space-y-4">
            <h3 className="font-bold text-sm text-[#F1F3F6] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>URL Webhook Nhận Callback Kết Quả</span>
            </h3>

            <p className="text-xs text-[#929BAA]">
              Dán URL này vào mục <strong>UrlCallback</strong> trên website đối tác (TheSieuRe, TrumThe, CardVIP, Doithecao...) để nhận kết quả duyệt thẻ tự động:
            </p>

            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={webhookUrl}
                className="w-full px-3 py-2 bg-[#162036] border border-[#263554] rounded text-xs text-[#38BDF8] font-mono focus:outline-none"
              />
              <button
                onClick={() => {
                  navigator.clipboard.writeText(webhookUrl);
                  setCopiedWebhook(true);
                  setTimeout(() => setCopiedWebhook(false), 2000);
                }}
                className="px-3 py-2 bg-[#1E2B48] hover:bg-[#263554] border border-[#263554] rounded text-xs font-bold text-[#F1F3F6] flex items-center gap-1.5 transition-colors flex-shrink-0"
              >
                {copiedWebhook ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedWebhook ? "Đã copy" : "Sao chép"}</span>
              </button>
            </div>

            <div className="text-xs text-[#929BAA] space-y-1">
              <p>✔ Hỗ trợ cả 2 chuẩn giao thức:</p>
              <ul className="list-disc pl-5 space-y-1 text-[#626D7D]">
                <li>Chuẩn 1: Giao thức TheSieuRe / TrumThe v2 (status: 1, 2, 3, 99)</li>
                <li>Chuẩn 2: Giao thức REST JSON CardVIP (status: 200, 201, 100)</li>
              </ul>
            </div>
          </div>

        </div>
      )}

      {/* TAB 3: BẢNG CHIẾT KHẤU & THUẾ NHÀ MẠNG */}
      {activeTab === "DISCOUNTS" && (
        <div className="space-y-4">
          <div className="p-4 bg-[#0F172A] border border-[#263554] rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-[#F1F3F6]">
                Cập Nhật Bảng Giá & Thuế Dịch Vụ Thẻ Cào
              </p>
              <p className="text-[11px] text-[#929BAA] mt-0.5">
                Lấy giá gốc trực tiếp từ cổng đối tác và cộng thêm % thuế / phụ phí cửa hàng (hiện đang đặt: <strong className="text-amber-400">{taxRateInput}%</strong>).
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 bg-[#162036] border border-[#263554] rounded px-2.5 py-1.5">
                <span className="text-[11px] text-[#929BAA]">Thuế (%):</span>
                <input
                  type="number"
                  min={0}
                  max={50}
                  step="0.5"
                  value={taxRateInput}
                  onChange={(e) => setTaxRateInput(e.target.value)}
                  className="w-14 bg-transparent text-xs font-mono font-bold text-amber-400 text-center focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={handleSyncDoithecaoFees}
                disabled={syncingFees}
                className="px-3.5 py-2 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncingFees ? "animate-spin" : ""}`} />
                <span>{syncingFees ? "Đang cập nhật..." : "Cập nhật Bảng Giá & Thuế"}</span>
              </button>
            </div>
          </div>

          <div className="border border-[#263554] rounded-lg overflow-x-auto bg-[#0F172A]">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#162036] text-[#929BAA] font-mono uppercase text-[10px] border-b border-[#263554]">
              <tr>
                <th className="p-3">#</th>
                <th className="p-3">Loại Thẻ</th>
                <th className="p-3">Mệnh Giá</th>
                <th className="p-3">Trạng Thái</th>
                <th className="p-3">Tổng Phí + Thuế (%)</th>
                <th className="p-3">Khách Thực Nhận</th>
                <th className="p-3 text-right">Lưu Thay Đổi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#263554] font-mono">
              {discounts.map((item, index) => {
                const netReceive = Math.round(item.amount - (item.amount * item.discount) / 100);
                return (
                  <tr key={item.id} className="hover:bg-[#162036]/40 transition-colors">
                    <td className="p-3 text-[#626D7D]">{index + 1}</td>
                    <td className="p-3">
                      <div className="flex items-center gap-2">
                        <TelcoIcon code={item.telco} size="sm" />
                        <span className="font-bold text-[#38BDF8]">{item.telco}</span>
                      </div>
                    </td>
                    <td className="p-3 text-[#F1F3F6] font-bold">{formatVND(item.amount)}</td>
                    <td className="p-3 font-sans">
                      <button
                        onClick={() => handleUpdateDiscount(item.id, item.discount, !item.isActive)}
                        className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-colors ${
                          item.isActive
                            ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                            : "bg-rose-500/10 text-rose-400 border-rose-500/20"
                        }`}
                      >
                        {item.isActive ? "Hoạt Động" : "Bảo Trì"}
                      </button>
                    </td>
                    <td className="p-3">
                      <div className="flex items-center gap-1.5 max-w-[120px]">
                        <input
                          type="number"
                          step="0.1"
                          key={`${item.id}_${item.discount}`}
                          defaultValue={item.discount}
                          onBlur={(e) => {
                            const val = parseFloat(e.target.value);
                            if (!isNaN(val) && val !== item.discount) {
                              handleUpdateDiscount(item.id, val, item.isActive);
                            }
                          }}
                          className="w-16 px-2 py-1 bg-[#162036] border border-[#263554] rounded text-xs text-center text-amber-400 font-bold focus:outline-none focus:border-[#38BDF8]"
                        />
                        <span className="text-[#929BAA]">%</span>
                      </div>
                    </td>
                    <td className="p-3 text-emerald-400 font-bold">{formatVND(netReceive)}</td>
                    <td className="p-3 text-right text-[10px] text-[#626D7D] font-sans">
                      Tự động lưu khi sửa
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        </div>
      )}

    </div>
  );
}
