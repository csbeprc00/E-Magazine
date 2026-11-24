import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Notice, StatusBadge, btnPrimary } from "@/components/admin/ui";

export default async function IssuesPage({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  const user = await requireUser();
  const { deleted } = await searchParams;
  const issues = await prisma.issue.findMany({
    orderBy: [{ volume: "desc" }, { number: "desc" }],
    include: { _count: { select: { articles: true } } },
  });

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Issues</h1>
        {user.role === "ADMIN" && <Link href="/admin/issues/new" className={btnPrimary}>+ New issue</Link>}
      </div>
      {deleted && <Notice>Deleted.</Notice>}
      {/* phones: cards */}
      <div className="space-y-3 md:hidden">
        {issues.map((i) => (
          <Link key={i.id} href={`/admin/issues/${i.id}`} className="flex items-center gap-3 rounded-lg border border-[#dfe7e1] bg-white p-3 active:bg-[#eef8f1]">
            {i.coverImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={i.coverImage} alt="" className="h-20 w-14 shrink-0 rounded border object-cover" />
            ) : (
              <div className="h-20 w-14 shrink-0 rounded border bg-[#f6f8f7]" />
            )}
            <div className="min-w-0 flex-1">
              <div className="font-semibold">Vol {i.volume} · Issue {i.number}</div>
              <div className="truncate text-xs text-[#5b6660]">{i.titleEn}</div>
              <div className="mt-1 text-xs text-[#5b6660]">{i.periodEn} · {i._count.articles} items</div>
              <div className="mt-1"><StatusBadge status={i.status} /></div>
            </div>
            <span className="shrink-0 rounded-md bg-[#008532] px-3 py-1.5 text-xs font-semibold text-white">Open</span>
          </Link>
        ))}
        {issues.length === 0 && <p className="rounded-lg border bg-white p-6 text-center text-[#5b6660]">No issues yet.</p>}
      </div>
      <div className="hidden overflow-x-auto rounded-lg border border-[#dfe7e1] bg-white md:block">
        <table className="w-full text-sm">
          <thead className="bg-[#f6f8f7] text-left text-[#5b6660]">
            <tr>
              <th className="p-3">Cover</th>
              <th className="p-3">Issue</th>
              <th className="p-3">Period</th>
              <th className="p-3">Articles</th>
              <th className="p-3">Status</th>
              <th className="p-3"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#eef2ef]">
            {issues.map((i) => (
              <tr key={i.id}>
                <td className="p-3">
                  {i.coverImage && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={i.coverImage} alt="" className="h-16 w-12 rounded border object-cover" />
                  )}
                </td>
                <td className="p-3">
                  <div className="font-semibold">Vol {i.volume} · Issue {i.number}</div>
                  <div className="text-xs text-[#5b6660]">{i.titleEn}</div>
                </td>
                <td className="p-3">{i.periodEn}</td>
                <td className="p-3">{i._count.articles}</td>
                <td className="p-3"><StatusBadge status={i.status} /></td>
                <td className="p-3 text-right">
                  <Link href={`/admin/issues/${i.id}`} className="inline-block rounded-md bg-[#008532] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#006b28]">Open</Link>
                </td>
              </tr>
            ))}
            {issues.length === 0 && (
              <tr><td colSpan={6} className="p-6 text-center text-[#5b6660]">No issues yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
