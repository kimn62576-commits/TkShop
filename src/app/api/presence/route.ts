import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";
import { getRequestMeta } from "@/lib/admin-security";

export const dynamic = "force-dynamic";

const VISITOR_COOKIE = "tk_visitor_id";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const rawPath = typeof body?.path === "string" ? body.path : "/";
    const cleanPath = rawPath.slice(0, 200) || "/";

    const { ipAddress, userAgent } = getRequestMeta(req);
    const session = await getSessionFromRequest(req);

    let sessionKey =
      req.cookies.get(VISITOR_COOKIE)?.value ||
      (typeof body?.sessionKey === "string" ? body.sessionKey.slice(0, 80) : "");

    let shouldSetCookie = false;
    if (!sessionKey || sessionKey.length < 8) {
      sessionKey = crypto.randomUUID();
      shouldSetCookie = true;
    }

    const now = new Date();
    const isAdmin =
      session?.role === "ADMIN" || session?.role === "SUPER_ADMIN";

    await prisma.activeVisitor.upsert({
      where: { sessionKey },
      update: {
        userId: session?.id || null,
        path: cleanPath,
        ipAddress,
        userAgent,
        isAdmin,
        lastSeenAt: now,
      },
      create: {
        sessionKey,
        userId: session?.id || null,
        path: cleanPath,
        ipAddress,
        userAgent,
        isAdmin,
        lastSeenAt: now,
      },
    });

    if (session?.id) {
      await prisma.user.update({
        where: { id: session.id },
        data: {
          lastSeenAt: now,
          lastIp: ipAddress,
        },
      });
    }

    // Dọn bớt bản ghi visitor cũ hơn 24 giờ (~5% mỗi nhịp để giữ bảng nhẹ)
    if (Math.random() < 0.05) {
      const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
      await prisma.activeVisitor
        .deleteMany({
          where: { lastSeenAt: { lt: cutoff } },
        })
        .catch(() => null);
    }

    const res = NextResponse.json({ ok: true, serverTime: now.toISOString() });
    if (shouldSetCookie) {
      res.cookies.set(VISITOR_COOKIE, sessionKey, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
    }
    return res;
  } catch (error) {
    console.error("Presence heartbeat error:", error);
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
