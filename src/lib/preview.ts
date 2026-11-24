import "server-only";
import { getCurrentUser } from "./auth";

/** True when ?preview=1 is set and the visitor is logged in to the admin panel. */
export async function isPreview(searchParams: Promise<{ preview?: string }> | undefined): Promise<boolean> {
  const sp = searchParams ? await searchParams : {};
  if (sp.preview !== "1") return false;
  return !!(await getCurrentUser());
}
