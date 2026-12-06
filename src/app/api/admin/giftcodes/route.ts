import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminSession } from "@/lib/admin-security";
import { recordAdminLog } from "@/lib/admin-logger";
import {
  GiftcodeRecord,
  listAllGiftcodes,
  makeGiftcodeSettingKey,
  normalizeGiftcode,
  parseGiftcodeRow,
} from "@/lib/giftcode-service";

export const dynamic = "force-dynamic";

const createGiftcodeSchema = z.object({
  code: z.string().min(3, "Mã Giftcode phải có ít nhất 3 ký tự").max(32, "Tối đa 32 ký tự"),
  title: z.string().min(2, "Vui lòng nhập tên sự kiện / quà tặng").max(120),
  description: z.string().max(300).optional(),
  rewardType: z.enum(["WALLET", "SPIN_TICKET", "BOTH"]),
  walletAmount: z.number().int().min(0).max(10_000_000).default(0),
  spinTickets: z.number().int().min(0).max(500).default(0),
  maxUses: z.number().int().min(1).max(100_000).default(100),
  minDepositedRequired: z.number().int().min(0).max(500_000_000).default(0),
  expiresAt: z.string().optional(),
  isActive: z.boolean().optional().default(true),
});

export async function GET(req: NextRequest) {
  const auth = await requireAdminSession(req);
  if (!auth.ok) return auth.response;

  try {
    const giftcodes = await listAllGiftcodes();
    return NextResponse.json({ giftcodes });
  } catch (error: any) {
    return NextResponse.json(
      { giftcodes: [], error: error.message || "Không thể tải danh sách Giftcode" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminSession(req);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = createGiftcodeSchema.safeParse({
      ...body,
      walletAmount: Number(body?.walletAmount || 0),
      spinTickets: Number(body?.spinTickets || 0),
      maxUses: Number(body?.maxUses || 100),
      minDepositedRequired: Number(body?.minDepositedRequired || 0),
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues?.[0]?.message || "Dữ liệu Giftcode không hợp lệ" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const cleanCode = normalizeGiftcode(d.code);
    if (cleanCode.length < 3) {
      return NextResponse.json(
        { error: "Mã chỉ được chứa chữ cái, số, gạch ngang (-) hoặc gạch dưới (_)." },
        { status: 400 }
      );
    }

    if (
      (d.rewardType === "WALLET" && d.walletAmount <= 0) ||
      (d.rewardType === "SPIN_TICKET" && d.spinTickets <= 0) ||
      (d.rewardType === "BOTH" && (d.walletAmount <= 0 || d.spinTickets <= 0))
    ) {
      return NextResponse.json(
        { error: "Vui lòng nhập giá trị quà thưởng lớn hơn 0 cho loại quà đã chọn." },
        { status: 400 }
      );
    }

    const settingKey = makeGiftcodeSettingKey(cleanCode);
    const existing = await prisma.websiteSetting.findUnique({ where: { key: settingKey } });
    if (existing) {
      return NextResponse.json({ error: `Giftcode "${cleanCode}" đã tồn tại!` }, { status: 400 });
    }

    const expiresAtDate = d.expiresAt
      ? new Date(d.expiresAt)
      : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    if (Number.isNaN(expiresAtDate.getTime())) {
      return NextResponse.json({ error: "Ngày hết hạn không hợp lệ" }, { status: 400 });
    }

    const record: GiftcodeRecord = {
      code: cleanCode,
      title: d.title.trim(),
      description: d.description?.trim() || "",
      rewardType: d.rewardType,
      walletAmount: d.rewardType === "SPIN_TICKET" ? 0 : d.walletAmount,
      spinTickets: d.rewardType === "WALLET" ? 0 : d.spinTickets,
      maxUses: d.maxUses,
      usedCount: 0,
      minDepositedRequired: d.minDepositedRequired,
      expiresAt: expiresAtDate.toISOString(),
      isActive: d.isActive,
      createdAt: new Date().toISOString(),
      createdBy: auth.session.email,
    };

    await prisma.websiteSetting.create({
      data: {
        key: settingKey,
        value: JSON.stringify(record),
        description: `Giftcode sự kiện: ${record.title}`,
      },
    });

    await recordAdminLog({
      adminId: auth.session.id,
      action: "CREATE_GIFTCODE",
      targetType: "COUPON",
      targetId: cleanCode,
      details: {
        code: cleanCode,
        title: record.title,
        rewardType: record.rewardType,
        walletAmount: record.walletAmount,
        spinTickets: record.spinTickets,
        maxUses: record.maxUses,
      },
      ipAddress: req.headers.get("x-forwarded-for"),
    });

    return NextResponse.json({ success: true, giftcode: record });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Lỗi tạo Giftcode" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  const auth = await requireAdminSession(req);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const cleanCode = normalizeGiftcode(body?.code);
    if (!cleanCode) {
      return NextResponse.json({ error: "Thiếu mã Giftcode" }, { status: 400 });
    }

    const settingKey = makeGiftcodeSettingKey(cleanCode);
    const existingRow = await prisma.websiteSetting.findUnique({ where: { key: settingKey } });
    if (!existingRow) {
      return NextResponse.json({ error: "Không tìm thấy Giftcode" }, { status: 404 });
    }

    const current = parseGiftcodeRow(existingRow.value);
    if (!current) {
      return NextResponse.json({ error: "Dữ liệu Giftcode bị lỗi" }, { status: 500 });
    }

    const updated: GiftcodeRecord = {
      ...current,
      ...(body.title !== undefined && { title: String(body.title).trim().slice(0, 120) }),
      ...(body.isActive !== undefined && { isActive: Boolean(body.isActive) }),
      ...(body.maxUses !== undefined && {
        maxUses: Math.max(current.usedCount, Math.floor(Number(body.maxUses) || current.maxUses)),
      }),
      ...(body.expiresAt !== undefined && body.expiresAt && {
        expiresAt: new Date(body.expiresAt).toISOString(),
      }),
    };

    await prisma.websiteSetting.update({
      where: { key: settingKey },
      data: { value: JSON.stringify(updated) },
    });

    await recordAdminLog({
      adminId: auth.session.id,
      action: "UPDATE_GIFTCODE",
      targetType: "COUPON",
      targetId: cleanCode,
      details: { code: cleanCode, isActive: updated.isActive, maxUses: updated.maxUses },
      ipAddress: req.headers.get("x-forwarded-for"),
    });

    return NextResponse.json({ success: true, giftcode: updated });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Lỗi cập nhật Giftcode" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdminSession(req);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json().catch(() => ({}));
    const rawCode = body?.code || new URL(req.url).searchParams.get("code");
    const cleanCode = normalizeGiftcode(rawCode);
    if (!cleanCode) {
      return NextResponse.json({ error: "Thiếu mã Giftcode cần xóa" }, { status: 400 });
    }

    const settingKey = makeGiftcodeSettingKey(cleanCode);
    const existing = await prisma.websiteSetting.findUnique({ where: { key: settingKey } });
    if (!existing) {
      return NextResponse.json({ error: "Không tìm thấy Giftcode" }, { status: 404 });
    }

    await prisma.websiteSetting.delete({ where: { key: settingKey } });

    await recordAdminLog({
      adminId: auth.session.id,
      action: "DELETE_GIFTCODE",
      targetType: "COUPON",
      targetId: cleanCode,
      details: { code: cleanCode },
      ipAddress: req.headers.get("x-forwarded-for"),
    });

    return NextResponse.json({ success: true, message: `Đã xóa Giftcode ${cleanCode}` });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Không thể xóa Giftcode" }, { status: 500 });
  }
}
