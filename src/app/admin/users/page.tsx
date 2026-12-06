"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Search,
  Shield,
  Wallet,
  X,
  Eye,
  KeyRound,
  Activity,
  Trash2,
  FlaskConical,
  Copy,
  Check,
} from "lucide-react";
import { formatVND, formatDate } from "@/lib/utils";
import AdminUserInspectModal, {
  type InspectTab,
} from "@/components/admin/AdminUserInspectModal";
import { emitRealtimeEvent, useRealtimeSync } from "@/hooks/useRealtimeSync";
import { RealtimeLiveBadge } from "@/components/common/RealtimeLiveBadge";

export default function AdminUsersPage() {
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [selectedUser, setSelectedUser] = useState<any | null>(null);

  // Inspect modal state
  const [inspectUserId, setInspectUserId] = useState<string | null>(null);
  const [inspectTab, setInspectTab] = useState<InspectTab>("overview");

  // Edit role / ban modal
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [targetRole, setTargetRole] = useState("USER");
  const [targetBanned, setTargetBanned] = useState(false);
  const [banReason, setBanReason] = useState("");
  const [saving, setSaving] = useState(false);

  // Create Demo Tester modal
  const [demoModalOpen, setDemoModalOpen] = useState(false);
  const [demoEmail, setDemoEmail] = useState("");
  const [demoPassword, setDemoPassword] = useState("");
  const [demoName, setDemoName] = useState("Demo Tester TKSHOP");
  const [demoBalance, setDemoBalance] = useState(5000000);
  const [demoTickets, setDemoTickets] = useState(10);
  const [creatingDemo, setCreatingDemo] = useState(false);
  const [createdDemoCreds, setCreatedDemoCreds] = useState<{
    email: string;
    password: string;
    displayName: string;
  } | null>(null);
  const [copiedDemo, setCopiedDemo] = useState(false);

  const fetchUsers = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("q", search.trim());
      if (roleFilter) params.set("role", roleFilter);
      params.set("t", String(Date.now()));
      const res = await fetch(`/api/admin/users?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.status === 423) {
        window.dispatchEvent(new Event("adminVaultLocked"));
        return;
      }
      const data = await res.json();
      setUsers(data.users || []);
    } catch (e) {
      console.error(e);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [search, roleFilter]);

  useEffect(() => {
    fetchUsers(false);
  }, [fetchUsers]);

  useRealtimeSync(() => fetchUsers(true), {
    intervalMs: 8000,
    topics: ["users", "wallet", "orders"],
  });

  const handleOpenInspect = (u: any, tab: InspectTab = "overview") => {
    setInspectUserId(u.id);
    setInspectTab(tab);
  };

  const handleOpenEdit = (u: any) => {
    setSelectedUser(u);
    setTargetRole(u.role);
    setTargetBanned(u.isBanned);
    setBanReason(u.banReason || "");
    setEditModalOpen(true);
  };

  const handleDeleteUser = async (u: any) => {
    if (
      !confirm(
        `Bạn có chắc chắn muốn XÓA VĨNH VIỄN tài khoản "${u.email}"?\nMọi đơn hàng, ví, ticket và dữ liệu liên quan sẽ bị xóa và không thể khôi phục!`
      )
    ) {
      return;
    }
    try {
      const res = await fetch(`/api/admin/users/${u.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data?.error || "Không thể xóa tài khoản");
        return;
      }
      if (inspectUserId === u.id) setInspectUserId(null);
      await fetchUsers(true);
      emitRealtimeEvent("users");
      alert(data?.message || "Đã xóa tài khoản thành công!");
    } catch {
      alert("Lỗi kết nối khi xóa tài khoản");
    }
  };

  const openCreateDemoModal = () => {
    const rand = Math.floor(1000 + Math.random() * 9000);
    setDemoEmail(`demo.tester${rand}@tkshop.vn`);
    setDemoPassword(`Demo@${rand}`);
    setDemoName(`Demo Tester #${rand}`);
    setDemoBalance(5000000);
    setDemoTickets(10);
    setCreatedDemoCreds(null);
    setCopiedDemo(false);
    setDemoModalOpen(true);
  };

  const handleCreateDemoTester = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingDemo(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: demoEmail,
          password: demoPassword,
          displayName: demoName,
          initialBalance: Number(demoBalance) || 0,
          initialTickets: Number(demoTickets) || 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Tạo tài khoản Demo Tester thất bại");

      setCreatedDemoCreds({
        email: demoEmail.trim().toLowerCase(),
        password: demoPassword,
        displayName: demoName,
      });
      await fetchUsers(true);
      emitRealtimeEvent("users");
    } catch (err: any) {
      alert("Lỗi: " + err.message);
    } finally {
      setCreatingDemo(false);
    }
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    setSaving(true);

    try {
      const res = await fetch("/api/admin/users", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: selectedUser.id,
          role: targetRole,
          isBanned: targetBanned,
          banReason: targetBanned ? banReason : null,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setEditModalOpen(false);
      fetchUsers();
      alert("Cập nhật quyền và trạng thái thành công!");
    } catch (err: any) {
      alert("Lỗi: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold text-white">
              Quản Lý Người Dùng &amp; Phân Quyền (RBAC)
            </h1>
            <RealtimeLiveBadge label="Live · 8s" onRefresh={() => fetchUsers(true)} />
          </div>
          <p className="text-xs text-dark-muted mt-1">
            Inspect chi tiết tài khoản, mật khẩu, OAuth, cộng hoặc set số dư ví trực tiếp, lịch sử giao dịch và hoạt động.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={openCreateDemoModal}
            className="px-3.5 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs rounded-xl inline-flex items-center gap-1.5 shadow-lg cursor-pointer"
          >
            <FlaskConical className="w-3.5 h-3.5" />
            <span>Tạo Demo Tester</span>
          </button>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="px-3 py-2 bg-dark-card border border-dark-border rounded-xl text-xs text-white focus:outline-none focus:border-brand-primary"
          >
            <option value="">Tất cả vai trò</option>
            <option value="DEMO_TESTER">DEMO_TESTER (Tài khoản Test)</option>
            <option value="USER">USER</option>
            <option value="SELLER">SELLER</option>
            <option value="ADMIN">ADMIN</option>
            <option value="SUPER_ADMIN">SUPER_ADMIN</option>
          </select>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-dark-muted" />
            <input
              type="text"
              placeholder="Tìm ID, email, tên, roblox..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-8 pr-3 py-2 bg-dark-card border border-dark-border rounded-xl text-xs text-white placeholder-dark-muted focus:outline-none focus:border-brand-primary"
            />
          </div>
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-dark-card border border-dark-border rounded-2xl overflow-hidden shadow-card">
        {loading ? (
          <div className="p-8 text-center text-xs text-dark-muted">
            Đang tải danh sách người dùng...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-dark-bg text-dark-muted uppercase font-semibold border-b border-dark-border">
                <tr>
                  <th className="px-4 py-3">Người dùng</th>
                  <th className="px-4 py-3">Đăng nhập / Bảo mật</th>
                  <th className="px-4 py-3">Vai trò</th>
                  <th className="px-4 py-3">Ví &amp; Vé quay</th>
                  <th className="px-4 py-3">GD &amp; Hoạt động</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-dark-border/50">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-dark-cardHover/50 transition-colors">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-brand-primary/20 text-brand-light flex items-center justify-center font-bold text-xs shrink-0">
                          {u.displayName.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-bold text-white">{u.displayName}</p>
                          <span className="text-[10px] text-dark-muted block">{u.email}</span>
                          {u.lastIp && (
                            <span className="text-[10px] font-mono text-slate-500 block">
                              IP: {u.lastIp}
                              {u.lastSeenAt ? ` · ${formatDate(u.lastSeenAt)}` : ""}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex flex-wrap items-center gap-1">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                            u.hasPassword
                              ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/20"
                              : "bg-slate-800 text-slate-400 border-slate-700"
                          }`}
                        >
                          <KeyRound className="w-2.5 h-2.5 inline mr-1" />
                          {u.hasPassword ? "Có Pass" : "Không Pass"}
                        </span>
                        {Array.isArray(u.oauthProviders) &&
                          u.oauthProviders.map((p: string) => (
                            <span
                              key={p}
                              className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase bg-sky-500/10 text-sky-300 border border-sky-500/20"
                            >
                              {p}
                            </span>
                          ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          u.role === "SUPER_ADMIN"
                            ? "bg-red-500/10 text-red-400 border border-red-500/20"
                            : u.role === "ADMIN"
                              ? "bg-purple-500/10 text-purple-400 border border-purple-500/20"
                              : u.role === "SELLER"
                                ? "bg-cyan-500/10 text-cyan-300 border border-cyan-500/20"
                                : u.role === "DEMO_TESTER"
                                  ? "bg-amber-500/15 text-amber-300 border border-amber-400/35"
                                  : "bg-brand-primary/10 text-brand-light border border-brand-primary/20"
                        }`}
                      >
                        {u.role === "DEMO_TESTER" ? "🧪 DEMO_TESTER" : u.role}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="font-mono font-bold text-white">
                        {formatVND(u.walletBalance)}
                      </div>
                      <div className="text-[10px] font-mono text-amber-300">
                        {u.spinTickets || 0} vé quay
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-[11px] text-dark-muted">
                      <div>
                        {u.totalOrders || 0} đơn · {(u.totalDeposits || 0) + (u.totalCardDeposits || 0)} nạp
                      </div>
                      <div className="text-[10px] text-slate-400 flex items-center gap-1">
                        <Activity className="w-3 h-3 text-sky-400" />
                        <span>
                          {u.totalGachaPlays || 0} gacha · {u.totalDownloads || 0} tải · {u.totalSecurityLogs || 0} log
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {u.isBanned ? (
                        <span className="text-[10px] font-bold text-red-400 bg-red-500/10 px-2 py-0.5 rounded border border-red-500/20">
                          Bị khóa
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold text-green-400 bg-green-500/10 px-2 py-0.5 rounded border border-green-500/20">
                          Hoạt động
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenInspect(u, "overview")}
                          className="px-2.5 py-1.5 bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border border-sky-500/30 rounded-lg text-[11px] font-bold transition-colors inline-flex items-center gap-1 cursor-pointer"
                          title="Inspect tài khoản, mật khẩu, lịch sử & hoạt động"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Inspect</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenInspect(u, "wallet")}
                          className="px-2.5 py-1.5 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 rounded-lg text-[11px] font-bold transition-colors inline-flex items-center gap-1 cursor-pointer"
                          title="Cộng tiền hoặc set số dư trực tiếp"
                        >
                          <Wallet className="w-3.5 h-3.5" />
                          <span>Cộng/Set Ví</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(u)}
                          className="px-2.5 py-1.5 bg-dark-bg hover:bg-dark-border text-dark-text border border-dark-border rounded-lg text-[11px] font-semibold transition-colors inline-flex items-center gap-1 cursor-pointer"
                          title="Đổi Role & Khóa tài khoản"
                        >
                          <Shield className="w-3.5 h-3.5 text-purple-400" />
                          <span>Quyền</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteUser(u)}
                          className="p-1.5 bg-dark-bg hover:bg-red-500/20 text-red-400 border border-dark-border rounded-lg text-[11px] font-semibold transition-colors inline-flex items-center cursor-pointer"
                          title="Xóa vĩnh viễn tài khoản"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Inspect Modal Toàn Diện */}
      <AdminUserInspectModal
        userId={inspectUserId}
        initialTab={inspectTab}
        onClose={() => setInspectUserId(null)}
        onUpdated={fetchUsers}
        onOpenRoleModal={(u) => handleOpenEdit(u)}
      />

      {/* Edit Role / Ban Modal */}
      {editModalOpen && selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative w-full max-w-md bg-dark-card border border-dark-border rounded-2xl p-6 shadow-card space-y-5">
            <div className="flex items-center justify-between border-b border-dark-border pb-3">
              <h3 className="text-base font-bold text-white">Quản Lý Quyền & Trạng Thái</h3>
              <button onClick={() => setEditModalOpen(false)} className="text-dark-muted hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="text-xs space-y-1">
              <p className="text-white font-bold">{selectedUser.displayName}</p>
              <p className="text-dark-muted">{selectedUser.email}</p>
            </div>

            <form onSubmit={handleSaveUser} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-dark-text mb-1">VAI TRÒ (ROLE)</label>
                <select
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-xl text-white"
                >
                  <option value="USER">USER (Khách hàng / Developer)</option>
                  <option value="DEMO_TESTER">DEMO_TESTER (Tài khoản Test — Cấm tải file thật)</option>
                  <option value="SELLER">SELLER (Người bán — đăng bán chờ Admin duyệt)</option>
                  <option value="ADMIN">ADMIN (Quản trị viên sản phẩm & đơn hàng)</option>
                  <option value="SUPER_ADMIN">SUPER_ADMIN (Toàn quyền)</option>
                </select>
              </div>

              <div className="pt-2 border-t border-dark-border space-y-3">
                <label className="flex items-center gap-2 cursor-pointer font-bold text-white">
                  <input
                    type="checkbox"
                    checked={targetBanned}
                    onChange={(e) => setTargetBanned(e.target.checked)}
                    className="rounded bg-dark-bg border-dark-border"
                  />
                  <span>Khóa tài khoản này (Ban User)</span>
                </label>

                {targetBanned && (
                  <div>
                    <label className="block font-semibold text-dark-text mb-1">LÝ DO KHÓA TÀI KHOẢN</label>
                    <input
                      type="text"
                      placeholder="Lý do vi phạm điều khoản..."
                      value={banReason}
                      onChange={(e) => setBanReason(e.target.value)}
                      className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-xl text-white"
                    />
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-dark-border">
                <button
                  type="button"
                  onClick={() => setEditModalOpen(false)}
                  className="px-4 py-2 bg-dark-bg hover:bg-dark-border text-white rounded-lg"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-brand-primary hover:bg-brand-hover text-white font-bold rounded-lg shadow-glow"
                >
                  {saving ? "Đang lưu..." : "Lưu Thay Đổi"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Demo Tester Modal */}
      {demoModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative w-full max-w-md bg-dark-card border border-amber-500/40 rounded-2xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-dark-border pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <FlaskConical className="w-4 h-4 text-amber-400" />
                <span>Tạo Tài Khoản Demo Tester</span>
              </h3>
              <button
                type="button"
                onClick={() => setDemoModalOpen(false)}
                className="text-dark-muted hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-400/30 text-[11px] text-amber-200 leading-relaxed">
              Tài khoản <strong>DEMO_TESTER</strong> được phép test mua hàng, Combo giỏ, Giftcode, Vòng Quay &amp; Mở Pack thoải mái, nhưng <strong>không tính doanh thu Seller / BXH</strong> và <strong>bị chặn tải file thật</strong>.
            </div>

            {createdDemoCreds ? (
              <div className="space-y-3 text-xs">
                <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-1.5 font-mono">
                  <p className="text-emerald-400 font-bold">✓ Tạo tài khoản thành công!</p>
                  <p className="text-white">Tên: {createdDemoCreds.displayName}</p>
                  <p className="text-sky-300">Email: {createdDemoCreds.email}</p>
                  <p className="text-amber-300">Pass: {createdDemoCreds.password}</p>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const text = `TKSHOP Demo Tester\nEmail: ${createdDemoCreds.email}\nMật khẩu: ${createdDemoCreds.password}\nLink: ${window.location.origin}/login`;
                      navigator.clipboard.writeText(text);
                      setCopiedDemo(true);
                      setTimeout(() => setCopiedDemo(false), 1800);
                    }}
                    className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-black inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedDemo ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedDemo ? "Đã chép thông tin!" : "Copy Tài Khoản"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDemoModalOpen(false)}
                    className="px-4 py-2 rounded-lg bg-dark-bg border border-dark-border text-white cursor-pointer"
                  >
                    Đóng
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleCreateDemoTester} className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-dark-text mb-1">TÊN HIỂN THỊ</label>
                  <input
                    required
                    type="text"
                    value={demoName}
                    onChange={(e) => setDemoName(e.target.value)}
                    className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-xl text-white"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-dark-text mb-1">EMAIL ĐĂNG NHẬP</label>
                    <input
                      required
                      type="email"
                      value={demoEmail}
                      onChange={(e) => setDemoEmail(e.target.value)}
                      className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-xl text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-dark-text mb-1">MẬT KHẨU</label>
                    <input
                      required
                      minLength={6}
                      type="text"
                      value={demoPassword}
                      onChange={(e) => setDemoPassword(e.target.value)}
                      className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-xl text-white font-mono"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-dark-text mb-1">SỐ DƯ TEST (VNĐ)</label>
                    <input
                      type="number"
                      min={0}
                      step={50000}
                      value={demoBalance}
                      onChange={(e) => setDemoBalance(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-xl text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-dark-text mb-1">VÉ QUAY TEST</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={demoTickets}
                      onChange={(e) => setDemoTickets(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-xl text-white font-mono"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2 border-t border-dark-border">
                  <button
                    type="button"
                    onClick={() => setDemoModalOpen(false)}
                    className="px-4 py-2 bg-dark-bg hover:bg-dark-border text-white rounded-lg cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={creatingDemo}
                    className="px-5 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black rounded-lg cursor-pointer disabled:opacity-60"
                  >
                    {creatingDemo ? "Đang tạo..." : "Tạo Demo Tester"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

    </div>
  );
}
