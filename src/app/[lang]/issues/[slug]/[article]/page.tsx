import Link from "next/link";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import type { Metadata } from "next";
import ShareButtons from "@/components/ShareButtons";
import ArticleTools from "@/components/ArticleTools";
import ItemTabs from "@/components/ItemTabs";
import { isPreview } from "@/lib/preview";
import { categoryLabel } from "@/lib/categories";
import { prisma } from "@/lib/db";
import { getPublishedArticle } from "@/lib/queries";
import { getSettings } from "@/lib/settings";
import { formatDate, isLang, num, pick, t } from "@/lib/i18n";
import { authorNames, itemShareText, parseAuthors } from "@/lib/share";
import { pageImageUrl, pageRange, readingMinutes, shareImageUrl, siteUrl, stripHtml } from "@/lib/utils";

type Params = Promise<{ lang: string; slug: string; article: string }>;

const BOT_UA = /bot|crawl|spider|slurp|facebookexternalhit|whatsapp|preview|curl|wget|python|headless|lighthouse|k6\/|axios|node-fetch|undici/i;
type SP = Promise<{ preview?: string }>;

type Found = NonNullable<Awaited<ReturnType<typeof getPublishedArticle>>>;

/** Picture used when the item is shared: a 1200×630 crop of its first page, or its main image. */
function shareImage(found: Found): { url: string; width?: number; height?: number } | null {
  const { article: a, issue } = found;
  if (a.source === "auto" && a.pageStart && issue.pagesRendered >= a.pageStart) {
    return { url: shareImageUrl(issue.id, a.pageStart), width: 1200, height: 630 };
  }
  const img = a.coverImage || issue.coverImage;
  return img ? { url: img } : null;
}

/**
 * Items made from an English PDF have no Bangla text, so their /bn and /en pages are the same.
 * Search engines are then pointed to the English page only, so the two don't compete as duplicates.
 */
function searchLang(lang: "bn" | "en", a: Found["article"]): "bn" | "en" {
  const hasBangla = Boolean(a.bodyBn?.trim()) || (a.titleBn.trim() !== (a.titleEn ?? "").trim() && /[\u0980-\u09FF]/.test(a.titleBn));
  const hasEnglish = Boolean(a.bodyEn?.trim()) || /[A-Za-z]/.test(a.titleEn ?? "");
  if (hasBangla && hasEnglish) return lang;
  return hasBangla ? "bn" : "en";
}

/** Text for the Google result snippet: the summary first, then the author. Max ~160 characters. */
function snippet(text: string, author: string | null) {
  const clean = text.replace(/\s+/g, " ").trim();
  const tail = author ? ` — ${author}` : "";
  const room = 158 - tail.length;
  const cut = clean.length > room ? clean.slice(0, clean.lastIndexOf(" ", room - 1) > 80 ? clean.lastIndexOf(" ", room - 1) : room - 1) + "…" : clean;
  return cut + tail;
}

/** Text under the title in social previews: "✍️ Author · summary", max ~200 characters. */
function shareDescription(summary: string, author: string | null) {
  const clean = summary.replace(/\s+/g, " ").trim();
  const head = author ? `✍️ ${author}` : "";
  const text = head && clean ? `${head} · ${clean}` : head || clean;
  if (text.length <= 200) return text;
  const cut = text.lastIndexOf(" ", 198);
  return text.slice(0, cut > 120 ? cut : 198) + "…";
}

