import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";
import { sendDiscordNotification } from "@/lib/discord";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const productId = params.id;
    const questions = await prisma.productQuestion.findMany({
      where: { productId },
      orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
      take: 60,
      include: {
        user: {
          select: {
            id: true,
            role: true,
            profile: { select: { displayName: true, avatarUrl: true } },
          },
        },
      },
    });

    return NextResponse.json({ questions });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Không tải được danh sách hỏi đáp" },
      { status: 500 }
    );
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json(
        { error: "Vui lòng đăng nhập để đặt câu hỏi." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const question = String(body?.question || "").trim();
    if (question.length < 5 || question.length > 1000) {
      return NextResponse.json(
        { error: "Câu hỏi cần từ 5 đến 1.000 ký tự." },
        { status: 400 }
      );
    }

    const product = await prisma.product.findUnique({
      where: { id: params.id },
      select: { id: true, title: true, slug: true, sellerId: true },
    });

    if (!product) {
      return NextResponse.json({ error: "Không tìm thấy sản phẩm." }, { status: 404 });
    }

    const created = await prisma.productQuestion.create({
      data: {
        productId: product.id,
        userId: session.id,
        question,
      },
      include: {
        user: {
          select: {
            id: true,
            role: true,
            profile: { select: { displayName: true, avatarUrl: true } },
          },
        },
      },
    });

    if (product.sellerId && product.sellerId !== session.id) {
      await prisma.notification.create({
        data: {
          userId: product.sellerId,
          title: `Câu hỏi mới tại "${product.title}"`,
          message: `${session.displayName} vừa hỏi: "${question.slice(0, 90)}"`,
          type: "INFO",
          link: `/product/${product.slug}#qa`,
        },
      });
    }

    sendDiscordNotification({
      title: "💬 Câu Hỏi Mới Dưới Sản Phẩm",
      level: "INFO",
      fields: [
        { name: "Sản phẩm", value: product.title, inline: true },
        { name: "Người hỏi", value: session.displayName, inline: true },
        { name: "Nội dung", value: question.slice(0, 200), inline: false },
      ],
    }).catch(() => null);

    return NextResponse.json({ success: true, question: created });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Lỗi gửi câu hỏi" },
      { status: 500 }
    );
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const questionId = String(body?.questionId || "");
    if (!questionId) {
      return NextResponse.json({ error: "Thiếu ID câu hỏi" }, { status: 400 });
    }

    const existing = await prisma.productQuestion.findUnique({
      where: { id: questionId },
      include: { product: { select: { sellerId: true, title: true, slug: true } } },
    });

    if (!existing || existing.productId !== params.id) {
      return NextResponse.json({ error: "Không tìm thấy câu hỏi" }, { status: 404 });
    }

    const isAdmin = session.role === "ADMIN" || session.role === "SUPER_ADMIN";
    const isProductSeller =
      Boolean(existing.product.sellerId) && existing.product.sellerId === session.id;

    if (!isAdmin && !isProductSeller) {
      return NextResponse.json(
        { error: "Chỉ Seller sở hữu sản phẩm hoặc Admin mới có thể trả lời / ghim." },
        { status: 403 }
      );
    }

    const answerText =
      typeof body?.answer === "string" ? body.answer.trim() : undefined;

    if (answerText !== undefined && answerText.length > 0 && answerText.length < 2) {
      return NextResponse.json({ error: "Câu trả lời quá ngắn." }, { status: 400 });
    }

    const updated = await prisma.productQuestion.update({
      where: { id: questionId },
      data: {
        ...(answerText !== undefined && {
          answer: answerText || null,
          answeredById: answerText ? session.id : null,
          answeredByName: answerText ? session.displayName : null,
          answeredByRole: answerText ? (isAdmin ? "ADMIN" : "SELLER") : null,
          answeredAt: answerText ? new Date() : null,
        }),
        ...(body.isPinned !== undefined && { isPinned: Boolean(body.isPinned) }),
      },
      include: {
        user: {
          select: {
            id: true,
            role: true,
            profile: { select: { displayName: true, avatarUrl: true } },
          },
        },
      },
    });

    if (answerText && existing.userId !== session.id) {
      await prisma.notification.create({
        data: {
          userId: existing.userId,
          title: `Câu hỏi về "${existing.product.title}" đã được trả lời`,
          message: `${session.displayName}: "${answerText.slice(0, 90)}"`,
          type: "SUCCESS",
          link: `/product/${existing.product.slug}#qa`,
        },
      });
    }

    return NextResponse.json({ success: true, question: updated });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Lỗi cập nhật câu hỏi" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const questionId = searchParams.get("questionId");
    if (!questionId) {
      return NextResponse.json({ error: "Thiếu questionId" }, { status: 400 });
    }

    const existing = await prisma.productQuestion.findUnique({
      where: { id: questionId },
      include: { product: { select: { sellerId: true } } },
    });

    if (!existing || existing.productId !== params.id) {
      return NextResponse.json({ error: "Không tìm thấy câu hỏi" }, { status: 404 });
    }

    const isAdmin = session.role === "ADMIN" || session.role === "SUPER_ADMIN";
    const isAuthor = existing.userId === session.id;
    const isSeller = existing.product.sellerId === session.id;

    if (!isAdmin && !isAuthor && !isSeller) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await prisma.productQuestion.delete({ where: { id: questionId } });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Lỗi xóa câu hỏi" },
      { status: 500 }
    );
  }
}
