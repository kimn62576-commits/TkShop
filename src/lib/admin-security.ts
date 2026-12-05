import crypto from "crypto";
import jwt from "jsonwebtoken";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "./prisma";
import { getSessionFromRequest } from "./auth";
import { SessionUser } from "@/types";

export const ADMIN_VAULT_COOKIE = "tk_admin_vault";
const ADMIN_VAULT_TTL_SECONDS = 60 * 60 * 4; // 4 giờ

/**
 * Băm mã OTP 6 chữ số của Admin Vault 2FA theo SHA-256 gắn với userId.
 */
export function hashAdminOtpToken(userId: string, otp: string): string {
  const digest = crypto
    .createHash("sha256")
    .update(`tkshop_admin_vault_otp:${userId}:${otp.trim()}`)
    .digest("hex");
  return `ADMIN_2FA:${digest}`;
}

function getAdminVaultSecret(): string {
  if (process.env.ADMIN_VAULT_SECRET) {
    return process.env.ADMIN_VAULT_SECRET;
  }
  const baseSecret =
    process.env.JWT_SECRET || "rbxmarket_fallback_secret_key_2026";
  return crypto
    .createHash("sha256")
    .update(`${baseSecret}:tkshop_admin_vault_2fa_v2`)
    .digest("hex");
}

export interface AdminVaultPayload {
  userId: string;
  role: string;
  tokenVersion: number;
  purpose: "ADMIN_VAULT_2FA";
}

export function signAdminVaultToken(payload: {
  userId: string;
  role: string;
  tokenVersion: number;
}): string {
  return jwt.sign(
    {
      ...payload,
      purpose: "ADMIN_VAULT_2FA",
    },
    getAdminVaultSecret(),
    { expiresIn: ADMIN_VAULT_TTL_SECONDS }
  );
}

export function verifyAdminVaultToken(
  token: string | undefined | null
): AdminVaultPayload | null {
  if (!token) return null;
  try {
    const decoded = jwt.verify(
      token,
      getAdminVaultSecret()
    ) as AdminVaultPayload;
    if (decoded?.purpose !== "ADMIN_VAULT_2FA" || !decoded?.userId) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function verifyVaultCookieValue(
  token: string | undefined | null,
  user: {
    id: string;
    role: string;
    tokenVersion?: number;
    hasAdminPin?: boolean;
  }
): boolean {
  if (user.role !== "ADMIN" && user.role !== "SUPER_ADMIN") return false;
  if (!user.hasAdminPin) return false;
  const payload = verifyAdminVaultToken(token);
  if (!payload) return false;
  if (payload.userId !== user.id) return false;
  if ((payload.tokenVersion ?? 1) !== (user.tokenVersion ?? 1)) return false;
  return true;
}

export function attachAdminVaultCookie(res: NextResponse, token: string) {
  res.cookies.set(ADMIN_VAULT_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: ADMIN_VAULT_TTL_SECONDS,
  });
}

export function clearAdminVaultCookie(res: NextResponse) {
  res.cookies.set(ADMIN_VAULT_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 0,
  });
}

export function getRequestMeta(req: NextRequest): {
  ipAddress: string;
  userAgent: string;
} {
  const forwarded = req.headers.get("x-forwarded-for");
  const realIp = req.headers.get("x-real-ip");
  const rawIp = forwarded ? forwarded.split(",")[0].trim() : realIp?.trim();
  const ipAddress = (rawIp || "unknown").slice(0, 64);
  const userAgent = (req.headers.get("user-agent") || "unknown").slice(0, 240);
  return { ipAddress, userAgent };
}

export async function recordUserSecurityLog(params: {
  userId: string;
  eventType: string;
  status?: "SUCCESS" | "FAILED" | "BLOCKED" | "INFO";
  details?: string | Record<string, unknown> | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}) {
  try {
    await prisma.userSecurityLog.create({
      data: {
        userId: params.userId,
        eventType: params.eventType,
        status: params.status || "INFO",
        details:
          typeof params.details === "string"
            ? params.details
            : params.details
              ? JSON.stringify(params.details)
              : null,
        ipAddress: params.ipAddress || null,
        userAgent: params.userAgent || null,
      },
    });
  } catch (err) {
    console.error("Failed to record user security log:", err);
  }
}

