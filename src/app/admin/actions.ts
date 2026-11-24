"use server";

import bcrypt from "bcryptjs";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { createSession, destroySession, requireAdmin, requireUser } from "@/lib/auth";
import { cleanHtml } from "@/lib/sanitize";
import { SETTING_KEYS } from "@/lib/settings";
import { slugify } from "@/lib/utils";
import { isCategory } from "@/lib/categories";
import { PLACEHOLDER_TITLE, isSplitRunning, pageImageDir, runSplit } from "@/lib/newsletter/job";
import { rm } from "node:fs/promises";

export type FormState = { error?: string; ok?: string } | undefined;

const str = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();
const opt = (fd: FormData, key: string) => str(fd, key) || null;
const int = (fd: FormData, key: string, fallback = 0) => {
  const n = parseInt(str(fd, key), 10);
  return Number.isFinite(n) ? n : fallback;
};
const date = (fd: FormData, key: string) => {
  const v = str(fd, key);
  if (!v) return null;
  const d = new Date(v.length === 10 ? `${v}T00:00:00+06:00` : v);
  return isNaN(d.getTime()) ? null : d;
};
const isUrlOrUpload = (v: string | null) => !v || v.startsWith("/uploads/") || /^https?:\/\//.test(v);

function refreshPublic() {
  revalidatePath("/", "layout");
}

/* ---------------------------------------------------------------- login */

const attempts = new Map<string, { count: number; until: number }>();

export async function loginAction(_: FormState, fd: FormData): Promise<FormState> {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const record = attempts.get(ip);
  if (record && record.count >= 5 && record.until > Date.now()) {
    return { error: "Too many failed attempts. Please wait 15 minutes and try again." };
  }

  const email = str(fd, "email").toLowerCase();
  const password = str(fd, "password");
  const user = email ? await prisma.user.findUnique({ where: { email } }) : null;
  const valid = user && user.active && (await bcrypt.compare(password, user.passwordHash));

  if (!valid || !user) {
    const r = record && record.until > Date.now() ? record : { count: 0, until: 0 };
    attempts.set(ip, { count: r.count + 1, until: Date.now() + 15 * 60 * 1000 });
    return { error: "Wrong email or password." };
  }

  attempts.delete(ip);
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  await createSession(user);
  const next = str(fd, "next");
  redirect(next.startsWith("/admin") && !next.startsWith("//") ? next : "/admin");
}

export async function logoutAction() {
  await destroySession();
  redirect("/admin/login");
}

/* --------------------------------------------------------------- issues */

export async function saveIssueAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const id = int(fd, "id");
  const volume = int(fd, "volume", 1);
  const number = int(fd, "number");
  const data = {
    volume,
    number,
    slug: slugify(str(fd, "slug") || `volume-${String(volume).padStart(2, "0")}-issue-${String(number).padStart(2, "0")}`, "issue"),
    titleBn: str(fd, "titleBn"),
    titleEn: str(fd, "titleEn"),
    periodBn: str(fd, "periodBn"),
    periodEn: str(fd, "periodEn"),
    summaryBn: opt(fd, "summaryBn"),
    summaryEn: opt(fd, "summaryEn"),
    editorialBn: opt(fd, "editorialBn"),
    editorialEn: opt(fd, "editorialEn"),
    coverImage: opt(fd, "coverImage"),
    pdfUrl: opt(fd, "pdfUrl"),
    pageCount: int(fd, "pageCount") || null,
    status: str(fd, "status") === "PUBLISHED" ? "PUBLISHED" : "DRAFT",
    publishedAt: date(fd, "publishedAt"),
  };

  if (!number || number < 1) return { error: "Issue number is required." };
  if (!data.titleBn || !data.titleEn) return { error: "Title is required in both Bangla and English." };
  if (!data.periodBn || !data.periodEn) return { error: "Period (e.g. July–September 2026) is required in both languages." };
  if (!isUrlOrUpload(data.coverImage) || !isUrlOrUpload(data.pdfUrl)) return { error: "Cover and PDF must be an upload or a full https:// link." };
  if (data.status === "PUBLISHED" && !data.publishedAt) data.publishedAt = new Date();

  const clash = await prisma.issue.findFirst({ where: { slug: data.slug, NOT: { id: id || 0 } } });
  if (clash) return { error: `The web address "${data.slug}" is already used by another issue.` };

  const saved = id
    ? await prisma.issue.update({ where: { id }, data })
    : await prisma.issue.create({ data });
  refreshPublic();
  redirect(`/admin/issues/${saved.id}?saved=1`);
}

export async function deleteIssueAction(fd: FormData) {
  await requireAdmin();
  const id = int(fd, "id");
  if (id) {
    await prisma.issue.delete({ where: { id } });
    // remove its page images and cached PDF as well
    await rm(pageImageDir(id), { recursive: true, force: true }).catch(() => {});
  }
  refreshPublic();
  redirect("/admin/issues?deleted=1");
}

/* ------------------------------------------------------------- articles */

