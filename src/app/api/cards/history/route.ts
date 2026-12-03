import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";
import {
  maskSerial,
  checkDoithecaoCardStatus,
  handleCardCallbackResult,
} from "@/lib/card-service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const shouldSync = searchParams.get("sync") === "1";
    const statusFilter = (searchParams.get("status") || "ALL").toUpperCase();

    const where: any = { userId: session.id };
    if (statusFilter !== "ALL") {
      where.status = statusFilter;
    }

    let cards = await prisma.cardDeposit.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    // Khi ?sync=1 hoặc có thẻ đang PENDING trên Doithecao, chủ động hỏi command=check để đồng bộ tức thì kể cả khi webhook trễ
    if (shouldSync) {
      const cutoff = Date.now() - 24 * 60 * 60 * 1000;
      const pendingDoithecao = cards
        .filter(
          (c) =>
            c.status === "PENDING" &&
            c.gateway === "DOITHECAO" &&
            new Date(c.createdAt).getTime() > cutoff
        )
        .slice(0, 5);

      let syncedAny = false;
      for (const pCard of pendingDoithecao) {
        const res = await checkDoithecaoCardStatus({
          telco: pCard.telco,
          pin: pCard.pin,
          serial: pCard.serial,
          amount: pCard.declaredAmount,
          requestId: pCard.requestId,
        });

        const st = Number(res?.status);
        // Chỉ cập nhật khi Doithecao trả trạng thái kết thúc (1: đúng MG, 2: sai MG, 3: thẻ lỗi, 4: bảo trì)
        if ([1, 2, 3, 4].includes(st)) {
          await handleCardCallbackResult({
            requestId: pCard.requestId,
            status: st,
            realAmount: res?.value ? Number(res.value) : undefined,
            gatewayPayout: res?.amount !== undefined ? Number(res.amount) : undefined,
            message: res?.message,
          });
          syncedAny = true;
        }
      }

      if (syncedAny) {
        cards = await prisma.cardDeposit.findMany({
          where,
          orderBy: { createdAt: "desc" },
          take: 100,
        });
      }
    }

    const sanitized = cards.map((c) => ({
      ...c,
      pin: "••••••••" + c.pin.slice(-4),
      serial: maskSerial(c.serial),
    }));

    return NextResponse.json({
      success: true,
      cards: sanitized,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Lỗi lấy lịch sử thẻ" },
      { status: 500 }
    );
  }
}
