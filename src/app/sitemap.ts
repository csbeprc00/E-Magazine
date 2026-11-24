import type { MetadataRoute } from "next";
import { prisma } from "@/lib/db";
import { siteUrl } from "@/lib/utils";

export const dynamic = "force-dynamic";

// /sitemap.xml — tells Google about every published issue and article in both languages
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const issues = await prisma.issue.findMany({
    where: { status: "PUBLISHED", publishedAt: { lte: now } },
    select: {
      slug: true,
      updatedAt: true,
      articles: {
        where: { status: "PUBLISHED", publishedAt: { lte: now } },
        select: { slug: true, updatedAt: true, titleBn: true, titleEn: true, bodyBn: true, bodyEn: true },
      },
    },
  });

  const entries: MetadataRoute.Sitemap = [];
  for (const lang of ["bn", "en"]) {
    entries.push({ url: siteUrl(`/${lang}`), changeFrequency: "weekly", priority: 1 });
    for (const issue of issues) {
      entries.push({ url: siteUrl(`/${lang}/issues/${issue.slug}`), lastModified: issue.updatedAt, changeFrequency: "monthly", priority: 0.8 });
      for (const a of issue.articles) {
        // an item that exists in one language only is listed once, in that language (no duplicates)
        const hasBn = Boolean(a.bodyBn?.trim()) || (a.titleBn.trim() !== (a.titleEn ?? "").trim() && /[\u0980-\u09FF]/.test(a.titleBn));
        const hasEn = Boolean(a.bodyEn?.trim()) || /[A-Za-z]/.test(a.titleEn ?? "");
        const langs = hasBn && hasEn ? ["bn", "en"] : [hasBn ? "bn" : "en"];
        if (!langs.includes(lang)) continue;
        entries.push({ url: siteUrl(`/${lang}/issues/${issue.slug}/${a.slug}`), lastModified: a.updatedAt, changeFrequency: "monthly", priority: 0.9 });
      }
    }
  }
  return entries;
}
