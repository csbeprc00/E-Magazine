import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import ShareButtons from "@/components/ShareButtons";
import { getPublishedIssue } from "@/lib/queries";
import { isPreview } from "@/lib/preview";
import { getSettings } from "@/lib/settings";
import { CATEGORIES, categoryLabel } from "@/lib/categories";
import { formatDate, isLang, num, pick, t } from "@/lib/i18n";
import { authorNames, issueShareText } from "@/lib/share";
import { pdfDownloadUrl, readingMinutes, shareImageUrl, siteUrl, stripHtml } from "@/lib/utils";

type Params = Promise<{ lang: string; slug: string }>;
type SP = Promise<{ preview?: string; cat?: string; q?: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { lang, slug } = await params;
  if (!isLang(lang)) return {};
  const issue = await getPublishedIssue(slug);
  if (!issue) return {};
  const title = pick(lang, issue.titleBn, issue.titleEn);
  const description =
    pick(lang, issue.summaryBn, issue.summaryEn) ||
    `${pick(lang, issue.periodBn, issue.periodEn)} — ${issue.articles.map((a) => pick(lang, a.titleBn, a.titleEn)).slice(0, 6).join(" · ")}`;
  const image = issue.pagesRendered > 0 ? { url: shareImageUrl(issue.id, 1), width: 1200, height: 630 } : issue.coverImage ? { url: issue.coverImage } : null;
  return {
    title,
    description,
    alternates: {
      canonical: `/${lang}/issues/${slug}`,
      languages: { bn: `/bn/issues/${slug}`, en: `/en/issues/${slug}` },
    },
    openGraph: { title, description, type: "website", url: `/${lang}/issues/${slug}`, images: image ? [{ ...image, alt: title }] : undefined },
    twitter: { card: image ? "summary_large_image" : "summary", title, description, images: image ? [image.url] : undefined },
  };
}

/** Plain text of an article for searching. */
const searchable = (a: { titleBn: string; titleEn: string | null; authorBn: string | null; authorEn: string | null; section: string | null; summaryBn: string | null; summaryEn: string | null; bodyBn: string | null; bodyEn: string | null }) =>
  [a.titleBn, a.titleEn, a.authorBn, a.authorEn, a.section, a.summaryBn, a.summaryEn, stripHtml(a.bodyBn, 100000), stripHtml(a.bodyEn, 100000)]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