function summaryOf(lang: "bn" | "en", a: Found["article"]) {
  return pick(lang, a.summaryBn, a.summaryEn) || stripHtml(pick(lang, a.bodyBn, a.bodyEn), 200);
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { lang, slug, article } = await params;
  if (!isLang(lang)) return {};
  const found = await getPublishedArticle(slug, article);
  if (!found) return {};
  const a = found.article;
  const title = pick(lang, a.titleBn, a.titleEn);
  const names = authorNames(pick(lang, a.authorBn, a.authorEn));
  const description = snippet(summaryOf(lang, a), names);
  const path = `/${lang}/issues/${slug}/${article}`;
  const main = searchLang(lang, a);
  // Designed 1200×630 preview card (cover + title + subtitle + author), drawn by ./share.jpg/route.ts.
  // ?v= changes whenever the item is edited, so Facebook/LinkedIn fetch the new picture.
  const image = {
    url: `/${main}/issues/${slug}/${article}/share.jpg?v=${a.updatedAt.getTime().toString(36)}`,
    width: 1200,
    height: 630,
    type: "image/jpeg",
  };
  // Shown under the title on Facebook, WhatsApp, LinkedIn: author first, then the subtitle/summary.
  const socialDescription = shareDescription(summaryOf(main, a), authorNames(pick(main, a.authorBn, a.authorEn)));
  const socialTitle = pick(main, a.titleBn, a.titleEn);
  const bilingual = main === lang && searchLang(lang === "bn" ? "en" : "bn", a) !== lang;
  const keywords = [a.section, a.category, ...title.split(/[:—–-]/).map((x) => x.trim()).filter((x) => x.length > 3), ...(names ? names.split(/,\s*/) : []), "BEPRC", "Bangladesh energy"]
    .filter((x): x is string => Boolean(x))
    .filter((x, i, all) => all.findIndex((y) => y.toLowerCase() === x.toLowerCase()) === i);
  return {
    title,
    description,
    authors: parseAuthors(pick(lang, a.authorBn, a.authorEn)).map((x) => ({ name: x.name })),
    keywords,
    alternates: bilingual
      ? { canonical: path, languages: { bn: `/bn/issues/${slug}/${article}`, en: `/en/issues/${slug}/${article}`, "x-default": `/en/issues/${slug}/${article}` } }
      : { canonical: `/${main}/issues/${slug}/${article}` },
    openGraph: {
      title: socialTitle,
      description: socialDescription,
      type: "article",
      url: `/${main}/issues/${slug}/${article}`,
      section: a.section || undefined,
      authors: names ? names.split(/,\s*/) : undefined,
      siteName: pick(lang, found.issue.titleBn, found.issue.titleEn),
      publishedTime: a.publishedAt?.toISOString(),
      images: [{ ...image, alt: socialTitle }],
    },
    twitter: { card: "summary_large_image", title: socialTitle, description: socialDescription, images: [{ url: image.url, alt: socialTitle }] },
  };
}