export async function saveArticleAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const id = int(fd, "id");
  const issueId = int(fd, "issueId");
  const existing = id ? await prisma.article.findUnique({ where: { id } }) : null;

  if (existing && user.role !== "ADMIN" && existing.status === "PUBLISHED") {
    return { error: "This article is published. Only an admin can change it." };
  }
  const issue = await prisma.issue.findUnique({ where: { id: issueId } });
  if (!issue) return { error: "Choose the issue this article belongs to." };

  const titleBn = str(fd, "titleBn");
  const titleEn = opt(fd, "titleEn");
  if (!titleBn) return { error: "Bangla title is required." };

  let status = str(fd, "status") === "PUBLISHED" ? "PUBLISHED" : "DRAFT";
  if (user.role !== "ADMIN") status = "DRAFT"; // editors save drafts; an admin publishes

  const data = {
    issueId,
    slug: slugify(str(fd, "slug") || titleEn || "", "article"),
    titleBn,
    titleEn,
    summaryBn: opt(fd, "summaryBn"),
    summaryEn: opt(fd, "summaryEn"),
    bodyBn: cleanHtml(str(fd, "bodyBn")),
    bodyEn: cleanHtml(str(fd, "bodyEn")),
    authorBn: opt(fd, "authorBn"),
    authorEn: opt(fd, "authorEn"),
    coverImage: opt(fd, "coverImage"),
    category: isCategory(str(fd, "category")) ? str(fd, "category") : null,
    section: opt(fd, "section"),
    pageStart: int(fd, "pageStart") || null,
    pageEnd: int(fd, "pageEnd") || null,
    sortOrder: int(fd, "sortOrder"),
    status,
    publishedAt: date(fd, "publishedAt") ?? (status === "PUBLISHED" ? existing?.publishedAt ?? new Date() : null),
  };
  if (!isUrlOrUpload(data.coverImage)) return { error: "Image must be an upload or a full https:// link." };
  if (data.slug === "read") data.slug = "read-article";

  const clash = await prisma.article.findFirst({ where: { issueId, slug: data.slug, NOT: { id: id || 0 } } });
  if (clash) return { error: `The web address "${data.slug}" is already used by another article in this issue.` };

  const saved = id
    ? await prisma.article.update({ where: { id }, data })
    : await prisma.article.create({ data: { ...data, createdById: user.id } });
  refreshPublic();
  redirect(`/admin/articles/${saved.id}?saved=1`);
}

export async function deleteArticleAction(fd: FormData) {
  await requireAdmin();
  const id = int(fd, "id");
  const article = id ? await prisma.article.findUnique({ where: { id } }) : null;
  if (article) await prisma.article.delete({ where: { id } });
  refreshPublic();
  redirect(article ? `/admin/issues/${article.issueId}?deleted=1` : "/admin/issues");
}

/**
 * Creates an issue from its PDF alone. Everything else (volume, number, period, titles, cover,
 * short description, editorial board and items) is read from the PDF in the background.
 */
export async function quickCreateIssueAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const pdfUrl = str(fd, "pdfUrl");
  const coverImage = opt(fd, "coverImage");
  const publish = fd.get("publish") === "1";
  if (!pdfUrl) return { error: "Upload the newsletter PDF or paste its Google Drive link." };
  if (!isUrlOrUpload(pdfUrl) || !isUrlOrUpload(coverImage)) return { error: "Please use an uploaded file or an https:// link." };

  const last = await prisma.issue.findFirst({ orderBy: [{ volume: "desc" }, { number: "desc" }] });
  const issue = await prisma.issue.create({
    data: {
      slug: `new-issue-${Date.now()}`,
      volume: last?.volume ?? 1,
      number: (last?.number ?? 0) + 1,
      titleEn: PLACEHOLDER_TITLE,
      titleBn: "নতুন সংখ্যা — পিডিএফ পড়া হচ্ছে…",
      periodEn: "",
      periodBn: "",
      pdfUrl,
      coverImage,
      status: "DRAFT", // published by the split once the details are filled in
      publishedAt: new Date(),
      splitStatus: "running",
      splitMessage: "Starting…",
    },
  });
  void runSplit(issue.id, { renderPages: true, publish, autofill: true });
  refreshPublic();
  redirect(`/admin/issues/${issue.id}?created=1#split`);
}

/** Starts splitting the issue PDF into items (runs in the background). */
export async function startSplitAction(fd: FormData) {
  await requireAdmin();
  const id = int(fd, "id");
  const issue = await prisma.issue.findUnique({ where: { id } });
  if (!issue) redirect("/admin/issues");
  if (!issue.pdfUrl) redirect(`/admin/issues/${id}?splitError=nopdf`);
  if (!isSplitRunning(id)) {
    await prisma.issue.update({ where: { id }, data: { splitStatus: "running", splitMessage: "Starting…" } });
    void runSplit(id, { renderPages: fd.get("renderPages") === "1", publish: fd.get("publish") === "1" });
  }
  redirect(`/admin/issues/${id}#split`);
}

