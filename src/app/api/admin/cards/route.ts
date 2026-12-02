import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";
import {
  handleCardCallbackResult,
  fetchDoithecaoFees,
  checkDoithecaoCardStatus,
  getDoithecaoCredentials,
} from "@/lib/card-service";

// GET: Lấy danh sách thẻ cào và cấu hình chiết khấu cho Admin
export async function GET(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session || (session.role !== "ADMIN" && session.role !== "SUPER_ADMIN")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");
    const telco = searchParams.get("telco");

    const where: any = {};
    if (status && status !== "ALL") where.status = status;
    if (telco && telco !== "ALL") where.telco = telco;

    const [cards, discounts, stats] = await Promise.all([
      prisma.cardDeposit.findMany({
        where,
        include: {
          user: {
            select: {
              id: true,
              email: true,
              profile: { select: { displayName: true } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
      prisma.cardDiscount.findMany({
        orderBy: [{ telco: "asc" }, { amount: "asc" }],
      }),
      prisma.cardDeposit.groupBy({
        by: ["status"],
        _count: { _all: true },
        _sum: { receivedAmount: true, declaredAmount: true },
      }),
    ]);

    const creds = getDoithecaoCredentials();

    return NextResponse.json({
      success: true,
      cards,
      discounts,
      stats,
      gatewayConfig: {
        partnerId: creds.partnerId,
        endpoint: creds.endpoint,
        isConfigured: Boolean(creds.partnerId && creds.partnerKey),
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Lỗi tải dữ liệu thẻ cào" },
      { status: 500 }
    );
  }
}

// POST: Admin duyệt thẻ, từ chối, kiểm tra lại từ Doithecao, hoặc đồng bộ phí
export async function POST(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session || (session.role !== "ADMIN" && session.role !== "SUPER_ADMIN")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { cardId, action, realAmount, note } = await req.json();

    // Đồng bộ toàn bộ bảng chiết khấu từ Doithecao.com (/chargingws/v2/getfee)
    if (action === "SYNC_FEES") {
      const liveFees = await fetchDoithecaoFees();
      if (!liveFees || liveFees.length === 0) {
        return NextResponse.json(
          { error: "Không lấy được bảng phí từ Doithecao.com" },
          { status: 502 }
        );
      }

      const activePairs = new Set<string>();
      for (const item of liveFees) {
        activePairs.add(`${item.telco}_${item.value}`);
        await prisma.cardDiscount.upsert({
          where: {
            telco_amount: {
              telco: item.telco,
              amount: item.value,
            },
          },
          update: {
            discount: item.fees,
            isActive: true,
          },
          create: {
            telco: item.telco,
            amount: item.value,
            discount: item.fees,
            isActive: true,
          },
        });
      }

      // Tắt các cấu hình cũ không còn trong getfee của Doithecao (VD: VIETNAMOBILE, GATE)
      const allDb = await prisma.cardDiscount.findMany();
      for (const row of allDb) {
        if (!activePairs.has(`${row.telco}_${row.amount}`)) {
          await prisma.cardDiscount.update({
            where: { id: row.id },
            data: { isActive: false },
          });
        }
      }

      return NextResponse.json({
        success: true,
        syncedCount: liveFees.length,
        message: `Đã đồng bộ ${liveFees.length} mức chiết khấu mới nhất từ Doithecao.com`,
      });
    }

    const card = await prisma.cardDeposit.findUnique({ where: { id: cardId } });
    if (!card) {
      return NextResponse.json({ error: "Không tìm thấy thẻ" }, { status: 404 });
    }

    if (action === "CHECK_GATEWAY") {
      const checkRes = await checkDoithecaoCardStatus({
        telco: card.telco,
        pin: card.pin,
        serial: card.serial,
        amount: card.declaredAmount,
        requestId: card.requestId,
      });

      const st = Number(checkRes?.status);
      if ([1, 2, 3, 4].includes(st)) {
        const result = await handleCardCallbackResult({
          requestId: card.requestId,
          status: st,
          realAmount: checkRes?.value ? Number(checkRes.value) : undefined,
          gatewayPayout: checkRes?.amount !== undefined ? Number(checkRes.amount) : undefined,
          message: checkRes?.message,
        });
        return NextResponse.json({ success: true, result, gatewayResponse: checkRes });
      }

      return NextResponse.json({
        success: true,
        message: checkRes?.message || "Thẻ vẫn đang chờ xử lý trên Doithecao",
        gatewayResponse: checkRes,
      });
    }

    if (card.status !== "PENDING") {
      return NextResponse.json({ error: "Thẻ này đã được xử lý" }, { status: 400 });
    }

    let status = 1;
    if (action === "REJECT") status = 3;
    if (action === "WRONG_AMOUNT") status = 2;

    const result = await handleCardCallbackResult({
      requestId: card.requestId,
      status,
      realAmount: realAmount ? parseInt(realAmount, 10) : card.declaredAmount,
      message: note || (action === "APPROVE" ? "Admin duyệt thủ công" : "Admin từ chối thẻ"),
    });

    return NextResponse.json({ success: true, result });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Lỗi xử lý duyệt thẻ" },
      { status: 500 }
    );
  }
}

// PUT: Cập nhật chiết khấu thẻ cào
export async function PUT(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session || (session.role !== "ADMIN" && session.role !== "SUPER_ADMIN")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { discountId, discount, isActive } = await req.json();

    const updated = await prisma.cardDiscount.update({
      where: { id: discountId },
      data: {
        discount: discount !== undefined ? parseFloat(discount) : undefined,
        isActive: isActive !== undefined ? Boolean(isActive) : undefined,
      },
    });

    return NextResponse.json({ success: true, updated });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Lỗi cập nhật chiết khấu" },
      { status: 500 }
    );
  }
}
