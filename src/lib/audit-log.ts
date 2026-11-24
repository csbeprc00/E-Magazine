import "server-only";
import { headers } from "next/headers";
import { prisma } from "./db";
import { clientIp } from "./client-ip";

type Who = { id: number; email: string } | null;

/**
 * Records an admin-panel action (who, what, when, from where). Logging must never break the
 * action itself, so failures are only written to the server log.
 */
export async function audit(who: Who, action: string, target?: string | number | null, detail?: string | null) {
  try {
    let ip: string | null = null;
    try {
      ip = clientIp(await headers());
    } catch {
      /* called outside a request */
    }
    await prisma.auditLog.create({
      data: {
        userId: who?.id ?? null,
        userEmail: who?.email?.slice(0, 191) ?? null,
        action: action.slice(0, 60),
        target: target == null ? null : String(target).slice(0, 191),
        detail: detail ? detail.slice(0, 2000) : null,
        ip,
      },
    });
  } catch (e) {
    console.error("audit log failed", action, e);
  }
}
