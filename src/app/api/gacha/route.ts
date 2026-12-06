import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";
import {
  getGachaConfigs,
  maskDisplayName,
  RARITY_META,
  resolvePackItemMeta,
} from "@/lib/gacha-service";
import { isDemoTesterRole } from "@/lib/demo-tester";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const [session, { wheel, packs, products }, recentWinsRaw] = await Promise.all([
      getSessionFromRequest(req),
      getGachaConfigs(),
      prisma.gachaPlay.findMany({
        where: {
          rewardType: { not: "NONE" },
          user: { role: { not: "DEMO_TESTER" } },
        },
        orderBy: { createdAt: "desc" },
        take: 15,
        include: {
          user: {
            select: {
              email: true,
              profile: { select: { displayName: true } },
            },
          },
        },
      }),
    ]);

    const productMap = new Map(products.map((p) => [p.id, p]));

    const totalWheelWeight = wheel.slots.reduce((s, slot) => s + Math.max(0, slot.weight), 0);
    const enrichedSlots = wheel.slots.map((slot) => {
      const p = slot.productId ? productMap.get(slot.productId) || null : null;
      const probabilityPercent =
        totalWheelWeight > 0
          ? Number(((Math.max(0, slot.weight) / totalWheelWeight) * 100).toFixed(1))
          : 0;
      return {
        ...slot,
        probabilityPercent,
        rarityMeta: RARITY_META[slot.rarity] || RARITY_META.COMMON,
        product: p,
      };
    });

    const enrichedPacks = packs.packs
      .filter((pk) => pk.isActive)
      .map((pk) => {
        const validItems = pk.items
          .map((it) => {
            const meta = resolvePackItemMeta(it, productMap);
            if (!meta.valid || it.weight <= 0) return null;
            return { ...it, itemType: meta.itemType, product: meta.product };
          })
          .filter(Boolean) as Array<any>;

        const totalPackWeight = validItems.reduce((s, it) => s + Math.max(0, it.weight), 0);
        const items = validItems.map((it) => ({
          ...it,
          probabilityPercent:
            totalPackWeight > 0
              ? Number(((Math.max(0, it.weight) / totalPackWeight) * 100).toFixed(1))
              : 0,
          rarityMeta: RARITY_META[it.rarity as keyof typeof RARITY_META] || RARITY_META.COMMON,
        }));

        return {
          ...pk,
          items,
        };
      })
      .filter((pk) => pk.items.length > 0);

    let walletBalance = 0;
    let spinTickets = 0;
    let ownedProductIds: string[] = [];
    let myPlays: any[] = [];

    if (session) {
      const [wallet, ownedRows, plays] = await Promise.all([
        prisma.wallet.findUnique({ where: { userId: session.id } }),
        prisma.orderItem.findMany({
          where: { order: { userId: session.id, status: "COMPLETED" } },
          select: { productId: true },
        }),
        prisma.gachaPlay.findMany({
          where: { userId: session.id },
          orderBy: { createdAt: "desc" },
          take: 20,
        }),
      ]);

      walletBalance = wallet?.balance || 0;
      spinTickets = wallet?.spinTickets || 0;
      ownedProductIds = Array.from(new Set(ownedRows.map((o) => o.productId)));
      myPlays = plays;
    }

    const recentWins = recentWinsRaw.map((w) => ({
      id: w.id,
      userName: maskDisplayName(w.user?.profile?.displayName || w.user?.email?.split("@")[0] || "Member"),
      playType: w.playType,
      packName: w.packName,
      rewardType: w.rewardType,
      rewardLabel: w.rewardLabel,
      rarity: w.rarity,
      createdAt: w.createdAt,
    }));

    return NextResponse.json({
      wheel: {
        ...wheel,
        slots: enrichedSlots,
      },
      packsEnabled: packs.enabled,
      packs: enrichedPacks,
      rarityMeta: RARITY_META,
      userState: session
        ? {
            loggedIn: true,
            isDemoTester: isDemoTesterRole(session.role),
            walletBalance,
            spinTickets,
            ownedProductIds,
            myPlays,
          }
        : {
            loggedIn: false,
            isDemoTester: false,
            walletBalance: 0,
            spinTickets: 0,
            ownedProductIds: [],
            myPlays: [],
          },
      recentWins,
    });
  } catch (error) {
    console.error("Gacha GET error:", error);
    return NextResponse.json({ error: "Không thể tải dữ liệu Vòng Quay & Pack" }, { status: 500 });
  }
}
