// Seeds the first admin account, default settings and the three existing BEPRC newsletter issues.
// Run with:  npm run db:seed   (safe to run more than once — existing rows are kept)
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

try {
  process.loadEnvFile();
} catch {
  /* .env is optional when variables are already set */
}

const prisma = new PrismaClient();

const COVER_BASE =
  "https://objectstorage.ap-dcc-gazipur-1.oraclecloud15.com/n/axvjbnqprylg/b/V2Ministry/o/office-eprc/2026/9/";

const defaultSettings = {
  siteTitleBn: "এনার্জাইজড বাংলাদেশ — বিইপিআরসি ই-নিউজলেটার",
  siteTitleEn: "Energized Bangladesh — BEPRC e-Newsletter",
  orgNameBn: "বাংলাদেশ জ্বালানি ও বিদ্যুৎ গবেষণা কাউন্সিল (বিইপিআরসি)",
  orgNameEn: "Bangladesh Energy and Power Research Council (BEPRC)",
  taglineBn: "বিইপিআরসি-এর ত্রৈমাসিক নিউজলেটার — গবেষণা, উদ্ভাবন ও জ্বালানি খাতের হালনাগাদ তথ্য।",
  taglineEn: "The quarterly newsletter of BEPRC — research, innovation and updates from the energy sector.",
  editorialBoardBn: "",
  editorialBoardEn: "",
  mainSiteUrl: "https://eprc.gov.bd",
  logoUrl: "",
  contactEmail: "",
  contactPhone: "",
  addressBn: "",
  addressEn: "",
  facebookUrl: "",
  youtubeUrl: "",
  linkedinUrl: "",
  subscribeEnabled: "1",
  showMostRead: "1",
  footerBn: "© বাংলাদেশ জ্বালানি ও বিদ্যুৎ গবেষণা কাউন্সিল (বিইপিআরসি)। সর্বস্বত্ব সংরক্ষিত।",
  footerEn: "© Bangladesh Energy and Power Research Council (BEPRC). All rights reserved.",
  colorPrimary: "#00A63E",
  colorPrimaryDark: "#008532",
  colorAccent: "#ED3131",
};

const issues = [
  {
    slug: "volume-01-issue-03",
    volume: 1,
    number: 3,
    titleBn: "এনার্জাইজড বাংলাদেশ — সংখ্যা ০৩",
    titleEn: "Energized Bangladesh — Issue 03",
    periodBn: "জুলাই–সেপ্টেম্বর ২০২৬",
    periodEn: "July–September 2026",
    coverImage: COVER_BASE + "0b4894c3-f6ce-4f6a-a4e4-701396468f09.jpg",
    pdfUrl: "https://drive.google.com/file/d/1nehtuRRMvq4EozEGNps0SkCxmZJ-dIHN/view",
    pageCount: 56,
    publishedAt: new Date("2026-10-01T00:00:00+06:00"),
  },
  {
    slug: "volume-01-issue-02",
    volume: 1,
    number: 2,
    titleBn: "এনার্জাইজড বাংলাদেশ — সংখ্যা ০২",
    titleEn: "Energized Bangladesh — Issue 02",
    periodBn: "এপ্রিল–জুন ২০২৬",
    periodEn: "April–June 2026",
    coverImage: COVER_BASE + "9af66c61-5722-4bb6-836b-b0727f6cef03.jpg",
    pdfUrl: "https://drive.google.com/file/d/1Tn8DJiHLavqECHFRbMuOr_xybKm1Oo17/view",
    pageCount: 56,
    publishedAt: new Date("2026-07-01T00:00:00+06:00"),
  },
  {
    slug: "volume-01-issue-01",
    volume: 1,
    number: 1,
    titleBn: "এনার্জাইজড বাংলাদেশ — সংখ্যা ০১",
    titleEn: "Energized Bangladesh — Issue 01",
    periodBn: "জানুয়ারি–মার্চ ২০২৬",
    periodEn: "January–March 2026",
    coverImage: COVER_BASE + "f5db2025-625a-42a5-b599-6ce09d689a78.jpg",
    pdfUrl: "https://drive.google.com/file/d/1YUeBA7elCQlVMXddfQxZRkbzSYVnpOWf/view",
    pageCount: 56,
    publishedAt: new Date("2026-04-01T00:00:00+06:00"),
  },
];

async function main() {
  // 1. First admin
  const email = (process.env.ADMIN_EMAIL || "admin@eprc.gov.bd").toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (!existing) {
    const password = process.env.ADMIN_PASSWORD || "ChangeMe@123";
    // never create a production admin with the example password from the README / .env.example
    if (process.env.NODE_ENV === "production" && (password === "ChangeMe@123" || password.length < 12)) {
      throw new Error("Set ADMIN_PASSWORD in .env to a unique password of at least 12 characters before seeding the live server.");
    }
    await prisma.user.create({
      data: {
        email,
        name: process.env.ADMIN_NAME || "BEPRC Admin",
        role: "ADMIN",
        passwordHash: await bcrypt.hash(password, 12),
      },
    });
    console.log(`Created admin ${email}`);
  } else {
    console.log(`Admin ${email} already exists — skipped`);
  }

  // 2. Settings (only missing keys are added)
  for (const [key, value] of Object.entries(defaultSettings)) {
    await prisma.setting.upsert({ where: { key }, update: {}, create: { key, value } });
  }
  console.log("Settings ready");

  // 3. Existing issues
  for (const issue of issues) {
    const found = await prisma.issue.findUnique({ where: { slug: issue.slug } });
    if (found) continue;
    await prisma.issue.create({ data: { ...issue, status: "PUBLISHED" } });
    console.log(`Created ${issue.titleEn}`);
  }

  // 4. One sample article so the article page can be previewed (delete it from the admin panel later)
  const latest = await prisma.issue.findUnique({ where: { slug: "volume-01-issue-03" } });
  if (latest) {
    const count = await prisma.article.count({ where: { issueId: latest.id } });
    if (count === 0) {
      await prisma.article.create({
        data: {
          issueId: latest.id,
          slug: "sample-article",
          titleBn: "নমুনা নিবন্ধ — এখানে আসল নিবন্ধ যোগ করুন",
          titleEn: "Sample article — replace with a real article",
          summaryBn: "এটি একটি নমুনা নিবন্ধ। অ্যাডমিন প্যানেল থেকে এটি মুছে আসল নিবন্ধ যোগ করুন।",
          summaryEn: "This is a sample article. Delete it from the admin panel and add the real articles.",
          bodyBn:
            "<p>এখানে নিবন্ধের মূল লেখা থাকবে। অ্যাডমিন প্যানেলের এডিটরে শিরোনাম, অনুচ্ছেদ, ছবি ও লিংক যোগ করা যাবে।</p><h2>উপশিরোনাম</h2><p>প্রতিটি নিবন্ধের নিজস্ব পাতা থাকবে, যা শেয়ার করা যাবে এবং গুগলে খুঁজে পাওয়া যাবে।</p>",
          bodyEn:
            "<p>The main text of the article goes here. The admin panel editor supports headings, paragraphs, images and links.</p><h2>Sub-heading</h2><p>Every article gets its own page that can be shared and found on Google.</p>",
          authorBn: "সম্পাদনা পর্ষদ",
          authorEn: "Editorial Board",
          category: "message",
          sortOrder: 1,
          status: "PUBLISHED",
          publishedAt: latest.publishedAt,
        },
      });
      console.log("Created sample article");
    }
  }
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
