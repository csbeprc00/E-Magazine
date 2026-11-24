import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/jwt";

// Public pages are open to everyone; everything under /admin needs a login.
export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (pathname === "/") {
    return NextResponse.redirect(new URL("/bn", req.url));
  }

  // Public pages are cached (see src/app/[lang]/layout.tsx). An issue page with a search (?q=) or
  // section filter (?cat=) is answered by its never-cached twin at .../search; the address in the
  // browser stays the same.
  const issueMatch = pathname.match(/^\/(bn|en)\/issues\/([^/]+)\/?$/);
  if (issueMatch && (req.nextUrl.searchParams.has("q") || req.nextUrl.searchParams.has("cat"))) {
    const url = req.nextUrl.clone();
    url.pathname = `/${issueMatch[1]}/issues/${issueMatch[2]}/search`;
    return NextResponse.rewrite(url);
  }
  if (/^\/(bn|en)(\/|$)/.test(pathname)) return NextResponse.next();

  const isAdminArea = pathname.startsWith("/admin") || pathname.startsWith("/api/admin");
  if (!isAdminArea || pathname === "/admin/login") return NextResponse.next();

  const session = await verifySession(req.cookies.get(SESSION_COOKIE)?.value);
  if (!session) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Not logged in" }, { status: 401 });
    }
    const url = new URL("/admin/login", req.url);
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  const res = NextResponse.next();
  res.headers.set("X-Robots-Tag", "noindex, nofollow");
  res.headers.set("Cache-Control", "no-store");
  return res;
}

export const config = {
  // The upload route is left out on purpose: Next.js cuts request bodies that pass through
  // middleware at 10 MB, which would break PDF uploads. That route checks the login itself.
  matcher: ["/", "/(bn|en)/:path*", "/admin/:path*", "/api/admin/((?!upload).*)"],
};
