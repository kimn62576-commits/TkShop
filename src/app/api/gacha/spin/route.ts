import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { executeWheelSpin } from "@/lib/gacha-service";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json({ error: "Vui lòng đăng nhập để quay thưởng!" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const useTicket = body?.useTicket === true ? true : body?.useTicket === false ? false : undefined;

    const result = await executeWheelSpin({
      userId: session.id,
      userDisplayName: session.displayName,
      useTicket,
    });

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Không thể thực hiện lượt quay lúc này" },
      { status: 400 }
    );
  }
}
