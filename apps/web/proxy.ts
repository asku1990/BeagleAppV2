import { NextResponse, type NextRequest } from "next/server";
import { isIndexableHost } from "@/lib/public/beagle/seo";

export function proxy(request: NextRequest) {
  const response = NextResponse.next();

  // Keep the index allowlist to one page, including for newly added routes.
  if (
    request.nextUrl.pathname !== "/" ||
    !isIndexableHost(request.headers.get("host"))
  ) {
    response.headers.set("X-Robots-Tag", "noindex");
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static/|_next/image$|robots\\.txt$|sitemap\\.xml$).*)"],
};
