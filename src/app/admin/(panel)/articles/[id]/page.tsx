import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import ArticleForm from "@/components/admin/ArticleForm";
import { StatusBadge, btnSecondary } from "@/components/admin/ui";
import { dateInput } from "@/lib/utils";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> };

export default async function EditArticlePage({ params, searchParams }: Props) {
  const user = await requireUser();
  const id = Number((await params).id);
  const { saved } = await searchParams;
  const article = Number.isInteger(id) ? await prisma.article.findUnique({ where: { id }, include: { issue: true } }) : null;
  if (!article) notFound();
  const issues = await prisma.issue.findMany({ orderBy: [{ volume: "desc" }, { number: "desc" }] });
  const isAdmin = user.role === "ADMIN";
  const live = article.status === "PUBLISHED" && article.issue.status === "PUBLISHED";

  return (
    <div className="space-y-4">
      <Link href={`/admin/issues/${article.issueId}`} className={btnSecondary}>
        ← Issue {article.issue.number}
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">
          Edit item <StatusBadge status={article.status} />
        </h1>
        <div className="flex flex-wrap gap-2">
          <a href={`${live ? "" : "/api/admin/preview?path="}/bn/issues/${article.issue.slug}/${article.slug}`} target="_blank" className={btnSecondary}>
            {live ? "View" : "Preview"} বাংলা ↗
          </a>
          <a href={`${live ? "" : "/api/admin/preview?path="}/en/issues/${article.issue.slug}/${article.slug}`} target="_blank" className={btnSecondary}>
            {live ? "View" : "Preview"} English ↗
          </a>
        </div>
      </div>

      <ArticleForm
        saved={!!saved}
        isAdmin={isAdmin}
        readOnly={!isAdmin && article.status === "PUBLISHED"}
        issues={issues.map((i) => ({ id: i.id, label: `Vol ${i.volume} · Issue ${i.number} — ${i.periodEn}` }))}
        article={{
          id: article.id,
          issueId: article.issueId,
          slug: article.slug,
          titleBn: article.titleBn,
          titleEn: article.titleEn,
          summaryBn: article.summaryBn,
          summaryEn: article.summaryEn,
          bodyBn: article.bodyBn,
          bodyEn: article.bodyEn,
          authorBn: article.authorBn,
          authorEn: article.authorEn,
          coverImage: article.coverImage,
          category: article.category,
          section: article.section,
          pageStart: article.pageStart,
          pageEnd: article.pageEnd,
          sortOrder: article.sortOrder,
          status: article.status,
          publishedAt: dateInput(article.publishedAt),
        }}
      />

    </div>
  );
}
