import { NextResponse } from "next/server";
import { getOAuthProvidersStatus } from "@/lib/oauth-config";

export const dynamic = "force-dynamic";

export async function GET() {
  const providers = await getOAuthProvidersStatus();
  return NextResponse.json({ providers });
}
