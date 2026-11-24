import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { bulkStatusAction, deleteIssueAction, moveArticleAction, startSplitAction } from "@/app/admin/actions";
import AutoRefresh from "@/components/admin/AutoRefresh";
import RefreshPublicOnce from "@/components/admin/RefreshPublicOnce";
import { isSplitRunning } from "@/lib/newsletter/job";
import IssueForm from "@/components/admin/IssueForm";
import SubmitButton from "@/components/admin/SubmitButton";
import { Card, Notice, StatusBadge, btnSecondary } from "@/components/admin/ui";
import { dateInput } from "@/lib/utils";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; deleted?: string; splitError?: string; created?: string }> };

export default async function EditIssuePage({ params, searchParams }: Props) {
  const user = await requireUser();
  const id = Number((await params).id);
  const { saved, deleted, splitError, created } = await searchParams;
  const issue = Number.isInteger(id)
    ? await prisma.issue.findUnique({
        where: { id },
        include: { articles: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }] } },
      })
    : null;
  if (!issue) notFound();
  const isAdmin = user.role === "ADMIN";
  const splitting = issue.splitStatus === "running" && isSplitRunning(issue.id, issue);
  const autoCount = issue.articles.filter((a) => a.source === "auto").length;
  // a split that finished in the last 30 minutes: clear the public cache once so its items show at once
  const justSplit = isAdmin && issue.splitStatus === "done" && issue.splitAt && Date.now() - issue.splitAt.getTime() < 30 * 60 * 1000;

  return (
    <div className="space-y-6">
      <Link href="/admin/issues" className={btnSecondary}>← Issues</Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">
          Vol {issue.volume} · Issue {issue.number} <StatusBadge status={issue.status} />
        </h1>
        <div className="flex flex-wrap gap-2">
          <a href={`/api/admin/preview?path=/bn/issues/${issue.slug}`} target="_blank" className={btnSecondary}>Preview বাংলা ↗</a>
          <a href={`/api/admin/preview?path=/en/issues/${issue.slug}`} target="_blank" className={btnSecondary}>Preview English ↗</a>
        </div>
      </div>
      {deleted && <Notice>Article deleted.</Notice>}
      {issue.status !== "PUBLISHED" && !splitting && (
        <Notice kind="error">This issue is a draft, so its public pages show “not found” until you publish it.</Notice>
      )}

      {isAdmin && (
        <div id="split" className="scroll-mt-4">
          {justSplit && <RefreshPublicOnce stamp={`${issue.id}-${issue.splitAt!.getTime()}`} />}
          {splitting ? (
            <Card title="Preparing this issue from the PDF">
              <AutoRefresh seconds={3} />
              <SplitProgress
                message={issue.splitMessage || "Starting…"}
                pagesDone={issue.pagesRendered}
                pagesTotal={issue.pageCount || 0}
              />
              <p className="mt-4 text-xs text-[#5b6660]">
                This page updates by itself. You can leave it — the work continues in the background and takes about 3–5 minutes.
              </p>
            </Card>
          ) : (
            <Card title={autoCount ? "PDF and items" : "Split the PDF into items (e-paper)"}>
              {splitError === "nopdf" && <Notice kind="error">Add the issue PDF (upload or Google Drive link) below and save first.</Notice>}
              {issue.splitStatus === "done" && created && (
                <div className="mb-4 rounded-lg border border-[#bfe5cc] bg-[#eef8f1] p-4">
                  <div className="font-semibold text-[#006b29]">✓ The issue is ready</div>
                  <p className="mt-1 text-sm text-[#1f2a24]">
                    {issue.status === "PUBLISHED"
                      ? "It is published and visible on the website."
                      : "It is saved as a draft. Check the details and items, then set the status to Published and click Publish all."}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <a href={`${issue.status === "PUBLISHED" ? "" : "/api/admin/preview?path="}/bn/issues/${issue.slug}`} target="_blank" className={btnSecondary}>Open বাংলা ↗</a>
                    <a href={`${issue.status === "PUBLISHED" ? "" : "/api/admin/preview?path="}/en/issues/${issue.slug}`} target="_blank" className={btnSecondary}>Open English ↗</a>
                  </div>
                </div>
              )}
              {issue.splitStatus && (
                <div
                  className={`mb-3 rounded-md px-3 py-2 text-sm ${
                    issue.splitStatus === "error" ? "bg-red-50 text-red-700" : issue.splitStatus === "running" ? "bg-amber-50 text-amber-900" : "bg-[#f6f8f7] text-[#5b6660]"
                  }`}
                >
                  {issue.splitStatus === "running"
                    ? "The last run stopped before finishing (for example, the website was restarted). Click the button below to start it again."
                    : issue.splitMessage}
                </div>
              )}
              {autoCount > 0 && issue.splitStatus !== "running" && issue.splitStatus !== "error" ? (
                <details className="rounded-lg border border-[#dfe7e1] px-4 py-3">
                  <summary className="cursor-pointer text-sm font-medium">Rebuild the items from the PDF…</summary>
                  <p className="mt-2 text-sm text-[#5b6660]">
                    Only needed if you replaced the PDF or something went wrong. The {autoCount} items made from the PDF are
                    created again; corrections you made to them are lost.
                  </p>
                  <SplitForm id={issue.id} publish={issue.status === "PUBLISHED"} autoCount={autoCount} />
                </details>
              ) : (
                <>
                  <p className="mb-3 text-sm text-[#5b6660]">
                    Reads the issue PDF, creates one item per article from its table of contents and makes page images for the
                    online reader. A 56-page issue takes about 3–5 minutes.
                  </p>
                  <SplitForm id={issue.id} publish={issue.status === "PUBLISHED"} autoCount={autoCount} />
                </>
              )}
            </Card>
          )}
        </div>
      )}

      <Card
        title={`Items in this issue (${issue.articles.length})`}
        actions={
          <div className="flex flex-wrap gap-2">
            {isAdmin && issue.articles.length > 0 && (
              <>
                <form action={bulkStatusAction}>
                  <input type="hidden" name="id" value={issue.id} />
                  <input type="hidden" name="to" value="PUBLISHED" />
                  <button className={btnSecondary}>Publish all</button>
                </form>
                <form action={bulkStatusAction}>
                  <input type="hidden" name="id" value={issue.id} />
                  <input type="hidden" name="to" value="DRAFT" />
                  <button className={btnSecondary}>Unpublish all</button>
                </form>
              </>
            )}
          </div>
        }
      >
        {issue.articles.length === 0 ? (
          <p className="text-sm text-[#5b6660]">No items yet. Use “Split PDF into items” above — items are created from the issue PDF.</p>
        ) : (
          <>
          <p className="mb-2 text-xs text-[#5b6660]">Items come from the PDF split. Open an item to correct its title, author, section, pages or text; use ↑ ↓ to change the order.</p>
          <ol className="divide-y divide-[#eef2ef]">
            {issue.articles.map((a, i) => (
              <li key={a.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:py-2.5">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="w-6 text-right text-sm text-[#5b6660]">{i + 1}.</span>
                  <div className="min-w-0">
                    <Link href={`/admin/articles/${a.id}`} className="block font-medium hover:text-[#008532]">{a.titleEn || a.titleBn}</Link>
                    <div className="truncate text-xs text-[#5b6660]">
                      {[a.section, a.pageStart ? `pages ${a.pageStart}${a.pageEnd && a.pageEnd !== a.pageStart ? `–${a.pageEnd}` : ""}` : null, a.source === "auto" ? "auto-split" : null]
                        .filter(Boolean)
                        .join(" · ")}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3 pl-9 text-sm sm:pl-0">
                  <span className="text-[#5b6660]">{a.views} views</span>
                  <StatusBadge status={a.status} />
                  <form action={moveArticleAction} className="ml-auto flex sm:ml-0">
                    <input type="hidden" name="id" value={a.id} />
                    <button name="dir" value="up" disabled={i === 0} title="Move up" className="rounded-l border px-3 py-1 hover:bg-[#eef8f1] disabled:opacity-30">↑</button>
                    <button name="dir" value="down" disabled={i === issue.articles.length - 1} title="Move down" className="rounded-r border border-l-0 px-3 py-1 hover:bg-[#eef8f1] disabled:opacity-30">↓</button>
                  </form>
                </div>
              </li>
            ))}
          </ol>
          </>
        )}
      </Card>

      {isAdmin ? (
        <>
          {splitting && (
            <Notice>The details below are being filled in from the PDF. Please wait until the split is finished before editing them.</Notice>
          )}
          <IssueForm
            key={issue.updatedAt.getTime()}
            saved={!!saved}
            issue={{
              id: issue.id,
              slug: issue.slug,
              volume: issue.volume,
              number: issue.number,
              titleBn: issue.titleBn,
              titleEn: issue.titleEn,
              periodBn: issue.periodBn,
              periodEn: issue.periodEn,
              summaryBn: issue.summaryBn,
              summaryEn: issue.summaryEn,
              editorialBn: issue.editorialBn,
              editorialEn: issue.editorialEn,
              coverImage: issue.coverImage,
              pdfUrl: issue.pdfUrl,
              pageCount: issue.pageCount,
              status: issue.status,
              publishedAt: dateInput(issue.publishedAt),
            }}
          />
          <Card title="Delete issue">
            <p className="mb-3 text-sm text-[#5b6660]">Deletes this issue, all of its items and its page images from the website. This cannot be undone.</p>
            <form action={deleteIssueAction}>
              <input type="hidden" name="id" value={issue.id} />
              <SubmitButton
                danger
                pendingText="Deleting…"
                confirm={{
                  title: `Delete Vol ${issue.volume} · Issue ${issue.number}?`,
                  message: `This permanently removes the issue, its ${issue.articles.length} items and all page images from the website. This cannot be undone.`,
                  confirmLabel: "Delete issue",
                  cancelLabel: "Keep it",
                }}
              >
                Delete issue
              </SubmitButton>
            </form>
          </Card>
        </>
      ) : (
        <Notice>Only an admin can change the issue details. You can add and edit draft articles.</Notice>
      )}
    </div>
  );
}

function SplitForm({ id, publish, autoCount }: { id: number; publish: boolean; autoCount: number }) {
  return (
    <form action={startSplitAction} className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="renderPages" value="1" />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="publish" value="1" defaultChecked={publish} /> Publish the items
      </label>
      <SubmitButton
        pendingText="Starting…"
        confirm={
          autoCount
            ? {
                title: "Rebuild the items?",
                message: `The ${autoCount} items made from the PDF will be replaced with fresh ones. Any corrections you made to those items will be lost.`,
                confirmLabel: "Yes, rebuild",
              }
            : undefined
        }
      >
        {autoCount ? "Rebuild items" : "Split PDF into items"}
      </SubmitButton>
    </form>
  );
}

const STEPS = ["Get the PDF", "Read details & items", "Make page images", "Done"];

function SplitProgress({ message, pagesDone, pagesTotal }: { message: string; pagesDone: number; pagesTotal: number }) {
  const step = /page images/i.test(message) ? 2 : /reading|filling|table of contents/i.test(message) ? 1 : 0;
  const pct = step === 2 && pagesTotal ? Math.round((pagesDone / pagesTotal) * 100) : step === 1 ? 0 : 0;
  return (
    <div>
      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {STEPS.map((label, i) => (
          <li
            key={label}
            className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm ${
              i < step ? "border-[#bfe5cc] bg-[#eef8f1] text-[#006b29]" : i === step ? "border-[#00A63E] bg-white font-semibold text-[#1f2a24]" : "border-[#eef2ef] text-[#9aa59f]"
            }`}
          >
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs ${
                i < step ? "bg-[#00A63E] text-white" : i === step ? "border-2 border-[#00A63E] text-[#008532]" : "border border-[#cfd9d2]"
              }`}
            >
              {i < step ? "✓" : i === step ? <span className="h-3 w-3 animate-spin rounded-full border-2 border-[#00A63E] border-t-transparent" /> : i + 1}
            </span>
            {label}
          </li>
        ))}
      </ol>
      {step === 2 && pagesTotal > 0 && (
        <div className="mt-4">
          <div className="mb-1 flex justify-between text-xs text-[#5b6660]">
            <span>Page {pagesDone} of {pagesTotal}</span>
            <span>{pct}%</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-[#eef2ef]">
            <div className="h-full rounded-full bg-[#00A63E] transition-all duration-700" style={{ width: `${pct}%` }} />
          </div>
        </div>
      )}
      <p className="mt-3 text-sm text-[#5b6660]">{message}</p>
    </div>
  );
}
