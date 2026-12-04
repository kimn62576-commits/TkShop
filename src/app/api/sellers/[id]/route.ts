import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const sellerId = params.id;
    const session = await getSessionFromRequest(req);

    const seller = await prisma.user.findUnique({
      where: { id: sellerId },
      select: {
        id: true,
        role: true,
        isBanned: true,
        createdAt: true,
        profile: {
          select: {
            displayName: true,
            robloxUsername: true,
            avatarUrl: true,
            bio: true,
          },
        },
        _count: {
          select: { sellerFollowers: true },
        },
      },
    });

    if (!seller || seller.isBanned) {
      return NextResponse.json({ error: "Không tìm thấy cửa hàng Seller" }, { status: 404 });
    }

    const [products, existingFollow] = await Promise.all([
      prisma.product.findMany({
        where: { sellerId, status: "PUBLISHED" },
        orderBy: { salesCount: "desc" },
        include: {
          category: { select: { name: true, slug: true } },
          images: { orderBy: { sortOrder: "asc" }, take: 2 },
        },
      }),
      session
        ? prisma.sellerFollow.findUnique({
            where: {
              followerId_sellerId: { followerId: session.id, sellerId },
            },
          })
        : Promise.resolve(null),
    ]);

    const totalSales = products.reduce((sum, p) => sum + (p.salesCount || 0), 0);
    const avgRating =
      products.length > 0
        ? Number(
            (products.reduce((sum, p) => sum + (p.ratingAverage || 5), 0) / products.length).toFixed(1)
          )
        : 5.0;

    return NextResponse.json({
      seller: {
        id: seller.id,
        role: seller.role,
        joinedAt: seller.createdAt,
        displayName: seller.profile?.displayName || "Creator Studio",
        robloxUsername: seller.profile?.robloxUsername || null,
        avatarUrl: seller.profile?.avatarUrl || null,
        bio: seller.profile?.bio || "Nhà sáng tạo tài nguyên chính hãng tại TKSHOP.VN",
        followersCount: seller._count.sellerFollowers,
        totalSales,
        avgRating,
        productCount: products.length,
        isFollowing: Boolean(existingFollow),
      },
      products,
    });
  } catch (error) {
    console.error("Seller profile GET error:", error);
    return NextResponse.json({ error: "Không thể tải trang Seller" }, { status: 500 });
  }
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json({ error: "Vui lòng đăng nhập để theo dõi Seller" }, { status: 401 });
    }

    const sellerId = params.id;
    if (sellerId === session.id) {
      return NextResponse.json({ error: "Không thể tự theo dõi chính mình" }, { status: 400 });
    }

    const existing = await prisma.sellerFollow.findUnique({
      where: {
        followerId_sellerId: { followerId: session.id, sellerId },
      },
    });

    if (existing) {
      await prisma.sellerFollow.delete({ where: { id: existing.id } });
    } else {
      await prisma.sellerFollow.create({
        data: { followerId: session.id, sellerId },
      });
    }

    const count = await prisma.sellerFollow.count({ where: { sellerId } });
    return NextResponse.json({
      success: true,
      following: !existing,
      followersCount: count,
    });
  } catch (error) {
    console.error("Seller follow POST error:", error);
    return NextResponse.json({ error: "Không thể cập nhật theo dõi" }, { status: 500 });
  }
}
