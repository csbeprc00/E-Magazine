/**
 * A box with a fixed maximum height whose content scrolls inside it, so a long list does not push
 * the rest of the page down. A fade at the bottom shows there is more. The box can be focused and
 * scrolled with the keyboard (WCAG: scrollable regions must be keyboard accessible).
 */
export default function ScrollPanel({
  label,
  maxHeight,
  children,
}: {
  label: string;
  /** Tailwind max-height class, e.g. "max-h-[26rem]" */
  maxHeight: string;
  children: React.ReactNode;
}) {
  return (
    <div className="relative">
      <div
        role="region"
        aria-label={label}
        tabIndex={0}
        className={`${maxHeight} scroll-panel overflow-y-auto overscroll-contain rounded-md pr-1 outline-none focus-visible:ring-2 focus-visible:ring-brand`}
      >
        {children}
        {/* space so the last row isn't hidden under the fade */}
        <div className="h-6" aria-hidden />
      </div>
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-10 rounded-b-md bg-gradient-to-t from-white to-transparent" />
    </div>
  );
}
