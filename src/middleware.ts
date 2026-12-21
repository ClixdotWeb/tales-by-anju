import { NextResponse, type NextRequest } from "next/server";
import { newNonce, pageCsp } from "./lib/csp";

/**
 * Gives every page request its own CSP nonce. Next.js reads the policy from the request headers and puts the nonce on
 * its own <script> tags; the same policy goes on the response. Pages are rendered per request (force-dynamic), so the
 * nonce is never cached into a page.
 */
export function middleware(req: NextRequest) {
  const nonce = newNonce();
  const csp = pageCsp(nonce);
  const headers = new Headers(req.headers);
  headers.set("x-nonce", nonce);
  headers.set("content-security-policy", csp);
  const res = NextResponse.next({ request: { headers } });
  res.headers.set("content-security-policy", csp);
  // Staging: tell search engines not to index anything (also covered by robots.txt and the page metadata).
  if (process.env.SITE_NOINDEX === "true") res.headers.set("x-robots-tag", "noindex, nofollow");
  return res;
}

export const config = {
  matcher: [
    {
      // Pages only: not API routes, Next's static files, images or files with an extension.
      source: "/((?!api/|_next/static|_next/image|uploads/|.*\.[a-zA-Z0-9]+$).*)",
      missing: [{ type: "header", key: "next-router-prefetch" }, { type: "header", key: "purpose", value: "prefetch" }],
    },
  ],
};
