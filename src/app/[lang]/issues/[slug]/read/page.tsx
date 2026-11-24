import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getPublishedIssue } from "@/lib/queries";
import { isPreview } from "@/lib/preview";
import { isLang, num, pick, t } from "@/lib/i18n";
import { pageImageUrl, pdfDownloadUrl, pdfEmbedUrl, pdfReadUrl } from "@/lib/utils";

type Params = Promise<{ lang: string; slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { lang, slug } = await params;
  if (!isLang(lang)) return {};
  const issue = await getPublishedIssue(slug);
  if (!issue) return {};
  return {
    title: `${pick(lang, issue.titleBn, issue.titleEn)} — ${t(lang).readerTitle}`,
    alternates: { canonical: `/${lang}/issues/${slug}/read` },
  };
}

// Cached for up to 1 hour and refreshed at once whenever an admin saves (see [lang]/layout.tsx).
export async function generateStaticParams() {
  return [];
}

// Online reader: every page of the issue as an image (e-paper style), or the PDF when page images are not made yet.
export default async function ReaderPage({ params }: { params: Params }) {
  const { lang, slug } = await params;
  if (!isLang(lang)) notFound();
  const preview = await isPreview();
  const issue = await getPublishedIssue(slug, preview);
  if (!issue || (!issue.pdfUrl && !issue.pagesRendered)) notFound();
  const d = t(lang);
  const q = "";
  const pages = Array.from({ length: issue.pagesRendered }, (_, i) => i + 1);
  const itemAt = new Map<number, (typeof issue.articles)[number]>();
  for (const a of issue.articles) if (a.pageStart && !itemAt.has(a.pageStart)) itemAt.set(a.pageStart, a);

  return (
    <div className="space-y-4">
      <nav className="no-print flex flex-wrap gap-2">
        <Link href={`/${lang}`} className="btn btn-light btn-sm">⌂ {d.home}</Link>
        <Link href={`/${lang}/issues/${issue.slug}${q}`} className="btn btn-light btn-sm">
          ← {d.issue} {num(lang, issue.number, 2)}
        </Link>
      </nav>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-brand-dark sm:text-2xl">
          {pick(lang, issue.titleBn, issue.titleEn)}{" "}
          <span className="text-base font-normal text-muted">({pick(lang, issue.periodBn, issue.periodEn)})</span>
        </h1>
        <div className="flex flex-wrap gap-2">
          {issue.pdfUrl && (
            <>
              <a href={pdfReadUrl(issue.pdfUrl)!} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm">
                ⛶ {d.openFull}
              </a>
              <a href={pdfDownloadUrl(issue.pdfUrl)!} className="btn btn-primary btn-sm">
                ⬇ {d.downloadPdf}
              </a>
            </>
          )}
        </div>
      </div>

      {pages.length ? (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
          <aside className="lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:self-start lg:overflow-y-auto">
            <div className="rounded-lg border border-line bg-white p-3">
              <div className="mb-2 font-bold text-brand-dark">{d.contents}</div>
              <ol className="space-y-1 text-sm">
                {issue.articles
                  .filter((a) => a.pageStart)
                  .map((a) => (
                    <li key={a.id}>
                      <a href={`#page-${a.pageStart}`} className="flex items-start justify-between gap-2 rounded-md border border-transparent px-2 py-1.5 hover:border-brand hover:bg-brand-soft">
                        <span>{pick(lang, a.titleBn, a.titleEn)}</span>
                        <span className="shrink-0 rounded bg-brand-soft px-1.5 text-xs text-brand-dark">{num(lang, a.pageStart!)}</span>
                      </a>
                    </li>
                  ))}
              </ol>
            </div>
          </aside>
          <div className="space-y-6 rounded-lg bg-[#525659] p-3 sm:p-6">
            {pages.map((p) => {
              const item = itemAt.get(p);
              return (
                <figure key={p} id={`page-${p}`} className="scroll-mt-4">
                  {item && (
                    <Link
                      href={`/${lang}/issues/${issue.slug}/${item.slug}${q}`}
                      className="mx-auto mb-2 flex max-w-[900px] items-center justify-between gap-3 rounded bg-white/95 px-3 py-1.5 text-sm font-semibold text-brand-dark hover:bg-white"
                    >
                      <span className="truncate">{pick(lang, item.titleBn, item.titleEn)}</span>
                      <span className="shrink-0">{d.readArticle} →</span>
                    </Link>
                  )}
                  <a href={pageImageUrl(issue.id, p)} target="_blank" rel="noopener">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={pageImageUrl(issue.id, p)}
                      alt={`${d.page} ${p}`}
                      loading={p <= 2 ? "eager" : "lazy"}
                      className="mx-auto w-full max-w-[900px] rounded bg-white shadow-lg"
                    />
                  </a>
                  <figcaption className="mt-1 text-center text-xs text-white/70">
                    {d.page} {num(lang, p)} / {num(lang, pages.length)}
                  </figcaption>
                </figure>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-line bg-[#525659] shadow-sm">
          <iframe
            src={pdfEmbedUrl(issue.pdfUrl)!}
            title={pick(lang, issue.titleBn, issue.titleEn)}
            className="block h-[80vh] min-h-[520px] w-full"
            allow="fullscreen"
            loading="lazy"
          />
        </div>
      )}
      <p className="text-center text-sm">
        <Link href={`/${lang}/issues/${issue.slug}${q}`} className="btn btn-outline">← {d.backToIssue}</Link>
      </p>
    </div>
  );
}
