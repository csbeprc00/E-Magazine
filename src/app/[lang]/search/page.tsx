import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { searchArticles } from "@/lib/queries";
import { CATEGORIES, categoryLabel, isCategory } from "@/lib/categories";
import { formatDate, isLang, num, pick, t } from "@/lib/i18n";
import { stripHtml } from "@/lib/utils";
import { authorNames } from "@/lib/share";

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<{ q?: string; cat?: string }> };

export const metadata: Metadata = { robots: { index: false } };

// results depend on the query, so this page is never cached
export const dynamic = "force-dynamic";

export default async function SearchPage({ params, searchParams }: Props) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const d = t(lang);
  const sp = await searchParams;
  const q = (sp.q || "").trim();
  const cat = isCategory(sp.cat) ? sp.cat : null;
  const results = await searchArticles(q, cat);

  const chip = (key: string | null, label: string) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (key) params.set("cat", key);
    const active = key === cat;
    return (
      <Link
        key={key ?? "all"}
        href={`/${lang}/search${params.size ? `?${params}` : ""}`}
        className={`btn btn-sm ${active ? "btn-active" : "btn-light"}`}
      >
        {label}
      </Link>
    );
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <h1 className="text-2xl font-bold text-brand-dark">{q ? d.searchResults : d.latestArticles}</h1>
      <form action={`/${lang}/search`} className="flex" role="search">
        {cat && <input type="hidden" name="cat" value={cat} />}
        <input
          name="q"
          defaultValue={q}
          placeholder={d.searchPlaceholder}
          aria-label={d.search}
          className="w-full rounded-l-md border border-line bg-white px-4 py-2.5 outline-none focus:border-brand"
        />
        <button className="btn btn-primary rounded-l-none">🔍 {d.search}</button>
      </form>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {chip(null, d.allCategories)}
        {CATEGORIES.map((c) => chip(c.key, c[lang]))}
      </div>

      {results.length === 0 && <p className="rounded-lg bg-white p-6 text-muted">{d.noResults}</p>}

      <ul className="space-y-4">
        {results.map((a) => (
          <li key={a.id} className="relative flex gap-4 rounded-xl border-2 border-line bg-white p-4 shadow-sm transition hover:border-brand hover:shadow-md">
            {(a.coverImage || a.issue.coverImage) && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={(a.coverImage || a.issue.coverImage)!} alt="" loading="lazy" className="hidden h-24 w-20 shrink-0 rounded object-cover sm:block" />
            )}
            <div className="min-w-0">
              {a.category && <span className="text-xs font-bold uppercase text-brand">{categoryLabel(a.category, lang)}</span>}
              <Link href={`/${lang}/issues/${a.issue.slug}/${a.slug}`} className="block text-lg font-bold after:absolute after:inset-0 hover:text-brand-dark">
                {pick(lang, a.titleBn, a.titleEn)}
              </Link>
              <div className="mt-1 text-sm text-muted">
                {authorNames(pick(lang, a.authorBn, a.authorEn)) && <strong className="text-brand-dark">✍ {authorNames(pick(lang, a.authorBn, a.authorEn))} · </strong>}
                {d.issue} {num(lang, a.issue.number, 2)} · {formatDate(lang, a.publishedAt)}
              </div>
              <p className="mt-2 line-clamp-3 text-sm">
                {pick(lang, a.summaryBn, a.summaryEn) || stripHtml(pick(lang, a.bodyBn, a.bodyEn), 200)}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
