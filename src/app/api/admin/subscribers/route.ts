import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { audit } from "@/lib/audit-log";

export const runtime = "nodejs";

// Subscriber list as CSV (opens in Excel; the BOM keeps Bangla names readable)
export async function GET() {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") return new Response("Forbidden", { status: 403 });

  const rows = await prisma.subscriber.findMany({ orderBy: { createdAt: "asc" } });
  await audit(user, "subscriber.export", null, `${rows.length} row(s)`);
  const cell = (v: string) => {
    const safe = /^[=+\-@]/.test(v) ? `'${v}` : v; // stop Excel treating text as a formula
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const lines = [
    ["Email", "Name", "Language", "Joined"].join(","),
    ...rows.map((r) => [r.email, r.name || "", r.lang, r.createdAt.toISOString().slice(0, 10)].map(cell).join(",")),
  ];
  const date = new Date().toISOString().slice(0, 10);
  return new Response("﻿" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="beprc-subscribers-${date}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
