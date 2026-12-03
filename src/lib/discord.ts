import { prisma } from "./prisma";

export type DiscordLevel = "SUCCESS" | "INFO" | "WARNING" | "DANGER";

const LEVEL_COLORS: Record<DiscordLevel, number> = {
  SUCCESS: 0x10b981, // Emerald
  INFO: 0x38bdf8,    // Sky
  WARNING: 0xf59e0b, // Amber
  DANGER: 0xef4444,  // Rose
};

export interface DiscordField {
  name: string;
  value: string;
  inline?: boolean;
}

export async function getDiscordWebhookUrl(): Promise<string> {
  if (process.env.DISCORD_WEBHOOK_URL?.trim()) {
    return process.env.DISCORD_WEBHOOK_URL.trim();
  }
  try {
    const setting = await prisma.websiteSetting.findUnique({
      where: { key: "DISCORD_WEBHOOK_URL" },
      select: { value: true },
    });
    return setting?.value?.trim() || "";
  } catch {
    return "";
  }
}

export async function sendDiscordNotification(params: {
  title: string;
  description?: string;
  level?: DiscordLevel;
  fields?: DiscordField[];
  footerText?: string;
}): Promise<{ sent: boolean; reason?: string }> {
  try {
    const webhookUrl = await getDiscordWebhookUrl();
    if (!webhookUrl || !webhookUrl.startsWith("https://discord.com/api/webhooks/")) {
      return { sent: false, reason: "WEBHOOK_NOT_CONFIGURED" };
    }

    const level = params.level || "INFO";
    const embed = {
      title: params.title.slice(0, 240),
      description: params.description ? params.description.slice(0, 1800) : undefined,
      color: LEVEL_COLORS[level],
      fields: (params.fields || []).slice(0, 15).map((f) => ({
        name: f.name.slice(0, 120),
        value: String(f.value || "-").slice(0, 1000),
        inline: Boolean(f.inline),
      })),
      footer: {
        text: params.footerText || "TKSHOP.VN · Real-Time Shop Monitor",
      },
      timestamp: new Date().toISOString(),
    };

    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: "TKSHOP.VN Notify",
        embeds: [embed],
      }),
      signal: AbortSignal.timeout(4500),
    });

    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      console.warn("[Discord Webhook] Non-2xx response:", res.status, txt);
      return { sent: false, reason: `HTTP_${res.status}` };
    }

    return { sent: true };
  } catch (err: any) {
    console.warn("[Discord Webhook] Failed:", err?.message || err);
    return { sent: false, reason: err?.message || "NETWORK_ERROR" };
  }
}
