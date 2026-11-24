// Splits a newsletter PDF into items (articles) using its "Table of Contents" page.
// Works on the text layer with pdf.js, so it needs no external programs.
import { makeLigatureFixer } from "./ligatures";
import { detectIssueMeta, type IssueMeta } from "./meta";

/* eslint-disable @typescript-eslint/no-explicit-any */

export type Line = { text: string; size: number; x: number; y: number; right: number; page: number };

export type SplitItem = {
  section: string | null;
  title: string;
  printedPage: number;
  pageStart: number;
  pageEnd: number;
  summary: string;
  bodyHtml: string;
  category: string | null;
  /** "Name — Designation; Name — Designation" or null */
  author: string | null;
};

export type SplitResult = {
  numPages: number;
  tocPage: number | null;
  pageOffset: number;
  items: SplitItem[];
  warnings: string[];
  /** volume, number, period, editorial board… read from the PDF */
  meta: IssueMeta;
};

type PdfDoc = any;

export async function loadPdf(data: Uint8Array): Promise<PdfDoc> {
  const pdfjs: any = await import("pdfjs-dist/legacy/build/pdf.mjs");
  return pdfjs.getDocument({
    data,
    disableFontFace: true,
    useSystemFonts: false,
    isEvalSupported: false,
    verbosity: 0,
  }).promise;
}

/* ------------------------------------------------------------------ text lines */

async function pageLines(doc: PdfDoc, pageNo: number): Promise<{ lines: Line[]; height: number; width: number }> {
  const page = await doc.getPage(pageNo);
  const vp = page.getViewport({ scale: 1 });
  const tc = await page.getTextContent();
  const lines: Line[] = [];
  let cur: Line | null = null;
  let lastEnd = 0;
  for (const it of tc.items as any[]) {
    if (typeof it.str !== "string") continue;
    const str: string = it.str;
    const size = Math.hypot(it.transform[2], it.transform[3]) || Math.abs(it.transform[3]) || 10;
    const x = it.transform[4];
    const y = it.transform[5];
    const w = it.width || 0;
    if (!str.trim()) {
      if (cur && it.hasEOL) {
        lines.push(cur);
        cur = null;
      } else if (cur && str.length && !cur.text.endsWith(" ")) {
        cur.text += " "; // an explicit space between words
        lastEnd = x + w;
      }
      continue;
    }
    const sameLine = cur && Math.abs(y - cur.y) < Math.max(cur.size, size) * 0.45 && x >= lastEnd - cur.size * 0.6;
    if (cur && sameLine) {
      const gap = x - lastEnd;
      const needSpace = gap > cur.size * 0.12 && !cur.text.endsWith(" ") && !str.startsWith(" ");
      cur.text += (needSpace ? " " : "") + str;
      cur.right = Math.max(cur.right, x + w);
      cur.size = Math.max(cur.size, size);
    } else {
      if (cur) lines.push(cur);
      cur = { text: str, size, x, y, right: x + w, page: pageNo };
    }
    lastEnd = x + w;
    if (it.hasEOL && cur) {
      lines.push(cur);
      cur = null;
    }
  }
  if (cur) lines.push(cur);
  for (const l of lines) l.text = l.text.replace(/\s+/g, " ").trim();
  page.cleanup();
  return { lines: lines.filter((l) => l.text), height: vp.height, width: vp.width };
}

const norm = (s: string) => s.toLowerCase().replace(/[\d\s]+/g, " ").replace(/[^\p{L} ]/gu, "").trim();
const isNum = (s: string) => /^\d{1,3}$/.test(s.trim());

/* -------------------------------------------------------------- contents page */

type TocEntry = { section: string | null; title: string; printed: number };

