import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "404 · Page not found", robots: { index: false } };

// Shown for addresses outside both the public site (/bn, /en) and the admin panel.
export default function GlobalNotFound() {
  return (
    <html lang="bn">
      <body className="min-h-screen antialiased">
        <main className="mx-auto max-w-xl px-4 py-24 text-center">
          <h1 className="text-3xl font-bold text-[#00722b]">404</h1>
          <p className="mt-3">পাতাটি পাওয়া যায়নি। · <span lang="en">Page not found.</span></p>
          <a href="/bn" className="mt-6 inline-block rounded-md bg-[#007a30] px-5 py-2 font-semibold text-white">হোম · Home</a>
        </main>
      </body>
    </html>
  );
}
