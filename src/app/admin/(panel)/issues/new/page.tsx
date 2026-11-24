import Link from "next/link";
import { Card, btnSecondary } from "@/components/admin/ui";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import IssueForm from "@/components/admin/IssueForm";
import QuickIssueForm from "@/components/admin/QuickIssueForm";

export default async function NewIssuePage() {
  await requireAdmin();
  const last = await prisma.issue.findFirst({ orderBy: [{ volume: "desc" }, { number: "desc" }] });
  return (
    <div className="space-y-5">
      <Link href="/admin/issues" className={btnSecondary}>← Issues</Link>
      <h1 className="text-2xl font-bold">New issue</h1>

      <Card title="Add an issue from its PDF">
        <p className="mb-4 text-sm text-[#5b6660]">
          Just give the newsletter PDF. The website reads it and fills in the volume, issue number, period, titles, cover,
          short description and editorial board, then splits it into items with page images. It takes about 3–5 minutes;
          you can correct anything afterwards.
        </p>
        <QuickIssueForm />
      </Card>

      <details className="group rounded-lg border border-[#dfe7e1] bg-white">
        <summary className="cursor-pointer list-none px-5 py-4 font-semibold text-[#1f2a24] hover:bg-[#f6f8f7]">
          <span className="mr-2 inline-block transition-transform group-open:rotate-90">▸</span>
          Or fill in every field by hand
        </summary>
        <div className="border-t border-[#eef2ef] p-4 sm:p-5">
          <IssueForm
            issue={{
              volume: last?.volume ?? 1,
              number: (last?.number ?? 0) + 1,
              status: "DRAFT",
              editorialBn: last?.editorialBn,
              editorialEn: last?.editorialEn,
            }}
          />
        </div>
      </details>
    </div>
  );
}
