"use client";

import { useEffect } from "react";
import { refreshPublicAction } from "@/app/admin/actions";

/**
 * After a PDF split finishes (it runs in the background), clears the public page cache once so the
 * new or re-published items show on the site straight away. `stamp` identifies the finished split.
 */
export default function RefreshPublicOnce({ stamp }: { stamp: string }) {
  useEffect(() => {
    const key = `beprc-public-refreshed-${stamp}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      /* storage blocked: refreshing again is harmless */
    }
    refreshPublicAction().catch(() => {});
  }, [stamp]);
  return null;
}
