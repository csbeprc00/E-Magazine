import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { isLang, pick } from "@/lib/i18n";
import { siteUrl, stripHtml } from "@/lib/utils";

export const dynamic = "force-dynamic";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// RSS feed of the latest articles: /bn/feed.xml and /en/feed.xml
export async function GET(_req: Request, { params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) return new Response("Not found", { status: 404 });
  const s = await getSettings();
  const now = new Date();
  const articles = await prisma.article.findMany({
    where: { status: "PUBLISHED", publishedAt: { lte: now }, issue: { status: "PUBLISHED", publishedAt: { lte: now } } },
    include: { issue: true },
    orderBy: { publishedAt: "desc" },
    take: 50,
  });

  const items = articles
    .map((a) => {
      const link = siteUrl(`/${lang}/issues/${a.issue.slug}/${a.slug}`);
      const desc = pick(lang, a.summaryBn, a.summaryEn) || stripHtml(pick(lang, a.bodyBn, a.bodyEn), 300);
      return `<item><title>${esc(pick(lang, a.titleBn, a.titleEn))}</title><link>${link}</link><guid>${link}</guid>${
        a.publishedAt ? `<pubDate>${a.publishedAt.toUTCString()}</pubDate>` : ""
      }<description>${esc(desc)}</description></item>`;
    })
    .join("");

  const xml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${esc(pick(lang, s.siteTitleBn, s.siteTitleEn))}</title><link>${siteUrl(`/${lang}`)}</link><description>${esc(pick(lang, s.taglineBn, s.taglineEn))}</description><language>${lang === "bn" ? "bn-BD" : "en"}</language>${items}</channel></rss>`;

  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, max-age=600" } });
}
