"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export default function AdminNav({ links }: { links: { href: string; label: string; icon: string }[] }) {
  const path = usePathname() || "";
  return (
    <>
      {links.map((l) => {
        const active = l.href === "/admin" ? path === "/admin" : path.startsWith(l.href) || (l.href === "/admin/issues" && path.startsWith("/admin/articles"));
        return (
          <Link
            key={l.href}
            href={l.href}
            className={`flex items-center gap-2 whitespace-nowrap rounded-md px-3 py-2 text-sm ${active ? "bg-[#00A63E] font-semibold text-white" : "hover:bg-white/10"}`}
          >
            <span aria-hidden>{l.icon}</span>
            {l.label}
          </Link>
        );
      })}
    </>
  );
}
