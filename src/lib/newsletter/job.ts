import "server-only";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { cleanHtml } from "@/lib/sanitize";
import { UPLOAD_ROOT } from "@/lib/storage";
import { safeFetchBytes } from "@/lib/safe-fetch";
import { pageImageUrl, shareImageUrl, slugify } from "@/lib/utils";
import { analyzeNewsletter, loadPdf, renderPageJpeg } from "./split";
import { bnDigits, type IssueMeta } from "./meta";

/** Title given to an issue created from a PDF alone, until the PDF has been read. */
export const PLACEHOLDER_TITLE = "New issue — reading the PDF…";

/* eslint-disable @typescript-eslint/no-explicit-any */

// Kept on globalThis so every part of the app sees the same list. In development Next.js
// loads this file more than once (server actions, pages, hot reload), each with its own variables.
const g = globalThis as unknown as { __beprcSplitRunning?: Set<number> };
const running: Set<number> = (g.__beprcSplitRunning ??= new Set<number>());

/** How long a split may go without any progress update before it counts as stopped. */
const HEARTBEAT_MS = 10 * 60 * 1000;

/**
 * True while a split is working on this issue. Pass the issue row to also trust its
 * progress updates (the job updates the issue after every page).
 */
export function isSplitRunning(issueId: number, issue?: { splitStatus: string | null; updatedAt: Date }) {
  if (running.has(issueId)) return true;
  return Boolean(issue && issue.splitStatus === "running" && Date.now() - issue.updatedAt.getTime() < HEARTBEAT_MS);
}

/** Folder and public address of an issue's page images. */
export function pageImageDir(issueId: number) {
  return path.join(UPLOAD_ROOT, "issues", String(issueId));
}

async function status(issueId: number, splitStatus: string, splitMessage: string) {
  await prisma.issue.update({ where: { id: issueId }, data: { splitStatus, splitMessage } }).catch(() => {});
}

/** Gets the issue PDF: an uploaded file, a Google Drive link, or any https link to a PDF. */
async function getPdfBytes(url: string, issueId: number): Promise<Uint8Array> {
  let data: Uint8Array;
  if (url.startsWith("/uploads/")) {
    const file = path.resolve(UPLOAD_ROOT, url.replace(/^\/uploads\//, ""));
    if (!file.startsWith(UPLOAD_ROOT + path.sep)) throw new Error("Invalid PDF path.");
    data = new Uint8Array(await readFile(file));
  } else {
    const drive = url.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=)([\w-]+)/);
    const downloadUrl = drive
      ? `https://drive.usercontent.google.com/download?id=${drive[1]}&export=download&confirm=t`
      : url;
    try {
      // https only, no internal addresses, at most 100 MB and 3 minutes
      data = await safeFetchBytes(downloadUrl, { maxBytes: 100 * 1024 * 1024, timeoutMs: 180_000 });
    } catch (e) {
      throw new Error(`Could not download the PDF: ${(e as Error).message} For Google Drive, share the file as “Anyone with the link”.`);
    }
    // keep a copy so the page images can be made again without downloading
    const dir = pageImageDir(issueId);
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, "source.pdf"), data);
  }
  const head = Buffer.from(data.subarray(0, 5)).toString();
  if (head !== "%PDF-") {
    throw new Error("The link did not return a PDF file. For Google Drive, share the file as “Anyone with the link”, or upload the PDF instead.");
  }
  return data;
}

type Options = { renderPages: boolean; publish: boolean; autofill?: boolean };

const pad2 = (n: number) => String(n).padStart(2, "0");

/**
 * Fills the issue's details from what was read in the PDF.
 * A new issue created from a PDF alone gets everything; otherwise only empty fields are filled.
 */
async function applyMeta(issueId: number, meta: IssueMeta, numPages: number, opts: Options): Promise<string[]> {
  const issue = await prisma.issue.findUnique({ where: { id: issueId } });
  if (!issue) return [];
  const notes: string[] = [];
  const fresh = Boolean(opts.autofill) || issue.titleEn === PLACEHOLDER_TITLE;
  const data: Prisma.IssueUpdateInput = { pageCount: numPages };

  if (fresh) {
    const others = await prisma.issue.findMany({ where: { id: { not: issueId }, titleEn: { not: PLACEHOLDER_TITLE } }, orderBy: [{ volume: "desc" }, { number: "desc" }] });
    const prev = others[0];
    const volume = meta.volume ?? prev?.volume ?? 1;
    const number = meta.number ?? (others.filter((o) => o.volume === volume).reduce((m, o) => Math.max(m, o.number), 0) + 1);
    if (!meta.volume || !meta.number) notes.push("The volume or issue number was not printed clearly in the PDF, so it was guessed — please check it.");
    if (others.some((o) => o.volume === volume && o.number === number)) {
      notes.push(`Another issue is already Volume ${volume} · Issue ${number}. Check whether this is a duplicate.`);
    }
    // keep the newsletter's name from the previous issue, e.g. "Energized Bangladesh"
    const brandEn = prev?.titleEn.split(/\s+[—–-]\s+/)[0] || "Energized Bangladesh";
    const brandBn = prev?.titleBn.split(/\s+[—–-]\s+/)[0] || "এনার্জাইজড বাংলাদেশ";
    let slug = `volume-${pad2(volume)}-issue-${pad2(number)}`;
    for (let n = 2; await prisma.issue.findFirst({ where: { slug, id: { not: issueId } } }); n++) slug = `volume-${pad2(volume)}-issue-${pad2(number)}-${n}`;

    Object.assign(data, {
      volume,
      number,
      slug,
      titleEn: `${brandEn} — Issue ${pad2(number)}`,
      titleBn: `${brandBn} — সংখ্যা ${bnDigits(pad2(number))}`,
      periodEn: meta.periodEn || issue.periodEn || "",
      periodBn: meta.periodBn || issue.periodBn || "",
    });
    // an issue made from a PDF alone stays hidden until its details are filled in
    if (opts.publish) data.status = "PUBLISHED";
    if (!meta.periodEn) notes.push("The period (months) was not found in the PDF — please type it in.");
  }

  if (!issue.summaryEn && meta.summaryEn) data.summaryEn = meta.summaryEn;
  if (!issue.summaryBn && meta.summaryBn) data.summaryBn = meta.summaryBn;
  if (!issue.editorialEn && meta.editorialEn) {
    data.editorialEn = meta.editorialEn;
    // reuse the Bangla board of an earlier issue when the board is unchanged
    const same = await prisma.issue.findFirst({ where: { id: { not: issueId }, editorialEn: meta.editorialEn, NOT: { editorialBn: null } } });
    if (!issue.editorialBn && same?.editorialBn) data.editorialBn = same.editorialBn;
  }
  if (!issue.coverImage && opts.renderPages) data.coverImage = pageImageUrl(issueId, 1);

  await prisma.issue.update({ where: { id: issueId }, data });
  return notes;
}

