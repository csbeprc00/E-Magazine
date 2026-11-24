"use client";

import { useEffect, useState } from "react";

type Props = {
  url: string;
  title: string;
  /** Author name(s), added to the X post text */
  author?: string;
  /** Full message for WhatsApp / e-mail / phone share (title, author, issue, summary, link) */
  text?: string;
  label: string;
  copyLabel: string;
  copiedLabel: string;
};

export default function ShareButtons({ url, title, author, text, label, copyLabel, copiedLabel }: Props) {
  const [copied, setCopied] = useState(false);
  const [canNative, setCanNative] = useState(false);
  useEffect(() => setCanNative(typeof navigator !== "undefined" && !!navigator.share), []);

  const message = text || `${title}\n${url}`;
  const u = encodeURIComponent(url);
  const links = [
    { name: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${u}`, bg: "#1877F2", icon: "f" },
    { name: "WhatsApp", href: `https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`, bg: "#25D366", icon: "W" },
    { name: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}`, bg: "#0A66C2", icon: "in" },
    { name: "X", href: `https://twitter.com/intent/tweet?url=${u}&text=${encodeURIComponent(author ? `${title} — ✍️ ${author}` : title)}`, bg: "#000000", icon: "𝕏" },
    { name: "Email", href: `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(message)}`, bg: "#5b6660", icon: "@" },
  ];

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt(copyLabel, url);
    }
  }

  async function nativeShare() {
    try {
      await navigator.share({ title, text: message.replace(url, "").trim(), url });
    } catch {
      /* cancelled */
    }
  }

  return (
    <div className="no-print flex flex-wrap items-center gap-2">
      <span className="mr-1 text-sm font-semibold text-muted">{label}:</span>
      {canNative && (
        <button type="button" onClick={nativeShare} className="btn btn-primary btn-sm" aria-label={label}>
          ⤴ {label}
        </button>
      )}
      {links.map((l) => (
        <a
          key={l.name}
          href={l.href}
          target="_blank"
          rel="noopener noreferrer"
          title={l.name}
          className="flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold text-white shadow-sm transition hover:-translate-y-0.5 hover:opacity-90"
          style={{ background: l.bg }}
        >
          <span aria-hidden="true">{l.icon}</span>
          <span className="sr-only">{`${label} — ${l.name}`}</span>
        </a>
      ))}
      <button type="button" onClick={copy} className="btn btn-light btn-sm">
        {copied ? `✓ ${copiedLabel}` : `🔗 ${copyLabel}`}
      </button>
    </div>
  );
}
