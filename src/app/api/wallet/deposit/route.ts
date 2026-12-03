import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";
import { generateVietQRUrl, getBankBin } from "@/lib/payment/vietqr";
import {
  generateDepositCode,
  getSepayConfig,
  syncDepositWithSepay,
} from "@/lib/payment/sepay";

export const dynamic = "force-dynamic";

const depositSchema = z.object({
  amount: z
    .number()
    .min(20000, "Số tiền nạp tối thiểu là 20.000đ")
    .max(20000000, "Số tiền nạp tối đa là 20.000.000đ"),
  notes: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json(
        { error: "Vui lòng đăng nhập để nạp tiền vào ví" },
        { status: 401 }
      );
    }

    const body = await req.json();
    const validated = depositSchema.safeParse(body);
    if (!validated.success) {
      const msg = validated.error.issues?.[0]?.message || "Số tiền nạp không hợp lệ";
      return NextResponse.json({ error: msg }, { status: 400 });
    }

    const { amount } = validated.data;

    const [provider, sepayCfg] = await Promise.all([
      prisma.paymentProvider.findFirst({
        where: { code: "VIETQR", isActive: true },
      }),
      Promise.resolve(getSepayConfig()),
    ]);

    // Tránh dính số tài khoản mẫu "999988886666" từ database seed
    const dbAccount =
      provider?.bankAccount && provider.bankAccount !== "999988886666"
        ? provider.bankAccount
        : "";
    const dbAccountName =
      provider?.bankAccountName && provider.bankAccountName !== "ROBLOX ASSET MARKETPLACE"
        ? provider.bankAccountName
        : "";

    const bankName = dbAccount ? provider?.bankName || sepayCfg.bankName : sepayCfg.bankName;
    const bankBin = sepayCfg.bankBin || getBankBin(bankName);
    const bankAccount = dbAccount || sepayCfg.bankAccount;
    const bankAccountName = dbAccountName || sepayCfg.bankAccountName;

    // Mã giao dịch chuẩn SePay (tiền tố TKS + 8 chữ số)
    const transactionCode = generateDepositCode();
    const transferContent = transactionCode;

    const qrUrl = generateVietQRUrl({
      bankBin,
      accountNumber: bankAccount,
      accountName: bankAccountName,
      amount,
      transferContent,
    });

    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    const deposit = await prisma.deposit.create({
      data: {
        userId: session.id,
        transactionCode,
        amount,
        provider: "VIETQR",
        qrUrl,
        status: "PENDING",
        bankName,
        bankAccountNumber: bankAccount,
        transferContent,
        expiresAt,
      },
    });

    return NextResponse.json({
      success: true,
      deposit: {
        id: deposit.id,
        transactionCode: deposit.transactionCode,
        amount: deposit.amount,
        qrUrl: deposit.qrUrl,
        bankName: deposit.bankName,
        bankAccountNumber: deposit.bankAccountNumber,
        bankAccountName,
        transferContent: deposit.transferContent,
        expiresAt: deposit.expiresAt,
        status: deposit.status,
      },
    });
  } catch (error) {
    console.error("Deposit creation error:", error);
    return NextResponse.json({ error: "Lỗi tạo yêu cầu nạp tiền" }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const code = searchParams.get("code");

    if (!code) {
      return NextResponse.json({ error: "Thiếu mã giao dịch" }, { status: 400 });
    }

    const cleanCode = code.trim().toUpperCase();

    // Tự động chuyển EXPIRED nếu đơn quá hạn thanh toán
    await prisma.deposit.updateMany({
      where: {
        transactionCode: cleanCode,
        status: "PENDING",
        expiresAt: { lt: new Date() },
      },
      data: {
        status: "EXPIRED",
        adminNotes: "Hết thời gian quét mã QR (quá 15 phút)",
      },
    });

    let deposit = await prisma.deposit.findFirst({
      where: { transactionCode: cleanCode },
      select: {
        id: true,
        transactionCode: true,
        amount: true,
        status: true,
        completedAt: true,
        userId: true,
      },
    });

    if (!deposit) {
      return NextResponse.json(
        { error: "Không tìm thấy mã giao dịch", isCompleted: false },
        { status: 404 }
      );
    }

    // Nếu đơn vẫn PENDING -> chủ động đối soát trực tiếp với SePay API (cơ chế dự phòng song song cùng Webhook)
    if (deposit.status === "PENDING") {
      try {
        const syncRes = await syncDepositWithSepay(deposit);
        if (syncRes.matched) {
          const updated = await prisma.deposit.findUnique({
            where: { id: deposit.id },
            select: {
              id: true,
              transactionCode: true,
              amount: true,
              status: true,
              completedAt: true,
              userId: true,
            },
          });
          if (updated) deposit = updated;
        }
      } catch (syncErr) {
        console.warn("[Deposit Poll] Sync fallback skipped:", syncErr);
      }
    }

    return NextResponse.json({
      success: true,
      deposit,
      isCompleted: deposit.status === "COMPLETED",
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Lỗi kiểm tra trạng thái" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const code = searchParams.get("code")?.trim().toUpperCase();
    if (!code) {
      return NextResponse.json({ error: "Thiếu mã giao dịch" }, { status: 400 });
    }

    const deposit = await prisma.deposit.findFirst({
      where: { transactionCode: code, userId: session.id },
    });

    if (!deposit) {
      return NextResponse.json({ error: "Không tìm thấy lệnh nạp" }, { status: 404 });
    }

    if (deposit.status !== "PENDING") {
      return NextResponse.json({
        success: true,
        deposit,
        message: "Giao dịch đã kết thúc trước đó",
      });
    }

    const updated = await prisma.deposit.update({
      where: { id: deposit.id },
      data: {
        status: "FAILED",
        adminNotes: "Người dùng hủy lệnh nạp trước khi thanh toán",
      },
    });

    return NextResponse.json({ success: true, deposit: updated });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Không thể hủy lệnh nạp" },
      { status: 500 }
    );
  }
}
