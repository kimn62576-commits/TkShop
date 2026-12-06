import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdminSession } from "@/lib/admin-security";
import { recordAdminLog } from "@/lib/admin-logger";
import {
  buildDefaultPacksConfig,
  buildDefaultWheelConfig,
  GACHA_SETTING_KEYS,
  getGachaConfigs,
} from "@/lib/gacha-service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireAdminSession(req);
  if (!auth.ok) return auth.response;

  const [{ wheel, packs, products, isWheelCustomized, isPacksCustomized }, recentPlays, statsRows] =
    await Promise.all([
      getGachaConfigs(),
      prisma.gachaPlay.findMany({
        orderBy: { createdAt: "desc" },
        take: 25,
        include: {
          user: {
            select: {
              email: true,
              profile: { select: { displayName: true } },
            },
          },
        },
      }),
      prisma.gachaPlay.groupBy({
        by: ["playType"],
        _count: { id: true },
        _sum: { costAmount: true, walletAmount: true, cashbackAmount: true },
      }),
    ]);

  return NextResponse.json({
    wheel,
    packs,
    products,
    isWheelCustomized,
    isPacksCustomized,
    recentPlays,
    stats: statsRows,
  });
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdminSession(req);
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const body = await req.json();

    // Tặng vé quay cho khách hoặc Admin tự cấp vé test
    if (body?.action === "GRANT_TICKETS") {
      const email = String(body.email || "").trim().toLowerCase();
      const tickets = Math.floor(Number(body.tickets || 0));
      if (!email || tickets === 0) {
        return NextResponse.json({ error: "Vui lòng nhập email và số vé hợp lệ." }, { status: 400 });
      }

      const targetUser = await prisma.user.findFirst({
        where: { email: { equals: email, mode: "insensitive" } },
        select: { id: true, email: true },
      });
      if (!targetUser) {
        return NextResponse.json({ error: `Không tìm thấy tài khoản: ${email}` }, { status: 404 });
      }

      const wallet = await prisma.wallet.upsert({
        where: { userId: targetUser.id },
        update: { spinTickets: { increment: tickets } },
        create: {
          userId: targetUser.id,
          balance: 0,
          totalDeposited: 0,
          totalSpent: 0,
          spinTickets: Math.max(0, tickets),
        },
      });

      await prisma.notification.create({
        data: {
          userId: targetUser.id,
          title: `Bạn nhận được ${tickets > 0 ? `+${tickets}` : tickets} Vé Quay May Mắn`,
          message: "Admin vừa cập nhật Vé Quay Vòng Quay & Mở Pack Model cho tài khoản của bạn.",
          type: "INFO",
          link: "/gacha",
        },
      });

      await recordAdminLog({
        adminId: session.id,
        action: "GRANT_GACHA_TICKETS",
        targetType: "USER",
        targetId: targetUser.id,
        details: { email: targetUser.email, tickets, newTickets: wallet.spinTickets },
        ipAddress: req.headers.get("x-forwarded-for"),
      });

      return NextResponse.json({
        success: true,
        newTickets: wallet.spinTickets,
        message: `Đã cấp ${tickets > 0 ? `+${tickets}` : tickets} Vé Quay cho ${targetUser.email} (Hiện có: ${wallet.spinTickets} vé).`,
      });
    }

    // Khôi phục cấu hình mẫu từ danh sách sản phẩm hiện tại
    if (body?.action === "RESET_DEFAULTS") {
      await prisma.websiteSetting.deleteMany({
        where: { key: { in: [GACHA_SETTING_KEYS.WHEEL, GACHA_SETTING_KEYS.PACKS] } },
      });
      const fresh = await getGachaConfigs();
      try {
        revalidatePath("/");
        revalidatePath("/gacha");
      } catch {}
      return NextResponse.json({
        success: true,
        wheel: buildDefaultWheelConfig(fresh.products),
        packs: buildDefaultPacksConfig(fresh.products),
        message: "Đã khôi phục cấu hình Vòng Quay & Pack Model mặc định theo sản phẩm hiện có.",
      });
    }

    // Lưu cấu hình Vòng Quay & Pack Model
    if (body?.wheel) {
      if (!Array.isArray(body.wheel.slots) || body.wheel.slots.length < 2) {
        return NextResponse.json(
          { error: "Vòng quay cần tối thiểu 2 ô thưởng trở lên." },
          { status: 400 }
        );
      }
      await prisma.websiteSetting.upsert({
        where: { key: GACHA_SETTING_KEYS.WHEEL },
        update: { value: JSON.stringify(body.wheel) },
        create: { key: GACHA_SETTING_KEYS.WHEEL, value: JSON.stringify(body.wheel) },
      });
    }

    if (body?.packs) {
      await prisma.websiteSetting.upsert({
        where: { key: GACHA_SETTING_KEYS.PACKS },
        update: { value: JSON.stringify(body.packs) },
        create: { key: GACHA_SETTING_KEYS.PACKS, value: JSON.stringify(body.packs) },
      });
    }

    await recordAdminLog({
      adminId: session.id,
      action: "UPDATE_GACHA_SETTINGS",
      targetType: "SETTING",
      details: {
        wheelSlots: body?.wheel?.slots?.length,
        packCount: body?.packs?.packs?.length,
      },
      ipAddress: req.headers.get("x-forwarded-for"),
    });

    const refreshed = await getGachaConfigs();
    try {
      revalidatePath("/");
      revalidatePath("/gacha");
    } catch {}
    return NextResponse.json({
      success: true,
      wheel: refreshed.wheel,
      packs: refreshed.packs,
      message: "Đã lưu cấu hình Vòng Quay May Mắn & Mở Pack Model thành công!",
    });
  } catch (error: any) {
    console.error("Admin Gacha POST error:", error);
    return NextResponse.json(
      { error: error.message || "Không thể lưu cấu hình Gacha" },
      { status: 500 }
    );
  }
}