/** Splits an issue's PDF into items (articles) and renders page images. Runs in the background. */
export async function runSplit(issueId: number, opts: Options): Promise<void> {
  if (running.has(issueId)) return;
  running.add(issueId);
  try {
    const issue = await prisma.issue.findUnique({ where: { id: issueId } });
    if (!issue?.pdfUrl) throw new Error("This issue has no PDF. Upload a PDF or paste a Google Drive link first.");

    await status(issueId, "running", "Getting the PDF…");
    const data = await getPdfBytes(issue.pdfUrl, issueId);

    await status(issueId, "running", "Reading the table of contents and the article text…");
    const doc: any = await loadPdf(data);
    const result = await analyzeNewsletter(doc);

    // replace items made by an earlier automatic split (and the sample article); manual items stay
    await prisma.article.deleteMany({
      where: { issueId, OR: [{ source: "auto" }, { slug: "sample-article" }] },
    });
    const manualCount = await prisma.article.count({ where: { issueId } });
    const used = new Set((await prisma.article.findMany({ where: { issueId }, select: { slug: true } })).map((a) => a.slug));

    const status_ = opts.publish ? "PUBLISHED" : "DRAFT";
    for (const [i, item] of result.items.entries()) {
      let slug = slugify(item.title, `item-${i + 1}`);
      if (slug === "read" || slug === "search") slug = `${slug}-item`; // reserved page names
      let n = 2;
      while (used.has(slug)) slug = `${slugify(item.title, "item")}-${n++}`;
      used.add(slug);
      await prisma.article.create({
        data: {
          issueId,
          slug,
          titleBn: item.title,
          titleEn: item.title,
          summaryEn: item.summary || null,
          bodyEn: cleanHtml(item.bodyHtml),
          authorEn: item.author,
          authorBn: item.author,
          section: item.section && item.section !== item.title ? item.section : null,
          category: item.category,
          pageStart: item.pageStart,
          pageEnd: item.pageEnd,
          coverImage: opts.renderPages ? pageImageUrl(issueId, item.pageStart) : issue.coverImage,
          sortOrder: manualCount + i + 1,
          status: status_,
          publishedAt: opts.publish ? issue.publishedAt ?? new Date() : null,
          source: "auto",
        },
      });
    }
    await prisma.issue.update({
      where: { id: issueId },
      data: { pagesRendered: opts.renderPages ? 0 : issue.pagesRendered },
    });
    await status(issueId, "running", "Filling in the issue details…");
    const notes = await applyMeta(issueId, result.meta, result.numPages, opts);

    if (opts.renderPages) {
      const dir = pageImageDir(issueId);
      await mkdir(dir, { recursive: true });
      const startPages = new Set(result.items.map((i) => i.pageStart));
      for (let p = 1; p <= result.numPages; p++) {
        await status(issueId, "running", `Found ${result.items.length} items. Making page images: page ${p} of ${result.numPages}…`);
        const jpg = await renderPageJpeg(doc, p, 1240, 82);
        await writeFile(path.join(dir, `page-${String(p).padStart(3, "0")}.jpg`), jpg);
        if (startPages.has(p) || p === 1) {
          // 1200×630 preview picture used when an item is shared on Facebook, WhatsApp, LinkedIn…
          const og = await renderPageJpeg(doc, p, 1200, 80, 630);
          await writeFile(path.join(dir, path.basename(shareImageUrl(issueId, p))), og);
        }
        await prisma.issue.update({ where: { id: issueId }, data: { pagesRendered: p } });
      }
    }
    await doc.destroy?.();

    const msg = [
      `Done: ${result.items.length} items found (contents page ${result.tocPage ?? "not found"}, ${result.numPages} pages).`,
      opts.publish ? "Items are published." : "Items are saved as drafts — review them and publish.",
      ...result.warnings,
      ...notes,
    ].join(" ");
    await prisma.issue.update({
      where: { id: issueId },
      data: { splitStatus: "done", splitMessage: msg, splitAt: new Date() },
    });
  } catch (e) {
    console.error("Split failed", e);
    await status(issueId, "error", (e as Error).message || "The split failed.");
  } finally {
    running.delete(issueId);
  }
}
