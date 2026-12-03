"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Store,
  Plus,
  Search,
  KeyRound,
  Ban,
  CheckCircle2,
  X,
  Copy,
  RefreshCw,
  UserPlus,
  Percent,
  ShieldOff,
  AlertCircle,
} from "lucide-react";
import { formatVND, formatDate } from "@/lib/utils";

export default function AdminSellersPage() {
  const [sellers, setSellers] = useState<any[]>([]);
  const [candidates, setCandidates] = useState<any[]>([]);
  const [feePercent, setFeePercent] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [savingFee, setSavingFee] = useState(false);

  // Modal tạo tài khoản Seller mới
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createMode, setCreateMode] = useState<"NEW" | "UPGRADE">("NEW");
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [robloxUsername, setRobloxUsername] = useState("");
  const [password, setPassword] = useState("");
  const [upgradeUserId, setUpgradeUserId] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Hộp thông tin tài khoản vừa tạo / vừa reset để Admin copy gửi cho Seller
  const [issuedCreds, setIssuedCreds] = useState<{
    email: string;
    password: string;
    displayName?: string;
  } | null>(null);

  // Modal quản lý Seller bất kỳ lúc nào (Khóa/Mở, Reset MK, Thu hồi quyền Seller)
  const [manageSeller, setManageSeller] = useState<any | null>(null);
  const [banReason, setBanReason] = useState("");
  const [hideProductsOnAction, setHideProductsOnAction] = useState(true);
  const [customResetPass, setCustomResetPass] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  const fetchSellers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/admin/sellers?q=${encodeURIComponent(search)}`,
        { cache: "no-store" }
      );
      if (res.status === 423) {
        window.dispatchEvent(new Event("adminVaultLocked"));
        return;
      }
      const data = await res.json();
      setSellers(data.sellers || []);
      setCandidates(data.candidateUsers || []);
      setFeePercent(data.sellerFeePercent ?? 0);
      if (data.candidateUsers?.length > 0 && !upgradeUserId) {
        setUpgradeUserId(data.candidateUsers[0].id);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [search, upgradeUserId]);

  useEffect(() => {
    fetchSellers();
  }, [fetchSellers]);

  const handleCreateOrPromote = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    setCreating(true);
    try {
      const payload =
        createMode === "UPGRADE"
          ? { upgradeUserId }
          : {
              email: email.trim(),
              displayName: displayName.trim(),
              robloxUsername: robloxUsername.trim() || null,
              ...(password.trim() ? { password: password.trim() } : {}),
            };

      const res = await fetch("/api/admin/sellers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setCreateError(data.error || "Không thể tạo tài khoản Seller");
        return;
      }

      setCreateModalOpen(false);
      setEmail("");
      setDisplayName("");
      setRobloxUsername("");
      setPassword("");
      if (data.credentials) {
        setIssuedCreds(data.credentials);
      } else {
        alert(data.message || "Thành công!");
      }
      await fetchSellers();
    } catch {
      setCreateError("Lỗi kết nối máy chủ");
    } finally {
      setCreating(false);
    }
  };

  const handleUpdateFee = async () => {
    setSavingFee(true);
    try {
      const res = await fetch("/api/admin/sellers", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "UPDATE_FEE", feePercent }),
      });
      const data = await res.json();
      if (res.ok) {
        alert(data.message || "Đã cập nhật phí sàn Seller");
      } else {
        alert(data.error || "Lỗi cập nhật");
      }
    } finally {
      setSavingFee(false);
    }
  };

  const handleSellerAction = async (
    action: "TOGGLE_BAN" | "RESET_PASSWORD" | "REVOKE_SELLER_ROLE",
    extra?: Record<string, any>
  ) => {
    if (!manageSeller) return;
    setActionLoading(true);
    try {
      const res = await fetch("/api/admin/sellers", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          sellerId: manageSeller.id,
          hideProducts: hideProductsOnAction,
          ...extra,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Thao tác thất bại");
        return;
      }
      setManageSeller(null);
      setCustomResetPass("");
      if (data.credentials) {
        setIssuedCreds(data.credentials);
      } else {
        alert(data.message || "Cập nhật thành công!");
      }
      await fetchSellers();
    } finally {
      setActionLoading(false);
    }
  };

  const copyCredentials = () => {
    if (!issuedCreds) return;
    const text = `Tài khoản Seller TKSHOP.VN\nLink đăng nhập: ${window.location.origin}/login\nKênh đăng bán: ${window.location.origin}/dashboard/seller\nEmail: ${issuedCreds.email}\nMật khẩu: ${issuedCreds.password}`;
    navigator.clipboard.writeText(text);
    alert("Đã copy thông tin tài khoản Seller để gửi cho đối tác!");
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-[#F1F3F6] tracking-tight flex items-center gap-2">
            <Store className="w-5 h-5 text-[#38BDF8]" />
            <span>Quản Lý & Cấp Tài Khoản Seller</span>
          </h1>
          <p className="text-xs text-[#929BAA] mt-1">
            Admin tự khởi tạo, cấp mật khẩu, theo dõi doanh thu và khóa/thu hồi quyền Seller bất kỳ lúc nào.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#162036] border border-[#263554] text-xs">
            <Percent className="w-3.5 h-3.5 text-[#38BDF8]" />
            <span className="text-[#929BAA]">Phí sàn:</span>
            <input
              type="number"
              min={0}
              max={50}
              value={feePercent}
              onChange={(e) => setFeePercent(Number(e.target.value))}
              className="w-12 px-1.5 py-0.5 rounded bg-[#0B111E] border border-[#263554] text-[#F1F3F6] font-mono text-center"
            />
            <span className="text-[#929BAA]">%</span>
            <button
              onClick={handleUpdateFee}
              disabled={savingFee}
              className="ml-1 px-2 py-0.5 rounded bg-[#1E2B48] hover:bg-[#263554] text-[#38BDF8] font-mono"
            >
              {savingFee ? "..." : "Lưu"}
            </button>
          </div>

          <button
            onClick={() => {
              setCreateError(null);
              setCreateModalOpen(true);
            }}
            className="px-4 py-2 rounded-lg bg-[#38BDF8] hover:bg-[#0EA5E9] text-[#0B111E] text-xs font-bold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Tạo Tài Khoản Seller</span>
          </button>
        </div>
      </div>

      {/* Hộp hiển thị thông tin tài khoản Seller vừa tạo / vừa reset mật khẩu */}
      {issuedCreds && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              Thông Tin Đăng Nhập Seller Sẵn Sàng Cấp Phát
            </span>
            <button
              onClick={() => setIssuedCreds(null)}
              className="text-emerald-300 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono bg-[#0B111E] p-3 rounded-lg border border-emerald-500/20">
            <div>
              <span className="text-[#929BAA]">Email: </span>
              <span className="text-[#F1F3F6] font-bold">{issuedCreds.email}</span>
            </div>
            <div>
              <span className="text-[#929BAA]">Mật khẩu: </span>
              <span className="text-amber-300 font-bold">{issuedCreds.password}</span>
            </div>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-emerald-200/80">
              Hãy copy và gửi ngay cho Seller (hệ thống không lưu lại mật khẩu gốc sau khi đóng hộp này).
            </span>
            <button
              onClick={copyCredentials}
              className="px-3 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-[#0B111E] font-bold flex items-center gap-1"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Copy Cấp Cho Seller</span>
            </button>
          </div>
        </div>
      )}

      {/* Search */}
      <div className="flex items-center justify-between gap-3">
        <div className="relative max-w-sm flex-1">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#626D7D]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm Seller theo email, tên shop, Roblox..."
            className="w-full pl-8 pr-3 py-2 rounded-lg bg-[#162036] border border-[#263554] text-xs text-[#F1F3F6]"
          />
        </div>
        <button
          onClick={fetchSellers}
          className="px-3 py-2 rounded-lg bg-[#162036] border border-[#263554] text-xs font-mono text-[#CBD5E1] flex items-center gap-1.5"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Làm mới</span>
        </button>
      </div>

      {/* Bảng Seller */}
      <div className="bg-[#162036] border border-[#263554] rounded-lg overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs font-mono text-[#929BAA]">
            Đang tải danh sách Seller...
          </div>
        ) : sellers.length === 0 ? (
          <div className="p-10 text-center space-y-2 text-xs text-[#929BAA]">
            <Store className="w-8 h-8 text-[#626D7D] mx-auto" />
            <p>Chưa có tài khoản Seller nào. Hãy bấm &ldquo;Tạo Tài Khoản Seller&rdquo; để cấp tài khoản đầu tiên!</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0B111E] border-b border-[#263554] text-[10px] font-mono text-[#929BAA] uppercase">
                <tr>
                  <th className="p-3">Tài Khoản Seller</th>
                  <th className="p-3">Sản Phẩm</th>
                  <th className="p-3">Lượt Bán / Doanh Thu</th>
                  <th className="p-3">Số Dư Ví</th>
                  <th className="p-3">Trạng Thái</th>
                  <th className="p-3">Hoạt Động Cuối</th>
                  <th className="p-3 text-right">Quản Lý</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#263554]">
                {sellers.map((s) => (
                  <tr key={s.id} className="hover:bg-[#1E2B48]/40">
                    <td className="p-3">
                      <p className="font-semibold text-[#F1F3F6]">{s.displayName}</p>
                      <p className="text-[11px] font-mono text-[#38BDF8]">{s.email}</p>
                      {s.robloxUsername && (
                        <p className="text-[10px] font-mono text-[#626D7D]">
                          Roblox: {s.robloxUsername}
                        </p>
                      )}
                    </td>
                    <td className="p-3 font-mono">
                      <p className="text-[#F1F3F6]">{s.totalProducts} tổng</p>
                      <p className="text-[10px] text-[#929BAA]">
                        <span className="text-emerald-400">{s.publishedCount} bán</span> ·{" "}
                        <span className="text-amber-400">{s.pendingCount} chờ</span> ·{" "}
                        <span className="text-rose-400">{s.rejectedCount} từ chối</span>
                      </p>
                    </td>
                    <td className="p-3 font-mono">
                      <p className="text-[#F1F3F6] font-semibold">
                        {formatVND(s.grossRevenue)}
                      </p>
                      <p className="text-[10px] text-[#929BAA]">{s.totalSales} lượt bán</p>
                    </td>
                    <td className="p-3 font-mono text-emerald-400 font-semibold">
                      {formatVND(s.walletBalance)}
                    </td>
                    <td className="p-3">
                      {s.isBanned ? (
                        <span className="px-2 py-0.5 rounded bg-rose-500/10 border border-rose-500/20 text-[10px] font-mono text-rose-400">
                          ĐÃ KHÓA
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20 text-[10px] font-mono text-emerald-400">
                          HOẠT ĐỘNG
                        </span>
                      )}
                    </td>
                    <td className="p-3 font-mono text-[10px] text-[#929BAA]">
                      {s.lastLoginAt ? formatDate(s.lastLoginAt) : "Chưa đăng nhập"}
                      {s.lastIp ? ` (${s.lastIp})` : ""}
                    </td>
                    <td className="p-3 text-right">
                      <button
                        onClick={() => {
                          setManageSeller(s);
                          setBanReason(s.banReason || "");
                          setCustomResetPass("");
                        }}
                        className="px-3 py-1.5 rounded bg-[#0B111E] hover:bg-[#1E2B48] border border-[#263554] text-xs font-medium text-[#F1F3F6]"
                      >
                        Quản lý
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Tạo / Nâng Cấp Seller */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-[#0F172A] border border-[#263554] p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#263554] pb-3">
              <h3 className="text-sm font-semibold text-[#F1F3F6] flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-[#38BDF8]" />
                <span>Cấp Tài Khoản Seller Mới</span>
              </h3>
              <button
                onClick={() => setCreateModalOpen(false)}
                className="text-[#929BAA] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex gap-2 text-xs">
              <button
                type="button"
                onClick={() => setCreateMode("NEW")}
                className={`flex-1 py-1.5 rounded font-medium ${
                  createMode === "NEW"
                    ? "bg-[#38BDF8] text-[#0B111E]"
                    : "bg-[#162036] text-[#929BAA]"
                }`}
              >
                Tạo Acc Mới Hoàn Toàn
              </button>
              <button
                type="button"
                onClick={() => setCreateMode("UPGRADE")}
                className={`flex-1 py-1.5 rounded font-medium ${
                  createMode === "UPGRADE"
                    ? "bg-[#38BDF8] text-[#0B111E]"
                    : "bg-[#162036] text-[#929BAA]"
                }`}
              >
                Nâng Cấp User Có Sẵn
              </button>
            </div>

            {createError && (
              <div className="p-2.5 rounded bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{createError}</span>
              </div>
            )}

            <form onSubmit={handleCreateOrPromote} className="space-y-3 text-xs">
              {createMode === "NEW" ? (
                <>
                  <div>
                    <label className="block text-[#929BAA] mb-1">
                      Tên Shop / Seller *
                    </label>
                    <input
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="VD: HuyDev Studio"
                      className="w-full px-3 py-2 rounded bg-[#162036] border border-[#263554] text-[#F1F3F6]"
                    />
                  </div>
                  <div>
                    <label className="block text-[#929BAA] mb-1">
                      Email Đăng Nhập Seller *
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="seller.huy@tkshop.vn"
                      className="w-full px-3 py-2 rounded bg-[#162036] border border-[#263554] text-[#F1F3F6]"
                    />
                  </div>
                  <div>
                    <label className="block text-[#929BAA] mb-1">
                      Roblox Username (Tùy chọn)
                    </label>
                    <input
                      type="text"
                      value={robloxUsername}
                      onChange={(e) => setRobloxUsername(e.target.value)}
                      placeholder="Username Roblox..."
                      className="w-full px-3 py-2 rounded bg-[#162036] border border-[#263554] text-[#F1F3F6]"
                    />
                  </div>
                  <div>
                    <label className="block text-[#929BAA] mb-1">
                      Mật Khẩu (Để trống = Hệ thống tự tạo ngẫu nhiên mạnh)
                    </label>
                    <input
                      type="text"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Tối thiểu 8 ký tự hoặc bỏ trống"
                      className="w-full px-3 py-2 rounded bg-[#162036] border border-[#263554] text-[#F1F3F6] font-mono"
                    />
                  </div>
                </>
              ) : (
                <div>
                  <label className="block text-[#929BAA] mb-1">
                    Chọn tài khoản User để nâng lên Seller
                  </label>
                  <select
                    value={upgradeUserId}
                    onChange={(e) => setUpgradeUserId(e.target.value)}
                    className="w-full px-3 py-2 rounded bg-[#162036] border border-[#263554] text-[#F1F3F6]"
                  >
                    {candidates.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.displayName} ({u.email})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-[#263554]">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="px-4 py-2 rounded bg-[#162036] text-[#CBD5E1]"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-5 py-2 rounded bg-[#38BDF8] hover:bg-[#0EA5E9] text-[#0B111E] font-bold"
                >
                  {creating ? "Đang tạo..." : "Xác Nhận Cấp Seller"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Quản Lý Tài Khoản Seller Bất Kỳ Lúc Nào */}
      {manageSeller && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-[#0F172A] border border-[#263554] p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-[#263554] pb-3">
              <div>
                <h3 className="text-sm font-semibold text-[#F1F3F6]">
                  Quản Lý Seller: {manageSeller.displayName}
                </h3>
                <p className="text-[11px] font-mono text-[#38BDF8]">{manageSeller.email}</p>
              </div>
              <button
                onClick={() => setManageSeller(null)}
                className="text-[#929BAA] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Cấp lại mật khẩu mới */}
            <div className="p-3 rounded-lg bg-[#162036] border border-[#263554] space-y-2">
              <p className="font-semibold text-[#F1F3F6] flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-[#38BDF8]" />
                <span>Cấp Lại Mật Khẩu Mới & Thu Hồi Phiên Cũ</span>
              </p>
              <input
                type="text"
                value={customResetPass}
                onChange={(e) => setCustomResetPass(e.target.value)}
                placeholder="Nhập mật khẩu mới hoặc để trống để tự sinh"
                className="w-full px-3 py-1.5 rounded bg-[#0B111E] border border-[#263554] text-[#F1F3F6] font-mono"
              />
              <button
                disabled={actionLoading}
                onClick={() =>
                  handleSellerAction("RESET_PASSWORD", {
                    newPassword: customResetPass.trim() || undefined,
                  })
                }
                className="w-full py-1.5 rounded bg-[#38BDF8] hover:bg-[#0EA5E9] text-[#0B111E] font-bold"
              >
                Đặt Lại Mật Khẩu Seller
              </button>
            </div>

            {/* Khóa / Mở khóa Seller */}
            <div className="p-3 rounded-lg bg-[#162036] border border-[#263554] space-y-2">
              <p className="font-semibold text-[#F1F3F6] flex items-center gap-1.5">
                <Ban className="w-3.5 h-3.5 text-rose-400" />
                <span>Khóa / Mở Khóa Quyền Hoạt Động</span>
              </p>
              {!manageSeller.isBanned && (
                <input
                  type="text"
                  value={banReason}
                  onChange={(e) => setBanReason(e.target.value)}
                  placeholder="Lý do khóa Seller (nếu khóa)..."
                  className="w-full px-3 py-1.5 rounded bg-[#0B111E] border border-[#263554] text-[#F1F3F6]"
                />
              )}
              <label className="flex items-center gap-2 text-[#CBD5E1] cursor-pointer">
                <input
                  type="checkbox"
                  checked={hideProductsOnAction}
                  onChange={(e) => setHideProductsOnAction(e.target.checked)}
                />
                <span>Ẩn luôn toàn bộ sản phẩm của Seller này khi khóa/thu hồi</span>
              </label>
              <div className="flex gap-2">
                <button
                  disabled={actionLoading}
                  onClick={() =>
                    handleSellerAction("TOGGLE_BAN", {
                      isBanned: !manageSeller.isBanned,
                      banReason,
                    })
                  }
                  className={`flex-1 py-1.5 rounded font-bold ${
                    manageSeller.isBanned
                      ? "bg-emerald-500 text-[#0B111E]"
                      : "bg-rose-500 text-white"
                  }`}
                >
                  {manageSeller.isBanned ? "Mở Khóa Seller" : "Khóa Tài Khoản Seller"}
                </button>
                <button
                  disabled={actionLoading}
                  onClick={() => {
                    if (
                      confirm(
                        `Thu hồi quyền Seller của ${manageSeller.email} về USER thường?`
                      )
                    ) {
                      handleSellerAction("REVOKE_SELLER_ROLE");
                    }
                  }}
                  className="px-3 py-1.5 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/30 flex items-center gap-1"
                >
                  <ShieldOff className="w-3.5 h-3.5" />
                  <span>Thu Hồi Seller</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
