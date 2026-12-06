import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { executePackOpen } from "@/lib/gacha-service";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json({ error: "Vui lòng đăng nhập để mở Pack Model!" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const packId = typeof body?.packId === "string" ? body.packId.trim() : "";
    if (!packId) {
      return NextResponse.json({ error: "Thiếu mã Pack cần mở" }, { status: 400 });
    }

    const result = await executePackOpen({
      userId: session.id,
      userDisplayName: session.displayName,
      packId,
      useTicket: body?.useTicket === true,
    });

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Không thể mở Pack Model lúc này" },
      { status: 400 }
    );
  }
}
