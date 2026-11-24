// Small shared building blocks for admin forms
export const inputCls =
  "mt-1 w-full rounded-md border border-[#cfd9d2] bg-white px-3 py-2 text-sm outline-none focus:border-[#00A63E] focus:ring-2 focus:ring-[#00A63E]/15";

export function Field({ label, hint, children, className = "" }: { label: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="text-sm font-semibold text-[#1f2a24]">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-[#5b6660]">{hint}</span>}
    </label>
  );
}

export function Card({ title, children, actions }: { title?: string; children: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-[#dfe7e1] bg-white p-5 shadow-sm">
      {(title || actions) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title && <h2 className="text-lg font-bold text-[#008532]">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export function Notice({ kind = "ok", children }: { kind?: "ok" | "error"; children: React.ReactNode }) {
  return (
    <p className={`rounded-md px-3 py-2 text-sm ${kind === "ok" ? "bg-[#eef8f1] text-[#006b29]" : "bg-red-50 text-red-700"}`}>
      {children}
    </p>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const published = status === "PUBLISHED";
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${published ? "bg-[#d8f3e1] text-[#006b29]" : "bg-amber-100 text-amber-800"}`}>
      {published ? "Published" : "Draft"}
    </span>
  );
}

export const btnPrimary =
  "inline-flex items-center justify-center rounded-md bg-[#00A63E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#008532] disabled:opacity-60";
export const btnSecondary =
  "inline-flex items-center justify-center rounded-md border border-[#cfd9d2] bg-white px-4 py-2 text-sm font-semibold text-[#1f2a24] hover:border-[#00A63E]";
export const btnDanger =
  "inline-flex items-center justify-center rounded-md border border-red-200 bg-white px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50";
