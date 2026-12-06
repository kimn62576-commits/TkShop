"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Download,
  BookOpen,
  Layers,
  Search,
  KeyRound,
  Copy,
  Check,
  ShieldCheck,
  ShieldAlert,
  X,
  Plus,
  Trash2,
  Code2,
  Video,
} from "lucide-react";
import { formatDate } from "@/lib/utils";
import { useRealtimeSync } from "@/hooks/useRealtimeSync";
import InstallVideoPlayer from "@/components/marketplace/InstallVideoPlayer";
import { DEMO_DOWNLOAD_BLOCKED_MSG, isDemoTesterRole } from "@/lib/demo-tester";

export default function MyLibraryPage() {
  const [purchasedProducts, setPurchasedProducts] = useState<any[]>([]);
  const [isDemoTester, setIsDemoTester] = useState(false);
  const [licensesMap, setLicensesMap] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [activeGuideProduct, setActiveGuideProduct] = useState<any | null>(null);
  const [activeLicenseModal, setActiveLicenseModal] = useState<any | null>(null);
  const [placeInput, setPlaceInput] = useState("");
  const [placesDraft, setPlacesDraft] = useState<string[]>([]);
  const [savingLicense, setSavingLicense] = useState(false);
  const [copiedKeyId, setCopiedKeyId] = useState<string | null>(null);
  const [copiedLua, setCopiedLua] = useState(false);
  const [licenseFeedback, setLicenseFeedback] = useState<string | null>(null);

  const fetchLibrary = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [profRes, licRes] = await Promise.all([
        fetch(`/api/user/profile?t=${Date.now()}`, { cache: "no-store" }),
        fetch(`/api/licenses?t=${Date.now()}`, { cache: "no-store" }),
      ]);
      const data = await profRes.json();
      setIsDemoTester(isDemoTesterRole(data.user?.role));
      if (data.user?.orders) {
        const items = data.user.orders
          .filter((o: any) => o.status === "COMPLETED")
          .flatMap((o: any) =>
            (o.items || [])
              .filter((i: any) => Boolean(i.product))
              .map((i: any) => ({
                ...i.product,
                orderNumber: o.orderNumber,
                purchasedAt: o.createdAt,
              }))
          );
        const unique = Array.from(new Map(items.map((item: any) => [item.id, item])).values());
        setPurchasedProducts(unique);
      }

      if (licRes.ok) {
        const licData = await licRes.json();
        const map: Record<string, any> = {};
        for (const lic of licData.licenses || []) {
          if (!map[lic.productId]) {
            map[lic.productId] = lic;
          }
        }
        setLicensesMap(map);
      }
    } catch (e) {
      console.error(e);
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLibrary(false);
  }, [fetchLibrary]);

  useRealtimeSync(() => fetchLibrary(true), {
    intervalMs: 8000,
    topics: ["orders", "gacha"],
  });

  const handleCopyKey = (key: string, id: string) => {
    navigator.clipboard.writeText(key);
    setCopiedKeyId(id);
    setTimeout(() => setCopiedKeyId(null), 1800);
  };

  const openLicenseManager = (lic: any) => {
    setActiveLicenseModal(lic);
    setPlacesDraft(lic.allowedPlacesList || []);
    setPlaceInput("");
    setLicenseFeedback(null);
  };

  const handleAddPlace = () => {
    const clean = placeInput.replace(/[^0-9]/g, "");
    if (!clean || !activeLicenseModal) return;
    if (placesDraft.includes(clean)) {
      setPlaceInput("");
      return;
    }
    if (placesDraft.length >= activeLicenseModal.maxPlaces) {
      setLicenseFeedback(
        `Gói ${activeLicenseModal.licenseType} tối đa ${activeLicenseModal.maxPlaces} Roblox PlaceId.`
      );
      return;
    }
    setPlacesDraft([...placesDraft, clean]);
    setPlaceInput("");
    setLicenseFeedback(null);
  };

  const handleSavePlaces = async () => {
    if (!activeLicenseModal) return;
    setSavingLicense(true);
    setLicenseFeedback(null);
    try {
      const res = await fetch("/api/licenses", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          licenseId: activeLicenseModal.id,
          allowedPlaces: placesDraft,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setLicenseFeedback(json.error || "Không thể lưu PlaceId");
      } else {
        setLicenseFeedback("Đã lưu danh sách PlaceId được cấp phép!");
        await fetchLibrary();
      }
    } finally {
      setSavingLicense(false);
    }
  };

  const filtered = purchasedProducts.filter((p) =>
    p.title.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Tiêu đề trang */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <img src="/gifs/shield-lock.gif" alt="Protected" className="w-10 h-10 object-contain" />
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold text-[#F1F3F6] tracking-tight">
              Thư Viện & Bản Quyền License DRM
            </h1>
            <p className="text-xs text-[#929BAA] mt-0.5">
              Tải source đính kèm Watermark số & quản lý Roblox PlaceId whitelist chống leak.
            </p>
          </div>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#626D7D]" />
          <input
            type="text"
            placeholder="Tìm kiếm trong thư viện..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 bg-[#162036] border border-[#263554] rounded text-xs text-[#F1F3F6] placeholder-[#626D7D] focus:outline-none focus:border-[#38BDF8]"
          />
        </div>
      </div>

      {/* Banner Chế Độ Demo Tester */}
      {isDemoTester && (
        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-400/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-start gap-2.5 text-amber-200">
            <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-amber-300">
                🧪 Tài Khoản Demo Tester — Chặn Tải File Thật
              </p>
              <p className="text-[11px] text-amber-100/80 mt-0.5">
                Bạn vẫn có thể test mua hàng, mở Pack, quay thưởng, quản lý License Key / PlaceId và xem Video hướng dẫn. Tính năng tải source về máy được tắt để bảo vệ bản quyền tài nguyên.
              </p>
            </div>
          </div>
          <Link
            href="/dashboard/wallet"
            className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[11px] shrink-0 text-center"
          >
            Nạp Tiền Test Sandbox
          </Link>
        </div>
      )}

      {/* Lưới các tài nguyên đã sở hữu */}
      {loading ? (
        <div className="text-xs font-mono text-[#929BAA]">Đang tải thư viện & License Key...</div>
      ) : filtered.length === 0 ? (
        <div className="bg-[#162036] border border-[#263554] rounded-lg p-12 text-center space-y-3">
          <div className="w-12 h-12 mx-auto rounded-full bg-[#0B111E] border border-[#263554] flex items-center justify-center text-[#929BAA]">
            <Layers className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-semibold text-[#F1F3F6]">Chưa có sản phẩm nào trong thư viện</h3>
          <p className="text-xs text-[#929BAA] max-w-sm mx-auto">
            Khám phá các framework ACS, bản đồ Cyberpunk và bộ giao diện UI trong cửa hàng để bắt đầu dự án game của bạn!
          </p>
          <Link
            href="/marketplace"
            className="inline-block px-4 py-2 bg-[#38BDF8] hover:bg-[#0EA5E9] text-[#0B111E] text-xs font-semibold rounded transition-colors"
          >
            Đến Cửa Hàng Tài Nguyên
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((item) => {
            const latestFile = item.files?.[0];
            const lic = licensesMap[item.id];
            const isRevoked = lic && lic.status !== "ACTIVE";

            return (
              <div
                key={item.id}
                className="bg-[#162036] border border-[#263554] rounded-xl p-5 flex flex-col justify-between space-y-4 hover:border-[#38BDF8]/50 transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={
                        item.images?.[0]?.imageUrl ||
                        "https://images.unsplash.com/photo-1542751371-adc38448a05e?w=100"
                      }
                      alt={item.title}
                      className="w-12 h-12 rounded object-cover border border-[#263554] flex-shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <span className="text-[10px] font-mono text-[#38BDF8] block">
                        {item.category?.name || "Tài Nguyên Studio"}
                      </span>
                      <h3 className="text-xs font-semibold text-[#F1F3F6] truncate" title={item.title}>
                        {item.title}
                      </h3>
                      <span className="text-[10px] text-[#626D7D] font-mono block mt-0.5">
                        Ngày mua: {formatDate(item.purchasedAt)}
                      </span>
                    </div>
                  </div>

                  {/* Metadata Tags */}
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono text-[#929BAA]">
                    <span className="px-1.5 py-0.5 rounded bg-[#0B111E] border border-[#263554]">
                      {item.fileFormat || ".rbxm"}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-[#0B111E] border border-[#263554]">
                      v{latestFile?.version || "1.0.0"}
                    </span>
                    {lic && (
                      <span
                        className={`px-1.5 py-0.5 rounded border font-bold ${
                          isRevoked
                            ? "bg-rose-500/10 border-rose-500/30 text-rose-400"
                            : lic.licenseType === "EXTENDED"
                              ? "bg-amber-500/10 border-amber-500/30 text-amber-400"
                              : "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                        }`}
                      >
                        {isRevoked ? lic.status : `${lic.licenseType} (${lic.maxPlaces} Place)`}
                      </span>
                    )}
                  </div>

                  {/* License Key & Watermark Box */}
                  {lic && (
                    <div className="p-2.5 rounded-lg bg-[#0B111E] border border-[#263554] space-y-1.5 text-[10px] font-mono">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-emerald-400 flex items-center gap-1 font-bold">
                          <KeyRound className="w-3 h-3" />
                          LICENSE KEY
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyKey(lic.licenseKey, lic.id)}
                          className="text-[#38BDF8] hover:underline flex items-center gap-1"
                        >
                          {copiedKeyId === lic.id ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-400" />
                              <span>Đã chép</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                      <div className="text-white font-bold break-all">{lic.licenseKey}</div>
                      <div className="flex justify-between text-[#626D7D]">
                        <span>WM: {lic.watermarkCode}</span>
                        <span>
                          Places: {lic.allowedPlacesList?.length || 0}/{lic.maxPlaces}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Các nút hành động */}
                <div className="pt-3 border-t border-[#263554] flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveGuideProduct(item)}
                    className="flex items-center gap-1 px-2.5 py-1.5 bg-[#0B111E] hover:bg-[#1E2B48] text-[#F1F3F6] text-[11px] font-medium rounded transition-colors border border-[#263554]"
                  >
                    {item.installVideoUrl ? (
                      <Video className="w-3.5 h-3.5 text-indigo-400" />
                    ) : (
                      <BookOpen className="w-3.5 h-3.5 text-[#38BDF8]" />
                    )}
                    <span>{item.installVideoUrl ? "Video & Hướng Dẫn" : "Hướng Dẫn"}</span>
                  </button>

                  {lic && (
                    <button
                      type="button"
                      onClick={() => openLicenseManager(lic)}
                      className="flex items-center gap-1 px-2.5 py-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 text-[11px] font-semibold rounded transition-colors border border-emerald-500/30"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Quản Lý DRM</span>
                    </button>
                  )}

                  {isRevoked ? (
                    <span className="px-3 py-1.5 bg-rose-500/15 border border-rose-500/30 text-rose-400 text-[11px] font-mono rounded flex items-center gap-1">
                      <ShieldAlert className="w-3.5 h-3.5" />
                      <span>Đã Khóa Tải</span>
                    </span>
                  ) : isDemoTester ? (
                    <button
                      type="button"
                      onClick={() => alert(DEMO_DOWNLOAD_BLOCKED_MSG)}
                      title={DEMO_DOWNLOAD_BLOCKED_MSG}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-500/15 border border-amber-400/35 text-amber-300 text-[11px] font-bold rounded cursor-not-allowed"
                    >
                      <ShieldAlert className="w-3.5 h-3.5" />
                      <span>Demo: Không Tải</span>
                    </button>
                  ) : (
                    <a
                      href={`/api/download/${item.id}`}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-[#38BDF8] hover:bg-[#0EA5E9] text-[#0B111E] text-[11px] font-bold rounded transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Tải File</span>
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Quản Lý License Key & PlaceId Whitelist */}
      {activeLicenseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="relative w-full max-w-xl bg-[#162036] border border-[#263554] rounded-xl p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#263554] pb-3">
              <div className="flex items-center gap-2">
                <img src="/gifs/shield-lock.gif" alt="DRM" className="w-6 h-6 object-contain" />
                <h3 className="text-sm font-bold text-white">
                  Quản Lý Bản Quyền & Roblox PlaceId Whitelist
                </h3>
              </div>
              <button
                onClick={() => setActiveLicenseModal(null)}
                className="text-[#929BAA] hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 rounded-lg bg-[#0B111E] border border-[#263554] space-y-1 text-xs font-mono">
              <div className="flex justify-between">
                <span className="text-[#929BAA]">License Key:</span>
                <span className="text-[#38BDF8] font-bold">{activeLicenseModal.licenseKey}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#929BAA]">Watermark ID:</span>
                <span className="text-emerald-400">{activeLicenseModal.watermarkCode}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#929BAA]">Lượt Verify từ Roblox:</span>
                <span className="text-white">{activeLicenseModal.verifyCount || 0} lượt</span>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-white block">
                Danh sách Roblox PlaceId được phép chạy script ({placesDraft.length}/{activeLicenseModal.maxPlaces}):
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Nhập PlaceId (VD: 1234567890)"
                  value={placeInput}
                  onChange={(e) => setPlaceInput(e.target.value)}
                  className="flex-1 px-3 py-2 bg-[#0B111E] border border-[#263554] rounded-lg text-xs font-mono text-white"
                />
                <button
                  type="button"
                  onClick={handleAddPlace}
                  className="px-3 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-[#0B111E] text-xs font-bold flex items-center gap-1"
                >
                  <Plus className="w-4 h-4" />
                  <span>Thêm</span>
                </button>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                {placesDraft.length === 0 ? (
                  <span className="text-[11px] text-[#929BAA]">
                    Chưa gắn PlaceId — Game đầu tiên chạy script sẽ tự động được gắn vào whitelist.
                  </span>
                ) : (
                  placesDraft.map((pid) => (
                    <span
                      key={pid}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0B111E] border border-emerald-500/30 text-xs font-mono text-emerald-400"
                    >
                      <span>{pid}</span>
                      <button
                        type="button"
                        onClick={() => setPlacesDraft(placesDraft.filter((p) => p !== pid))}
                        className="text-rose-400 hover:text-rose-300"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </span>
                  ))
                )}
              </div>

              {licenseFeedback && (
                <p className="text-xs text-amber-400 font-medium">{licenseFeedback}</p>
              )}

              <button
                type="button"
                disabled={savingLicense}
                onClick={handleSavePlaces}
                className="w-full py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#0B111E] text-xs font-bold"
              >
                {savingLicense ? "Đang lưu..." : "Lưu Danh Sách PlaceId"}
              </button>
            </div>

            {/* Luau Script Snippet */}
            <div className="space-y-2 pt-2 border-t border-[#263554]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                  <Code2 className="w-4 h-4 text-[#38BDF8]" />
                  Script Xác Thực Luau (Chạy Trong Roblox Studio)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(activeLicenseModal.luaSnippet || "");
                    setCopiedLua(true);
                    setTimeout(() => setCopiedLua(false), 2000);
                  }}
                  className="px-2.5 py-1 rounded bg-[#0B111E] border border-[#263554] text-[11px] font-mono text-[#38BDF8] flex items-center gap-1"
                >
                  {copiedLua ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedLua ? "Đã sao chép" : "Copy Script"}</span>
                </button>
              </div>
              <pre className="p-3 rounded-lg bg-[#070B14] border border-[#263554] text-[11px] font-mono text-sky-200 overflow-x-auto max-h-56">
                <code>{activeLicenseModal.luaSnippet}</code>
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* Modal Hướng Dẫn Cài Đặt */}
      {activeGuideProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="relative w-full max-w-2xl bg-[#162036] border border-[#263554] rounded-xl p-6 shadow-dropdown space-y-4 max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#263554] pb-3">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#38BDF8]" />
                <h3 className="text-sm font-semibold text-[#F1F3F6] truncate max-w-md">
                  Hướng Dẫn: {activeGuideProduct.title}
                </h3>
              </div>
              <button
                onClick={() => setActiveGuideProduct(null)}
                className="text-[#929BAA] hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {activeGuideProduct.installVideoUrl && (
              <InstallVideoPlayer
                url={activeGuideProduct.installVideoUrl}
                title={`Video Hướng Dẫn Cài Đặt: ${activeGuideProduct.title}`}
              />
            )}

            <div className="p-4 rounded bg-[#0B111E] border border-[#263554] text-xs leading-relaxed text-[#929BAA] max-h-80 overflow-y-auto space-y-2">
              {activeGuideProduct.installationGuide ? (
                <div
                  dangerouslySetInnerHTML={{
                    __html: activeGuideProduct.installationGuide.replace(/\n/g, "<br/>"),
                  }}
                />
              ) : (
                <>
                  <p>1. Tải file asset (.rbxm hoặc .lua) từ thư viện về máy tính của bạn.</p>
                  <p>2. Mở dự án trong Roblox Studio, nhấp chuột phải vào Explorer chọn <strong>Insert from File</strong>.</p>
                  <p>3. Kéo module vào đúng vị trí Explorer tương ứng (ServerScriptService cho logic server, StarterPlayerScripts cho client, ReplicatedStorage cho chia sẻ chung).</p>
                  <p>4. Dán script kiểm tra License DRM vào ServerScriptService và bật HTTP Requests nếu cần bảo vệPlaceId.</p>
                </>
              )}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setActiveGuideProduct(null)}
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
