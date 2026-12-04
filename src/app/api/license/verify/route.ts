import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function parseJsonStringArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.map((v) => String(v).trim()).filter(Boolean) : [];
  } catch {
    return [];
  }
}

async function handleVerify(key: string, productId?: string | null, placeId?: string | null) {
  const cleanKey = key.trim().toUpperCase();
  if (!cleanKey) {
    return NextResponse.json({ valid: false, reason: "MISSING_LICENSE_KEY" }, { status: 400 });
  }

  const license = await prisma.productLicense.findUnique({
    where: { licenseKey: cleanKey },
    include: {
      product: { select: { id: true, title: true } },
    },
  });

  if (!license) {
    return NextResponse.json({ valid: false, reason: "LICENSE_NOT_FOUND" }, { status: 404 });
  }

  if (productId && license.productId !== productId) {
    return NextResponse.json(
      { valid: false, reason: "PRODUCT_MISMATCH" },
      { status: 403 }
    );
  }

  if (license.status !== "ACTIVE") {
    return NextResponse.json(
      {
        valid: false,
        status: license.status,
        reason: license.revokeReason || `LICENSE_${license.status}`,
      },
      { status: 403 }
    );
  }

  const allowedPlaces = parseJsonStringArray(license.allowedPlaces);
  const cleanPlaceId = placeId ? String(placeId).trim() : "";

  // Kiểm tra PlaceId từ Roblox Server (nếu PlaceId > 0; Studio test cục bộ PlaceId = 0 vẫn cho phép khi đã đăng nhập/test)
  let updatedPlaces = allowedPlaces;
  if (cleanPlaceId && cleanPlaceId !== "0") {
    if (!allowedPlaces.includes(cleanPlaceId)) {
      if (allowedPlaces.length < license.maxPlaces) {
        // Tự động gắn PlaceId đầu tiên vào whitelist cho đến khi đủ quota gói
        updatedPlaces = [...allowedPlaces, cleanPlaceId];
      } else {
        return NextResponse.json(
          {
            valid: false,
            reason: `PLACE_LIMIT_EXCEEDED (Giới hạn tối đa ${license.maxPlaces} Roblox Place cho gói ${license.licenseType})`,
            maxPlaces: license.maxPlaces,
            boundPlaces: allowedPlaces,
          },
          { status: 403 }
        );
      }
    }
  }

  await prisma.productLicense.update({
    where: { id: license.id },
    data: {
      allowedPlaces: JSON.stringify(updatedPlaces),
      lastPlaceId: cleanPlaceId || license.lastPlaceId,
      lastVerifiedAt: new Date(),
      verifyCount: { increment: 1 },
    },
  });

  return NextResponse.json({
    valid: true,
    productTitle: license.product.title,
    licenseType: license.licenseType,
    watermarkCode: license.watermarkCode,
    maxPlaces: license.maxPlaces,
    boundPlaces: updatedPlaces,
    verifyCount: license.verifyCount + 1,
  });
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const key = searchParams.get("key") || "";
    const productId = searchParams.get("productId");
    const placeId = searchParams.get("placeId");
    return await handleVerify(key, productId, placeId);
  } catch (error) {
    console.error("License verify GET error:", error);
    return NextResponse.json({ valid: false, reason: "SERVER_ERROR" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    return await handleVerify(
      String(body?.key || body?.licenseKey || ""),
      body?.productId ? String(body.productId) : null,
      body?.placeId !== undefined ? String(body.placeId) : null
    );
  } catch (error) {
    console.error("License verify POST error:", error);
    return NextResponse.json({ valid: false, reason: "SERVER_ERROR" }, { status: 500 });
  }
}
