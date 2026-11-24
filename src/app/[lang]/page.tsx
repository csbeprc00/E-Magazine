import Link from "next/link";
import { notFound } from "next/navigation";
import IssueCard from "@/components/IssueCard";
import { prisma } from "@/lib/db";
import SubscribeForm from "@/components/SubscribeForm";
import IssueContents from "@/components/IssueContents";
import EditorialBoard from "@/components/EditorialBoard";
import { getMostRead, getPublishedIssues } from "@/lib/queries";
import { categoryLabel } from "@/lib/categories";
import { getSettings } from "@/lib/settings";
import { formatDate, isLang, num, pick, t } from "@/lib/i18n";
import { pdfDownloadUrl } from "@/lib/utils";

export default async function HomePage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const d = t(lang);
  const [issues, s] = await Promise.all([getPublishedIssues(), getSettings()]);
  const latest = issues[0];

  const latestArticles = latest
    ? await prisma.article.findMany({
        where: { issueId: latest.id, status: "PUBLISHED", publishedAt: { lte: new Date() } },
        orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
        select: { slug: true, titleBn: true, titleEn: true, authorBn: true, authorEn: true, section: true, category: true, pageStart: true },
      })
    : [];

  const tagline = pick(lang, s.taglineBn, s.taglineEn);
  const editorial = latest ? pick(lang, latest.editorialBn, latest.editorialEn) || pick(lang, s.editorialBoardBn, s.editorialBoardEn) : "";
  const mostRead = s.showMostRead === "1" ? await getMostRead(5) : [];

  return (
    <div className="space-y-12">
      {tagline && <p className="max-w-3xl text-lg text-muted">{tagline}</p>}

      {!latest && <p className="rounded-lg bg-white p-6 text-muted">{d.noIssues}</p>}

      {latest && (
        <section className="overflow-hidden rounded-xl border border-line bg-brand-soft shadow-sm">
          <div className="grid gap-6 p-5 sm:p-8 md:grid-cols-[minmax(0,280px)_1fr] md:items-center">
            <Link href={`/${lang}/issues/${latest.slug}`} className="mx-auto block w-full max-w-[280px]">
              {latest.coverImage && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={latest.coverImage}
                  alt={pick(lang, latest.titleBn, latest.titleEn)}
                  className="w-full rounded-md border border-line shadow-md"
                />
              )}
            </Link>
            <div className="space-y-4">
              <span className="inline-block rounded bg-accent px-3 py-1 text-sm font-bold text-white">{d.latestIssue}</span>
              <h1 className="text-2xl font-bold leading-snug text-brand-dark sm:text-3xl">
                <Link href={`/${lang}/issues/${latest.slug}`} className="hover:text-brand">
                  {pick(lang, latest.titleBn, latest.titleEn)}
                </Link>
              </h1>
              <p className="text-ink">
                {d.volume} {num(lang, latest.volume, 2)} · {d.issue} {num(lang, latest.number, 2)} ·{" "}
                {pick(lang, latest.periodBn, latest.periodEn)}
                <br />
                <span className="text-muted">
                  {d.published}: {formatDate(lang, latest.publishedAt, false)}
                  {latest.pageCount ? ` · ${d.pages}: ${num(lang, latest.pageCount)}` : ""}
                </span>
              </p>
              {pick(lang, latest.summaryBn, latest.summaryEn) && (
                <p className="text-muted">{pick(lang, latest.summaryBn, latest.summaryEn)}</p>
              )}
              <div className="flex flex-wrap gap-3 pt-1">
                <Link href={`/${lang}/issues/${latest.slug}`} className="btn btn-primary">
                  {d.viewIssue}
                </Link>
                {latest.pdfUrl && (
                  <>
                    <Link href={`/${lang}/issues/${latest.slug}/read`} className="btn btn-outline">
                      {d.readOnline}
                    </Link>
                    <a href={pdfDownloadUrl(latest.pdfUrl)!} className="btn btn-light">
                      {d.downloadPdf}
                    </a>
                  </>
                )}
              </div>
            </div>
          </div>
          {(latestArticles.length > 0 || editorial) && (
            <div className={`grid gap-5 border-t border-line p-4 sm:p-8 ${editorial && latestArticles.length ? "lg:grid-cols-[minmax(0,1fr)_320px]" : ""}`}>
              <IssueContents lang={lang} issueSlug={latest.slug} items={latestArticles} maxHeight="max-h-[24rem] lg:max-h-[26rem]" />
              {editorial && <EditorialBoard title={d.editorialBoard} text={editorial} className="lg:self-start" maxHeight="max-h-[20rem] lg:max-h-[26rem]" hint={d.scrollMore} />}
            </div>
          )}
        </section>
      )}

      {mostRead.length > 0 && (
        <section>
          <h2 className="mb-5 border-b-2 border-brand pb-2 text-2xl font-bold text-brand-dark">{d.mostRead}</h2>
          <ol className="grid gap-3 md:grid-cols-2">
            {mostRead.map((a, i) => (
              <li key={a.id}>
                <Link href={`/${lang}/issues/${a.issue.slug}/${a.slug}`} className="flex h-full items-start gap-4 rounded-lg border border-line bg-white p-4 hover:border-brand">
                  <span className="text-3xl font-bold leading-none text-brand/40">{num(lang, i + 1)}</span>
                  <span className="min-w-0">
                    {a.category && <span className="block text-xs font-bold uppercase text-brand">{categoryLabel(a.category, lang)}</span>}
                    <span className="block font-bold leading-snug">{pick(lang, a.titleBn, a.titleEn)}</span>
                    <span className="mt-1 block text-xs text-muted">
                      {d.issue} {num(lang, a.issue.number, 2)} · {pick(lang, a.issue.periodBn, a.issue.periodEn)}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      )}

      {issues.length > 0 && (
        <section id="archive" className="scroll-mt-6">
          <h2 className="mb-5 border-b-2 border-brand pb-2 text-2xl font-bold text-brand-dark">{d.archive}</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {issues.map((issue) => (
              <IssueCard key={issue.id} issue={issue} lang={lang} />
            ))}
          </div>
        </section>
      )}

      {s.subscribeEnabled === "1" && (
        <SubscribeForm
          lang={lang}
          labels={{ title: d.subscribeTitle, text: d.subscribeText, email: d.yourEmail, name: d.yourName, button: d.subscribe, done: d.subscribed, invalid: d.invalidEmail }}
        />
      )}
    </div>
  );
}
