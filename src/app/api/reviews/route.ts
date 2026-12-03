import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";

export const dynamic = "force-dynamic";

const reviewSchema = z.object({
  productId: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(5, "Nội dung đánh giá ít nhất 5 ký tự").max(2000),
});

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const productId = searchParams.get("productId");

  if (!productId) {
    return NextResponse.json({ error: "Product ID required" }, { status: 400 });
  }

  const reviews = await prisma.review.findMany({
    where: { productId, isApproved: true },
    orderBy: { createdAt: "desc" },
    include: {
      user: {
        include: { profile: true },
      },
    },
  });

  return NextResponse.json({
    reviews: reviews.map((r) => ({
      id: r.id,
      rating: r.rating,
      comment: r.comment,
      isVerifiedPurchase: r.isVerifiedPurchase,
      sellerReply: r.sellerReply,
      repliedAt: r.repliedAt,
      createdAt: r.createdAt,
      user: {
        id: r.userId,
        displayName: r.user.profile?.displayName || "Roblox Dev",
        avatarUrl: r.user.profile?.avatarUrl,
        robloxUsername: r.user.profile?.robloxUsername,
      },
    })),
  });
}

export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: "Vui lòng đăng nhập để đánh giá" }, { status: 401 });
  }

  const body = await req.json();
  const validated = reviewSchema.safeParse(body);
  if (!validated.success) {
    const msg = validated.error.issues?.[0]?.message || "Đánh giá không hợp lệ";
    return NextResponse.json({ error: msg }, { status: 400 });
  }

  const { productId, rating, comment } = validated.data;

  // Xác thực Đã Mua Hàng (có đơn hàng COMPLETED chứa sản phẩm này)
  const completedOrderItem = await prisma.orderItem.findFirst({
    where: {
      productId,
      order: {
        userId: session.id,
        status: "COMPLETED",
      },
    },
    include: {
      product: { select: { title: true, sellerId: true, slug: true } },
    },
  });

  if (!completedOrderItem) {
    return NextResponse.json(
      { error: "Chỉ khách hàng đã mua (hoặc nhận) sản phẩm này mới có thể gửi đánh giá Đã Mua Hàng." },
      { status: 403 }
    );
  }

  const review = await prisma.review.upsert({
    where: {
      productId_userId: {
        productId,
        userId: session.id,
      },
    },
    update: { rating, comment, isApproved: true, isVerifiedPurchase: true },
    create: {
      productId,
      userId: session.id,
      rating,
      comment,
      isApproved: true,
      isVerifiedPurchase: true,
    },
  });

  const allReviews = await prisma.review.findMany({
    where: { productId, isApproved: true },
    select: { rating: true },
  });

  const avg = allReviews.reduce((acc, curr) => acc + curr.rating, 0) / (allReviews.length || 1);

  await prisma.product.update({
    where: { id: productId },
    data: {
      ratingAverage: parseFloat(avg.toFixed(1)),
      ratingCount: allReviews.length,
    },
  });

  if (
    completedOrderItem.product?.sellerId &&
    completedOrderItem.product.sellerId !== session.id
  ) {
    await prisma.notification
      .create({
        data: {
          userId: completedOrderItem.product.sellerId,
          title: `Đánh giá mới ${rating}★ cho "${completedOrderItem.product.title}"`,
          message: `${session.displayName}: "${comment.slice(0, 120)}"`,
          type: "INFO",
          link: `/product/${completedOrderItem.product.slug}`,
        },
      })
      .catch(() => null);
  }

  return NextResponse.json({
    success: true,
    message: "Cảm ơn bạn đã gửi đánh giá Đã Mua Hàng!",
    review,
  });
}

// PUT: Seller hoặc Admin phản hồi dưới đánh giá
export async function PUT(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json({ error: "Vui lòng đăng nhập" }, { status: 401 });
    }

    const { reviewId, reply } = await req.json();
    if (!reviewId || typeof reply !== "string" || reply.trim().length < 2) {
      return NextResponse.json(
        { error: "Vui lòng nhập nội dung phản hồi hợp lệ" },
        { status: 400 }
      );
    }

    const review = await prisma.review.findUnique({
      where: { id: reviewId },
      include: { product: { select: { id: true, title: true, slug: true, sellerId: true } } },
    });

    if (!review) {
      return NextResponse.json({ error: "Không tìm thấy đánh giá" }, { status: 404 });
    }

    const isAllowed =
      session.role === "ADMIN" ||
      session.role === "SUPER_ADMIN" ||
      (review.product.sellerId && review.product.sellerId === session.id);

    if (!isAllowed) {
      return NextResponse.json(
        { error: "Chỉ Seller sở hữu sản phẩm hoặc Admin mới có thể phản hồi đánh giá." },
        { status: 403 }
      );
    }

    const updated = await prisma.review.update({
      where: { id: reviewId },
      data: {
        sellerReply: reply.trim(),
        repliedAt: new Date(),
      },
    });

    await prisma.notification
      .create({
        data: {
          userId: review.userId,
          title: `Người bán đã phản hồi đánh giá của bạn`,
          message: `"${review.product.title}": ${reply.trim().slice(0, 120)}`,
          type: "INFO",
          link: `/product/${review.product.slug}`,
        },
      })
      .catch(() => null);

    return NextResponse.json({
      success: true,
      review: updated,
      message: "Đã gửi phản hồi đánh giá!",
    });
  } catch (error) {
    console.error("Review reply PUT error:", error);
    return NextResponse.json({ error: "Lỗi phản hồi đánh giá" }, { status: 500 });
  }
}
