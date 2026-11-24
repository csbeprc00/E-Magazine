import { draftMode } from "next/headers";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";

export const runtime = "nodejs";

/**
 * Turns preview (Next.js draft mode) on or off for this browser, then opens the page.
 *   /api/admin/preview?path=/bn/issues/<issue>          → show drafts on public pages
 *   /api/admin/preview?exit=1&path=/bn/issues/<issue>   → back to the normal (cached) site
 * Only logged-in admin-panel users can switch it on (also enforced by the middleware).
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const raw = url.searchParams.get("path") || "/bn";
  const path = /^\/(bn|en)(\/[\w\-./]*)?$/.test(raw) && !raw.includes("..") ? raw : "/bn";
  const dm = await draftMode();
  if (url.searchParams.get("exit") === "1") {
    dm.disable();
    redirect(path);
  }
  if (!(await getCurrentUser())) return new Response("Not logged in", { status: 401 });
  dm.enable();
  redirect(path);
}