function findTocPage(pages: { lines: Line[] }[]): number | null {
  let best: { page: number; score: number } | null = null;
  for (let i = 0; i < Math.min(pages.length, 10); i++) {
    const lines = pages[i].lines;
    const heading = lines.some((l) => /^(table of\s*)?contents$|^সূচি(পত্র)?$/i.test(l.text.trim()));
    const mention = /\btable of contents\b|\bcontents\b|সূচিপত্র/i.test(lines.map((l) => l.text).join(" "));
    if (!heading && !mention) continue;
    const nums = lines.filter((l) => isNum(l.text) || /\s\d{1,3}$/.test(l.text)).length;
    if (nums < 4) continue;
    const words = lines.reduce((n, l) => n + l.text.split(" ").length, 0);
    // a contents page has many page numbers and few words
    const score = (heading ? 100 : 0) + nums * 5 - words / 20;
    if (!best || score > best.score) best = { page: i + 1, score };
  }
  return best?.page ?? null;
}

function parseToc(lines: Line[], pageHeight: number): TocEntry[] {
  // ignore header/footer bands and the big "Table of Contents" title
  const body = lines.filter(
    (l) =>
      l.y > 60 &&
      l.y < pageHeight - 60 &&
      l.size < 30 &&
      !/^(table of)?\s*contents?$|^table of$|^contents$/i.test(l.text) &&
      !/\bvolume\s*\d+|\bissue\s*\d+\s*$|^energized bangladesh$|^beprc newsletter$/i.test(l.text),
  );
  type Row = { text: string; size: number; y: number; num: number | null };
  const rows: Row[] = [];
  const numbers: { n: number; y: number }[] = [];
  for (const l of body) {
    if (isNum(l.text)) {
      numbers.push({ n: Number(l.text), y: l.y });
      continue;
    }
    const m = l.text.match(/^(.*\S)\s+(\d{1,3})$/);
    if (m && m[1].length > 2) rows.push({ text: m[1], size: l.size, y: l.y, num: Number(m[2]) });
    else rows.push({ text: l.text, size: l.size, y: l.y, num: null });
  }
  // merge rows printed on the same baseline (a title split into two pieces)
  rows.sort((a, b) => b.y - a.y);
  const merged: Row[] = [];
  for (const r of rows) {
    const last = merged[merged.length - 1];
    if (last && Math.abs(last.y - r.y) < 2 && Math.abs(last.size - r.size) < 1) {
      last.text += " " + r.text;
      last.num = last.num ?? r.num;
    } else merged.push({ ...r });
  }
  // attach stand-alone page numbers to the nearest row
  for (const n of numbers) {
    let best: Row | null = null;
    let bestD = Infinity;
    for (const r of merged) {
      const d = Math.abs(r.y - n.y);
      if (d < bestD) {
        bestD = d;
        best = r;
      }
    }
    if (best && bestD < 18 && best.num === null) best.num = n.n;
  }
  if (!merged.length) return [];

  // two font sizes: section labels (bigger) and titles (smaller)
  const sizes = merged.map((r) => r.size);
  const big = Math.max(...sizes);
  const small = Math.min(...sizes);
  const cut = big - small > 1.5 ? (big + small) / 2 : Infinity;

  const entries: TocEntry[] = [];
  let label: string | null = null;
  let labelEntry: TocEntry | null = null;
  let pendingTitles: string[] = [];
  for (const r of merged) {
    const isLabel = r.size >= cut;
    if (isLabel) {
      label = r.text;
      pendingTitles = [];
      labelEntry = null;
      if (r.num !== null) {
        labelEntry = { section: r.text, title: r.text, printed: r.num };
        entries.push(labelEntry);
      }
      continue;
    }
    // a title row
    if (r.num !== null) {
      const title = [...pendingTitles, r.text].join(" & ");
      pendingTitles = [];
      entries.push({ section: label, title, printed: r.num });
      labelEntry = null;
    } else if (labelEntry && labelEntry.title === labelEntry.section) {
      labelEntry.title = r.text; // label had the page number, this row is its title
    } else if (labelEntry) {
      labelEntry.title += " " + r.text; // title continues on the next line
    } else {
      pendingTitles.push(r.text);
    }
  }
  return entries.filter((e) => e.printed > 0);
}

