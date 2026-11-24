"use server";

import { headers } from "next/headers";
import { prisma } from "./db";
import { clientIp } from "./client-ip";
import { RateLimiter } from "./rate-limit";

export type SubscribeState = { ok?: boolean; error?: "invalid" | "busy" } | undefined;

// At most 10 sign-ups per address per hour (memory-capped, see RateLimiter).
const limiter = new RateLimiter(10, 60 * 60 * 1000);

/** Public newsletter sign-up. Stores the email; admins export the list from the admin panel. */
export async function subscribeAction(_: SubscribeState, fd: FormData): Promise<SubscribeState> {
  // Hidden field that people never fill in; bots usually do.
  if (String(fd.get("website") || "")) return { ok: true };

  if (!limiter.hit(clientIp(await headers()))) return { error: "busy" };

  const email = String(fd.get("email") || "").trim().toLowerCase().slice(0, 191);
  const name = String(fd.get("name") || "").trim().slice(0, 150) || null;
  const lang = fd.get("lang") === "en" ? "en" : "bn";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "invalid" };

  await prisma.subscriber.upsert({ where: { email }, update: {}, create: { email, name, lang } });
  return { ok: true };
}
