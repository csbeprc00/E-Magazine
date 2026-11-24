"use client";

import { useCallback, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import ConfirmDialog, { type ConfirmOptions } from "./ConfirmDialog";
import { btnDanger, btnPrimary } from "./ui";

type Props = {
  children: React.ReactNode;
  pendingText?: string;
  danger?: boolean;
  /** Short question shown as the dialog message (kept for backwards compatibility). */
  confirmText?: string;
  /** Full dialog options; when given, the button asks before submitting. */
  confirm?: Partial<ConfirmOptions>;
};

export default function SubmitButton({ children, pendingText = "Saving…", danger = false, confirmText, confirm }: Props) {
  const { pending } = useFormStatus();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLButtonElement>(null);
  const confirmedRef = useRef(false);
  const asks = Boolean(confirm || confirmText);

  const close = useCallback(() => setOpen(false), []);
  const proceed = useCallback(() => {
    setOpen(false);
    const btn = ref.current;
    if (!btn?.form) return;
    confirmedRef.current = true;
    // keep this button as the submitter so its name/value is sent
    btn.form.requestSubmit(btn);
  }, []);

  return (
    <>
      <button
        ref={ref}
        disabled={pending}
        className={danger ? btnDanger : btnPrimary}
        onClick={(e) => {
          if (!asks) return;
          if (confirmedRef.current) {
            confirmedRef.current = false;
            return;
          }
          e.preventDefault();
          setOpen(true);
        }}
      >
        {pending ? pendingText : children}
      </button>
      {asks && (
        <ConfirmDialog
          open={open}
          onCancel={close}
          onConfirm={proceed}
          danger={confirm?.danger ?? danger}
          title={confirm?.title ?? (danger ? "Are you sure?" : "Please confirm")}
          message={confirm?.message ?? confirmText}
          confirmLabel={confirm?.confirmLabel ?? (typeof children === "string" ? children : "Confirm")}
          cancelLabel={confirm?.cancelLabel}
        />
      )}
    </>
  );
}
