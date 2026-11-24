// Article sections, matching the sections used in the BEPRC newsletter.
// The automatic splitter picks one from the contents page; editors can change it.
export const CATEGORIES = [
  { key: "message", bn: "বাণী ও সম্পাদকীয়", en: "Messages & Editorial" },
  { key: "research", bn: "গবেষণা", en: "Research" },
  { key: "recent", bn: "সাম্প্রতিক ইস্যু", en: "Recent Issue" },
  { key: "feature", bn: "বিশেষ নিবন্ধ", en: "Special & Featured" },
  { key: "analytical", bn: "বিশ্লেষণ", en: "Analytical" },
  { key: "opinion", bn: "মতামত", en: "Opinion" },
  { key: "tech", bn: "প্রযুক্তি", en: "Technology" },
  { key: "news", bn: "সংবাদ", en: "News" },
  { key: "trends", bn: "জ্বালানি প্রবণতা", en: "Energy Trends" },
  { key: "gallery", bn: "ফটো গ্যালারি", en: "Photo Gallery" },
  { key: "info", bn: "তথ্য", en: "Information" },
] as const;

export type CategoryKey = (typeof CATEGORIES)[number]["key"];

export function categoryLabel(key: string | null | undefined, lang: "bn" | "en"): string {
  const c = CATEGORIES.find((x) => x.key === key);
  return c ? c[lang] : "";
}

export function isCategory(key: string | null | undefined): key is CategoryKey {
  return CATEGORIES.some((c) => c.key === key);
}
