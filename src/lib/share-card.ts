// Draws the 1200×630 picture shown when an article is shared on Facebook, WhatsApp, LinkedIn, X …
// Left: the article's cover picture (or its first newsletter page). Right: section, title, subtitle,
// author(s) and the issue name, so the preview tells people what the article is even before they open it.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { GlobalFonts, createCanvas, loadImage, type SKRSContext2D } from "@napi-rs/canvas";

export const CARD_W = 1200;
export const CARD_H = 630;

export type CardInput = {
  lang: "bn" | "en";
  title: string;
  subtitle?: string | null;
  authors: { name: string; role?: string }[];
  section?: string | null;
  siteName: string;
  issueLine?: string | null;
  domain?: string | null;
  cover?: Buffer | null;
  logo?: Buffer | null;
  colors: { primary: string; primaryDark: string; accent: string };
};

let fontsReady = false;
function registerFonts() {
  if (fontsReady) return;
  const dir = path.join(process.cwd(), "assets", "fonts");
  GlobalFonts.registerFromPath(path.join(dir, "NotoSansBengali-Regular.ttf"), "CardBn");
  GlobalFonts.registerFromPath(path.join(dir, "NotoSansBengali-Bold.ttf"), "CardBn");
  GlobalFonts.registerFromPath(path.join(dir, "NotoSans-Regular.ttf"), "CardLatin");
  GlobalFonts.registerFromPath(path.join(dir, "NotoSans-Bold.ttf"), "CardLatin");
  fontsReady = true;
}

const font = (size: number, bold = false) => `${bold ? 700 : 400} ${size}px CardLatin, CardBn`;

/** Splits text into lines that fit `width`. Returns at most `max` lines; the last one ends in "…" if cut. */
function wrap(ctx: SKRSContext2D, text: string, width: number, max: number): string[] {
  const words = text.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (let i = 0; i < words.length; i++) {
    let w = words[i];
    // a single word wider than the line (long English compound, URL …): break it by characters
    while (ctx.measureText(w).width > width) {
      let cut = w.length - 1;
      while (cut > 1 && ctx.measureText(w.slice(0, cut)).width > width) cut--;
      if (line) { lines.push(line); line = ""; }
      lines.push(w.slice(0, cut));
      w = w.slice(cut);
    }
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width <= width) line = test;
    else { lines.push(line); line = w; }
  }
  if (line) lines.push(line);
  if (lines.length <= max) return lines;
  const out = lines.slice(0, max);
  let last = out[max - 1];
  while (last && ctx.measureText(`${last}…`).width > width) last = last.replace(/\s*\S+$/, "");
  out[max - 1] = `${last}…`;
  return out;
}

function roundRect(ctx: SKRSContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function initials(name: string) {
  return name
    .replace(/^((dr|prof|engr?|md|mr|ms|mrs)\.?\s+)+/i, "")
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => Array.from(w)[0] || "")
    .join("")
    .toUpperCase();
}

