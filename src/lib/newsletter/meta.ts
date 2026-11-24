import type { Line } from "./split";

/** Issue details read from the newsletter PDF itself, so the admin only has to give the PDF. */
export type IssueMeta = {
  volume: number | null;
  number: number | null;
  periodEn: string | null;
  periodBn: string | null;
  year: number | null;
  /** first month of the period (1–12), used for a sensible publication date */
  startMonth: number | null;
  editorialEn: string | null;
  summaryEn: string | null;
  summaryBn: string | null;
};

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const MONTHS_EN = MONTHS.map((m) => m[0].toUpperCase() + m.slice(1));
const MONTHS_BN = ["জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"];
const MON = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";

const monthIndex = (s: string) => MONTHS.findIndex((m) => m.startsWith(s.toLowerCase().slice(0, 3)));

export function bnDigits(s: string | number) {
  return String(s).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]);
}

function findPeriod(text: string) {
  const range = text.match(new RegExp(`\\b${MON}\\s*[-–—/]\\s*${MON}[,\\s]+((?:19|20)\\d{2})\\b`, "i"));
  if (range) {
    const a = monthIndex(range[1]);
    const b = monthIndex(range[2]);
    const y = Number(range[3]);
    if (a >= 0 && b >= 0) {
      return { a, b, y, en: `${MONTHS_EN[a]}–${MONTHS_EN[b]} ${y}`, bn: `${MONTHS_BN[a]}–${MONTHS_BN[b]} ${bnDigits(y)}` };
    }
  }
  const single = text.match(new RegExp(`\\b${MON}[,\\s]+((?:19|20)\\d{2})\\b`, "i"));
  if (single) {
    const a = monthIndex(single[1]);
    const y = Number(single[2]);
    if (a >= 0) return { a, b: a, y, en: `${MONTHS_EN[a]} ${y}`, bn: `${MONTHS_BN[a]} ${bnDigits(y)}` };
  }
  return null;
}

/* ---------------- editorial board ---------------- */

const HEADING =
  /^(editor[\s-]*in[\s-]*chief|chief editor|head of (the )?editorial board|editorial board( members)?|members? of (the )?editorial board|associate members?|advis[oe]rs?|chief advis[oe]r|patron|chief patron|executive editor|managing editor|editors?|assistant editors?|co-?ordinators?|members?|editorial team|editorial committee|advisory editors?|advisory board|digital content|layout( (&|and) design)?|content (editor|team)|photography|editorial assistants?|sub[- ]?editors?)$/i;
const END = /^(graphics?( design)?|design (&|and) print|printing|printed by|published by|preview|contact( info)?|address|disclaimer)/i;
const EMAIL = /\S+@\S+\.\S+/;

const titleCase = (s: string) => s.replace(/\w\S*/g, (w) => (w === w.toUpperCase() && w.length > 3 ? w[0] + w.slice(1).toLowerCase() : w));

function parseBoard(lines: Line[]): string | null {
  const startIdx = lines.findIndex((l) => /^(editor[\s-]*in[\s-]*chief|chief editor|editorial board( members)?|head of (the )?editorial board)$/i.test(l.text));
  if (startIdx < 0) return null;
  const x0 = lines[startIdx].x;
  const y0 = lines[startIdx].y;
  // same column, below the first heading, read top to bottom
  const col = lines
    .filter((l) => Math.abs(l.x - x0) < 40 && l.y <= y0 + 1)
    .sort((a, b) => b.y - a.y);

  type Group = { heading: string; people: { name: string; role: string[] }[] };
  const groups: Group[] = [];
  for (const l of col) {
    const t = l.text.replace(/^\d+[.)]\s*/, "").trim();
    if (!t) continue;
    if (END.test(t)) break;
    if (EMAIL.test(t) || /^(www\.|https?:)/i.test(t) || /^[+\d][\d\s-]{6,}$/.test(t)) continue;
    if (HEADING.test(t)) {
      groups.push({ heading: titleCase(t), people: [] });
      continue;
    }
    const g = groups[groups.length - 1];
    if (!g) continue;
    const last = g.people[g.people.length - 1];
    const looksRole = /\(|director|secretary|chairman|member|officer|programmer|engineer|professor|manager|analyst|assistant|deputy|ps to|head|chief|consultant|researcher/i.test(t);
    if (last && last.role.length === 0 && looksRole) last.role.push(t);
    else if (last && last.role.length > 0 && looksRole && /^\(|^[a-z]/.test(t)) last.role.push(t);
    else g.people.push({ name: t, role: [] });
  }
  const out = groups
    .filter((g) => g.people.length)
    .map((g) => [g.heading, ...g.people.map((p) => (p.role.length ? `${p.name} — ${p.role.join(" ")}` : p.name))].join("\n"));
  return out.length ? out.join("\n\n") : null;
}

/* ---------------- summary ---------------- */

const SKIP_SUMMARY = /news|gallery|tariff|basic information|energy tree|trend|flyer|interns|r&d|message|governing|governning|editorial|introduction|vision|core activities|meet the|contents/i;

function buildSummary(items: { title: string; section: string | null }[]) {
  const main = items.filter((i) => !SKIP_SUMMARY.test(`${i.section ?? ""} ${i.title}`)).map((i) => i.title.trim()).slice(0, 3);
  if (!main.length) return { en: null, bn: null };
  const list = main.length > 1 ? `${main.slice(0, -1).join("; ")} and ${main[main.length - 1]}` : main[0];
  return {
    en: `In this issue: ${list} — plus national and international energy news and BEPRC activities.`,
    bn: `এই সংখ্যায়: ${main.join("; ")} — সঙ্গে দেশ-বিদেশের জ্বালানি সংবাদ ও বিইপিআরসি-এর কার্যক্রম।`,
  };
}

/** Reads volume, issue number, period and editorial board from the first pages of the PDF. */
export function detectIssueMeta(
  pages: { lines: Line[] }[],
  items: { title: string; section: string | null }[],
): IssueMeta {
  const firstText = pages
    .slice(0, Math.min(6, pages.length))
    .map((p) => p.lines.map((l) => l.text).join("\n"))
    .join("\n");

  const vol = firstText.match(/\bvol(?:ume)?\.?\s*[:#-]?\s*0*(\d{1,3})\b/i);
  const num = firstText.match(/\b(?:issue|no|number)\.?\s*[:#-]?\s*0*(\d{1,3})\b/i);
  const period = findPeriod(firstText);

  let editorialEn: string | null = null;
  for (const p of pages.slice(0, Math.min(8, pages.length))) {
    editorialEn = parseBoard(p.lines);
    if (editorialEn) break;
  }
  const summary = buildSummary(items);

  return {
    volume: vol ? Number(vol[1]) : null,
    number: num ? Number(num[1]) : null,
    periodEn: period?.en ?? null,
    periodBn: period?.bn ?? null,
    year: period?.y ?? null,
    startMonth: period ? period.a + 1 : null,
    editorialEn,
    summaryEn: summary.en,
    summaryBn: summary.bn,
  };
}
