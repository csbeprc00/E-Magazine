import Link from "next/link";
import { num, pick, t, type Lang } from "@/lib/i18n";

type IssueLike = {
  slug: string;
  volume: number;
  number: number;
  titleBn: string;
  titleEn: string;
  periodBn: string;
  periodEn: string;
  coverImage: string | null;
  _count?: { articles: number };
};

export default function IssueCard({ issue, lang }: { issue: IssueLike; lang: Lang }) {
  const d = t(lang);
  const href = `/${lang}/issues/${issue.slug}`;
  return (
    <Link
      href={href}
      className="group flex flex-col overflow-hidden rounded-lg border border-line bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-brand hover:shadow-md"
    >
      <div className="aspect-[5/7] overflow-hidden bg-brand-soft">
        {issue.coverImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={issue.coverImage}
            alt={pick(lang, issue.titleBn, issue.titleEn)}
            loading="lazy"
            className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]"
          />
        ) : (
          <div className="flex h-full items-center justify-center p-4 text-center font-bold text-brand-dark">
            {pick(lang, issue.titleBn, issue.titleEn)}
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3 text-center">
        <div className="font-bold text-brand-dark">
          {d.volume} {num(lang, issue.volume, 2)} · {d.issue} {num(lang, issue.number, 2)}
        </div>
        <div className="text-sm text-muted">{pick(lang, issue.periodBn, issue.periodEn)}</div>
        {issue._count && issue._count.articles > 0 && (
          <div className="mt-auto pt-1 text-xs text-muted">
            {num(lang, issue._count.articles)} {d.articles}
          </div>
        )}
      </div>
    </Link>
  );
}
