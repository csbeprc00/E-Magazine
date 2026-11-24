import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { Card, inputCls } from "@/components/admin/ui";

type Props = { searchParams: Promise<{ q?: string; page?: string }> };

const PAGE_SIZE = 100;

/** Read-only list of admin-panel actions: logins, publishing, deletions, settings and user changes. */
export default async function AuditPage({ searchParams }: Props) {
  await requireAdmin();
  const { q = "", page = "1" } = await searchParams;
  const p = Math.max(1, parseInt(page, 10) || 1);
  const term = q.trim().slice(0, 100);
  const where = term
    ? { OR: [{ action: { contains: term } }, { userEmail: { contains: term } }, { target: { contains: term } }, { ip: { contains: term } }] }
    : {};
  const [total, rows] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({ where, orderBy: { id: "desc" }, take: PAGE_SIZE, skip: (p - 1) * PAGE_SIZE }),
  ]);
  const fmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", dateStyle: "medium", timeStyle: "medium" });
  const link = (n: number) => `?${new URLSearchParams({ ...(term ? { q: term } : {}), page: String(n) })}`;

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Audit log ({total})</h1>
      <p className="text-sm text-[#5b6660]">
        Every login, failed login, publish, delete, upload, settings change and user change. Entries cannot be edited or removed from the admin panel.
        Times are Bangladesh time.
      </p>
      <Card>
        <form className="mb-4 flex gap-2">
          <input name="q" defaultValue={term} placeholder="Search action, email, item or IP" aria-label="Search the audit log" className={`${inputCls} mt-0`} />
          <button className="rounded-md border px-4 text-sm font-semibold hover:border-[#008532]">Search</button>
        </form>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-[#5b6660]">
              <tr><th className="py-2 pr-3">When</th><th className="pr-3">Who</th><th className="pr-3">Action</th><th className="pr-3">Item</th><th className="pr-3">Details</th><th>IP</th></tr>
            </thead>
            <tbody className="divide-y divide-[#eef2ef]">
              {rows.map((r) => (
                <tr key={r.id} className={r.action.startsWith("login.") ? "text-[#9b1c1c]" : ""}>
                  <td className="whitespace-nowrap py-2 pr-3">{fmt.format(r.createdAt)}</td>
                  <td className="pr-3">{r.userEmail || "—"}</td>
                  <td className="pr-3 font-mono text-xs">{r.action}</td>
                  <td className="pr-3">{r.target || ""}</td>
                  <td className="max-w-md break-words pr-3 text-[#5b6660]">{r.detail || ""}</td>
                  <td className="font-mono text-xs">{r.ip || ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && <p className="py-6 text-center text-[#5b6660]">Nothing recorded yet.</p>}
        </div>
        <div className="mt-4 flex gap-2 text-sm">
          {p > 1 && <a className="rounded-md border px-3 py-1" href={link(p - 1)}>← Newer</a>}
          {p * PAGE_SIZE < total && <a className="rounded-md border px-3 py-1" href={link(p + 1)}>Older →</a>}
        </div>
      </Card>
    </div>
  );
}
