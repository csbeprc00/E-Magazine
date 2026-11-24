import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="text-3xl font-bold text-[#008532]">404</h1>
      <p className="mt-3">পাতাটি পাওয়া যায়নি। · Page not found.</p>
      <Link href="/bn" className="mt-6 inline-block rounded-md bg-[#00A63E] px-5 py-2 font-semibold text-white">
        হোম · Home
      </Link>
    </div>
  );
}
