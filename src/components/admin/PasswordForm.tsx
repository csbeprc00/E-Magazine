"use client";

import { useActionState } from "react";
import { changeOwnPasswordAction } from "@/app/admin/actions";
import { Field, Notice, btnPrimary, inputCls } from "./ui";

export default function PasswordForm() {
  const [state, action, pending] = useActionState(changeOwnPasswordAction, undefined);
  return (
    <form action={action} className="max-w-md space-y-3">
      {state?.error && <Notice kind="error">{state.error}</Notice>}
      {state?.ok && <Notice>{state.ok}</Notice>}
      <Field label="Current password"><input name="current" type="password" required autoComplete="current-password" className={inputCls} /></Field>
      <Field label="New password" hint="At least 12 characters"><input name="password" type="password" minLength={12} required autoComplete="new-password" className={inputCls} /></Field>
      <Field label="Repeat new password"><input name="confirm" type="password" minLength={12} required autoComplete="new-password" className={inputCls} /></Field>
      <button disabled={pending} className={btnPrimary}>{pending ? "Saving…" : "Change password"}</button>
    </form>
  );
}
