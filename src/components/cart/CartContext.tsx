"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { LicenseTier } from "@/lib/license";

export interface CartItem {
  productId: string;
  slug: string;
  title: string;
  price: number;
  extendedPrice?: number | null;
  flashSalePrice?: number | null;
  flashSaleEndsAt?: string | null;
  isFree?: boolean;
  fileFormat?: string;
  thumbnail?: string;
  licenseType: LicenseTier;
}

interface CartContextValue {
  items: CartItem[];
  count: number;
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  toggleCart: () => void;
  addItem: (item: Omit<CartItem, "licenseType"> & { licenseType?: LicenseTier }) => {
    added: boolean;
    message: string;
  };
  removeItem: (productId: string) => void;
  updateLicenseType: (productId: string, licenseType: LicenseTier) => void;
  clearCart: () => void;
  isInCart: (productId: string) => boolean;
}

const STORAGE_KEY = "tkshop_cart_v1";

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setItems(parsed);
        }
      }
    } catch {
      // ignore corrupted local storage
    } finally {
      setHydrated(true);
    }

    const handleOpenCart = () => setIsOpen(true);
    window.addEventListener("openCartDrawer", handleOpenCart);
    return () => window.removeEventListener("openCartDrawer", handleOpenCart);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore quota errors
    }
  }, [items, hydrated]);

  const openCart = useCallback(() => setIsOpen(true), []);
  const closeCart = useCallback(() => setIsOpen(false), []);
  const toggleCart = useCallback(() => setIsOpen((v) => !v), []);

  const addItem = useCallback(
    (incoming: Omit<CartItem, "licenseType"> & { licenseType?: LicenseTier }) => {
      const tier: LicenseTier =
        incoming.licenseType === "EXTENDED" ? "EXTENDED" : "STANDARD";
      let wasExisting = false;
      setItems((prev) => {
        const idx = prev.findIndex((x) => x.productId === incoming.productId);
        if (idx !== -1) {
          wasExisting = true;
          const next = [...prev];
          next[idx] = { ...prev[idx], ...incoming, licenseType: tier };
          return next;
        }
        return [...prev, { ...incoming, licenseType: tier }];
      });
      setIsOpen(true);
      return {
        added: true,
        message: wasExisting
          ? `Đã cập nhật gói ${tier} cho "${incoming.title}" trong giỏ.`
          : `Đã thêm "${incoming.title}" vào giỏ hàng.`,
      };
    },
    []
  );

  const removeItem = useCallback((productId: string) => {
    setItems((prev) => prev.filter((x) => x.productId !== productId));
  }, []);

  const updateLicenseType = useCallback((productId: string, licenseType: LicenseTier) => {
    setItems((prev) =>
      prev.map((x) => (x.productId === productId ? { ...x, licenseType } : x))
    );
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const isInCart = useCallback(
    (productId: string) => items.some((x) => x.productId === productId),
    [items]
  );

  return (
    <CartContext.Provider
      value={{
        items,
        count: items.length,
        isOpen,
        openCart,
        closeCart,
        toggleCart,
        addItem,
        removeItem,
        updateLicenseType,
        clearCart,
        isInCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used within CartProvider");
  }
  return ctx;
}
