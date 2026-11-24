import { stat } from "node:fs/promises";
import { prisma } from "@/lib/db";
import { UPLOAD_ROOT } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Health check for the hosting provider's monitoring (or an uptime checker): 200 when the database
 * answers and the uploads folder is reachable, otherwise 503. Gives no internal details away.
 */
export async function GET() {
  const checks = { database: false, storage: false };
  try {
    await prisma.$queryRaw`SELECT 1`;
    checks.database = true;
  } catch {
    /* reported below */
  }
  try {
    checks.storage = (await stat(UPLOAD_ROOT)).isDirectory();
  } catch {
    /* reported below */
  }
  const ok = checks.database && checks.storage;
  return Response.json({ status: ok ? "ok" : "fail", checks }, { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
