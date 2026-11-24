"use client";

import { useEffect, useRef } from "react";

export type ConfirmOptions = {
  title: string;
  message?: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
};

/** Branded confirmation modal used instead of the browser's window.confirm. */
export default function ConfirmDialog({
  open,
  onConfirm,
  onCancel,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  danger = false,
}: ConfirmOptions & { open: boolean; onConfirm: () => void; onCancel: () => void }) {
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    cancelRef.current?.focus(); // safest default: Enter won't delete by accident
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      prev?.focus();
    };
  }, [open, onCancel]);

  if (!open) return null;

  const tone = danger
    ? { ring: "bg-red-50 text-red-600", btn: "bg-red-600 hover:bg-red-700 focus-visible:outline-red-600", icon: "!" }
    : { ring: "bg-[#eef8f1] text-[#008532]", btn: "bg-[#008532] hover:bg-[#006b28] focus-visible:outline-[#008532]", icon: "?" };

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center p-4 sm:items-center" role="presentation">
      <div className="confirm-fade absolute inset-0 bg-[#1f2a24]/55 backdrop-blur-[2px]" onClick={onCancel} />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-message"
        className="confirm-pop relative w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        <div className={`h-1.5 ${danger ? "bg-red-600" : "bg-[#00A63E]"}`} />
        <div className="flex gap-4 p-6">
          <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xl font-bold ${tone.ring}`} aria-hidden>
            {tone.icon}
          </div>
          <div className="min-w-0">
            <h2 id="confirm-title" className="text-lg font-bold text-[#1f2a24]">{title}</h2>
            {message && <div id="confirm-message" className="mt-1.5 text-sm leading-relaxed text-[#5b6660]">{message}</div>}
          </div>
        </div>
        <div className="flex flex-col-reverse gap-2 border-t border-[#eef2ef] bg-[#f6f8f7] px-6 py-4 sm:flex-row sm:justify-end">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-[#cfd9d2] bg-white px-4 py-2.5 text-sm font-semibold text-[#1f2a24] hover:bg-[#eef2ef] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#008532]"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`rounded-lg px-4 py-2.5 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${tone.btn}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
