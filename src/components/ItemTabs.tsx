"use client";

import { useState } from "react";

type Props = { textLabel: string; pagesLabel: string; text: React.ReactNode | null; pages: React.ReactNode | null };

/** Switches an item page between the original newsletter pages (shown first) and the text version. */
export default function ItemTabs({ textLabel, pagesLabel, text, pages }: Props) {
  const [tab, setTab] = useState<"pages" | "text">(pages ? "pages" : "text");
  if (!text || !pages) return <>{pages || text}</>;
  const btn = (key: "text" | "pages", label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={tab === key}
      onClick={() => setTab(key)}
      className={`flex-1 rounded-t-lg border-2 border-b-0 px-3 py-2.5 text-sm font-bold sm:flex-none sm:px-6 ${
        tab === key ? "border-brand bg-brand text-white" : "border-line bg-white text-ink hover:border-brand hover:text-brand-dark"
      }`}
    >
      {label}
    </button>
  );
  return (
    <div>
      <div role="tablist" className="no-print flex gap-1 border-b-2 border-brand">
        {btn("pages", `🗞 ${pagesLabel}`)}
        {btn("text", `📄 ${textLabel}`)}
      </div>
      {/* both stay in the page so search engines can read the text */}
      <div className={tab === "pages" ? "block" : "hidden"}>{pages}</div>
      <div className={tab === "text" ? "block" : "hidden print:block"}>{text}</div>
    </div>
  );
}
