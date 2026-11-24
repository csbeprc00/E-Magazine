// Builds the text people see when an issue or item is shared on WhatsApp, e-mail or the phone's share menu.
import { num, pick, t, type Lang } from "./i18n";

type IssueLike = { number: number; titleBn: string; titleEn: string; periodBn: string; periodEn: string };

/** "Name — Designation; Name — Designation" → [{ name, role }] */
export function parseAuthors(author: string | null | undefined): { name: string; role: string }[] {
  if (!author) return [];
  return author
    .split(";")
    .map((a) => a.trim())
    .filter(Boolean)
    .map((a) => {
      const [name, ...role] = a.split(" — ");
      return { name: name.trim(), role: role.join(" — ").trim() };
    });
}

export function authorNames(author: string | null | undefined, max = 3): string {
  const list = parseAuthors(author).map((a) => a.name);
  return list.length > max ? `${list.slice(0, max).join(", ")} +${list.length - max}` : list.join(", ");
}

export function itemShareText(
  lang: Lang,
  opts: { title: string; author?: string | null; summary?: string | null; issue: IssueLike; url: string },
): string {
  const d = t(lang);
  const issueName = `${pick(lang, opts.issue.titleBn, opts.issue.titleEn)} (${pick(lang, opts.issue.periodBn, opts.issue.periodEn)})`;
  const names = authorNames(opts.author);
  const summary = (opts.summary || "").trim();
  const short = summary.length > 160 ? summary.slice(0, 157).replace(/\s+\S*$/, "") + "…" : summary;
  return [
    `📰 *${opts.title}*`,
    names ? `✍️ ${names}` : null,
    `📘 ${issueName}`,
    short ? `\n${short}` : null,
    `\n👉 ${d.readMore}: ${opts.url}`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function issueShareText(lang: Lang, opts: { issue: IssueLike; itemTitles: string[]; url: string }): string {
  const d = t(lang);
  const top = opts.itemTitles.slice(0, 4).map((x) => `• ${x}`);
  return [
    `📘 *${pick(lang, opts.issue.titleBn, opts.issue.titleEn)}*`,
    `🗓 ${pick(lang, opts.issue.periodBn, opts.issue.periodEn)} · ${d.issue} ${num(lang, opts.issue.number, 2)}`,
    top.length ? `\n${d.inThisIssue}:\n${top.join("\n")}` : null,
    `\n👉 ${opts.url}`,
  ]
    .filter(Boolean)
    .join("\n");
}