export default async function ArticlePage({ params, searchParams }: { params: Params; searchParams: SP }) {
  const { lang, slug, article } = await params;
  if (!isLang(lang)) notFound();
  const preview = await isPreview(searchParams);
  const found = await getPublishedArticle(slug, article, preview);
  if (!found) notFound();
  const { issue, article: a, prev, next } = found;
  const d = t(lang);
  const s = await getSettings();
  const q = preview ? "?preview=1" : "";

  // simple view counter (does not block the page; previews, search-engine bots and link-preview fetchers are not counted)
  const ua = (await headers()).get("user-agent") || "";
  if (!preview && ua && !BOT_UA.test(ua)) prisma.article.update({ where: { id: a.id }, data: { views: { increment: 1 } } }).catch(() => {});

  const title = pick(lang, a.titleBn, a.titleEn);
  const authors = parseAuthors(pick(lang, a.authorBn, a.authorEn));
  const body = pick(lang, a.bodyBn, a.bodyEn);
  // Bangla page of an article that only exists in English: say so, and mark the text as English
  // so screen readers pronounce it correctly (WCAG 3.1.2).
  const englishOnly = lang === "bn" && !a.bodyBn?.trim() && Boolean(a.bodyEn?.trim());
  const titleLang = lang === "bn" && !/[ঀ-৿]/.test(title) ? "en" : undefined;
  // original newsletter pages of this item (only once the page images are made)
  const pages = pageRange(a.pageStart, a.pageEnd).filter((p) => p <= issue.pagesRendered);
  const url = siteUrl(`/${lang}/issues/${issue.slug}/${a.slug}`);
  const issueTitle = pick(lang, issue.titleBn, issue.titleEn);
  const label = a.section || categoryLabel(a.category, lang);
  const shareText = itemShareText(lang, { title, author: pick(lang, a.authorBn, a.authorEn), summary: summaryOf(lang, a), issue, url });
  const img = shareImage(found);
  const byline = authorNames(pick(lang, a.authorBn, a.authorEn));

  // Structured data so Google understands this page as a news article
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: title,
    description: summaryOf(lang, a),
    image: img ? [/^https?:/.test(img.url) ? img.url : siteUrl(img.url)] : undefined,
    datePublished: a.publishedAt?.toISOString(),
    dateModified: a.updatedAt.toISOString(),
    inLanguage: searchLang(lang, a) === "bn" ? "bn-BD" : "en",
    articleSection: label || undefined,
    keywords: [a.section, a.category, "BEPRC", "Bangladesh energy"].filter(Boolean).join(", "),
    wordCount: body ? stripHtml(body, 1_000_000).split(/\s+/).length : undefined,
    url: siteUrl(`/${searchLang(lang, a)}/issues/${issue.slug}/${a.slug}`),
    author: authors.length ? authors.map((x) => ({ "@type": "Person", name: x.name, jobTitle: x.role || undefined })) : undefined,
    publisher: {
      "@type": "Organization",
      name: pick(lang, s.orgNameBn, s.orgNameEn),
      url: s.mainSiteUrl,
      logo: { "@type": "ImageObject", url: siteUrl(s.logoUrl && !/^https?:/.test(s.logoUrl) ? s.logoUrl : "/beprc-logo.png") },
    },
    isPartOf: { "@type": "PublicationIssue", issueNumber: issue.number, name: issueTitle, url: siteUrl(`/${lang}/issues/${issue.slug}`) },
    mainEntityOfPage: url,
  };

  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: d.home, item: siteUrl(`/${lang}`) },
      { "@type": "ListItem", position: 2, name: issueTitle, item: siteUrl(`/${lang}/issues/${issue.slug}`) },
      { "@type": "ListItem", position: 3, name: title, item: url },
    ],
  };

  const pagesView = pages.length ? (
    <div className="space-y-4 rounded-b-lg rounded-tr-lg bg-[#525659] p-2 sm:p-5">
      <p className="no-print text-center text-xs text-white/80">{d.clickToZoom}</p>
      {pages.map((p) => (
        <a key={p} href={pageImageUrl(issue.id, p)} target="_blank" rel="noopener" className="block">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={pageImageUrl(issue.id, p)}
            alt={`${title} — ${d.page} ${p}`}
            loading={p === pages[0] ? "eager" : "lazy"}
            className="mx-auto w-full max-w-[860px] rounded bg-white shadow-lg"
          />
          <span className="mt-1 block text-center text-xs text-white/70">
            {d.page} {num(lang, p)}
          </span>
        </a>
      ))}
    </div>
  ) : null;

  return (
    <article className="mx-auto max-w-4xl">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd).replace(/</g, "\\u003c") }} />

      {preview && <div className="mb-4 rounded-md bg-amber-100 px-4 py-2 text-center font-semibold text-amber-900">{d.previewBanner}</div>}
      <nav className="no-print mb-5 flex flex-wrap gap-2">
        <Link href={`/${lang}`} className="btn btn-light btn-sm">⌂ {d.home}</Link>
        <Link href={`/${lang}/issues/${issue.slug}${q}`} className="btn btn-light btn-sm">
          ← {d.issue} {num(lang, issue.number, 2)} · {pick(lang, issue.periodBn, issue.periodEn)}
        </Link>
      </nav>

      <header className="space-y-4 border-b border-line pb-6">
        <div className="flex flex-wrap gap-2">
          {label && (
            <Link href={a.category ? `/${lang}/search?cat=${a.category}` : `/${lang}/issues/${issue.slug}`} className="btn btn-soft btn-sm">
              {label}
            </Link>
          )}
          <Link href={`/${lang}/issues/${issue.slug}${q}`} className="btn btn-light btn-sm">📘 {issueTitle}</Link>
        </div>
        <h1 lang={titleLang} className="text-2xl font-bold leading-tight text-ink sm:text-4xl">{title}</h1>
        {englishOnly && (
          <p data-testid="english-only-note" className="rounded-md border border-line bg-white px-3 py-2 text-sm text-muted">
            ℹ এই লেখাটি শুধু ইংরেজিতে প্রকাশিত হয়েছে। <span lang="en">(This article is available in English only.)</span>
          </p>
        )}

        {authors.length > 0 && (
          <div className="flex flex-wrap gap-3">
            {authors.map((x) => (
              <div key={x.name} className="flex items-center gap-3 rounded-lg border-l-4 border-brand bg-brand-soft px-3 py-2">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-bold text-white">
                  {x.name.replace(/^((dr|prof|engr?|md|mr|ms|mrs)\.?\s+)+/i, "").split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}
                </span>
                <span className="min-w-0">
                  <span className="block font-bold leading-tight text-brand-dark">{x.name}</span>
                  {x.role && <span className="block text-sm leading-snug text-muted">{x.role}</span>}
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
          <span>🗓 {formatDate(lang, a.publishedAt)}</span>
          {a.pageStart && (
            <span>
              📄 {d.page} {num(lang, a.pageStart)}
              {a.pageEnd && a.pageEnd !== a.pageStart ? `–${num(lang, a.pageEnd)}` : ""}
            </span>
          )}
          {body && <span>⏱ {num(lang, readingMinutes(body))} {d.minRead}</span>}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <ShareButtons url={url} title={title} author={byline} text={shareText} label={d.shareItem} copyLabel={d.copyLink} copiedLabel={d.copied} />
          {body && <ArticleTools printLabel={d.print} sizeLabel={d.textSize} />}
        </div>
      </header>

      {a.source !== "auto" && a.coverImage && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={a.coverImage} alt={title} className="mt-6 w-full rounded-lg" />
      )}

      <div className="mt-6">
        <ItemTabs
          textLabel={d.readArticle}
          pagesLabel={d.originalPages}
          pages={pagesView}
          text={body ? <div lang={englishOnly ? "en" : undefined} className="article-body rounded-b-lg rounded-tr-lg bg-white p-4 sm:p-8" dangerouslySetInnerHTML={{ __html: body }} /> : null}
        />
        {!body && !pages.length && <p className="rounded-lg bg-white p-6 text-muted">{d.pagesPreparing}</p>}
      </div>

      <div className="mt-8 border-t border-line pt-6">
        <ShareButtons url={url} title={title} author={byline} text={shareText} label={d.shareItem} copyLabel={d.copyLink} copiedLabel={d.copied} />
      </div>

      <nav className="no-print mt-8 grid gap-4 sm:grid-cols-2">
        {prev ? (
          <Link href={`/${lang}/issues/${issue.slug}/${prev.slug}${q}`} className="group rounded-lg border-2 border-line bg-white p-4 shadow-sm transition hover:border-brand hover:shadow-md">
            <div className="text-xs font-semibold text-brand">← {d.previous}</div>
            <div className="font-semibold group-hover:text-brand-dark">{pick(lang, prev.titleBn, prev.titleEn)}</div>
          </Link>
        ) : <span />}
        {next ? (
          <Link href={`/${lang}/issues/${issue.slug}/${next.slug}${q}`} className="group rounded-lg border-2 border-line bg-white p-4 text-right shadow-sm transition hover:border-brand hover:shadow-md">
            <div className="text-xs font-semibold text-brand">{d.next} →</div>
            <div className="font-semibold group-hover:text-brand-dark">{pick(lang, next.titleBn, next.titleEn)}</div>
          </Link>
        ) : <span />}
      </nav>

      <div className="no-print mt-6 text-center">
        <Link href={`/${lang}/issues/${issue.slug}${q}#items`} className="btn btn-outline">← {d.backToIssue}</Link>
      </div>
    </article>
  );
}
