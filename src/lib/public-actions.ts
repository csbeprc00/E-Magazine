"use server";

import { headers } from "next/headers";
import { prisma } from "./db";

export type SubscribeState = { ok?: boolean; error?: "invalid" | "busy" } | undefined;

const recent = new Map<string, number[]>();

/** Public newsletter sign-up. Stores the email; admins export the list from the admin panel. */
export async function subscribeAction(_: SubscribeState, fd: FormData): Promise<SubscribeState> {
  // Hidden field that people never fill in; bots usually do.
  if (String(fd.get("website") || "")) return { ok: true };

  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const now = Date.now();
  const hits = (recent.get(ip) || []).filter((t) => now - t < 60 * 60 * 1000);
  if (hits.length >= 10) return { error: "busy" };
  recent.set(ip, [...hits, now]);

  const email = String(fd.get("email") || "").trim().toLowerCase().slice(0, 191);
  const name = String(fd.get("name") || "").trim().slice(0, 150) || null;
  const lang = fd.get("lang") === "en" ? "en" : "bn";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "invalid" };

  await prisma.subscriber.upsert({ where: { email }, update: {}, create: { email, name, lang } });
  return { ok: true };
}
