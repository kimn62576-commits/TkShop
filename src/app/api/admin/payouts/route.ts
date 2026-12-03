import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminSession } from "@/lib/admin-security";
import { recordAdminLog } from "@/lib/admin-logger";
import { sendDiscordNotification } from "@/lib/discord";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAdminSession(req);
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(req.url);
    const status = (searchParams.get("status") || "ALL").toUpperCase();

    const where: any = {};
    if (status !== "ALL") {
      where.status = status;
    }

    const [payouts, pendingCount] = await Promise.all([
      prisma.sellerPayout.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: 200,
        include: {
          seller: {
            select: {
              id: true,
              email: true,
              profile: { select: { displayName: true } },
              wallet: { select: { balance: true } },
            },
          },
        },
      }),
      prisma.sellerPayout.count({ where: { status: "PENDING" } }),
    ]);

    return NextResponse.json({ payouts, pendingCount });
  } catch (error) {
    console.error("Admin payouts GET error:", error);
    return NextResponse.json(
      { error: "Không thể tải danh sách rút tiền Seller" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdminSession(req);
    if (!auth.ok) return auth.response;
    const { session, ipAddress } = auth;

    const { payoutId, action, adminNote } = await req.json();
    if (!payoutId || !["APPROVE", "REJECT"].includes(action)) {
      return NextResponse.json(
        { error: "Thiếu payoutId hoặc action không hợp lệ" },
        { status: 400 }
      );
    }

    const payout = await prisma.sellerPayout.findUnique({
      where: { id: payoutId },
      include: {
        seller: {
          select: {
            id: true,
            email: true,
            profile: { select: { displayName: true } },
            wallet: true,
          },
        },
      },
    });

    if (!payout) {
      return NextResponse.json(
        { error: "Không tìm thấy lệnh rút tiền" },
        { status: 404 }
      );
    }

    if (payout.status !== "PENDING") {
      return NextResponse.json(
        { error: "Lệnh rút tiền này đã được xử lý trước đó" },
        { status: 400 }
      );
    }

    const now = new Date();
    const noteText =
      typeof adminNote === "string" && adminNote.trim()
        ? adminNote.trim()
        : action === "APPROVE"
          ? `Đã chuyển khoản thành công bởi ${session.displayName}`
          : "Yêu cầu rút tiền bị từ chối và đã hoàn tiền về ví";

    await prisma.$transaction(async (tx) => {
      await tx.sellerPayout.update({
        where: { id: payout.id },
        data: {
          status: action === "APPROVE" ? "PAID" : "REJECTED",
          adminNote: noteText,
          processedAt: now,
          processedBy: session.id,
        },
      });

      await tx.walletTransaction.updateMany({
        where: { referenceId: payout.payoutCode, type: "WITHDRAWAL" },
        data: { status: action === "APPROVE" ? "COMPLETED" : "FAILED" },
      });

      if (action === "REJECT") {
        let wallet = payout.seller.wallet;
        if (!wallet) {
          wallet = await tx.wallet.create({
            data: { userId: payout.sellerId, balance: 0 },
          });
        }
        const before = wallet.balance;
        const after = before + payout.amount;

        await tx.wallet.update({
          where: { id: wallet.id },
          data: { balance: after },
        });

        await tx.walletTransaction.create({
          data: {
            walletId: wallet.id,
            type: "REFUND",
            amount: payout.amount,
            balanceBefore: before,
            balanceAfter: after,
            referenceId: payout.payoutCode,
            description: `Hoàn lại tiền rút (${payout.payoutCode}): ${noteText}`,
            status: "COMPLETED",
          },
        });
      }

      await tx.notification.create({
        data: {
          userId: payout.sellerId,
          title:
            action === "APPROVE"
              ? `Rút tiền thành công: ${payout.amount.toLocaleString("vi-VN")}đ`
              : `Lệnh rút ${payout.payoutCode} bị từ chối`,
          message:
            action === "APPROVE"
              ? `Admin đã chuyển ${payout.amount.toLocaleString(
                  "vi-VN"
                )}đ về ${payout.bankName} - ${payout.bankAccountNumber}. Ghi chú: ${noteText}`
              : `Số tiền ${payout.amount.toLocaleString(
                  "vi-VN"
                )}đ đã được hoàn lại vào Ví Seller. Lý do: ${noteText}`,
          type: action === "APPROVE" ? "SUCCESS" : "WARNING",
          link: "/dashboard/seller",
        },
      });
    });

    await Promise.all([
      recordAdminLog({
        adminId: session.id,
        action: action === "APPROVE" ? "APPROVE_SELLER_PAYOUT" : "REJECT_SELLER_PAYOUT",
        targetType: "PAYOUT",
        targetId: payout.id,
        details: {
          payoutCode: payout.payoutCode,
          sellerEmail: payout.seller.email,
          amount: payout.amount,
          adminNote: noteText,
        },
        ipAddress,
      }),
      sendDiscordNotification({
        title:
          action === "APPROVE"
            ? "✅ Đã Thanh Toán Rút Tiền Seller"
            : "❌ Từ Chối Rút Tiền Seller (Đã Hoàn Ví)",
        level: action === "APPROVE" ? "SUCCESS" : "DANGER",
        fields: [
          { name: "Mã lệnh", value: payout.payoutCode, inline: true },
          {
            name: "Số tiền",
            value: `${payout.amount.toLocaleString("vi-VN")}đ`,
            inline: true,
          },
          { name: "Seller", value: payout.seller.email, inline: true },
          { name: "Ghi chú Admin", value: noteText, inline: false },
        ],
      }),
    ]);

    return NextResponse.json({
      success: true,
      message:
        action === "APPROVE"
          ? "Đã xác nhận thanh toán chuyển khoản cho Seller!"
          : "Đã từ chối và hoàn số dư về ví Seller!",
    });
  } catch (error: any) {
    console.error("Admin payouts POST error:", error);
    return NextResponse.json(
      { error: error.message || "Lỗi xử lý lệnh rút tiền" },
      { status: 500 }
    );
  }
}
