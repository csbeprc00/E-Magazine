"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Reloads the page data every few seconds (used while a PDF split is running). */
export default function AutoRefresh({ seconds = 3 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => router.refresh(), seconds * 1000);
    return () => clearInterval(t);
  }, [router, seconds]);
  return null;
}
