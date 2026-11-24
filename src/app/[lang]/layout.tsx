import "../globals.css";
import Link from "next/link";
import { draftMode } from "next/headers";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import LangSwitch from "@/components/LangSwitch";
import BackToTop from "@/components/BackToTop";
import { DEFAULT_LOGO, getSettings, safeColor } from "@/lib/settings";
import { isLang, pick, t, type Lang } from "@/lib/i18n";
import { siteUrl } from "@/lib/utils";
import { ensureContrast } from "@/lib/contrast";

// Public pages are cached: each page is rendered once and reused for up to 1 hour (content changes
// about 3 times a year). Every save in the admin panel clears the cache at once (revalidatePath in
// admin/actions.ts), so edits and publishing show immediately; only the "Most read" list and issues
// scheduled for a future time can lag by up to an hour. If the database is briefly unavailable,
// readers keep getting the last good copy. Admins previewing drafts (draft mode) always get a fresh render.
export const revalidate = 3600;

export async function generateStaticParams() {
  return []; // pages are rendered on first visit, not at build time (the build needs no database)
}

type Props = { children: React.ReactNode; params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const s = await getSettings();
  const title = pick(lang, s.siteTitleBn, s.siteTitleEn);
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: title, template: `%s | ${title}` },
    description: pick(lang, s.taglineBn, s.taglineEn) || undefined,
    icons: { icon: s.logoUrl || DEFAULT_LOGO },
    keywords: s.seoKeywords ? s.seoKeywords.split(",").map((k) => k.trim()).filter(Boolean) : undefined,
    verification: {
      google: s.googleVerification.trim() || undefined,
      other: s.bingVerification.trim() ? { "msvalidate.01": s.bingVerification.trim() } : undefined,
    },
    openGraph: { siteName: title, locale: lang === "bn" ? "bn_BD" : "en_US", type: "website" },
    alternates: {
      languages: { bn: "/bn", en: "/en" },
      types: { "application/rss+xml": `/${lang}/feed.xml` },
    },
  };
}