export async function checkAuthRateLimit(params: {
  identifier: string;
  attemptType: "PASSWORD" | "ADMIN_PIN";
  ipAddress: string;
  maxIdentifierAttempts?: number;
  maxIpAttempts?: number;
  windowMinutes?: number;
}): Promise<{
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
  reason?: string;
}> {
  const maxId = params.maxIdentifierAttempts ?? 5;
  const maxIp = params.maxIpAttempts ?? 15;
  const windowMin = params.windowMinutes ?? 15;
  const windowStart = new Date(Date.now() - windowMin * 60 * 1000);

  // Tìm lần thành công gần nhất cho identifier trong cửa sổ thời gian để reset counter sau khi đăng nhập đúng
  const lastSuccess = await prisma.loginAttempt.findFirst({
    where: {
      identifier: params.identifier,
      attemptType: params.attemptType,
      success: true,
      createdAt: { gte: windowStart },
    },
    orderBy: { createdAt: "desc" },
  });

  const idSince =
    lastSuccess && lastSuccess.createdAt > windowStart
      ? lastSuccess.createdAt
      : windowStart;

  const [idFails, ipFails, latestIdFail, latestIpFail] = await Promise.all([
    prisma.loginAttempt.count({
      where: {
        identifier: params.identifier,
        attemptType: params.attemptType,
        success: false,
        createdAt: { gte: idSince },
      },
    }),
    params.ipAddress !== "unknown"
      ? prisma.loginAttempt.count({
          where: {
            ipAddress: params.ipAddress,
            attemptType: params.attemptType,
            success: false,
            createdAt: { gte: windowStart },
          },
        })
      : Promise.resolve(0),
    prisma.loginAttempt.findFirst({
      where: {
        identifier: params.identifier,
        attemptType: params.attemptType,
        success: false,
        createdAt: { gte: idSince },
      },
      orderBy: { createdAt: "desc" },
    }),
    params.ipAddress !== "unknown"
      ? prisma.loginAttempt.findFirst({
          where: {
            ipAddress: params.ipAddress,
            attemptType: params.attemptType,
            success: false,
            createdAt: { gte: windowStart },
          },
          orderBy: { createdAt: "desc" },
        })
      : Promise.resolve(null),
  ]);

  if (idFails >= maxId && latestIdFail) {
    const unlockAt = latestIdFail.createdAt.getTime() + windowMin * 60 * 1000;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((unlockAt - Date.now()) / 1000)
    );
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
      reason: `Tài khoản tạm khóa xác thực ${Math.ceil(retryAfterSeconds / 60)} phút do nhập sai quá ${maxId} lần.`,
    };
  }

  if (ipFails >= maxIp && latestIpFail) {
    const unlockAt = latestIpFail.createdAt.getTime() + windowMin * 60 * 1000;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((unlockAt - Date.now()) / 1000)
    );
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
      reason: `Địa chỉ IP tạm bị chặn ${Math.ceil(retryAfterSeconds / 60)} phút do thử sai quá nhiều lần.`,
    };
  }

  return {
    allowed: true,
    remaining: Math.max(0, maxId - idFails),
    retryAfterSeconds: 0,
  };
}

export async function recordAuthAttempt(params: {
  identifier: string;
  attemptType: "PASSWORD" | "ADMIN_PIN";
  ipAddress: string;
  userAgent: string;
  success: boolean;
  reason?: string;
}) {
  try {
    await prisma.loginAttempt.create({
      data: {
        identifier: params.identifier,
        attemptType: params.attemptType,
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
        success: params.success,
        reason: params.reason || null,
      },
    });
  } catch (err) {
    console.error("Failed to record login attempt:", err);
  }
}

export async function requireAdminSession(
  req: NextRequest,
  options?: { requireSuperAdmin?: boolean }
): Promise<
  | { ok: true; session: SessionUser; ipAddress: string; userAgent: string }
  | { ok: false; response: NextResponse }
> {
  const { ipAddress, userAgent } = getRequestMeta(req);
  const session = await getSessionFromRequest(req);

  if (!session) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Chưa đăng nhập hoặc phiên đã hết hạn" },
        { status: 401 }
      ),
    };
  }

  if (session.role !== "ADMIN" && session.role !== "SUPER_ADMIN") {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Không có quyền truy cập khu vực quản trị" },
        { status: 403 }
      ),
    };
  }

  if (options?.requireSuperAdmin && session.role !== "SUPER_ADMIN") {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Chỉ SUPER_ADMIN mới có quyền thực hiện thao tác này" },
        { status: 403 }
      ),
    };
  }

  const vaultToken = req.cookies.get(ADMIN_VAULT_COOKIE)?.value;
  const vaultValid = verifyVaultCookieValue(vaultToken, session);

  if (!vaultValid) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error:
            "Vui lòng xác thực Mã PIN Bảo Mật 2FA (Admin Vault) trước khi thao tác.",
          code: "ADMIN_VAULT_LOCKED",
          hasAdminPin: Boolean(session.hasAdminPin),
        },
        { status: 423 }
      ),
    };
  }

  return { ok: true, session, ipAddress, userAgent };
}
