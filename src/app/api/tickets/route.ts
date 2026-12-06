import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";
import {
  ADMIN_VAULT_COOKIE,
  requireAdminSession,
  verifyVaultCookieValue,
} from "@/lib/admin-security";
import { recordAdminLog } from "@/lib/admin-logger";

export const dynamic = "force-dynamic";

const ticketSchema = z.object({
  subject: z.string().trim().min(2, "Tiêu đề ít nhất 2 ký tự").max(160),
  category: z.enum(["BILLING", "TECHNICAL", "ASSET_ISSUE", "GENERAL"]).default("GENERAL"),
  priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).default("NORMAL"),
  message: z.string().trim().min(1, "Vui lòng nhập nội dung hỗ trợ").max(4000),
  attachments: z.array(z.string().max(800000)).max(4).optional(),
});

function sanitizeAttachments(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((x) => String(x || "").trim())
    .filter(
      (s) =>
        s.length > 0 &&
        s.length <= 800000 &&
        (s.startsWith("data:image/") || s.startsWith("https://"))
    )
    .slice(0, 4);
}

export async function GET(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const vaultToken = req.cookies.get(ADMIN_VAULT_COOKIE)?.value;
  const isAdmin = verifyVaultCookieValue(vaultToken, session);
  const where = isAdmin ? {} : { userId: session.id };

  const tickets = await prisma.supportTicket.findMany({
    where,
    orderBy: { updatedAt: "desc" },
    include: {
      messages: {
        orderBy: { createdAt: "asc" },
      },
      user: {
        include: { profile: true },
      },
    },
  });

  return NextResponse.json({ tickets });
}

export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const validated = ticketSchema.safeParse(body);
  if (!validated.success) {
    const msg = validated.error.issues?.[0]?.message || "Thông tin ticket không hợp lệ";
    return NextResponse.json({ error: msg }, { status: 400 });
  }

  const { subject, category, priority, message } = validated.data;
  const attachments = sanitizeAttachments(validated.data.attachments);
  const ticketNumber = `TCK-${Math.floor(1000 + Math.random() * 9000)}`;

  const ticket = await prisma.supportTicket.create({
    data: {
      ticketNumber,
      userId: session.id,
      subject,
      category,
      priority,
      status: "OPEN",
      messages: {
        create: {
          senderId: session.id,
          senderName: session.displayName,
          senderRole: session.role,
          message,
          ...(attachments.length > 0 && { attachments: JSON.stringify(attachments) }),
        },
      },
    },
    include: {
      messages: { orderBy: { createdAt: "asc" } },
      user: { include: { profile: true } },
    },
  });

  // Thông báo realtime cho Admin khi khách tạo ticket mới
  const admins = await prisma.user.findMany({
    where: { role: { in: ["ADMIN", "SUPER_ADMIN"] }, id: { not: session.id } },
    select: { id: true },
  });
  if (admins.length > 0) {
    await prisma.notification.createMany({
      data: admins.map((a) => ({
        userId: a.id,
        title: `🎫 Ticket mới ${ticketNumber}`,
        message: `${session.displayName}: ${subject}`,
        type: "INFO",
        link: "/admin/tickets",
      })),
    });
  }

  return NextResponse.json({
    success: true,
    message: "Yêu cầu hỗ trợ đã được tạo thành công!",
    ticket,
  });
}

export async function PUT(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { ticketId, message, status, attachments: rawAttachments } = await req.json();
  if (!ticketId) {
    return NextResponse.json({ error: "Ticket ID required" }, { status: 400 });
  }

  const ticket = await prisma.supportTicket.findUnique({
    where: { id: ticketId },
  });

  if (!ticket) {
    return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
  }

  const vaultToken = req.cookies.get(ADMIN_VAULT_COOKIE)?.value;
  const isAdmin = verifyVaultCookieValue(vaultToken, session);
  if (!isAdmin && ticket.userId !== session.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const attachments = sanitizeAttachments(rawAttachments);
  const cleanMsg = typeof message === "string" ? message.trim() : "";

  if (cleanMsg || attachments.length > 0) {
    await prisma.supportMessage.create({
      data: {
        ticketId,
        senderId: session.id,
        senderName: session.displayName,
        senderRole: session.role,
        message: cleanMsg || "(Đính kèm ảnh chụp màn hình)",
        ...(attachments.length > 0 && { attachments: JSON.stringify(attachments) }),
      },
    });
  }

  const newStatus = status || (isAdmin ? "IN_PROGRESS" : "OPEN");
  const updatedTicket = await prisma.supportTicket.update({
    where: { id: ticketId },
    data: { status: newStatus },
    include: {
      messages: { orderBy: { createdAt: "asc" } },
      user: { include: { profile: true } },
    },
  });

  if (isAdmin && ticket.userId !== session.id) {
    await prisma.notification.create({
      data: {
        userId: ticket.userId,
        title: `Ticket ${ticket.ticketNumber} có phản hồi mới`,
        message: cleanMsg ? cleanMsg.slice(0, 100) : "Admin đã gửi phản hồi kèm ảnh chụp.",
        type: "INFO",
        link: "/support",
      },
    });
  } else if (!isAdmin) {
    const admins = await prisma.user.findMany({
      where: { role: { in: ["ADMIN", "SUPER_ADMIN"] }, id: { not: session.id } },
      select: { id: true },
    });
    if (admins.length > 0) {
      await prisma.notification.createMany({
        data: admins.map((a) => ({
          userId: a.id,
          title: `💬 Ticket ${ticket.ticketNumber} có tin mới`,
          message: cleanMsg ? `${session.displayName}: ${cleanMsg.slice(0, 90)}` : `${session.displayName} vừa gửi ảnh chụp.`,
          type: "INFO",
          link: "/admin/tickets",
        })),
      });
    }
  }

  return NextResponse.json({
    success: true,
    ticket: updatedTicket,
  });
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = await requireAdminSession(req);
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const { id } = await req.json();
    if (!id) {
      return NextResponse.json({ error: "Ticket ID required" }, { status: 400 });
    }

    const existing = await prisma.supportTicket.findUnique({
      where: { id },
      select: { id: true, ticketNumber: true, subject: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Không tìm thấy ticket" }, { status: 404 });
    }

    await prisma.supportTicket.delete({ where: { id } });

    await recordAdminLog({
      adminId: session.id,
      action: "DELETE_TICKET",
      targetType: "TICKET",
      targetId: id,
      details: { ticketNumber: existing.ticketNumber, subject: existing.subject },
      ipAddress: req.headers.get("x-forwarded-for"),
    });

    return NextResponse.json({
      success: true,
      message: `Đã xóa ticket ${existing.ticketNumber}.`,
    });
  } catch (error: any) {
    console.error("Delete ticket error:", error);
    return NextResponse.json(
      { error: error.message || "Không thể xóa ticket" },
      { status: 500 }
    );
  }
}
