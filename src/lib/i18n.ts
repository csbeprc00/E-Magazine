export const LANGS = ["bn", "en"] as const;
export type Lang = (typeof LANGS)[number];

export function isLang(value: string): value is Lang {
  return (LANGS as readonly string[]).includes(value);
}

const dict = {
  bn: {
    latestIssue: "সর্বশেষ সংখ্যা",
    allIssues: "সকল সংখ্যা",
    archive: "নিউজলেটার আর্কাইভ",
    volume: "ভলিউম",
    issue: "সংখ্যা",
    published: "প্রকাশ",
    pages: "পৃষ্ঠা",
    readOnline: "অনলাইনে পড়ুন",
    downloadPdf: "পিডিএফ ডাউনলোড",
    viewIssue: "সংখ্যাটি দেখুন",
    inThisIssue: "এই সংখ্যায়",
    readMore: "বিস্তারিত পড়ুন",
    editorialBoard: "সম্পাদনা পর্ষদ",
    author: "লেখক",
    share: "শেয়ার করুন",
    copyLink: "লিংক কপি",
    copied: "কপি হয়েছে",
    backToIssue: "সংখ্যায় ফিরে যান",
    home: "হোম",
    search: "খুঁজুন",
    searchPlaceholder: "নিবন্ধ খুঁজুন…",
    searchResults: "অনুসন্ধানের ফলাফল",
    noResults: "কোনো ফলাফল পাওয়া যায়নি।",
    noArticles: "এই সংখ্যার নিবন্ধ শীঘ্রই যোগ করা হবে। পূর্ণ সংখ্যাটি পিডিএফে পড়ুন।",
    noIssues: "এখনো কোনো সংখ্যা প্রকাশিত হয়নি।",
    previous: "পূর্ববর্তী",
    next: "পরবর্তী",
    mainSite: "বিইপিআরসি ওয়েবসাইট",
    otherLang: "English",
    articles: "নিবন্ধ",
    mostRead: "সর্বাধিক পঠিত",
    latestArticles: "সাম্প্রতিক নিবন্ধ",
    minRead: "মিনিটে পড়া",
    print: "প্রিন্ট",
    textSize: "লেখার আকার",
    backToTop: "উপরে যান",
    readerTitle: "অনলাইন রিডার",
    openFull: "পূর্ণ পর্দায় খুলুন",
    subscribeTitle: "নতুন সংখ্যার খবর পেতে সাবস্ক্রাইব করুন",
    subscribeText: "নতুন নিউজলেটার প্রকাশিত হলে আপনার ইমেইলে জানানো হবে।",
    yourEmail: "আপনার ইমেইল",
    yourName: "আপনার নাম (ঐচ্ছিক)",
    subscribe: "সাবস্ক্রাইব",
    subscribed: "ধন্যবাদ! আপনার সাবস্ক্রিপশন সম্পন্ন হয়েছে।",
    invalidEmail: "সঠিক ইমেইল ঠিকানা লিখুন।",
    category: "বিভাগ",
    allCategories: "সকল বিভাগ",
    rss: "আরএসএস",
    previewBanner: "প্রিভিউ — এই পাতাটি এখনো প্রকাশিত হয়নি",
    page: "পৃষ্ঠা",
    readArticle: "লেখা পড়ুন",
    originalPages: "মূল পাতা",
    shareIssue: "এই সংখ্যাটি শেয়ার করুন",
    shareItem: "এই লেখাটি শেয়ার করুন",
    items: "টি লেখা",
    allSections: "সব",
    contents: "সূচিপত্র",
    scrollMore: "স্ক্রল করে সব দেখুন ↓",
    clickToZoom: "বড় করে দেখতে ছবিতে ক্লিক করুন",
    readFullIssue: "পুরো সংখ্যা পড়ুন",
    pagesPreparing: "মূল পাতার ছবি এখনো তৈরি হয়নি।",
    searchInIssue: "এই সংখ্যায় খুঁজুন…",
    clearSearch: "খোঁজা মুছুন",
  },
  en: {
    latestIssue: "Latest Issue",
    allIssues: "All Issues",
    archive: "Newsletter Archive",
    volume: "Volume",
    issue: "Issue",
    published: "Published",
    pages: "Pages",
    readOnline: "Read Online",
    downloadPdf: "Download PDF",
    viewIssue: "View Issue",
    inThisIssue: "In This Issue",
    readMore: "Read more",
    editorialBoard: "Editorial Board",
    author: "Author",
    share: "Share",
    copyLink: "Copy link",
    copied: "Copied",
    backToIssue: "Back to issue",
    home: "Home",
    search: "Search",
    searchPlaceholder: "Search articles…",
    searchResults: "Search results",
    noResults: "No results found.",
    noArticles: "Articles for this issue will be added soon. Read the full issue as a PDF.",
    noIssues: "No issues have been published yet.",
    previous: "Previous",
    next: "Next",
    mainSite: "BEPRC website",
    otherLang: "বাংলা",
    articles: "articles",
    mostRead: "Most Read",
    latestArticles: "Latest Articles",
    minRead: "min read",
    print: "Print",
    textSize: "Text size",
    backToTop: "Back to top",
    readerTitle: "Online Reader",
    openFull: "Open full screen",
    subscribeTitle: "Subscribe for new issues",
    subscribeText: "Get an email when a new newsletter is published.",
    yourEmail: "Your email",
    yourName: "Your name (optional)",
    subscribe: "Subscribe",
    subscribed: "Thank you! You are subscribed.",
    invalidEmail: "Please enter a valid email address.",
    category: "Section",
    allCategories: "All sections",
    rss: "RSS",
    previewBanner: "Preview — this page is not published yet",
    page: "Page",
    readArticle: "Read article",
    originalPages: "Original pages",
    shareIssue: "Share this issue",
    shareItem: "Share this article",
    items: "items",
    allSections: "All",
    contents: "Contents",
    scrollMore: "Scroll for more ↓",
    clickToZoom: "Click a page to open it full size",
    readFullIssue: "Read the full issue",
    pagesPreparing: "Page images are not ready yet.",
    searchInIssue: "Search in this issue…",
    clearSearch: "Clear search",
  },
} as const;

export type Dict = { [K in keyof (typeof dict)["en"]]: string };

export function t(lang: Lang): Dict {
  return dict[lang];
}

/** Picks the Bangla or English value, falling back to the other language when one is empty. */
export function pick(lang: Lang, bn: string | null | undefined, en: string | null | undefined): string {
  const first = lang === "bn" ? bn : en;
  const second = lang === "bn" ? en : bn;
  return (first && first.trim()) || second || "";
}

export function num(lang: Lang, n: number | null | undefined, pad = 0): string {
  if (n === null || n === undefined) return "";
  const s = String(n).padStart(pad, "0");
  return lang === "bn" ? s.replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]) : s;
}

export function formatDate(lang: Lang, date: Date | null | undefined, withDay = true): string {
  if (!date) return "";
  return new Intl.DateTimeFormat(lang === "bn" ? "bn-BD" : "en-GB", {
    day: withDay ? "numeric" : undefined,
    month: "long",
    year: "numeric",
    timeZone: "Asia/Dhaka",
  }).format(date);
}
