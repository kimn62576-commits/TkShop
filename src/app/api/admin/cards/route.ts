import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminSession } from "@/lib/admin-security";
import { recordAdminLog } from "@/lib/admin-logger";
import {
  handleCardCallbackResult,
  fetchDoithecaoFees,
  checkDoithecaoCardStatus,
  getDoithecaoCredentials,
} from "@/lib/card-service";

// GET: Lấy danh sách thẻ cào, thuế và cấu hình chiết khấu cho Admin
export async function GET(req: NextRequest) {
  try {
    const auth = await requireAdminSession(req);
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");
    const telco = searchParams.get("telco");

    const where: any = {};
    if (status && status !== "ALL") where.status = status;
    if (telco && telco !== "ALL") where.telco = telco;

    const [cards, discounts, stats, taxSetting] = await Promise.all([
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
        take: 200,
      }),
      prisma.cardDiscount.findMany({
        orderBy: [{ telco: "asc" }, { amount: "asc" }],
      }),
      prisma.cardDeposit.groupBy({
        by: ["status"],
        _count: { _all: true },
        _sum: { receivedAmount: true, declaredAmount: true },
      }),
      prisma.websiteSetting.findUnique({ where: { key: "CARD_TAX_PERCENT" } }),
    ]);

    const creds = getDoithecaoCredentials();
    const taxRate = Math.max(0, Math.min(50, parseFloat(taxSetting?.value || "0") || 0));

    return NextResponse.json({
      success: true,
      cards,
      discounts,
      stats,
      taxRate,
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

// POST: Admin duyệt thẻ, từ chối, kiểm tra lại từ cổng, hoặc đồng bộ bảng giá + thuế
export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdminSession(req);
    if (!auth.ok) return auth.response;

    const { cardId, action, realAmount, note, taxPercent } = await req.json();

    // Đồng bộ toàn bộ bảng giá & áp dụng mức thuế shop (%)
    if (action === "SYNC_FEES") {
      const parsedTax =
        taxPercent !== undefined && !isNaN(Number(taxPercent))
          ? Math.max(0, Math.min(50, Number(taxPercent)))
          : undefined;

      if (parsedTax !== undefined) {
        await prisma.websiteSetting.upsert({
          where: { key: "CARD_TAX_PERCENT" },
          update: {
            value: String(parsedTax),
            description: "Thuế / phụ phí dịch vụ thẻ cào (%)",
          },
          create: {
            key: "CARD_TAX_PERCENT",
            value: String(parsedTax),
            description: "Thuế / phụ phí dịch vụ thẻ cào (%)",
          },
        });
      }

      const activeTax =
        parsedTax !== undefined
          ? parsedTax
          : Math.max(
              0,
              Math.min(
                50,
                parseFloat(
                  (
                    await prisma.websiteSetting.findUnique({
                      where: { key: "CARD_TAX_PERCENT" },
                    })
                  )?.value || "0"
                ) || 0
              )
            );

      const liveFees = await fetchDoithecaoFees();
      if (!liveFees || liveFees.length === 0) {
        return NextResponse.json(
          { error: "Không lấy được bảng giá mới từ cổng gạch thẻ" },
          { status: 502 }
        );
      }

      const activePairs = new Set<string>();
      for (const item of liveFees) {
        const effectiveDiscount = Math.min(95, Number((item.fees + activeTax).toFixed(2)));
        activePairs.add(`${item.telco}_${item.value}`);
        await prisma.cardDiscount.upsert({
          where: {
            telco_amount: {
              telco: item.telco,
              amount: item.value,
            },
          },
          update: {
            discount: effectiveDiscount,
            isActive: true,
          },
          create: {
            telco: item.telco,
            amount: item.value,
            discount: effectiveDiscount,
            isActive: true,
          },
        });
      }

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
        taxRate: activeTax,
        message: `Đã cập nhật ${liveFees.length} mức giá thẻ (thuế dịch vụ ${activeTax}%)`,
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
        message: checkRes?.message || "Thẻ vẫn đang chờ nhà mạng xử lý",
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
    const auth = await requireAdminSession(req);
    if (!auth.ok) return auth.response;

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

// DELETE: Xóa giao dịch thẻ cào
export async function DELETE(req: NextRequest) {
  try {
    const auth = await requireAdminSession(req);
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const { id } = await req.json();
    if (!id) {
      return NextResponse.json({ error: "Thiếu ID giao dịch thẻ" }, { status: 400 });
    }

    const existing = await prisma.cardDeposit.findUnique({
      where: { id },
      select: { id: true, requestId: true, telco: true, declaredAmount: true, status: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Không tìm thấy giao dịch thẻ" }, { status: 404 });
    }

    await prisma.cardDeposit.delete({ where: { id } });

    await recordAdminLog({
      adminId: session.id,
      action: "DELETE_CARD_DEPOSIT",
      targetType: "CARD",
      targetId: id,
      details: {
        requestId: existing.requestId,
        telco: existing.telco,
        declaredAmount: existing.declaredAmount,
        status: existing.status,
      },
      ipAddress: req.headers.get("x-forwarded-for"),
    });

    return NextResponse.json({
      success: true,
      message: `Đã xóa giao dịch thẻ ${existing.requestId}.`,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Lỗi xóa giao dịch thẻ" },
      { status: 500 }
    );
  }
}
