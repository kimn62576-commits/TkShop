import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAdminSession } from "@/lib/admin-security";
import { recordAdminLog } from "@/lib/admin-logger";
import {
  getPartnersConfig,
  resetPartnersConfig,
  savePartnersConfig,
} from "@/lib/partner-service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireAdminSession(req);
  if (!auth.ok) return auth.response;

  const { config, isCustomized } = await getPartnersConfig();
  return NextResponse.json({
    config,
    isCustomized,
  });
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdminSession(req);
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const body = await req.json();

    if (body?.action === "RESET_DEFAULTS") {
      const config = await resetPartnersConfig();
      await recordAdminLog({
        adminId: session.id,
        action: "RESET_PARTNERS_CONFIG",
        targetType: "SETTING",
        details: { partnersCount: config.partners.length },
        ipAddress: req.headers.get("x-forwarded-for"),
      });
      try {
        revalidatePath("/");
      } catch {}

      return NextResponse.json({
        success: true,
        config,
        isCustomized: false,
        message: "Đã khôi phục cấu hình Đối tác mặc định (Hỗ Trợ Roblox Studio Việt Nam).",
      });
    }

    const payload = (body?.config ?? body) as Record<string, unknown>;
    if (Array.isArray(payload?.partners)) {
      const missingName = payload.partners.some(
        (item: unknown) =>
          !item ||
          typeof item !== "object" ||
          !String((item as Record<string, unknown>).name ?? "").trim()
      );
      if (missingName) {
        return NextResponse.json(
          { error: "Vui lòng nhập đầy đủ Tên đối tác / cộng đồng trước khi lưu." },
          { status: 400 }
        );
      }
    }

    const saved = await savePartnersConfig(payload);
    await recordAdminLog({
      adminId: session.id,
      action: "UPDATE_PARTNERS_CONFIG",
      targetType: "SETTING",
      details: {
        enabled: saved.enabled,
        showInFooter: saved.showInFooter,
        partnersCount: saved.partners.length,
        activeCount: saved.partners.filter((p) => p.isActive).length,
      },
      ipAddress: req.headers.get("x-forwarded-for"),
    });

    try {
      revalidatePath("/");
    } catch {}

    return NextResponse.json({
      success: true,
      config: saved,
      isCustomized: true,
      message: "Đã lưu và đồng bộ mục Với Sự Hợp Tác Của lên Trang Chủ & Footer!",
    });
  } catch (error: unknown) {
    console.error("Admin Partners POST error:", error);
    const message =
      error instanceof Error ? error.message : "Không thể lưu cấu hình đối tác";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
