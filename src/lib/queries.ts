import "server-only";
import { cache } from "react";
import { prisma } from "./db";

const now = () => new Date();

/** Published issues, newest first. */
export function getPublishedIssues() {
  return prisma.issue.findMany({
    where: { status: "PUBLISHED", publishedAt: { lte: now() } },
    orderBy: [{ volume: "desc" }, { number: "desc" }],
    include: {
      _count: { select: { articles: { where: { status: "PUBLISHED", publishedAt: { lte: now() } } } } },
    },
  });
}

/** One issue with its articles. With preview = true (logged-in staff only) drafts are included.
 *  Wrapped in React cache(): generateMetadata and the page share one database round-trip per request. */
export const getPublishedIssue = cache((slug: string, preview = false) => {
  const live = { status: "PUBLISHED", publishedAt: { lte: now() } };
  return prisma.issue.findFirst({
    where: preview ? { slug } : { slug, ...live },
    include: {
      articles: {
        where: preview ? {} : live,
        orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      },
    },
  });
});

/**
 * One article with its issue and its previous/next neighbours. Only the article itself is loaded in
 * full; the other articles of the issue are loaded as slug + titles (not their full text).
 */
export const getPublishedArticle = cache(async (issueSlug: string, articleSlug: string, preview = false) => {
  const live = { status: "PUBLISHED", publishedAt: { lte: now() } };
  const issue = await prisma.issue.findFirst({
    where: preview ? { slug: issueSlug } : { slug: issueSlug, ...live },
    include: {
      articles: {
        where: preview ? {} : live,
        orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
        select: { id: true, slug: true, titleBn: true, titleEn: true },
      },
    },
  });
  if (!issue) return null;
  const index = issue.articles.findIndex((a) => a.slug === articleSlug);
  if (index === -1) return null;
  const article = await prisma.article.findUnique({ where: { id: issue.articles[index].id } });
  if (!article) return null;
  return {
    issue,
    article,
    prev: index > 0 ? issue.articles[index - 1] : null,
    next: index < issue.articles.length - 1 ? issue.articles[index + 1] : null,
  };
});

/**
 * Loads full article rows for the given ids, in that order. Sorting/limiting is done first on ids
 * only, because sorting rows that carry LONGTEXT bodies makes MySQL/MariaDB build on-disk temporary
 * tables (seen during the load test).
 */
async function loadInOrder(ids: number[]) {
  if (!ids.length) return [];
  const rows = await prisma.article.findMany({ where: { id: { in: ids } }, include: { issue: true } });
  const byId = new Map(rows.map((r) => [r.id, r]));
  return ids.map((id) => byId.get(id)).filter((r): r is NonNullable<typeof r> => Boolean(r));
}

/** Most viewed published articles. */
export async function getMostRead(take = 5) {
  const top = await prisma.article.findMany({
    where: {
      status: "PUBLISHED",
      publishedAt: { lte: now() },
      views: { gt: 0 },
      issue: { status: "PUBLISHED", publishedAt: { lte: now() } },
    },
    select: { id: true },
    orderBy: [{ views: "desc" }, { publishedAt: "desc" }],
    take,
  });
  return loadInOrder(top.map((t) => t.id));
}

/** Search (or, with no search words, the latest articles), optionally limited to one section. */
export async function searchArticles(q: string, category?: string | null) {
  const term = q.trim().slice(0, 100);
  const hits = await prisma.article.findMany({
    where: {
      status: "PUBLISHED",
      publishedAt: { lte: now() },
      issue: { status: "PUBLISHED", publishedAt: { lte: now() } },
      ...(category ? { category } : {}),
      ...(term.length >= 2 ? { OR: [
        { titleBn: { contains: term } },
        { titleEn: { contains: term } },
        { summaryBn: { contains: term } },
        { summaryEn: { contains: term } },
        { authorBn: { contains: term } },
        { authorEn: { contains: term } },
        { bodyBn: { contains: term } },
        { bodyEn: { contains: term } },
      ] } : {}),
    },
    select: { id: true },
    orderBy: [{ publishedAt: "desc" }, { sortOrder: "asc" }],
    take: 40,
  });
  return loadInOrder(hits.map((h) => h.id));
}
