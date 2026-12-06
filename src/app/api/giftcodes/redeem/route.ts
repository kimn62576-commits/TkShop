import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { getUserRedeemedGiftcodes, redeemGiftcodeForUser } from "@/lib/giftcode-service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ loggedIn: false, history: [] });
  }

  try {
    const history = await getUserRedeemedGiftcodes(session.id);
    return NextResponse.json({ loggedIn: true, history });
  } catch {
    return NextResponse.json({ loggedIn: true, history: [] });
  }
}

export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json(
      { error: "Vui lòng đăng nhập để nhập Giftcode nhận quà." },
      { status: 401 }
    );
  }

  try {
    const body = await req.json();
    const rawCode = String(body?.code || "");
    const outcome = await redeemGiftcodeForUser({
      userId: session.id,
      userEmail: session.email,
      userDisplayName: session.displayName,
      rawCode,
    });

    return NextResponse.json({
      success: true,
      ...outcome,
      message: `Đổi mã ${outcome.code} thành công! Bạn nhận được ${outcome.rewardText}.`,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Không thể đổi mã Giftcode" },
      { status: 400 }
    );
  }
}
