import { prisma } from "./prisma";

export const OAUTH_PROVIDERS = [
  "google",
  "discord",
  "github",
  "facebook",
  "microsoft",
] as const;

export type OAuthProvider = (typeof OAUTH_PROVIDERS)[number];

function isRealValue(val: string | undefined | null): boolean {
  const s = (val || "").trim();
  if (!s) return false;
  const lower = s.toLowerCase();
  return (
    !lower.startsWith("your_") &&
    !lower.includes("placeholder") &&
    !lower.includes("example") &&
    s !== "changeme"
  );
}

const ENV_MAP: Record<OAuthProvider, { idKeys: string[]; secretKeys: string[]; dbId: string; dbSecret: string }> = {
  google: {
    idKeys: ["GOOGLE_CLIENT_ID"],
    secretKeys: ["GOOGLE_CLIENT_SECRET"],
    dbId: "OAUTH_GOOGLE_CLIENT_ID",
    dbSecret: "OAUTH_GOOGLE_CLIENT_SECRET",
  },
  discord: {
    idKeys: ["DISCORD_CLIENT_ID"],
    secretKeys: ["DISCORD_CLIENT_SECRET"],
    dbId: "OAUTH_DISCORD_CLIENT_ID",
    dbSecret: "OAUTH_DISCORD_CLIENT_SECRET",
  },
  github: {
    idKeys: ["GITHUB_CLIENT_ID"],
    secretKeys: ["GITHUB_CLIENT_SECRET"],
    dbId: "OAUTH_GITHUB_CLIENT_ID",
    dbSecret: "OAUTH_GITHUB_CLIENT_SECRET",
  },
  facebook: {
    idKeys: ["FACEBOOK_CLIENT_ID", "FACEBOOK_APP_ID"],
    secretKeys: ["FACEBOOK_CLIENT_SECRET", "FACEBOOK_APP_SECRET"],
    dbId: "OAUTH_FACEBOOK_CLIENT_ID",
    dbSecret: "OAUTH_FACEBOOK_CLIENT_SECRET",
  },
  microsoft: {
    idKeys: ["MICROSOFT_CLIENT_ID"],
    secretKeys: ["MICROSOFT_CLIENT_SECRET"],
    dbId: "OAUTH_MICROSOFT_CLIENT_ID",
    dbSecret: "OAUTH_MICROSOFT_CLIENT_SECRET",
  },
};

async function readDbSettingsMap(keys: string[]): Promise<Record<string, string>> {
  try {
    const rows = await prisma.websiteSetting.findMany({
      where: { key: { in: keys } },
      select: { key: true, value: true },
    });
    return Object.fromEntries(rows.map((r) => [r.key, r.value]));
  } catch {
    return {};
  }
}

export async function getOAuthProviderCredentials(
  provider: OAuthProvider
): Promise<{ clientId: string; clientSecret: string; configured: boolean }> {
  const spec = ENV_MAP[provider];
  const dbMap = await readDbSettingsMap([spec.dbId, spec.dbSecret]);

  let clientId = (dbMap[spec.dbId] || "").trim();
  if (!isRealValue(clientId)) {
    clientId = spec.idKeys.map((k) => process.env[k] || "").find((v) => isRealValue(v))?.trim() || "";
  }

  let clientSecret = (dbMap[spec.dbSecret] || "").trim();
  if (!isRealValue(clientSecret)) {
    clientSecret =
      spec.secretKeys.map((k) => process.env[k] || "").find((v) => isRealValue(v))?.trim() || "";
  }

  return {
    clientId,
    clientSecret,
    configured: isRealValue(clientId) && isRealValue(clientSecret),
  };
}

export async function getOAuthProvidersStatus(): Promise<Record<OAuthProvider, boolean>> {
  const allKeys = Object.values(ENV_MAP).flatMap((x) => [x.dbId, x.dbSecret]);
  const dbMap = await readDbSettingsMap(allKeys);

  const result = {} as Record<OAuthProvider, boolean>;
  for (const p of OAUTH_PROVIDERS) {
    const spec = ENV_MAP[p];
    const idVal =
      (isRealValue(dbMap[spec.dbId]) ? dbMap[spec.dbId] : "") ||
      spec.idKeys.map((k) => process.env[k] || "").find((v) => isRealValue(v)) ||
      "";
    const secVal =
      (isRealValue(dbMap[spec.dbSecret]) ? dbMap[spec.dbSecret] : "") ||
      spec.secretKeys.map((k) => process.env[k] || "").find((v) => isRealValue(v)) ||
      "";
    result[p] = isRealValue(idVal) && isRealValue(secVal);
  }
  return result;
}
