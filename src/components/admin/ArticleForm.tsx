"use client";

import { useActionState, useState } from "react";
import { saveArticleAction } from "@/app/admin/actions";
import FileUpload from "./FileUpload";
import RichEditor from "./RichEditor";
import { Card, Field, Notice, btnPrimary, inputCls } from "./ui";
import { CATEGORIES } from "@/lib/categories";

export type ArticleValues = {
  id?: number;
  issueId?: number;
  slug?: string;
  titleBn?: string;
  titleEn?: string | null;
  summaryBn?: string | null;
  summaryEn?: string | null;
  bodyBn?: string | null;
  bodyEn?: string | null;
  authorBn?: string | null;
  authorEn?: string | null;
  coverImage?: string | null;
  category?: string | null;
  section?: string | null;
  pageStart?: number | null;
  pageEnd?: number | null;
  sortOrder?: number;
  status?: string;
  publishedAt?: string;
};

type Props = {
  article: ArticleValues;
  issues: { id: number; label: string }[];
  isAdmin: boolean;
  readOnly?: boolean;
  saved?: boolean;
};

export default function ArticleForm({ article, issues, isAdmin, readOnly, saved }: Props) {
  const [state, action, pending] = useActionState(saveArticleAction, undefined);
  const [tab, setTab] = useState<"bn" | "en">("bn");

  const tabBtn = (key: "bn" | "en", label: string) => (
    <button
      type="button"
      onClick={() => setTab(key)}
      className={`rounded-t-md px-4 py-2 text-sm font-semibold ${tab === key ? "bg-white text-[#008532]" : "text-[#5b6660] hover:text-[#1f2a24]"}`}
    >
      {label}
    </button>
  );

  return (
    <form action={action} className="space-y-5">
      {article.id && <input type="hidden" name="id" value={article.id} />}
      {saved && !state && <Notice>Saved.</Notice>}
      {state?.error && <Notice kind="error">{state.error}</Notice>}
      {readOnly && <Notice kind="error">This article is published. Only an admin can change it.</Notice>}

      <fieldset disabled={readOnly} className="space-y-5">
        <Card title="Article">
          <div className="grid gap-4 sm:grid-cols-[1fr_200px_120px]">
            <Field label="Issue">
              <select name="issueId" defaultValue={article.issueId ?? ""} className={inputCls} required>
                <option value="" disabled>Choose an issue…</option>
                {issues.map((i) => (
                  <option key={i.id} value={i.id}>{i.label}</option>
                ))}
              </select>
            </Field>
            <Field label="Section">
              <select name="category" defaultValue={article.category ?? ""} className={inputCls}>
                <option value="">— None —</option>
                {CATEGORIES.map((c) => (
                  <option key={c.key} value={c.key}>{c.en} / {c.bn}</option>
                ))}
              </select>
            </Field>
            <Field label="Order in issue" hint="1 = first">
              <input name="sortOrder" type="number" defaultValue={article.sortOrder ?? 0} className={inputCls} />
            </Field>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_120px_120px]">
            <Field label="Section label" hint="As printed in the newsletter, e.g. “Opinion”, “Special Article”">
              <input name="section" defaultValue={article.section ?? ""} className={inputCls} />
            </Field>
            <Field label="From page" hint="PDF page">
              <input name="pageStart" type="number" min={1} defaultValue={article.pageStart ?? ""} className={inputCls} />
            </Field>
            <Field label="To page">
              <input name="pageEnd" type="number" min={1} defaultValue={article.pageEnd ?? ""} className={inputCls} />
            </Field>
          </div>
        </Card>

        <div>
          <div className="flex gap-1 px-2">
            {tabBtn("bn", "বাংলা")}
            {tabBtn("en", "English")}
          </div>
          {(["bn", "en"] as const).map((lang) => {
            const L = lang === "bn" ? "Bn" : "En";
            const v = (k: string) => (article as Record<string, unknown>)[`${k}${L}`] as string | null | undefined;
            return (
              <div key={lang} className={tab === lang ? "block" : "hidden"}>
                <Card>
                  <div className="space-y-4">
                    <Field label={lang === "bn" ? "Title (Bangla) *" : "Title (English)"} hint={lang === "en" ? "Optional — the Bangla text is shown when English is empty" : undefined}>
                      <input name={`title${L}`} defaultValue={v("title") ?? ""} className={`${inputCls} text-base font-semibold`} />
                    </Field>
                    <Field label={lang === "bn" ? "Author (Bangla)" : "Author (English)"} hint="Writer’s name, or e.g. Editorial Board">
                      <input name={`author${L}`} defaultValue={v("author") ?? ""} className={inputCls} />
                    </Field>
                    <Field label="Summary" hint="1–2 sentences shown on the issue page, in search results and when shared">
                      <textarea name={`summary${L}`} rows={2} defaultValue={v("summary") ?? ""} className={inputCls} />
                    </Field>
                    <RichEditor name={`body${L}`} label="Article text" defaultValue={v("body")} />
                  </div>
                </Card>
              </div>
            );
          })}
        </div>

        <Card title="Image and web address">
          <div className="space-y-4">
            <FileUpload name="coverImage" label="Main image (optional)" accept="image/*" defaultValue={article.coverImage} hint="Shown at the top of the article and when shared on social media." />
            <Field label="Web address (slug)" hint="English words with hyphens, e.g. energy-transition-pathways. Leave empty to create it from the English title.">
              <input name="slug" defaultValue={article.slug} className={inputCls} />
            </Field>
          </div>
        </Card>

        <Card title="Publishing">
          {isAdmin ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Status">
                <select name="status" defaultValue={article.status ?? "DRAFT"} className={inputCls}>
                  <option value="DRAFT">Draft (hidden from the public)</option>
                  <option value="PUBLISHED">Published</option>
                </select>
              </Field>
              <Field label="Publication date" hint="Empty = today when published">
                <input name="publishedAt" type="date" defaultValue={article.publishedAt ?? ""} className={inputCls} />
              </Field>
            </div>
          ) : (
            <p className="text-sm text-[#5b6660]">Your article is saved as a draft. An admin will review and publish it.</p>
          )}
        </Card>

        {!readOnly && (
          <div className="sticky bottom-0 -mx-1 flex justify-end gap-2 bg-[#f6f8f7]/95 px-1 py-3">
            <button disabled={pending} className={btnPrimary}>{pending ? "Saving…" : "Save article"}</button>
          </div>
        )}
      </fieldset>
    </form>
  );
}
