"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { ShoppingBag, X, CheckCircle2, XCircle, RefreshCw } from "lucide-react";
import { formatVND, formatDate } from "@/lib/utils";
import { useRealtimeSync } from "@/hooks/useRealtimeSync";
import { RealtimeLiveBadge } from "@/components/common/RealtimeLiveBadge";

function OrderBadge({ status }: { status: string }) {
  const s = (status || "").toUpperCase();
  if (s === "COMPLETED") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
        <CheckCircle2 className="w-3 h-3" />
        Đã Giao File
      </span>
    );
  }
  if (s === "REFUNDED") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-medium bg-sky-500/10 text-sky-400 border border-sky-500/20">
        <RefreshCw className="w-3 h-3" />
        Đã Hoàn Tiền
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-medium bg-rose-500/10 text-rose-400 border border-rose-500/20">
      <XCircle className="w-3 h-3" />
      Thất Bại
    </span>
  );
}

export default function UserOrdersPage() {
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<"ALL" | "COMPLETED" | "FAILED" | "REFUNDED">("ALL");
  const [activeReceipt, setActiveReceipt] = useState<any | null>(null);

  const fetchOrders = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch(`/api/user/profile?t=${Date.now()}`, { cache: "no-store" });
      const data = await res.json();
      setOrders(data.user?.orders || []);
    } catch (e) {
      console.error(e);
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders(false);
  }, [fetchOrders]);

  useRealtimeSync(() => fetchOrders(true), {
    intervalMs: 6000,
    topics: ["orders", "wallet"],
  });

  const filteredOrders = orders.filter((o) => {
    if (statusFilter === "ALL") return true;
    return o.status === statusFilter;
  });

  return (
    <div className="space-y-6">
      {/* Tiêu đề & Bộ lọc */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-[#F1F3F6] tracking-tight">
            Lịch Sử Đơn Hàng
          </h1>
          <p className="text-xs text-[#929BAA] mt-1">
            Lưu giữ đầy đủ toàn bộ đơn hàng thành công, thất bại (thiếu số dư / mã lỗi) và đơn hoàn tiền.
          </p>
        </div>
        <div className="flex gap-1.5 flex-wrap">
          {[
            { key: "ALL", label: `Tất cả (${orders.length})` },
            {
              key: "COMPLETED",
              label: `Thành công (${orders.filter((o) => o.status === "COMPLETED").length})`,
            },
            {
              key: "FAILED",
              label: `Thất bại (${orders.filter((o) => o.status === "FAILED").length})`,
            },
            {
              key: "REFUNDED",
              label: `Hoàn tiền (${orders.filter((o) => o.status === "REFUNDED").length})`,
            },
          ].map((f) => (
            <button
              key={f.key}
              onClick={() => setStatusFilter(f.key as any)}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono transition-colors ${
                statusFilter === f.key
                  ? "bg-[#38BDF8] text-[#0B111E] font-semibold"
                  : "bg-[#162036] text-[#929BAA] border border-[#263554] hover:text-white"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Bảng Đơn Hàng */}
      <div className="bg-[#162036] border border-[#263554] rounded-lg p-5 sm:p-6">
        {loading ? (
          <div className="text-xs font-mono text-[#929BAA] py-6">
            Đang tải lịch sử đơn hàng...
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="text-center py-12 text-xs text-[#929BAA] space-y-2">
            <ShoppingBag className="w-8 h-8 mx-auto text-[#626D7D]" />
            <p>Không có đơn hàng nào khớp bộ lọc.</p>
            <Link
              href="/marketplace"
              className="text-[#38BDF8] font-medium hover:underline block"
            >
              Khám phá cửa hàng tài nguyên ngay →
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0B111E] text-[#929BAA] uppercase font-mono text-[11px] border-b border-[#263554]">
                <tr>
                  <th className="px-4 py-2.5">Mã đơn hàng</th>
                  <th className="px-4 py-2.5">Sản phẩm & Ghi chú</th>
                  <th className="px-4 py-2.5">Ngày đặt</th>
                  <th className="px-4 py-2.5">Phương thức</th>
                  <th className="px-4 py-2.5">Tổng thanh toán</th>
                  <th className="px-4 py-2.5">Trạng thái</th>
                  <th className="px-4 py-2.5 text-right">Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#263554]">
                {filteredOrders.map((o) => (
                  <tr
                    key={o.id}
                    className="hover:bg-[#1E2B48]/40 transition-colors"
                  >
                    <td className="px-4 py-3 font-mono font-medium text-[#38BDF8] whitespace-nowrap">
                      {o.orderNumber}
                    </td>
                    <td className="px-4 py-3 text-[#F1F3F6] max-w-sm">
                      <p className="truncate font-medium">
                        {o.items?.[0]?.product?.title || "Tài nguyên kỹ thuật số"}
                        {o.items?.length > 1 && ` (+${o.items.length - 1} khác)`}
                      </p>
                      {o.adminNotes && (
                        <p className="text-[10px] font-mono text-rose-300/90 mt-0.5 truncate">
                          {o.adminNotes}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-[#929BAA] whitespace-nowrap">
                      {formatDate(o.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-[#929BAA] whitespace-nowrap">
                      {o.paymentMethod === "WALLET" ? "Ví điện tử" : "Miễn phí"}
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold text-[#F1F3F6] whitespace-nowrap">
                      {formatVND(o.totalAmount)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <OrderBadge status={o.status} />
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        onClick={() => setActiveReceipt(o)}
                        className="px-2.5 py-1 bg-[#0B111E] hover:bg-[#1E2B48] border border-[#263554] text-[#F1F3F6] rounded transition-colors text-xs font-medium"
                      >
                        Chi tiết
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Xem Hóa Đơn / Chi Tiết Lỗi */}
      {activeReceipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="relative w-full max-w-md bg-[#162036] border border-[#263554] rounded-lg p-6 shadow-dropdown space-y-4">
            <div className="flex items-center justify-between border-b border-[#263554] pb-3">
              <div>
                <h3 className="text-sm font-semibold text-[#F1F3F6]">
                  Đơn Hàng: {activeReceipt.orderNumber}
                </h3>
                <span className="text-[11px] text-[#626D7D] font-mono">
                  Thời gian: {formatDate(activeReceipt.createdAt)}
                </span>
              </div>
              <button
                onClick={() => setActiveReceipt(null)}
                className="text-[#929BAA] hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-xs text-[#929BAA]">Trạng thái:</span>
              <OrderBadge status={activeReceipt.status} />
            </div>

            {activeReceipt.adminNotes && (
              <div className="p-2.5 rounded bg-rose-500/10 border border-rose-500/20 text-[11px] text-rose-300 font-mono">
                Ghi chú hệ thống: {activeReceipt.adminNotes}
              </div>
            )}

            <div className="space-y-3 text-xs">
              <div className="divide-y divide-[#263554]">
                {activeReceipt.items?.map((item: any) => (
                  <div
                    key={item.id}
                    className="py-2.5 flex items-center justify-between"
                  >
                    <div>
                      <p className="font-medium text-[#F1F3F6]">
                        {item.product?.title}
                      </p>
                      <p className="text-[10px] text-[#626D7D] font-mono">
                        Định dạng: {item.product?.fileFormat || ".rbxm"}
                      </p>
                    </div>
                    <span className="font-mono text-[#F1F3F6]">
                      {formatVND(item.price)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="pt-2 border-t border-[#263554] flex justify-between font-semibold text-xs text-[#F1F3F6]">
                <span>Tổng cộng:</span>
                <span className="font-mono text-[#38BDF8]">
                  {formatVND(activeReceipt.totalAmount)}
                </span>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setActiveReceipt(null)}
                className="px-4 py-1.5 bg-[#1E2B48] hover:bg-[#263554] text-xs font-semibold rounded text-[#F1F3F6] border border-[#263554]"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
