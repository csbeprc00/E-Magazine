"use client";

import { useActionState } from "react";
import { subscribeAction } from "@/lib/public-actions";

type Labels = { title: string; text: string; email: string; name: string; button: string; done: string; invalid: string };

export default function SubscribeForm({ lang, labels }: { lang: "bn" | "en"; labels: Labels }) {
  const [state, action, pending] = useActionState(subscribeAction, undefined);
  return (
    <section className="no-print rounded-xl bg-brand-dark p-6 text-white sm:p-8">
      <div className="grid gap-5 md:grid-cols-[1fr_1.3fr] md:items-center">
        <div>
          <h2 className="text-xl font-bold sm:text-2xl">✉ {labels.title}</h2>
          <p className="mt-1 text-white/85">{labels.text}</p>
        </div>
        {state?.ok ? (
          <p className="rounded-lg bg-white/15 p-4 font-semibold">✓ {labels.done}</p>
        ) : (
          <form action={action} className="flex flex-col gap-2 sm:flex-row">
            <input type="hidden" name="lang" value={lang} />
            <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
            <input name="name" placeholder={labels.name} aria-label={labels.name} className="min-w-0 flex-1 rounded-md bg-white px-3 py-2.5 text-ink placeholder:text-muted outline-none" />
            <input name="email" type="email" required placeholder={labels.email} aria-label={labels.email} className="min-w-0 flex-1 rounded-md bg-white px-3 py-2.5 text-ink placeholder:text-muted outline-none" />
            <button disabled={pending} className="rounded-md bg-accent px-5 py-2.5 font-bold text-white hover:brightness-110 disabled:opacity-60">
              {pending ? "…" : labels.button}
            </button>
          </form>
        )}
      </div>
      {state?.error && <p className="mt-3 text-sm text-red-100">{labels.invalid}</p>}
    </section>
  );
}
