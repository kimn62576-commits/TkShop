"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  Store,
  Star,
  TrendingUp,
  Users,
  CheckCircle2,
  UserPlus,
  UserCheck,
  Package,
  ArrowLeft,
} from "lucide-react";
import ProductCard from "@/components/marketplace/ProductCard";
import { formatDate } from "@/lib/utils";

export default function PublicSellerStorefrontPage() {
  const params = useParams();
  const sellerId = String(params?.id || "");
  const [seller, setSeller] = useState<any>(null);
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [followLoading, setFollowLoading] = useState(false);

  const loadStore = useCallback(async () => {
    if (!sellerId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/sellers/${encodeURIComponent(sellerId)}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setSeller(data.seller);
        setProducts(data.products || []);
      } else {
        setSeller(null);
      }
    } catch {
      setSeller(null);
    } finally {
      setLoading(false);
    }
  }, [sellerId]);

  useEffect(() => {
    loadStore();
  }, [loadStore]);

  const handleToggleFollow = async () => {
    if (!seller || followLoading) return;
    setFollowLoading(true);
    try {
      const res = await fetch(`/api/sellers/${encodeURIComponent(sellerId)}`, {
        method: "POST",
      });
      const data = await res.json();
      if (res.status === 401) {
        window.location.href = "/login";
        return;
      }
      if (res.ok) {
        setSeller((prev: any) =>
          prev
            ? {
                ...prev,
                isFollowing: data.following,
                followersCount: data.followersCount,
              }
            : prev
        );
      }
    } finally {
      setFollowLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center text-xs font-mono text-slate-400">
        Đang tải gian hàng Creator Studio...
      </div>
    );
  }

  if (!seller) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <Store className="w-12 h-12 text-slate-500 mx-auto" />
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">
          Không tìm thấy gian hàng Creator này
        </h1>
        <Link
          href="/marketplace"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-sky-500 text-white text-xs font-bold"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Quay Lại Cửa Hàng</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Banner Header Gian Hàng */}
      <div className="relative rounded-3xl p-[1.5px] bg-gradient-to-r from-sky-500/50 via-indigo-500/40 to-amber-500/40 shadow-xl">
        <div className="bg-white dark:bg-[#0D1528] rounded-[22px] p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-tr from-sky-500 to-indigo-600 p-0.5 flex-shrink-0 shadow-lg">
              <div className="w-full h-full rounded-[14px] bg-slate-950 overflow-hidden flex items-center justify-center text-white text-2xl font-black">
                {seller.avatarUrl ? (
                  <img
                    src={seller.avatarUrl}
                    alt={seller.displayName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  seller.displayName.charAt(0).toUpperCase()
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                  {seller.displayName}
                </h1>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-mono font-bold text-emerald-500">
                  <img src="/gifs/shield-lock.gif" alt="Verified" className="w-3.5 h-3.5 object-contain" />
                  <span>VERIFIED CREATOR</span>
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 max-w-xl">
                {seller.bio}
              </p>
              <div className="flex flex-wrap items-center gap-4 text-[11px] font-mono text-slate-500 dark:text-slate-400 pt-1">
                {seller.robloxUsername && (
                  <span>Roblox: <strong className="text-sky-500">@{seller.robloxUsername}</strong></span>
                )}
                <span>Tham gia: {formatDate(seller.joinedAt)}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row md:flex-col items-stretch sm:items-center md:items-end gap-3">
            <button
              type="button"
              onClick={handleToggleFollow}
              disabled={followLoading}
              className={`px-5 py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow ${
                seller.isFollowing
                  ? "bg-emerald-500/15 border border-emerald-500/40 text-emerald-500"
                  : "bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white"
              }`}
            >
              {seller.isFollowing ? (
                <>
                  <UserCheck className="w-4 h-4" />
                  <span>Đang Theo Dõi ({seller.followersCount})</span>
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4" />
                  <span>Theo Dõi Creator ({seller.followersCount})</span>
                </>
              )}
            </button>

            <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
              <div className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-[#162036] border border-slate-200 dark:border-[#263554]">
                <span className="font-mono font-black text-slate-900 dark:text-white block">
                  {seller.productCount}
                </span>
                <span className="text-slate-500 text-[10px]">Models</span>
              </div>
              <div className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-[#162036] border border-slate-200 dark:border-[#263554]">
                <span className="font-mono font-black text-emerald-500 block">
                  {seller.totalSales}
                </span>
                <span className="text-slate-500 text-[10px]">Đã bán</span>
              </div>
              <div className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-[#162036] border border-slate-200 dark:border-[#263554]">
                <span className="font-mono font-black text-amber-500 flex items-center justify-center gap-0.5">
                  <Star className="w-3 h-3 fill-current" />
                  {seller.avgRating}
                </span>
                <span className="text-slate-500 text-[10px]">Đánh giá</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Danh sách sản phẩm của Seller */}
      <div className="space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-200 dark:border-[#1E2E4E] pb-3">
          <Package className="w-5 h-5 text-sky-500" />
          <h2 className="text-lg font-black text-slate-900 dark:text-white">
            Tài Nguyên Đang Bán ({products.length})
          </h2>
        </div>

        {products.length === 0 ? (
          <div className="p-12 rounded-2xl bg-white dark:bg-[#0D1528] border border-slate-200 dark:border-[#1E2E4E] text-center text-xs text-slate-500">
            Seller này chưa có sản phẩm công khai nào.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {products.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
