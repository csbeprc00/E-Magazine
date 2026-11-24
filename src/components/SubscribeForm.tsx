"use client";

import { useActionState } from "react";
import { subscribeAction } from "@/lib/public-actions";

type Labels = { title: string; text: string; email: string; name: string; button: string; done: string; invalid: string };

export default function SubscribeForm({ lang, labels }: { lang: "bn" | "en"; labels: Labels }) {
  const [state, action, pending] = useActionState(subscribeAction, undefined);
  return (
    <section className="no-print rounded-xl bg-brand-dark p-6 text-white sm:p-8">
      <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] md:items-center">
        <div>
          <h2 className="text-xl font-bold sm:text-2xl">✉ {labels.title}</h2>
          <p className="mt-1 text-white">{labels.text}</p>
        </div>
        {state?.ok ? (
          <p className="rounded-lg bg-white/15 p-4 font-semibold">✓ {labels.done}</p>
        ) : (
          <form action={action} className="flex flex-col gap-2 sm:flex-row">
            <input type="hidden" name="lang" value={lang} />
            <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
            <input name="name" placeholder={labels.name} aria-label={labels.name} className="min-w-0 flex-1 rounded-md bg-white px-3 py-2.5 text-ink placeholder:text-muted outline-none" />
            <input name="email" type="email" required placeholder={labels.email} aria-label={labels.email} className="min-w-0 flex-1 rounded-md bg-white px-3 py-2.5 text-ink placeholder:text-muted outline-none" />
            <button disabled={pending} className="shrink-0 rounded-md bg-accent px-5 py-2.5 font-bold text-white hover:brightness-110 disabled:opacity-60">
              {pending ? "…" : labels.button}
            </button>
          </form>
        )}
      </div>
      <p data-testid="subscribe-consent" className="mt-3 text-xs text-white/90">
        {lang === "bn"
          ? "আপনার ইমেইল শুধু নতুন সংখ্যা প্রকাশের খবর জানাতে রাখা হবে, অন্য কারও সঙ্গে শেয়ার করা হবে না। তালিকা থেকে নাম মুছতে চাইলে আমাদের ইমেইল করুন।"
          : "We keep your email only to tell you when a new issue is published, and never share it. Email us at any time to have it removed."}
      </p>
      {state?.error && (
        <p role="alert" className="mt-3 text-sm font-semibold text-white">
          {state.error === "busy"
            ? lang === "bn" ? "অনেকবার চেষ্টা করা হয়েছে, পরে আবার চেষ্টা করুন।" : "Too many sign-ups from your connection. Please try again later."
            : labels.invalid}
        </p>
      )}
    </section>
  );
}
