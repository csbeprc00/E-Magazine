import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { logoutAction } from "../actions";
import AdminNav from "@/components/admin/AdminNav";
import { DEFAULT_LOGO, getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const settings = await getSettings();
  const links = [
    { href: "/admin", label: "Dashboard", icon: "🏠" },
    { href: "/admin/issues", label: "Issues & articles", icon: "📰" },
    ...(user.role === "ADMIN"
      ? [
          { href: "/admin/subscribers", label: "Subscribers", icon: "✉" },
          { href: "/admin/settings", label: "Settings", icon: "⚙" },
          { href: "/admin/users", label: "Users", icon: "👥" },
          { href: "/admin/audit", label: "Audit log", icon: "📜" },
        ]
      : []),
    { href: "/admin/account", label: "My account", icon: "🔑" },
  ];

  return (
    <div className="min-h-screen md:grid md:grid-cols-[230px_1fr]">
      <aside className="bg-[#1f2a24] text-white md:min-h-screen">
        <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3 md:px-5 md:py-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={settings.logoUrl || DEFAULT_LOGO} alt="" className="h-10 w-10 shrink-0 rounded-full bg-white object-contain p-0.5" />
          <div className="min-w-0">
            <div className="text-xs text-white/60">BEPRC e-Newsletter</div>
            <div className="font-bold">Admin panel</div>
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto p-2 md:flex-col">
          <AdminNav links={links} />
          <a href="/bn" target="_blank" className="flex items-center gap-2 whitespace-nowrap rounded-md px-3 py-2 text-sm text-[#7fe0a4] hover:bg-white/10">
            View public site ↗
          </a>
        </nav>
        <div className="hidden border-t border-white/10 px-5 py-4 text-sm md:block">
          <div className="font-medium">{user.name}</div>
          <div className="text-xs text-white/60">{user.role === "ADMIN" ? "Admin" : "Editor"}</div>
          <form action={logoutAction} className="mt-3">
            <button className="rounded-md border border-white/30 px-3 py-1 text-xs hover:bg-white/10">Log out</button>
          </form>
        </div>
      </aside>
      <div className="min-w-0 bg-[#f6f8f7]">
        <div className="flex items-center justify-end gap-3 border-b border-[#dfe7e1] bg-white px-6 py-2 text-sm md:hidden">
          <span>{user.name}</span>
          <form action={logoutAction}>
            <button className="rounded-md border px-3 py-1 text-xs">Log out</button>
          </form>
        </div>
        <main id="main" className="mx-auto max-w-5xl p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
