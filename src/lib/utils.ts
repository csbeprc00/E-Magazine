export function siteUrl(path = ""): string {
  const base = (process.env.SITE_URL || "http://localhost:3000").replace(/\/+$/, "");
  return base + path;
}

/** URL-friendly slug. Bangla titles have no Latin letters, so a fallback is used in that case. */
export function slugify(input: string, fallback = "item"): string {
  const s = input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return s || `${fallback}-${Date.now().toString(36)}`;
}

/** Link for reading a PDF in the browser. Google Drive links are switched to Drive's clean viewer. */
export function pdfReadUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const m = url.match(/drive\.google\.com\/file\/d\/([^/]+)/);
  if (m) return `https://drive.google.com/file/d/${m[1]}/preview`;
  return url;
}

/** Link for downloading a PDF. Google Drive links are switched to a direct download. */
export function pdfDownloadUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const m = url.match(/drive\.google\.com\/file\/d\/([^/]+)/);
  if (m) return `https://drive.google.com/uc?export=download&id=${m[1]}`;
  return url;
}

/** Reading time in minutes (about 200 words per minute). */
export function readingMinutes(html: string | null | undefined): number {
  if (!html) return 1;
  const words = html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

/** Embeddable viewer address for a PDF (Google Drive preview, or the uploaded file itself). */
export function pdfEmbedUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const m = url.match(/drive\.google\.com\/file\/d\/([^/]+)/);
  if (m) return `https://drive.google.com/file/d/${m[1]}/preview`;
  return url.includes("#") ? url : `${url}#view=FitH`;
}

/** yyyy-mm-dd in Dhaka time, for <input type="date"> */
export function dateInput(d: Date | null | undefined): string {
  if (!d) return "";
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(d);
}

export function stripHtml(html: string | null | undefined, max = 200): string {
  if (!html) return "";
  const text = html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
  return text.length > max ? text.slice(0, max - 1).trimEnd() + "…" : text;
}

/** Public address of a rendered newsletter page image. */
export function pageImageUrl(issueId: number, page: number) {
  return `/uploads/issues/${issueId}/page-${String(page).padStart(3, "0")}.jpg`;
}

/** Public address of the 1200×630 share picture made from the top of a page. */
export function shareImageUrl(issueId: number, page: number) {
  return `/uploads/issues/${issueId}/share-${String(page).padStart(3, "0")}.jpg`;
}

/** Page numbers of an item, e.g. [18, 19]. */
export function pageRange(start: number | null | undefined, end: number | null | undefined): number[] {
  if (!start) return [];
  const last = end && end >= start ? Math.min(end, start + 40) : start;
  return Array.from({ length: last - start + 1 }, (_, i) => start + i);
}
