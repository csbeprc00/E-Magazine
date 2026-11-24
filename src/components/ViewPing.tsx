"use client";

import { useEffect } from "react";

/** Tells the server that a reader opened this article (once per page load; automated browsers skip it). */
export default function ViewPing({ id }: { id: number }) {
  useEffect(() => {
    if (navigator.webdriver) return;
    const body = JSON.stringify({ id });
    if (!navigator.sendBeacon?.("/api/views", new Blob([body], { type: "application/json" }))) {
      fetch("/api/views", { method: "POST", body, headers: { "content-type": "application/json" }, keepalive: true }).catch(() => {});
    }
  }, [id]);
  return null;
}
