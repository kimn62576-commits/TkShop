import { NextResponse } from "next/server";
import { getPartnersConfig } from "@/lib/partner-service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { config } = await getPartnersConfig();
    const activePartners = config.enabled
      ? config.partners.filter((partner) => partner.isActive)
      : [];

    return NextResponse.json(
      {
        enabled: config.enabled,
        eyebrow: config.eyebrow,
        heading: config.heading,
        subheading: config.subheading,
        showInFooter: config.showInFooter,
        partners: activePartners,
        updatedAt: config.updatedAt,
      },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      }
    );
  } catch (error) {
    console.error("Public partners GET error:", error);
    return NextResponse.json(
      { error: "Không thể tải danh sách đối tác" },
      { status: 500 }
    );
  }
}
