import { headers } from "next/headers";
import { prisma } from "@/lib/db";
import { clientIp } from "@/lib/client-ip";
import { RateLimiter } from "@/lib/rate-limit";

export const runtime = "nodejs";

// Search-engine bots, link-preview fetchers and automated browsers are not counted.
const BOT_UA = /bot|crawl|spider|slurp|facebookexternalhit|whatsapp|preview|curl|wget|python|headless|lighthouse|k6\/|axios|node-fetch|undici/i;
// One view per reader per article per 10 minutes, so reloading doesn't inflate "Most read".
const seen = new RateLimiter(1, 10 * 60 * 1000, 50_000);

/**
 * Counts an article view. Called by the reader's browser after the (cached) article page has loaded,
 * so counting no longer forces every article page to be rendered from scratch.
 */
export async function POST(req: Request) {
  const h = await headers();
  const ua = h.get("user-agent") || "";
  const body = (await req.json().catch(() => null)) as { id?: unknown } | null;
  const id = Number(body?.id);
  if (!Number.isInteger(id) || id <= 0) return new Response(null, { status: 400 });
  if (!ua || BOT_UA.test(ua)) return new Response(null, { status: 204 });
  if (!seen.hit(`${clientIp(h)}:${id}`)) return new Response(null, { status: 204 });
  await prisma.article
    .updateMany({ where: { id, status: "PUBLISHED" }, data: { views: { increment: 1 } } })
    .catch(() => {});
  return new Response(null, { status: 204 });
}
