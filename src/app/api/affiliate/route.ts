import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";

export const dynamic = "force-dynamic";

function makeReferralCode(seedName: string) {
  const clean = seedName.replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(0, 4) || "TKS";
  const rand = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `${clean}-${rand}`;
}

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json({ error: "Vui lòng đăng nhập" }, { status: 401 });
    }

    let user = await prisma.user.findUnique({
      where: { id: session.id },
      select: {
        id: true,
        email: true,
        referralCode: true,
        profile: { select: { displayName: true } },
      },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Tự động tạo referralCode nếu tài khoản cũ chưa có
    if (!user.referralCode) {
      const code = makeReferralCode(user.profile?.displayName || user.email.split("@")[0]);
      user = await prisma.user.update({
        where: { id: user.id },
        data: { referralCode: code },
        select: {
          id: true,
          email: true,
          referralCode: true,
          profile: { select: { displayName: true } },
        },
      });
    }

    const [referredUsers, commissions] = await Promise.all([
      prisma.user.findMany({
        where: { referredById: session.id },
        orderBy: { createdAt: "desc" },
        take: 50,
        select: {
          id: true,
          email: true,
          createdAt: true,
          profile: { select: { displayName: true } },
        },
      }),
      prisma.referralCommission.findMany({
        where: { referrerId: session.id },
        orderBy: { createdAt: "desc" },
        take: 50,
        include: {
          buyer: {
            select: {
              email: true,
              profile: { select: { displayName: true } },
            },
          },
        },
      }),
    ]);

    const totalEarned = commissions.reduce((sum, c) => sum + c.commissionAmount, 0);

    return NextResponse.json({
      referralCode: user.referralCode,
      commissionRate: 5,
      invitedCount: referredUsers.length,
      totalOrders: commissions.length,
      totalEarned,
      invitedUsers: referredUsers.map((u) => ({
        id: u.id,
        displayName: u.profile?.displayName || "Thành viên",
        maskedEmail: `${u.email.slice(0, 3)}***@${u.email.split("@")[1] || "mail"}`,
        createdAt: u.createdAt,
      })),
      commissions: commissions.map((c) => ({
        id: c.id,
        orderNumber: c.orderNumber,
        orderAmount: c.orderAmount,
        commissionRate: c.commissionRate,
        commissionAmount: c.commissionAmount,
        buyerName: c.buyer.profile?.displayName || `${c.buyer.email.slice(0, 3)}***`,
        createdAt: c.createdAt,
      })),
    });
  } catch (error) {
    console.error("Affiliate GET error:", error);
    return NextResponse.json({ error: "Không thể tải dữ liệu giới thiệu" }, { status: 500 });
  }
}
