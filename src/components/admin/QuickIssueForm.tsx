"use client";

import { useActionState } from "react";
import { quickCreateIssueAction } from "@/app/admin/actions";
import FileUpload from "./FileUpload";
import SubmitButton from "./SubmitButton";
import { Notice } from "./ui";

/** One-step “new issue”: only the PDF is needed, everything else is read from it. */
export default function QuickIssueForm() {
  const [state, action] = useActionState(quickCreateIssueAction, undefined);
  return (
    <form action={action} className="space-y-4">
      {state?.error && <Notice kind="error">{state.error}</Notice>}
      <FileUpload
        name="pdfUrl"
        label="Newsletter PDF"
        accept="application/pdf"
        hint="Upload the PDF (up to 100 MB) or paste its Google Drive link (shared as “Anyone with the link”)."
      />
      <details className="rounded-lg border border-[#dfe7e1] bg-[#f6f8f7] px-4 py-3 text-sm">
        <summary className="cursor-pointer font-medium text-[#1f2a24]">Optional: use a different cover picture</summary>
        <div className="mt-3">
          <FileUpload name="coverImage" label="Cover image" accept="image/*" hint="Leave empty to use the first page of the PDF as the cover." />
        </div>
      </details>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="publish" value="1" className="mt-0.5" />
        <span>
          <b>Publish when ready</b>
          <span className="block text-[#5b6660]">The issue goes live by itself as soon as it is prepared. Leave unticked to check it first and publish later.</span>
        </span>
      </label>
      <SubmitButton pendingText="Creating…">Create issue from PDF</SubmitButton>
    </form>
  );
}
