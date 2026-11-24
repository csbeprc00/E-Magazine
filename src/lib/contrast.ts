/**
 * Colour helpers that keep the admin-chosen theme colours readable (WCAG 2.1 AA, 4.5:1 for normal text).
 * A colour that is too light is darkened step by step, keeping its hue, until it passes.
 */

function channels(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex([r, g, b]: [number, number, number]) {
  return "#" + [r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");
}

export function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Darkens `hex` until it reaches `ratio` against every colour in `against`. */
export function ensureContrast(hex: string, against: string[], ratio = 4.5): string {
  let rgb = channels(hex);
  for (let i = 0; i < 60; i++) {
    const c = toHex(rgb);
    if (against.every((bg) => contrastRatio(c, bg) >= ratio)) return c;
    rgb = rgb.map((v) => v * 0.95) as [number, number, number];
  }
  return toHex(rgb);
}
