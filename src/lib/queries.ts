import "server-only";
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

/** One issue with its articles. With preview = true (logged-in staff only) drafts are included. */
export function getPublishedIssue(slug: string, preview = false) {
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
}

export async function getPublishedArticle(issueSlug: string, articleSlug: string, preview = false) {
  const issue = await getPublishedIssue(issueSlug, preview);
  if (!issue) return null;
  const index = issue.articles.findIndex((a) => a.slug === articleSlug);
  if (index === -1) return null;
  return {
    issue,
    article: issue.articles[index],
    prev: index > 0 ? issue.articles[index - 1] : null,
    next: index < issue.articles.length - 1 ? issue.articles[index + 1] : null,
  };
}

/** Most viewed published articles. */
export function getMostRead(take = 5) {
  return prisma.article.findMany({
    where: {
      status: "PUBLISHED",
      publishedAt: { lte: now() },
      views: { gt: 0 },
      issue: { status: "PUBLISHED", publishedAt: { lte: now() } },
    },
    include: { issue: true },
    orderBy: [{ views: "desc" }, { publishedAt: "desc" }],
    take,
  });
}

/** Search (or, with no search words, the latest articles), optionally limited to one section. */
export function searchArticles(q: string, category?: string | null) {
  const term = q.trim().slice(0, 100);
  return prisma.article.findMany({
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
    include: { issue: true },
    orderBy: [{ publishedAt: "desc" }, { sortOrder: "asc" }],
    take: 40,
  });
}
