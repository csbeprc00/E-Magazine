"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

export default function LangSwitch({ lang, label }: { lang: "bn" | "en"; label: string }) {
  const pathname = usePathname() || "/";
  const search = useSearchParams();
  const other = lang === "bn" ? "en" : "bn";
  const swapped = pathname.replace(/^\/(bn|en)(?=\/|$)/, `/${other}`);
  const qs = search?.toString();
  return (
    <Link
      href={qs ? `${swapped}?${qs}` : swapped}
      hrefLang={other}
      className="btn btn-ghost-white btn-sm"
    >
      🌐 {label}
    </Link>
  );
}
