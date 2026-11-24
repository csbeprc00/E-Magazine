import "server-only";
import { draftMode } from "next/headers";
import { getCurrentUser } from "./auth";

/**
 * True when the visitor is a logged-in admin-panel user who switched on preview (draft mode) via
 * /api/admin/preview. Public pages are cached for everyone else; draft mode makes Next.js render
 * them fresh, with drafts, for this browser only. The login is only checked when draft mode is on,
 * so normal visitors never make the page uncacheable.
 */
export async function isPreview(): Promise<boolean> {
  if (!(await draftMode()).isEnabled) return false;
  return !!(await getCurrentUser());
}