/** Publishes or hides all items of an issue at once. */
export async function bulkStatusAction(fd: FormData) {
  await requireAdmin();
  const id = int(fd, "id");
  const publish = str(fd, "to") === "PUBLISHED";
  const issue = await prisma.issue.findUnique({ where: { id } });
  if (!issue) redirect("/admin/issues");
  await prisma.article.updateMany({
    where: { issueId: id },
    data: publish ? { status: "PUBLISHED" } : { status: "DRAFT" },
  });
  if (publish) {
    await prisma.article.updateMany({
      where: { issueId: id, publishedAt: null },
      data: { publishedAt: issue.publishedAt ?? new Date() },
    });
  }
  refreshPublic();
  redirect(`/admin/issues/${id}?saved=1`);
}

/** Moves an article one place up or down inside its issue. */
export async function moveArticleAction(fd: FormData) {
  await requireUser();
  const id = int(fd, "id");
  const dir = str(fd, "dir") === "up" ? -1 : 1;
  const article = await prisma.article.findUnique({ where: { id } });
  if (!article) return;
  const list = await prisma.article.findMany({
    where: { issueId: article.issueId },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    select: { id: true },
  });
  const from = list.findIndex((a) => a.id === id);
  const to = from + dir;
  if (to >= 0 && to < list.length) {
    [list[from], list[to]] = [list[to], list[from]];
    await prisma.$transaction(list.map((a, i) => prisma.article.update({ where: { id: a.id }, data: { sortOrder: i + 1 } })));
  }
  refreshPublic();
  redirect(`/admin/issues/${article.issueId}`);
}

/* ------------------------------------------------------------- settings */

export async function saveSettingsAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  for (const key of SETTING_KEYS) {
    if (!fd.has(key)) continue;
    let value = str(fd, key);
    if (key.startsWith("color") && !/^#[0-9a-fA-F]{6}$/.test(value)) {
      return { error: `${key} must be a color like #00A63E.` };
    }
    if (key.endsWith("Url") && key !== "logoUrl" && value && !/^https?:\/\//.test(value)) value = `https://${value}`;
    if (key === "logoUrl" && !isUrlOrUpload(value || null)) return { error: "Logo must be an upload or a full https:// link." };
    await prisma.setting.upsert({ where: { key }, update: { value }, create: { key, value } });
  }
  refreshPublic();
  return { ok: "Settings saved." };
}

/* ---------------------------------------------------------- subscribers */

export async function deleteSubscriberAction(fd: FormData) {
  await requireAdmin();
  const id = int(fd, "id");
  if (id) await prisma.subscriber.delete({ where: { id } }).catch(() => {});
  revalidatePath("/admin/subscribers");
  redirect("/admin/subscribers?deleted=1");
}

/* ---------------------------------------------------------------- users */

function checkPassword(pw: string) {
  if (pw.length < 8) return "Password must be at least 8 characters.";
  return null;
}

export async function createUserAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const email = str(fd, "email").toLowerCase();
  const name = str(fd, "name");
  const password = str(fd, "password");
  const role = str(fd, "role") === "ADMIN" ? "ADMIN" : "EDITOR";
  if (!name || !/^[^@\s]+@[^@\s]+$/.test(email)) return { error: "Enter a name and a valid email." };
  const pwError = checkPassword(password);
  if (pwError) return { error: pwError };
  if (await prisma.user.findUnique({ where: { email } })) return { error: "A user with this email already exists." };
  await prisma.user.create({ data: { email, name, role, passwordHash: await bcrypt.hash(password, 12) } });
  revalidatePath("/admin/users");
  return { ok: `User ${email} created.` };
}

export async function updateUserAction(fd: FormData) {
  const me = await requireAdmin();
  const id = int(fd, "id");
  const op = str(fd, "op");
  if (!id) return;
  if (id === me.id && op !== "password") redirect("/admin/users?error=self");

  if (op === "toggle") {
    const u = await prisma.user.findUnique({ where: { id } });
    if (u) await prisma.user.update({ where: { id }, data: { active: !u.active } });
  } else if (op === "role") {
    await prisma.user.update({ where: { id }, data: { role: str(fd, "role") === "ADMIN" ? "ADMIN" : "EDITOR" } });
  } else if (op === "password") {
    const password = str(fd, "password");
    if (checkPassword(password)) redirect("/admin/users?error=password");
    await prisma.user.update({ where: { id }, data: { passwordHash: await bcrypt.hash(password, 12) } });
  }
  revalidatePath("/admin/users");
  redirect("/admin/users?saved=1");
}

export async function changeOwnPasswordAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireUser();
  const user = await prisma.user.findUnique({ where: { id: me.id } });
  if (!user || !(await bcrypt.compare(str(fd, "current"), user.passwordHash))) {
    return { error: "Current password is wrong." };
  }
  const password = str(fd, "password");
  const pwError = checkPassword(password);
  if (pwError) return { error: pwError };
  if (password !== str(fd, "confirm")) return { error: "The new passwords do not match." };
  await prisma.user.update({ where: { id: me.id }, data: { passwordHash: await bcrypt.hash(password, 12) } });
  return { ok: "Password changed." };
}
