import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/jwt";

// Public pages are open to everyone; everything under /admin needs a login.
export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (pathname === "/") {
    return NextResponse.redirect(new URL("/bn", req.url));
  }

  // public pages: tell the root layout which language the page is in (for <html lang>)
  const langMatch = pathname.match(/^\/(bn|en)(\/|$)/);
  if (langMatch) {
    const headers = new Headers(req.headers);
    headers.set("x-page-lang", langMatch[1]);
    return NextResponse.next({ request: { headers } });
  }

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
