// Server-only: posts staff notifications to a Discord channel through a webhook.
// Set DISCORD_WEBHOOK_URL (Discord → channel settings → Integrations → Webhooks → Copy URL).
// A failed notification is logged and never stops the booking or review that triggered it.

type Field = { name: string; value: string; inline?: boolean };

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

export async function notifyDiscord(
  title: string,
  fields: Field[],
  color = 0xe4402f,
  url?: string,
) {
  const webhook = process.env["DISCORD_WEBHOOK_URL"];
  if (!webhook) {
    console.warn("DISCORD_WEBHOOK_URL is not set; skipping notification:", title);
    return;
  }
  try {
    const res = await fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        allowed_mentions: { parse: [] }, // guest text must never ping @everyone
        embeds: [
          {
            title: clip(title, 256),
            url,
            color,
            fields: fields
              .filter((f) => f.value)
              .map((f) => ({ ...f, name: clip(f.name, 256), value: clip(f.value, 1024) })),
            timestamp: new Date().toISOString(),
          },
        ],
      }),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok)
      console.error("Discord notification failed:", res.status, await res.text().catch(() => ""));
  } catch (e) {
    console.error("Discord notification failed:", e);
  }
}
