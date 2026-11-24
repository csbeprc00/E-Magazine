"use client";

import { useEffect, useState } from "react";

const SIZES = [0.95, 1.075, 1.2, 1.35];

/** Text size buttons (A− / A+) and a print button for article pages. */
export default function ArticleTools({ printLabel, sizeLabel }: { printLabel: string; sizeLabel: string }) {
  const [size, setSize] = useState(1);

  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem("beprc-text-size"));
      if (saved >= 0 && saved < SIZES.length) setSize(saved);
    } catch {
      /* storage unavailable */
    }
  }, []);

  useEffect(() => {
    document.querySelectorAll<HTMLElement>(".article-body").forEach((el) => {
      el.style.fontSize = `${SIZES[size]}rem`;
    });
    try {
      localStorage.setItem("beprc-text-size", String(size));
    } catch {
      /* storage unavailable */
    }
  }, [size]);

  const btn = "h-9 min-w-9 rounded-md border border-line bg-white px-2 text-sm font-semibold hover:border-brand disabled:opacity-40";
  return (
    <div className="no-print flex items-center gap-2">
      <span className="text-sm text-muted">{sizeLabel}:</span>
      <button type="button" className={btn} onClick={() => setSize((s) => Math.max(0, s - 1))} disabled={size === 0} aria-label={`A− (${sizeLabel} −)`}>
        A−
      </button>
      <button type="button" className={btn} onClick={() => setSize((s) => Math.min(SIZES.length - 1, s + 1))} disabled={size === SIZES.length - 1} aria-label={`A+ (${sizeLabel} +)`}>
        A+
      </button>
      <button type="button" className={btn} onClick={() => window.print()}>
        🖨 {printLabel}
      </button>
    </div>
  );
}
