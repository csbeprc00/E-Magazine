import "../globals.css";
import type { Metadata } from "next";
import { siteUrl } from "@/lib/utils";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "BEPRC e-Newsletter admin", template: "%s | BEPRC e-Newsletter admin" },
  robots: { index: false, follow: false },
};

// Root layout of the admin panel (the public site has its own in [lang]/layout.tsx).
export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
