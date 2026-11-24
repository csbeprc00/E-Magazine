import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { deleteSubscriberAction } from "@/app/admin/actions";
import { Card, Notice, btnPrimary, inputCls } from "@/components/admin/ui";

type Props = { searchParams: Promise<{ q?: string; deleted?: string }> };

export default async function SubscribersPage({ searchParams }: Props) {
  await requireAdmin();
  const { q = "", deleted } = await searchParams;
  const where = q ? { OR: [{ email: { contains: q } }, { name: { contains: q } }] } : {};
  const [total, list] = await Promise.all([
    prisma.subscriber.count(),
    prisma.subscriber.findMany({ where, orderBy: { createdAt: "desc" }, take: 500 }),
  ]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Subscribers ({total})</h1>
        <a href="/api/admin/subscribers" className={btnPrimary}>⬇ Download Excel/CSV</a>
      </div>
      {deleted && <Notice>Removed.</Notice>}
      <Notice>
        People who signed up on the public site. When a new issue is out, download the list and send the announcement from the office email (use BCC).
      </Notice>
      <Card>
        <form className="mb-4 flex gap-2">
          <input name="q" defaultValue={q} placeholder="Search email or name" className={`${inputCls} mt-0`} />
          <button className="rounded-md border px-4 text-sm font-semibold hover:border-[#00A63E]">Search</button>
        </form>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-[#5b6660]">
              <tr><th className="py-2">Email</th><th>Name</th><th>Language</th><th>Joined</th><th></th></tr>
            </thead>
            <tbody className="divide-y divide-[#eef2ef]">
              {list.map((s) => (
                <tr key={s.id}>
                  <td className="py-2">{s.email}</td>
                  <td>{s.name}</td>
                  <td>{s.lang === "en" ? "English" : "বাংলা"}</td>
                  <td>{s.createdAt.toLocaleDateString("en-GB")}</td>
                  <td className="text-right">
                    <form action={deleteSubscriberAction}>
                      <input type="hidden" name="id" value={s.id} />
                      <button className="rounded-md border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50">Remove</button>
                    </form>
                  </td>
                </tr>
              ))}
              {list.length === 0 && <tr><td colSpan={5} className="py-6 text-center text-[#5b6660]">No subscribers yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