export async function renderShareCard(input: CardInput): Promise<Buffer> {
  registerFonts();
  const { colors } = input;
  const canvas = createCanvas(CARD_W, CARD_H);
  const ctx = canvas.getContext("2d");
  ctx.textBaseline = "alphabetic";

  // background
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  const FOOT = 64; // green bar at the bottom
  const COVER_W = 450;
  const bodyH = CARD_H - FOOT;

  // ---- left: cover picture ------------------------------------------------------------
  let coverDrawn = false;
  if (input.cover) {
    try {
      const img = await loadImage(input.cover);
      // fill the panel; tall images (newsletter pages) keep their top, where the headline is
      const scale = Math.max(COVER_W / img.width, bodyH / img.height);
      const w = img.width * scale;
      const h = img.height * scale;
      const x = (COVER_W - w) / 2;
      const y = h / w > 1.1 ? 0 : (bodyH - h) / 2;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, COVER_W, bodyH);
      ctx.clip();
      ctx.drawImage(img, x, y, w, h);
      ctx.restore();
      coverDrawn = true;
    } catch {
      /* unreadable picture: fall back to the plain panel */
    }
  }
  if (!coverDrawn) {
    const g = ctx.createLinearGradient(0, 0, COVER_W, bodyH);
    g.addColorStop(0, colors.primary);
    g.addColorStop(1, colors.primaryDark);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, COVER_W, bodyH);
    if (input.logo) {
      try {
        const logo = await loadImage(input.logo);
        const size = 220;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(COVER_W / 2, bodyH / 2, size / 2 + 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.drawImage(logo, COVER_W / 2 - size / 2, bodyH / 2 - size / 2, size, size);
      } catch { /* ignore */ }
    }
  }
  // accent line between picture and text
  ctx.fillStyle = colors.primary;
  ctx.fillRect(COVER_W, 0, 8, bodyH);

  // ---- right: text ----------------------------------------------------------------------
  const X = COVER_W + 8 + 48;
  const W = CARD_W - X - 48;
  let y = 44;

  // site name with logo
  let nameX = X;
  if (input.logo) {
    try {
      const logo = await loadImage(input.logo);
      ctx.drawImage(logo, X, y - 4, 40, 40);
      nameX = X + 52;
    } catch { /* ignore */ }
  }
  ctx.fillStyle = colors.primaryDark;
  ctx.font = font(22, true);
  ctx.fillText(wrap(ctx, input.siteName, CARD_W - 48 - nameX, 1)[0] || "", nameX, y + 25);
  y += 64;

  // section label
  if (input.section) {
    ctx.font = font(20, true);
    const label = wrap(ctx, input.section, W - 32, 1)[0];
    const lw = ctx.measureText(label).width + 32;
    ctx.fillStyle = colors.primary + "1f";
    roundRect(ctx, X, y, lw, 38, 19);
    ctx.fill();
    ctx.fillStyle = colors.primaryDark;
    ctx.fillText(label, X + 16, y + 26);
    y += 56;
  }

  // reserve room for the author block at the bottom of the text area
  const authors = input.authors.slice(0, 2);
  const authorBlock = authors.length ? 30 + authors.length * 62 : 0;
  const textBottom = bodyH - 28 - authorBlock;

  // title: the biggest size (52 → 34 px) that fits. With a subtitle the title keeps to 3 lines and
  // leaves room for 2 subtitle lines; a title too long for that gets up to 4 lines and no subtitle.
  const SUB = 25;
  const subLH = Math.round(SUB * 1.45);
  const fitTitle = (maxLines: number, reserve: number) => {
    for (let sz = 52; sz >= 34; sz -= 2) {
      ctx.font = font(sz, true);
      const all = wrap(ctx, input.title, W, 99);
      const room = Math.floor((textBottom - y - reserve) / Math.round(sz * 1.3));
      if (all.length <= Math.min(maxLines, room)) return { size: sz, lines: all };
    }
    return null;
  };
  let showSubtitle = Boolean(input.subtitle);
  let fit = showSubtitle ? fitTitle(3, subLH * 2 + 12) : null;
  if (!fit) {
    showSubtitle = false;
    fit = fitTitle(4, 0);
  }
  if (!fit) {
    ctx.font = font(34, true);
    const room = Math.max(1, Math.min(4, Math.floor((textBottom - y) / Math.round(34 * 1.3))));
    fit = { size: 34, lines: wrap(ctx, input.title, W, room) };
  }
  const size = fit.size;
  const lh = Math.round(size * 1.3);
  ctx.font = font(size, true);
  ctx.fillStyle = "#16241c";
  for (const l of fit.lines) {
    y += lh;
    ctx.fillText(l, X, y - Math.round(size * 0.28));
  }
  y += 12;

  // subtitle / summary in the space that is left
  if (showSubtitle && input.subtitle) {
    ctx.font = font(SUB);
    const room = Math.floor((textBottom - y) / subLH);
    if (room >= 1) {
      ctx.fillStyle = "#4b5a52";
      for (const l of wrap(ctx, input.subtitle, W, Math.min(3, room))) {
        y += subLH;
        ctx.fillText(l, X, y - 8);
      }
    }
  }

  // authors
  if (authors.length) {
    let ay = bodyH - 28 - authors.length * 62 + 6;
    for (const a of authors) {
      ctx.fillStyle = colors.primary;
      ctx.beginPath();
      ctx.arc(X + 24, ay + 24, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = font(18, true);
      const ini = initials(a.name);
      ctx.fillText(ini, X + 24 - ctx.measureText(ini).width / 2, ay + 31);

      ctx.fillStyle = colors.primaryDark;
      ctx.font = font(a.role ? 23 : 25, true);
      ctx.fillText(wrap(ctx, a.name, W - 64, 1)[0], X + 62, a.role ? ay + 21 : ay + 33);
      if (a.role) {
        ctx.fillStyle = "#5b6660";
        ctx.font = font(19);
        ctx.fillText(wrap(ctx, a.role, W - 64, 1)[0], X + 62, ay + 46);
      }
      ay += 62;
    }
  }

  // ---- bottom bar ---------------------------------------------------------------------------
  ctx.fillStyle = colors.primaryDark;
  ctx.fillRect(0, bodyH, CARD_W, FOOT);
  ctx.fillStyle = colors.accent;
  ctx.fillRect(0, bodyH, CARD_W, 5);
  ctx.font = font(22, true);
  ctx.fillStyle = "#ffffff";
  const domain = input.domain || "";
  const dw = domain ? ctx.measureText(domain).width : 0;
  if (domain) ctx.fillText(domain, CARD_W - 40 - dw, bodyH + 42);
  if (input.issueLine) {
    ctx.font = font(22);
    ctx.fillText(wrap(ctx, input.issueLine, CARD_W - 120 - dw, 1)[0], 40, bodyH + 42);
  }

  return Buffer.from(await canvas.encode("jpeg", 86));
}

/** Reads a picture given as a site address (/uploads/…, /beprc-logo.png) or a full http(s) link. */
export async function loadPicture(url: string | null | undefined, uploadRoot: string): Promise<Buffer | null> {
  if (!url) return null;
  try {
    if (/^https?:\/\//i.test(url)) {
      const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
      if (!res.ok) return null;
      return Buffer.from(await res.arrayBuffer());
    }
    const clean = decodeURIComponent(url.split(/[?#]/)[0]);
    if (clean.startsWith("/uploads/")) {
      const file = path.resolve(uploadRoot, ...clean.slice("/uploads/".length).split("/"));
      if (!file.startsWith(uploadRoot + path.sep)) return null;
      return await readFile(file);
    }
    const file = path.resolve(process.cwd(), "public", ...clean.replace(/^\/+/, "").split("/"));
    if (!file.startsWith(path.resolve(process.cwd(), "public") + path.sep)) return null;
    return await readFile(file);
  } catch {
    return null;
  }
}
