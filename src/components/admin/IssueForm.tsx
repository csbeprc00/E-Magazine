"use client";

import { useActionState } from "react";
import { saveIssueAction } from "@/app/admin/actions";
import FileUpload from "./FileUpload";
import { Card, Field, Notice, btnPrimary, inputCls } from "./ui";

export type IssueValues = {
  id?: number;
  slug?: string;
  volume?: number;
  number?: number;
  titleBn?: string;
  titleEn?: string;
  periodBn?: string;
  periodEn?: string;
  summaryBn?: string | null;
  summaryEn?: string | null;
  editorialBn?: string | null;
  editorialEn?: string | null;
  coverImage?: string | null;
  pdfUrl?: string | null;
  pageCount?: number | null;
  status?: string;
  publishedAt?: string; // yyyy-mm-dd
};

export default function IssueForm({ issue, saved }: { issue: IssueValues; saved?: boolean }) {
  const [state, action, pending] = useActionState(saveIssueAction, undefined);
  return (
    <form action={action} className="space-y-5">
      {issue.id && <input type="hidden" name="id" value={issue.id} />}
      {saved && !state && <Notice>Saved.</Notice>}
      {state?.error && <Notice kind="error">{state.error}</Notice>}

      <Card title="Issue details">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Volume">
            <input name="volume" type="number" min={1} defaultValue={issue.volume ?? 1} className={inputCls} required />
          </Field>
          <Field label="Issue number">
            <input name="number" type="number" min={1} defaultValue={issue.number ?? ""} className={inputCls} required />
          </Field>
          <Field label="Number of pages">
            <input name="pageCount" type="number" min={1} defaultValue={issue.pageCount ?? ""} className={inputCls} />
          </Field>
          <Field label="Title (Bangla)" className="sm:col-span-3">
            <input name="titleBn" defaultValue={issue.titleBn} placeholder="এনার্জাইজড বাংলাদেশ — সংখ্যা ০৪" className={inputCls} required />
          </Field>
          <Field label="Title (English)" className="sm:col-span-3">
            <input name="titleEn" defaultValue={issue.titleEn} placeholder="Energized Bangladesh — Issue 04" className={inputCls} required />
          </Field>
          <Field label="Period (Bangla)" className="sm:col-span-3 lg:col-span-1">
            <input name="periodBn" defaultValue={issue.periodBn} placeholder="অক্টোবর–ডিসেম্বর ২০২৬" className={inputCls} required />
          </Field>
          <Field label="Period (English)" className="sm:col-span-3 lg:col-span-1">
            <input name="periodEn" defaultValue={issue.periodEn} placeholder="October–December 2026" className={inputCls} required />
          </Field>
          <Field label="Web address (slug)" hint="Leave empty to create it automatically" className="sm:col-span-3 lg:col-span-1">
            <input name="slug" defaultValue={issue.slug} placeholder="volume-01-issue-04" className={inputCls} />
          </Field>
          <Field label="Short description (Bangla)" className="sm:col-span-3">
            <textarea name="summaryBn" rows={2} defaultValue={issue.summaryBn ?? ""} className={inputCls} />
          </Field>
          <Field label="Short description (English)" className="sm:col-span-3">
            <textarea name="summaryEn" rows={2} defaultValue={issue.summaryEn ?? ""} className={inputCls} />
          </Field>
        </div>
      </Card>

      <Card title="Cover and PDF">
        <div className="space-y-5">
          <FileUpload name="coverImage" label="Cover image" accept="image/*" defaultValue={issue.coverImage} hint="JPG/PNG, about 800 px wide." />
          <FileUpload name="pdfUrl" label="Full issue PDF" accept="application/pdf" defaultValue={issue.pdfUrl} hint="Upload the PDF (up to 100 MB) or paste a Google Drive link." />
        </div>
      </Card>

      <Card title="Editorial board">
        <p className="mb-3 text-xs text-[#5b6660]">One name per line, e.g. “Chief Editor: …”. Leave empty to use the default board from Settings.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Bangla">
            <textarea name="editorialBn" rows={6} defaultValue={issue.editorialBn ?? ""} className={inputCls} />
          </Field>
          <Field label="English">
            <textarea name="editorialEn" rows={6} defaultValue={issue.editorialEn ?? ""} className={inputCls} />
          </Field>
        </div>
      </Card>

      <Card title="Publishing">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Status">
            <select name="status" defaultValue={issue.status ?? "DRAFT"} className={inputCls}>
              <option value="DRAFT">Draft (hidden from the public)</option>
              <option value="PUBLISHED">Published</option>
            </select>
          </Field>
          <Field label="Publication date" hint="A future date keeps it hidden until that day">
            <input name="publishedAt" type="date" defaultValue={issue.publishedAt ?? ""} className={inputCls} />
          </Field>
        </div>
      </Card>

      <div className="sticky bottom-0 -mx-1 flex justify-end gap-2 bg-[#f6f8f7]/95 px-1 py-3">
        <button disabled={pending} className={btnPrimary}>{pending ? "Saving…" : "Save issue"}</button>
      </div>
    </form>
  );
}
