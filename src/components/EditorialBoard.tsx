/**
 * The editorial board, always open, grouped the way it is typed in the admin panel:
 *
 *   Editor in Chief                ← a line without " — " starts a group
 *   Name — Designation             ← members: name, then designation
 *   (blank line)                   ← next group
 */
type Group = { heading: string | null; members: { name: string; role: string }[] };

export function parseEditorial(text: string): Group[] {
  const groups: Group[] = [];
  for (const block of text.replace(/\r/g, "").split(/\n\s*\n/)) {
    const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
    if (!lines.length) continue;
    const group: Group = { heading: null, members: [] };
    for (const line of lines) {
      const [name, ...role] = line.split(/\s+[—–-]\s+/);
      if (!role.length && !group.heading && !group.members.length) group.heading = line;
      else group.members.push({ name: name.trim(), role: role.join(" — ").trim() });
    }
    groups.push(group);
  }
  return groups;
}

import ScrollPanel from "./ScrollPanel";

/**
 * `wide`: groups side by side (full-width use); otherwise stacked (sidebar use).
 * `maxHeight` (a Tailwind class): the list scrolls inside the box; `hint` is shown next to the title.
 */
export default function EditorialBoard({ title, text, className = "", wide = false, maxHeight, hint }: { title: string; text: string; className?: string; wide?: boolean; maxHeight?: string; hint?: string }) {
  const groups = parseEditorial(text);
  if (!groups.length) return null;
  const wrap = (body: React.ReactNode) =>
    maxHeight ? <ScrollPanel label={title} maxHeight={maxHeight}>{body}</ScrollPanel> : body;
  return (
    <section aria-labelledby="editorial-heading" className={`rounded-xl border border-line bg-white p-4 shadow-sm sm:p-6 ${className}`}>
      <h2 id="editorial-heading" className="mb-3 flex items-baseline justify-between gap-3 border-b-2 border-brand pb-2">
        <span className="text-xl font-bold text-brand-dark">{title}</span>
        {maxHeight && hint && <span className="hidden text-sm font-normal text-muted sm:inline">{hint}</span>}
      </h2>
      {wrap(
      <div className={wide ? "grid gap-5 sm:grid-cols-2 lg:grid-cols-3" : "space-y-4"}>
        {groups.map((g, i) => (
          <div key={i}>
            {g.heading && <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wide text-accent">{g.heading}</h3>}
            <ul className="space-y-1.5">
              {g.members.map((m) => (
                <li key={m.name + m.role} className="text-sm leading-snug">
                  <span className="font-semibold text-ink">{m.name}</span>
                  {m.role && <span className="block text-muted">{m.role}</span>}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>,
      )}
    </section>
  );
}
