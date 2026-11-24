"use client";

import { useActionState } from "react";
import { createUserAction } from "@/app/admin/actions";
import { Field, Notice, btnPrimary, inputCls } from "./ui";

export default function CreateUserForm() {
  const [state, action, pending] = useActionState(createUserAction, undefined);
  return (
    <form action={action} className="space-y-3">
      {state?.error && <Notice kind="error">{state.error}</Notice>}
      {state?.ok && <Notice>{state.ok}</Notice>}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Name"><input name="name" required className={inputCls} /></Field>
        <Field label="Email"><input name="email" type="email" required className={inputCls} /></Field>
        <Field label="Password" hint="At least 12 characters"><input name="password" type="text" minLength={12} required className={inputCls} /></Field>
        <Field label="Role">
          <select name="role" defaultValue="EDITOR" className={inputCls}>
            <option value="EDITOR">Editor — writes drafts</option>
            <option value="ADMIN">Admin — publishes, settings, users</option>
          </select>
        </Field>
      </div>
      <button disabled={pending} className={btnPrimary}>{pending ? "Creating…" : "Create user"}</button>
    </form>
  );
}
