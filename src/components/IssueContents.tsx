import Link from "next/link";
import { categoryLabel } from "@/lib/categories";
import { num, pick, t, type Lang } from "@/lib/i18n";
import { parseAuthors } from "@/lib/share";
import ScrollPanel from "./ScrollPanel";

export type ContentsItem = {
  slug: string;
  titleBn: string;
  titleEn: string | null;
  authorBn: string | null;
  authorEn: string | null;
  section: string | null;
  category: string | null;
  pageStart: number | null;
};

/**
 * The issue's table of contents (সূচিপত্র), like the contents page of the printed newsletter:
 * every item with its page number, section and writers.
 * With `maxHeight` (a Tailwind class) the list scrolls inside the box instead of growing the page.
 */
export default function IssueContents({ lang, issueSlug, items, maxHeight }: { lang: Lang; issueSlug: string; items: ContentsItem[]; maxHeight?: string }) {
  const d = t(lang);
  if (!items.length) return null;
  const wrap = (list: React.ReactNode) =>
    maxHeight ? <ScrollPanel label={d.contents} maxHeight={maxHeight}>{list}</ScrollPanel> : list;
  return (
    <section aria-labelledby="toc-heading" className="rounded-xl border border-line bg-white p-4 shadow-sm sm:p-6">
      <h2 id="toc-heading" className="mb-1 flex items-baseline justify-between gap-3 border-b-2 border-brand pb-2">
        <span className="text-xl font-bold text-brand-dark">{d.contents}</span>
        <span className="text-sm text-muted">
          {num(lang, items.length)} {d.items}
          {maxHeight && items.length > 5 && <span className="ml-2 hidden sm:inline">· {d.scrollMore}</span>}
        </span>
      </h2>
      {wrap(
      <ol className="divide-y divide-line">
        {items.map((a) => {
          const authors = parseAuthors(pick(lang, a.authorBn, a.authorEn));
          const label = a.section || categoryLabel(a.category, lang);
          const title = pick(lang, a.titleBn, a.titleEn);
          return (
            <li key={a.slug}>
              <Link
                href={`/${lang}/issues/${issueSlug}/${a.slug}`}
                className="group flex items-start gap-3 rounded-md px-1 py-3 hover:bg-brand-soft sm:gap-4 sm:px-2"
              >
                <span className="w-12 shrink-0 text-center">
                  {a.pageStart ? (
                    <>
                      <span className="block text-xl font-bold leading-none text-brand-dark">{num(lang, a.pageStart)}</span>
                      <span className="block text-[11px] text-muted">{d.page}</span>
                    </>
                  ) : null}
                </span>
                <span className="min-w-0 flex-1">
                  {label && <span className="block text-xs font-semibold uppercase tracking-wide text-accent">{label}</span>}
                  <span className="block font-semibold leading-snug text-ink group-hover:text-brand-dark group-hover:underline">{title}</span>
                  {authors.length > 0 && (
                    <span className="mt-1 block space-y-0.5 text-sm">
                      {authors.map((w) => (
                        <span key={w.name} className="block">
                          <span aria-hidden>✍ </span>
                          <span className="font-semibold text-brand-dark">{w.name}</span>
                          {w.role && <span className="text-muted"> — {w.role}</span>}
                        </span>
                      ))}
                    </span>
                  )}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>,
      )}
    </section>
  );
}
