import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";
import { sendDiscordNotification } from "@/lib/discord";

export const dynamic = "force-dynamic";

const MIN_WITHDRAWAL = 50000;

const payoutRequestSchema = z.object({
  amount: z
    .number()
    .min(MIN_WITHDRAWAL, `Số tiền rút tối thiểu là ${MIN_WITHDRAWAL.toLocaleString("vi-VN")}đ`)
    .max(100000000, "Số tiền rút tối đa mỗi lần là 100.000.000đ"),
  bankName: z.string().trim().min(2, "Vui lòng nhập tên ngân hàng / ví").max(80),
  bankAccountNumber: z
    .string()
    .trim()
    .min(4, "Số tài khoản không hợp lệ")
    .max(40),
  bankAccountName: z
    .string()
    .trim()
    .min(2, "Vui lòng nhập tên chủ tài khoản")
    .max(100),
  note: z.string().trim().max(300).optional().nullable(),
});

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json({ error: "Vui lòng đăng nhập" }, { status: 401 });
    }
    if (
      session.role !== "SELLER" &&
      session.role !== "ADMIN" &&
      session.role !== "SUPER_ADMIN"
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const [payouts, feeSetting, wallet] = await Promise.all([
      prisma.sellerPayout.findMany({
        where: { sellerId: session.id },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      prisma.websiteSetting.findUnique({ where: { key: "SELLER_FEE_PERCENT" } }),
      prisma.wallet.findUnique({ where: { userId: session.id } }),
    ]);

    const feePercent = Math.max(
      0,
      Math.min(50, parseFloat(feeSetting?.value ?? "20") ?? 20)
    );

    const pendingTotal = payouts
      .filter((p) => p.status === "PENDING")
      .reduce((sum, p) => sum + p.amount, 0);
    const paidTotal = payouts
      .filter((p) => p.status === "PAID")
      .reduce((sum, p) => sum + p.amount, 0);

    return NextResponse.json({
      walletBalance: wallet?.balance || 0,
      minWithdrawal: MIN_WITHDRAWAL,
      sellerFeePercent: feePercent,
      sellerSharePercent: Math.max(0, 100 - feePercent),
      pendingTotal,
      paidTotal,
      payouts,
    });
  } catch (error) {
    console.error("Seller payouts GET error:", error);
    return NextResponse.json(
      { error: "Không thể tải lịch sử rút tiền" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json({ error: "Vui lòng đăng nhập" }, { status: 401 });
    }
    if (
      session.role !== "SELLER" &&
      session.role !== "ADMIN" &&
      session.role !== "SUPER_ADMIN"
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();
    const parsed = payoutRequestSchema.safeParse({
      ...body,
      amount: Math.round(Number(body?.amount || 0)),
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues?.[0]?.message || "Dữ liệu rút tiền không hợp lệ" },
        { status: 400 }
      );
    }

    const { amount, bankName, bankAccountNumber, bankAccountName, note } =
      parsed.data;
    const payoutCode = `WD-${Date.now().toString().slice(-6)}-${Math.floor(
      100 + Math.random() * 900
    )}`;

    const result = await prisma.$transaction(async (tx) => {
      const wallet = await tx.wallet.findUnique({
        where: { userId: session.id },
      });

      if (!wallet || wallet.balance < amount) {
        throw new Error(
          `Số dư ví không đủ (Khả dụng: ${(wallet?.balance || 0).toLocaleString(
            "vi-VN"
          )}đ, Yêu cầu: ${amount.toLocaleString("vi-VN")}đ)`
        );
      }

      const balanceBefore = wallet.balance;
      const balanceAfter = balanceBefore - amount;

      await tx.wallet.update({
        where: { id: wallet.id },
        data: { balance: balanceAfter },
      });

      const payout = await tx.sellerPayout.create({
        data: {
          payoutCode,
          sellerId: session.id,
          amount,
          bankName,
          bankAccountNumber,
          bankAccountName: bankAccountName.toUpperCase(),
          status: "PENDING",
          note: note || null,
        },
      });

      await tx.walletTransaction.create({
        data: {
          walletId: wallet.id,
          type: "WITHDRAWAL",
          amount: -amount,
          balanceBefore,
          balanceAfter,
          referenceId: payoutCode,
          description: `Rút tiền Seller (${payoutCode}) về ${bankName} - ${bankAccountNumber}`,
          status: "PENDING",
        },
      });

      const admins = await tx.user.findMany({
        where: { role: { in: ["ADMIN", "SUPER_ADMIN"] }, isBanned: false },
        select: { id: true },
      });
      if (admins.length > 0) {
        await tx.notification.createMany({
          data: admins.map((adm) => ({
            userId: adm.id,
            title: `Yêu cầu rút tiền Seller: ${amount.toLocaleString("vi-VN")}đ`,
            message: `${session.displayName} (${session.email}) yêu cầu rút ${amount.toLocaleString(
              "vi-VN"
            )}đ về ${bankName} - ${bankAccountNumber} (${bankAccountName.toUpperCase()}).`,
            type: "WALLET",
            link: "/admin/sellers",
          })),
        });
      }

      return { payout, balanceAfter };
    });

    await sendDiscordNotification({
      title: "💸 Yêu Cầu Rút Tiền Seller Mới",
      description: `Seller **${session.displayName}** vừa tạo lệnh rút tiền chờ duyệt.`,
      level: "WARNING",
      fields: [
        { name: "Mã lệnh", value: result.payout.payoutCode, inline: true },
        { name: "Số tiền", value: `${amount.toLocaleString("vi-VN")}đ`, inline: true },
        { name: "Email Seller", value: session.email, inline: true },
        {
          name: "Ngân hàng nhận",
          value: `${bankName} | \`${bankAccountNumber}\` | ${bankAccountName.toUpperCase()}`,
          inline: false,
        },
      ],
    });

    return NextResponse.json({
      success: true,
      payout: result.payout,
      newBalance: result.balanceAfter,
      message: "Đã gửi yêu cầu rút tiền thành công! Admin sẽ kiểm tra và chuyển khoản sớm nhất.",
    });
  } catch (error: any) {
    console.error("Seller payout POST error:", error);
    return NextResponse.json(
      { error: error.message || "Không thể gửi yêu cầu rút tiền" },
      { status: 400 }
    );
  }
}