/* ----------------------------------------------------------------- categories */

export function guessCategory(section: string | null, title: string): string | null {
  const s = `${section || ""} ${title}`.toLowerCase();
  if (/message|editorial|editor/.test(s)) return "message";
  if (/research|\bintern(s|’s|'s|ship)?\b/.test(s)) return "research";
  if (/opinion/.test(s)) return "opinion";
  if (/recent issue/.test(s)) return "recent";
  if (/analytical/.test(s)) return "analytical";
  if (/tech|re article|storage/.test(s)) return "tech";
  if (/special|featured|potential resource/.test(s)) return "feature";
  if (/news|event/.test(s)) return "news";
  if (/trend|energy tree|r&d|policy/.test(s)) return "trends";
  if (/gallery|photo|glimpse/.test(s)) return "gallery";
  if (/information|tariff|glance|governing|body|core|activities|status|flyer/.test(s)) return "info";
  return null;
}

/* ---------------------------------------------------------------------- body */

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function similar(a: string, b: string) {
  const na = norm(a);
  const nb = norm(b);
  if (!na || !nb) return false;
  return na === nb || (na.length > 12 && (nb.includes(na) || na.includes(nb)));
}

const words = (s: string) => norm(s).split(" ").filter(Boolean);

function buildBody(lines: Line[], title: string, section: string | null = null): { html: string; summary: string } {
  // words of the title and section: big decorative copies of them inside the article are skipped
  const titleWords = new Set([...words(title), ...words(section || ""), "and", "the", "of", "a", "an", "in", "to", "for"]);
  if (!lines.length) return { html: "", summary: "" };
  // the most common font size (by characters) is the body text size
  const weight = new Map<number, number>();
  for (const l of lines) {
    const k = Math.round(l.size * 2) / 2;
    weight.set(k, (weight.get(k) || 0) + l.text.length);
  }
  const bodySize = [...weight.entries()].sort((a, b) => b[1] - a[1])[0][0];

  // typical distance between lines and typical line width of body text
  const diffs: number[] = [];
  const widths: number[] = [];
  for (let i = 1; i < lines.length; i++) {
    const a = lines[i - 1];
    const b = lines[i];
    if (a.page === b.page && Math.abs(a.size - bodySize) < 1 && Math.abs(b.size - bodySize) < 1) {
      const d = a.y - b.y;
      if (d > 0 && d < bodySize * 3) diffs.push(d);
    }
    if (Math.abs(b.size - bodySize) < 1) widths.push(b.right - b.x);
  }
  diffs.sort((a, b) => a - b);
  widths.sort((a, b) => a - b);
  const lineGap = diffs[Math.floor(diffs.length / 2)] || bodySize * 1.3;
  const fullWidth = widths[Math.floor(widths.length * 0.8)] || 200;

  const blocks: { tag: "p" | "h2" | "h3"; text: string }[] = [];
  let para = "";
  let prev: Line | null = null;
  let titleSkipped = false;
  const flush = () => {
    if (para.trim()) blocks.push({ tag: "p", text: para.trim() });
    para = "";
  };

  for (const l of lines) {
    const ratio = l.size / bodySize;
    if (ratio < 0.8) continue; // captions, labels inside pictures, footers
    if (ratio >= 1.2 && l.text.length < 160) {
      flush();
      if ((!titleSkipped && similar(l.text, title)) || words(l.text).every((w) => titleWords.has(w))) {
        titleSkipped = true;
        prev = null;
        continue;
      }
      const tag = ratio >= 1.6 ? "h2" : "h3";
      const last = blocks[blocks.length - 1];
      if (last && last.tag === tag && prev && prev.page === l.page && Math.abs(prev.size - l.size) < 0.6 && prev.y - l.y < l.size * 1.8) {
        last.text += " " + l.text; // heading continues on next line
      } else blocks.push({ tag, text: l.text });
      prev = l;
      continue;
    }
    if (prev && Math.abs(prev.size - bodySize) < 1 && para) {
      const samePage = prev.page === l.page;
      const down = prev.y - l.y;
      const newColumn = !samePage || down < -lineGap || l.x > prev.right + 5;
      const endsSentence = /[.!?:”"’)]$/.test(para);
      const prevShort = prev.right - prev.x < fullWidth * 0.75;
      let breakPara = false;
      if (newColumn) breakPara = endsSentence && prevShort;
      else if (down > lineGap * 1.45) breakPara = true;
      else if (endsSentence && prevShort) breakPara = true;
      if (breakPara) flush();
    } else if (prev && prev.size !== l.size) {
      flush();
    }
    if (/^[•●▪■◆\-–]\s/.test(l.text) && para) flush();
    if (para.endsWith("-") && /^[a-z]/.test(l.text)) para = para.slice(0, -1) + l.text;
    else para += (para ? " " : "") + l.text;
    prev = l;
  }
  flush();

  const html = blocks
    .filter((b) => b.text.length > 1)
    .map((b) => `<${b.tag}>${esc(b.text)}</${b.tag}>`)
    .join("\n");
  const firstPara = blocks.find((b) => b.tag === "p" && b.text.length > 80)?.text || "";
  const summary = firstPara.length > 240 ? firstPara.slice(0, 237).replace(/\s+\S*$/, "") + "…" : firstPara;
  return { html, summary };
}

/* -------------------------------------------------------------------- authors */

const DESIG =
  /\b(engineer|engr?\.|professor|prof\.|director|correspondent|researcher|consultant|member|analyst|expert|chairman|editor|secretary|investigator|lecturer|scientist|student|department|dept\.|university|ceo|chief|manager|specialist|advis[eo]r|fellow|journalist|columnist|intern|officer|head|reporter|founder|president|coordinator)\b/i;
const HONORIFIC = /^(dr|prof|engr?|md|mr|ms|mrs)\.?\s+/i;
const NOT_A_NAME = /\b(beprc|newsletter|article|project|title|performance|division|department|university|ministry|energy|power|news|research|bangladesh|limited|ltd|company|figure|table|source|institution|implementing|organization|organisation)\b/i;

function looksLikeName(t: string): boolean {
  const s = t.replace(/[,;]\s*$/, "").trim();
  const words = s.split(/\s+/);
  if (words.length < 2 || words.length > 7 || s.length > 48) return false;
  if (/\d/.test(s) || NOT_A_NAME.test(s)) return false;
  let rest = s;
  while (HONORIFIC.test(rest)) rest = rest.replace(HONORIFIC, "");
  if (DESIG.test(rest)) return false;
  return /^(?:(?:dr|prof|engr?|md|mr|ms|mrs)\.?\s+)*[A-Z][\w.'’-]*(?:\s+[A-Z][\w.'’-]*){0,5}(?:\s+(?:ndc|NDC|PhD|phd))?$/.test(s);
}

function cleanName(t: string) {
  return t.replace(/^by\s+/i, "").replace(/[,;]\s*$/, "").replace(/\s+/g, " ").trim();
}

function designationAfter(lines: Line[], k: number): string {
  const parts: string[] = [];
  for (let j = k + 1; j < Math.min(lines.length, k + 3); j++) {
    const t = lines[j].text.trim();
    if (!t || t.length > 70 || looksLikeName(t)) break;
    if (/^[^a-z]*[A-Z]{3,}[^a-z]*$/.test(t)) break; // an ALL-CAPS heading, not a designation
    const prev = parts[parts.length - 1] || "";
    if (j === k + 1 ? !DESIG.test(t) && !/^[A-Z]/.test(t) : !prev.endsWith("&") && !/(department|university|buet|kuet|mist|beprc|ltd|limited|bangladesh)/i.test(t)) break;
    parts.push(t.replace(/,\s*$/, ""));
    if (/[.!?]$/.test(t)) break;
  }
  return parts.reduce((acc, p) => (acc ? (acc.endsWith("&") ? `${acc} ${p}` : `${acc}, ${p}`) : p), "").slice(0, 110);
}

/** Finds the author(s) of an article: "By …" lines, name + designation sign-offs, "Principal Investigator" boxes. */
function detectAuthors(first: Line[], last: Line[], category: string | null, title: string): string | null {
  if (["news", "info", "gallery", "trends"].includes(category || "")) return null;
  if (/\b(body|governing|gallery|contents)\b/i.test(title)) return null;
  const found = new Map<string, string>();
  const add = (name: string, desig: string) => {
    if (!found.has(name) || (found.get(name) || "").length < desig.length) found.set(name, desig);
  };
  const scan = (lines: Line[]) => {
    lines.forEach((l, k) => {
      const t = l.text.trim();
      const next = lines[k + 1]?.text.trim() || "";
      if (/^By\s+[A-Z]/.test(t) && t.split(" ").length <= 8) {
        const name = cleanName(t);
        if (looksLikeName(name)) add(name, DESIG.test(next) ? designationAfter(lines, k) : "");
      } else if (/^(principal investigator|lead researcher|written by|author)s?\s*:?\s*$/i.test(t) && next) {
        const [name, ...rest] = next.split(",");
        if (looksLikeName(name)) add(cleanName(name), rest.join(",").trim());
      } else if (looksLikeName(t) && DESIG.test(next)) {
        add(cleanName(t), designationAfter(lines, k));
      }
    });
  };
  if (category === "message") {
    scan(first);
    if (first !== last) scan(last);
  } else {
    scan(last);
    if (first !== last) scan(first);
  }
  // a name printed just below the article title (bigger than body text)
  if (!found.size) {
    const tw = new Set(words(title));
    const titleLine = [...first]
      .filter((l) => words(l.text).some((w) => tw.has(w)))
      .sort((a, b) => b.size - a.size)[0];
    if (titleLine) {
      const near = first.find(
        (l) => l !== titleLine && l.y < titleLine.y && titleLine.y - l.y < 90 && l.size >= 11 && l.size < titleLine.size && looksLikeName(l.text.trim()) && !words(l.text).every((w) => tw.has(w)),
      );
      if (near) add(cleanName(near.text), "");
    }
  }
  if (!found.size || found.size > 8) return null;
  // the same person can appear twice (e.g. "Prof. Dr. Md. Ehsan" and "Dr. Md. Ehsan"); keep the longer name and the longer designation
  const names = [...found.keys()];
  const short = (n: string) => n.replace(/^((dr|prof|engr?|md|mr|ms|mrs)\.?\s+)+/i, "");
  const keep = names.filter((n) => !names.some((m) => m !== n && m.length > n.length && m.endsWith(short(n))));
  return keep
    .map((n) => {
      const twins = names.filter((m) => m === n || n.endsWith(short(m)));
      const desig = twins.map((m) => found.get(m) || "").sort((a, b) => b.length - a.length)[0];
      return desig ? `${n} — ${desig}` : n;
    })
    .join("; ");
}

/* ---------------------------------------------------------------------- main */

export async function analyzeNewsletter(doc: PdfDoc): Promise<SplitResult> {
  const numPages: number = doc.numPages;
  const warnings: string[] = [];
  const pages: { lines: Line[]; height: number; width: number }[] = [];
  for (let p = 1; p <= numPages; p++) pages.push(await pageLines(doc, p));

  const fix = makeLigatureFixer(pages.flatMap((p) => p.lines.map((l) => l.text)).join(" "));
  for (const p of pages) for (const l of p.lines) l.text = fix(l.text);

  // printed page numbers in the footer tell how the printed numbers relate to PDF pages
  const offsets = new Map<number, number>();
  pages.forEach((p, i) => {
    for (const l of p.lines) {
      if (isNum(l.text) && (l.y < 70 || l.y > p.height - 70)) {
        const off = i + 1 - Number(l.text);
        if (off >= 0 && off <= 6) offsets.set(off, (offsets.get(off) || 0) + 1);
      }
    }
  });
  const pageOffset = [...offsets.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;

  // lines repeated on many pages (running header/footer) are not article text
  const counts = new Map<string, number>();
  for (const p of pages) for (const k of new Set(p.lines.map((l) => norm(l.text)))) counts.set(k, (counts.get(k) || 0) + 1);
  const minRepeat = Math.max(4, Math.round(numPages * 0.15));
  const boiler = new Set([...counts.entries()].filter(([k, c]) => k && c >= minRepeat).map(([k]) => k));

  const tocPage = findTocPage(pages);
  let toc: TocEntry[] = [];
  if (tocPage) toc = parseToc(pages[tocPage - 1].lines, pages[tocPage - 1].height);
  if (!tocPage || toc.length < 2) {
    warnings.push("No table of contents was found, so the issue was split one item per page. Edit the items to merge or rename them.");
    toc = [];
    for (let p = 2; p <= numPages; p++) {
      const big = [...pages[p - 1].lines].sort((a, b) => b.size - a.size)[0];
      if (big) toc.push({ section: null, title: big.text.slice(0, 150), printed: p - pageOffset });
    }
  }

  // sort by page and remove duplicates
  toc.sort((a, b) => a.printed - b.printed);
  const items: SplitItem[] = [];
  const lastContentPage = (() => {
    let last = numPages;
    while (last > 1 && pages[last - 1].lines.filter((l) => !boiler.has(norm(l.text))).length < 3) last--;
    return Math.max(last, 1);
  })();

  toc.forEach((e, i) => {
    const start = Math.min(Math.max(e.printed + pageOffset, 1), numPages);
    const nextStart = i + 1 < toc.length ? toc[i + 1].printed + pageOffset : lastContentPage + 1;
    const end = Math.max(start, Math.min(nextStart - 1, numPages));
    if (items.length && items[items.length - 1].pageStart === start) {
      // two contents lines on one page: keep one item, join titles
      items[items.length - 1].title += " & " + e.title;
      return;
    }
    const lines = pages
      .slice(start - 1, end)
      .flatMap((p) => p.lines)
      .filter((l) => !boiler.has(norm(l.text)) && !isNum(l.text));
    const { html, summary } = buildBody(lines, e.title, e.section);
    const category = guessCategory(e.section, e.title);
    const pageLinesOf = (n: number) => pages[n - 1].lines.filter((l) => !boiler.has(norm(l.text)));
    const author = detectAuthors(pageLinesOf(start), pageLinesOf(end), category, e.title);
    items.push({
      section: e.section,
      title: e.title.replace(/\s+/g, " ").trim(),
      printedPage: e.printed,
      pageStart: start,
      pageEnd: end,
      summary,
      bodyHtml: html,
      category,
      author,
    });
  });

  if (!items.length) warnings.push("No items could be found in this PDF.");
  const meta = detectIssueMeta(pages, items);
  return { numPages, tocPage, pageOffset, items, warnings, meta };
}

/* ------------------------------------------------------------------ rendering */

/** Renders one PDF page to a JPEG image (needs the @napi-rs/canvas package). */
export async function renderPageJpeg(doc: PdfDoc, pageNo: number, width = 1240, quality = 82, cropHeight?: number): Promise<Buffer> {
  const page = await doc.getPage(pageNo);
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: width / base.width });
  // use pdf.js's own canvas factory so the canvas and its Path2D come from the same library copy
  // with cropHeight only the top part of the page is drawn (used for 1200×630 share previews)
  const height = cropHeight ? Math.min(cropHeight, Math.round(viewport.height)) : Math.round(viewport.height);
  const { canvas, context } = doc.canvasFactory.create(Math.round(viewport.width), height);
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: context, canvas, viewport }).promise;
  const jpg = canvas.encode ? await canvas.encode("jpeg", quality) : canvas.toBuffer("image/jpeg", quality);
  doc.canvasFactory.destroy({ canvas, context });
  page.cleanup();
  return Buffer.from(jpg);
}
