import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Card, Notice, StatusBadge, btnPrimary, btnSecondary } from "@/components/admin/ui";

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const user = await requireUser();
  const { denied } = await searchParams;
  const [issues, published, drafts, views, subscribers, recent, top, latestIssue] = await Promise.all([
    prisma.issue.count(),
    prisma.article.count({ where: { status: "PUBLISHED" } }),
    prisma.article.count({ where: { status: "DRAFT" } }),
    prisma.article.aggregate({ _sum: { views: true } }),
    prisma.subscriber.count(),
    prisma.article.findMany({ orderBy: { updatedAt: "desc" }, take: 6, include: { issue: true } }),
    prisma.article.findMany({ where: { views: { gt: 0 } }, orderBy: { views: "desc" }, take: 6, include: { issue: true } }),
    prisma.issue.findFirst({ orderBy: [{ volume: "desc" }, { number: "desc" }] }),
  ]);

  const stats = [
    { label: "Issues", value: issues, href: "/admin/issues" },
    { label: "Published articles", value: published, href: "/admin/issues" },
    { label: "Drafts waiting", value: drafts, href: "/admin/issues" },
    { label: "Article views", value: views._sum.views ?? 0 },
    ...(user.role === "ADMIN" ? [{ label: "Subscribers", value: subscribers, href: "/admin/subscribers" }] : []),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Welcome, {user.name}</h1>
        <div className="flex gap-2">
          {user.role === "ADMIN" && <Link href="/admin/issues/new" className={btnSecondary}>+ New issue</Link>}
          {latestIssue && <Link href={`/admin/issues/${latestIssue.id}`} className={btnPrimary}>Open latest issue</Link>}
        </div>
      </div>
      {denied && <Notice kind="error">That page is for admins only.</Notice>}
      {user.role === "EDITOR" && (
        <Notice>As an editor you can correct items (title, author, section, text) and preview them. An admin adds issues, splits PDFs and publishes.</Notice>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {stats.map((s) => {
          const body = (
            <>
              <div className="text-sm text-[#5b6660]">{s.label}</div>
              <div className="text-3xl font-bold text-[#008532]">{s.value.toLocaleString("en-US")}</div>
            </>
          );
          return s.href ? (
            <Link key={s.label} href={s.href} className="rounded-lg border border-[#dfe7e1] bg-white p-4 hover:border-[#00A63E]">{body}</Link>
          ) : (
            <div key={s.label} className="rounded-lg border border-[#dfe7e1] bg-white p-4">{body}</div>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Recently edited items">
          {recent.length === 0 ? (
            <p className="text-sm text-[#5b6660]">No articles yet.</p>
          ) : (
            <ul className="divide-y divide-[#eef2ef]">
              {recent.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-2 py-2.5">
                  <div className="min-w-0">
                    <Link href={`/admin/articles/${a.id}`} className="block truncate font-medium hover:text-[#008532]">{a.titleBn}</Link>
                    <div className="text-xs text-[#5b6660]">Issue {a.issue.number} · {a.updatedAt.toLocaleDateString("en-GB")}</div>
                  </div>
                  <StatusBadge status={a.status} />
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Most read">
          {top.length === 0 ? (
            <p className="text-sm text-[#5b6660]">No views yet.</p>
          ) : (
            <ol className="divide-y divide-[#eef2ef]">
              {top.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-2 py-2.5">
                  <Link href={`/admin/articles/${a.id}`} className="min-w-0 truncate font-medium hover:text-[#008532]">{a.titleBn}</Link>
                  <span className="shrink-0 text-sm font-semibold text-[#008532]">{a.views.toLocaleString("en-US")}</span>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>

      <Card title="How to publish a new issue">
        <ol className="list-decimal space-y-1 pl-5 text-sm">
          <li><b>Issues & articles → + New issue</b>: upload the newsletter PDF (or paste its Google Drive link) and click <b>Create issue from PDF</b>.</li>
          <li>Wait 3–5 minutes. The volume, issue number, period, titles, cover, description, editorial board and every item are filled in from the PDF.</li>
          <li>Open any item to correct it, use ↑ ↓ to change the order, and <b>Preview</b> to check the pages.</li>
          <li>If it is still a draft, set the issue to <i>Published</i> and click <b>Publish all</b>. It appears as the <i>Latest Issue</i> on the main page straight away.</li>
          <li>Go to <b>Subscribers</b>, download the list and send the announcement email.</li>
        </ol>
      </Card>
    </div>
  );
}
