// /bn/issues/<issue>/<item>/share.jpg — the picture Facebook, WhatsApp, LinkedIn and X show when an item is shared.
// It is drawn once (cover picture + section + title + subtitle + author + issue) and kept in UPLOAD_DIR/share-cards.
import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { getPublishedArticle } from "@/lib/queries";
import { getSettings, DEFAULT_LOGO, safeColor } from "@/lib/settings";
import { categoryLabel } from "@/lib/categories";
import { isLang, num, pick, t } from "@/lib/i18n";
import { parseAuthors } from "@/lib/share";
import { UPLOAD_ROOT } from "@/lib/storage";
import { loadPicture, renderShareCard } from "@/lib/share-card";
import { pageImageUrl, siteUrl, stripHtml } from "@/lib/utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CARD_VERSION = "1"; // change to redraw every saved card after a design change

type Params = Promise<{ lang: string; slug: string; article: string }>;

export async function GET(_req: Request, { params }: { params: Params }) {
  const { lang, slug, article } = await params;
  if (!isLang(lang)) return new Response("Not found", { status: 404 });
  const found = await getPublishedArticle(slug, article);
  if (!found) return new Response("Not found", { status: 404 });
  const { issue, article: a } = found;
  const s = await getSettings();
  const d = t(lang);

  const title = pick(lang, a.titleBn, a.titleEn);
  const subtitle = pick(lang, a.summaryBn, a.summaryEn) || stripHtml(pick(lang, a.bodyBn, a.bodyEn), 220);
  const authors = parseAuthors(pick(lang, a.authorBn, a.authorEn));
  const section = a.section || categoryLabel(a.category, lang) || null;
  const issueLine = `${d.issue} ${num(lang, issue.number, 2)} · ${pick(lang, issue.periodBn, issue.periodEn)}`;
  const siteName = pick(lang, s.siteTitleBn, s.siteTitleEn);
  let domain = "";
  try {
    domain = new URL(siteUrl()).host;
  } catch { /* ignore */ }
  if (/^(localhost|127\.)/.test(domain)) domain = "";

  // cover: the item's own picture, else its first newsletter page, else the issue cover
  const coverUrl =
    a.coverImage ||
    (a.pageStart && issue.pagesRendered >= a.pageStart ? pageImageUrl(issue.id, a.pageStart) : null) ||
    issue.coverImage ||
    (issue.pagesRendered > 0 ? pageImageUrl(issue.id, 1) : null);
  const logoUrl = s.logoUrl || DEFAULT_LOGO;
  const colors = {
    primary: safeColor(s.colorPrimary, "#00A63E"),
    primaryDark: safeColor(s.colorPrimaryDark, "#008532"),
    accent: safeColor(s.colorAccent, "#ED3131"),
  };

  // the saved card is reused until anything shown on it changes
  const key = createHash("sha1")
    .update(JSON.stringify([CARD_VERSION, title, subtitle, authors, section, issueLine, siteName, domain, coverUrl, logoUrl, colors]))
    .digest("hex")
    .slice(0, 16);
  const dir = path.join(UPLOAD_ROOT, "share-cards");
  const prefix = `a${a.id}-${lang}-`;
  const file = path.join(dir, `${prefix}${key}.jpg`);

  let jpg: Buffer | null = null;
  try {
    jpg = await readFile(file);
  } catch {
    try {
      const [cover, logo] = await Promise.all([loadPicture(coverUrl, UPLOAD_ROOT), loadPicture(logoUrl, UPLOAD_ROOT)]);
      jpg = await renderShareCard({ lang, title, subtitle, authors, section, siteName, issueLine, domain, cover, logo, colors });
      await mkdir(dir, { recursive: true });
      await writeFile(file, jpg);
      // remove older cards of this item
      for (const old of await readdir(dir)) {
        if (old.startsWith(prefix) && old !== path.basename(file)) unlink(path.join(dir, old)).catch(() => {});
      }
    } catch (e) {
      console.error("Share card failed", e);
      // fall back to the plain cover picture so the share still has an image
      const fallback = await loadPicture(coverUrl, UPLOAD_ROOT);
      if (!fallback) return new Response("Not found", { status: 404 });
      const type = fallback[0] === 0x89 ? "image/png" : fallback[0] === 0x52 ? "image/webp" : fallback[0] === 0x47 ? "image/gif" : "image/jpeg";
      return new Response(new Uint8Array(fallback), { headers: { "Content-Type": type, "Cache-Control": "public, max-age=600" } });
    }
  }

  return new Response(new Uint8Array(jpg), {
    headers: {
      "Content-Type": "image/jpeg",
      "Content-Length": String(jpg.length),
      "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