export default async function IssuePage({ params, searchParams }: { params: Params; searchParams: SP }) {
  const { lang, slug } = await params;
  if (!isLang(lang)) notFound();
  const sp = await searchParams;
  const preview = await isPreview(searchParams);
  const issue = await getPublishedIssue(slug, preview);
  if (!issue) notFound();
  const d = t(lang);
  const s = await getSettings();
  const title = pick(lang, issue.titleBn, issue.titleEn);
  const editorial = pick(lang, issue.editorialBn, issue.editorialEn) || pick(lang, s.editorialBoardBn, s.editorialBoardEn);
  const summary = pick(lang, issue.summaryBn, issue.summaryEn);
  const qp = preview ? "?preview=1" : "";
  const canRead = !!issue.pdfUrl || issue.pagesRendered > 0;
  const url = siteUrl(`/${lang}/issues/${issue.slug}`);

  // search and section filter inside this issue
  const query = (sp.q || "").trim().slice(0, 100);
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  const present = CATEGORIES.filter((c) => issue.articles.some((a) => a.category === c.key));
  const cat = present.some((c) => c.key === sp.cat) ? (sp.cat ?? null) : null;
  const items = issue.articles.filter((a) => (!cat || a.category === cat) && (!terms.length || terms.every((w) => searchable(a).includes(w))));
  const href = (key: string | null, keepQuery = true) => {
    const p = new URLSearchParams();
    if (preview) p.set("preview", "1");
    if (key) p.set("cat", key);
    if (keepQuery && query) p.set("q", query);
    return `/${lang}/issues/${issue.slug}${p.size ? `?${p}` : ""}#items`;
  };

  return (
    <div className="space-y-10">
      {preview && <div className="rounded-md bg-amber-100 px-4 py-2 text-center font-semibold text-amber-900">{d.previewBanner}</div>}
      <nav className="no-print flex flex-wrap gap-2">
        <Link href={`/${lang}`} className="btn btn-light btn-sm">⌂ {d.home}</Link>
        <Link href={`/${lang}#archive`} className="btn btn-light btn-sm">☰ {d.allIssues}</Link>
      </nav>

      <section className="grid gap-6 rounded-xl border border-line bg-white p-4 shadow-sm sm:gap-8 sm:p-8 md:grid-cols-[minmax(0,260px)_1fr]">
        <div className="mx-auto w-full max-w-[220px] md:max-w-[260px]">
          {issue.coverImage && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={issue.coverImage} alt={title} className="w-full rounded-md border border-line shadow-md" />
          )}
        </div>
        <div className="min-w-0 space-y-4">
          <div className="text-sm font-semibold uppercase tracking-wide text-brand">
            {d.volume} {num(lang, issue.volume, 2)} · {d.issue} {num(lang, issue.number, 2)}
          </div>
          <h1 className="text-2xl font-bold leading-snug text-brand-dark sm:text-3xl">{title}</h1>
          <p className="text-ink">
            {pick(lang, issue.periodBn, issue.periodEn)}
            <span className="text-muted">
              {" "}· {d.published}: {formatDate(lang, issue.publishedAt)}
              {issue.pageCount ? ` · ${d.pages}: ${num(lang, issue.pageCount)}` : ""}
              {issue.articles.length ? ` · ${num(lang, issue.articles.length)} ${d.items}` : ""}
            </span>
          </p>
          {summary && <p className="text-muted">{summary}</p>}
          <div className="flex flex-wrap gap-2 sm:gap-3">
            {issue.articles.length > 0 && <a href="#items" className="btn btn-primary">☰ {d.inThisIssue}</a>}
            {canRead && <Link href={`/${lang}/issues/${issue.slug}/read${qp}`} className="btn btn-outline">📖 {d.readFullIssue}</Link>}
            {issue.pdfUrl && <a href={pdfDownloadUrl(issue.pdfUrl)!} className="btn btn-light">⬇ {d.downloadPdf}</a>}
          </div>
          <ShareButtons
            url={url}
            title={title}
            text={issueShareText(lang, { issue, itemTitles: issue.articles.map((a) => pick(lang, a.titleBn, a.titleEn)), url })}
            label={d.shareIssue}
            copyLabel={d.copyLink}
            copiedLabel={d.copied}
          />
          {editorial && (
            <details className="rounded-lg border border-line bg-brand-soft/60 p-4">
              <summary className="cursor-pointer font-bold text-brand-dark">{d.editorialBoard}</summary>
              <p className="mt-2 whitespace-pre-line text-sm text-ink">{editorial}</p>
            </details>
          )}
        </div>
      </section>

      <section id="items" className="scroll-mt-6">
        <div className="mb-4 flex flex-col gap-3 border-b-2 border-brand pb-3 sm:flex-row sm:items-end sm:justify-between">
          <h2 className="text-2xl font-bold text-brand-dark">{d.inThisIssue}</h2>
          {issue.articles.length > 0 && (
            <form action={`/${lang}/issues/${issue.slug}#items`} className="flex w-full sm:w-80" role="search">
              {preview && <input type="hidden" name="preview" value="1" />}
              {cat && <input type="hidden" name="cat" value={cat} />}
              <input
                name="q"
                defaultValue={query}
                placeholder={d.searchInIssue}
                aria-label={d.searchInIssue}
                className="min-w-0 flex-1 rounded-l-lg border-2 border-r-0 border-line bg-white px-3 py-2 text-sm outline-none focus:border-brand"
              />
              <button className="btn btn-primary rounded-l-none">🔍</button>
            </form>
          )}
        </div>

        {present.length > 1 && (
          <div className="mb-5 flex gap-2 overflow-x-auto pb-1">
            <Link href={href(null)} className={`btn btn-sm ${!cat ? "btn-active" : "btn-light"}`}>
              {d.allSections} ({num(lang, issue.articles.length)})
            </Link>
            {present.map((c) => (
              <Link key={c.key} href={href(c.key)} className={`btn btn-sm ${cat === c.key ? "btn-active" : "btn-light"}`}>
                {c[lang]} ({num(lang, issue.articles.filter((a) => a.category === c.key).length)})
              </Link>
            ))}
          </div>
        )}

        {query && (
          <div className="mb-4 flex flex-wrap items-center gap-3 text-sm">
            <span>
              {d.searchResults}: <strong>“{query}”</strong> — {num(lang, items.length)} {d.items}
            </span>
            <Link href={href(cat, false)} className="btn btn-light btn-sm">✕ {d.clearSearch}</Link>
          </div>
        )}

        {issue.articles.length === 0 ? (
          <p className="rounded-lg bg-white p-6 text-muted">{d.noArticles}</p>
        ) : items.length === 0 ? (
          <p className="rounded-lg bg-white p-6 text-muted">{d.noResults}</p>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((a) => {
              const link = `/${lang}/issues/${issue.slug}/${a.slug}${qp}`;
              const aTitle = pick(lang, a.titleBn, a.titleEn);
              const body = pick(lang, a.bodyBn, a.bodyEn);
              const excerpt = pick(lang, a.summaryBn, a.summaryEn) || stripHtml(body, 180);
              const label = a.section || categoryLabel(a.category, lang);
              const names = authorNames(pick(lang, a.authorBn, a.authorEn), 2);
              return (
                <article key={a.id} className="group relative flex flex-col overflow-hidden rounded-xl border-2 border-line bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-brand hover:shadow-lg">
                  <div className="relative aspect-[4/3] overflow-hidden bg-brand-soft">
                    {a.coverImage ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={a.coverImage} alt="" loading="lazy" className="h-full w-full object-cover object-top transition duration-300 group-hover:scale-[1.03]" />
                    ) : (
                      <span className="flex h-full items-center justify-center p-6 text-center text-lg font-bold text-brand-dark">{aTitle}</span>
                    )}
                    {label && <span className="absolute left-2 top-2 rounded bg-brand-dark/90 px-2 py-0.5 text-xs font-bold text-white">{label}</span>}
                    {preview && a.status !== "PUBLISHED" && <span className="absolute right-2 top-2 rounded bg-amber-100 px-2 text-xs text-amber-900">Draft</span>}
                  </div>
                  <div className="flex flex-1 flex-col gap-2 p-4">
                    <h3 className="text-lg font-bold leading-snug group-hover:text-brand-dark">
                      {/* the whole card is clickable through this link */}
                      <Link href={link} className="after:absolute after:inset-0">{aTitle}</Link>
                    </h3>
                    {names && (
                      <div className="flex items-center gap-1.5 text-sm font-semibold text-brand-dark">
                        <span aria-hidden>✍</span>
                        <span className="line-clamp-1">{names}</span>
                      </div>
                    )}
                    {excerpt && <p className="line-clamp-3 text-sm text-ink/80">{excerpt}</p>}
                    <div className="mt-auto flex items-center justify-between gap-2 pt-2 text-xs text-muted">
                      <span>
                        {a.pageStart ? `${d.page} ${num(lang, a.pageStart)}${a.pageEnd && a.pageEnd !== a.pageStart ? `–${num(lang, a.pageEnd)}` : ""}` : ""}
                        {body ? ` · ${num(lang, readingMinutes(body))} ${d.minRead}` : ""}
                      </span>
                      <span className="btn btn-soft btn-sm">{d.readMore} →</span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
