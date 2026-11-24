import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import LoginForm from "./LoginForm";
import { DEFAULT_LOGO, getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Admin login", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (await getCurrentUser()) redirect("/admin");
  const { next } = await searchParams;
  const settings = await getSettings();
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#eef8f1] px-4">
      <div className="w-full max-w-sm rounded-xl border border-[#dfe7e1] bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-6 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={settings.logoUrl || DEFAULT_LOGO} alt="BEPRC" className="mx-auto mb-3 h-16 w-16 object-contain" />
          <div className="text-sm font-medium text-[#5b6660]">BEPRC e-Newsletter</div>
          <h1 className="text-2xl font-bold text-[#008532]">Admin login</h1>
        </div>
        <LoginForm next={next || ""} />
      </div>
    </div>
  );
}