export default async function PublicLayout({ children, params }: Props) {
  const { lang: raw } = await params;
  if (!isLang(raw)) notFound();
  const lang: Lang = raw;
  const s = await getSettings();
  const d = t(lang);

  // Theme colours from Settings, darkened where needed so white text on them (and them as text on
  // the light backgrounds) meets WCAG 2.1 AA contrast. The hue the admin chose is kept.
  const brand = ensureContrast(safeColor(s.colorPrimary, "#00A63E"), ["#ffffff", "#eef8f1"], 4.6);
  const brandDark = ensureContrast(safeColor(s.colorPrimaryDark, "#008532"), ["#ffffff", "#eef8f1", "#f6f7f7"], 5.6);
  const themeVars = {
    "--brand": brand,
    "--brand-dark": brandDark,
    "--accent": ensureContrast(safeColor(s.colorAccent, "#ED3131"), ["#ffffff"], 4.6),
  } as React.CSSProperties;

  const socials = [
    { url: s.facebookUrl, label: "Facebook" },
    { url: s.youtubeUrl, label: "YouTube" },
    { url: s.linkedinUrl, label: "LinkedIn" },
  ].filter((x) => x.url);
  const address = pick(lang, s.addressBn, s.addressEn);
  const logo = s.logoUrl || DEFAULT_LOGO;

  const preview = (await draftMode()).isEnabled;

  return (
    <html lang={lang}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+Bengali:wght@400;500;600;700&display=swap" />
      </head>
      <body className="min-h-screen antialiased">
    <div style={themeVars} className="flex min-h-screen flex-col">
      {preview && (
        <div className="no-print bg-amber-100 px-4 py-2 text-center text-sm font-semibold text-amber-900">
          Preview mode: drafts are visible to you only.{" "}
          <a href={`/api/admin/preview?exit=1&path=/${lang}`} className="underline">Exit preview</a>
        </div>
      )}
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">
        Skip to content
      </a>
      <header className="bg-brand text-white shadow-sm">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-4">
          <Link href={`/${lang}`} className="mr-auto flex min-w-0 items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={logo} alt="BEPRC" className="h-12 w-12 shrink-0 rounded-full bg-white object-contain p-1 sm:h-16 sm:w-16" />
            <span className="min-w-0">
              <span className="block text-[11px] font-medium leading-snug text-white sm:text-sm">{pick(lang, s.orgNameBn, s.orgNameEn)}</span>
              <span className="block text-base font-bold leading-snug sm:text-2xl">{pick(lang, s.siteTitleBn, s.siteTitleEn)}</span>
            </span>
          </Link>
          <form action={`/${lang}/search`} className="order-3 flex w-full sm:order-none sm:w-auto" role="search">
            <input
              name="q"
              placeholder={d.searchPlaceholder}
              aria-label={d.search}
              className="w-full min-w-0 rounded-l-full border-0 bg-white px-4 py-2 text-sm text-ink outline-none sm:w-56"
            />
            <button className="rounded-r-full bg-brand-dark px-4 text-sm font-semibold hover:brightness-110">🔍 {d.search}</button>
          </form>
          <Suspense fallback={null}>
            <LangSwitch lang={lang} label={d.otherLang} />
          </Suspense>
        </div>
        <nav className="bg-brand-dark" aria-label="Main">
          <div className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-4 py-2">
            <Link href={`/${lang}`} className="btn btn-ghost-white btn-sm">⌂ {d.home}</Link>
            <Link href={`/${lang}#archive`} className="btn btn-ghost-white btn-sm">☰ {d.allIssues}</Link>
            <Link href={`/${lang}/search`} className="btn btn-ghost-white btn-sm">📰 {d.latestArticles}</Link>
            <a href={s.mainSiteUrl} className="btn btn-ghost-white btn-sm sm:ml-auto" target="_blank" rel="noopener noreferrer">
              {d.mainSite} ↗
            </a>
          </div>
        </nav>
      </header>

      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>

      <footer className="border-t-4 border-brand bg-[#1f2a24] text-white/85">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 text-sm sm:grid-cols-3">
          <div className="space-y-1">
            <div className="mb-2 flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={logo} alt="BEPRC" className="h-14 w-14 shrink-0 rounded-full bg-white object-contain p-1" />
              <div className="font-bold text-white">{pick(lang, s.orgNameBn, s.orgNameEn)}</div>
            </div>
            {address && <p className="whitespace-pre-line">{address}</p>}
            {s.contactPhone && <p>☎ {s.contactPhone}</p>}
            {s.contactEmail && <p>✉ <a href={`mailto:${s.contactEmail}`} className="font-semibold text-white">{s.contactEmail}</a></p>}
          </div>
          <div className="flex flex-wrap content-start gap-2">
            <Link href={`/${lang}`} className="btn btn-ghost-white btn-sm">⌂ {d.home}</Link>
            <Link href={`/${lang}#archive`} className="btn btn-ghost-white btn-sm">☰ {d.allIssues}</Link>
            <a href={`/${lang}/feed.xml`} className="btn btn-ghost-white btn-sm">{d.rss}</a>
            <a href={s.mainSiteUrl} className="btn btn-ghost-white btn-sm" target="_blank" rel="noopener noreferrer">{d.mainSite} ↗</a>
          </div>
          <div className="flex flex-wrap content-start gap-2 sm:justify-end">
            {socials.map((x) => (
              <a key={x.label} href={x.url} target="_blank" rel="noopener noreferrer" className="btn btn-ghost-white btn-sm">
                {x.label}
              </a>
            ))}
          </div>
        </div>
        <div className="border-t border-white/10 py-3 text-center text-xs text-white/60">
          {pick(lang, s.footerBn, s.footerEn) || pick(lang, s.orgNameBn, s.orgNameEn)}
        </div>
      </footer>
      <BackToTop label={d.backToTop} />
    </div>
      </body>
    </html>
  );
}
