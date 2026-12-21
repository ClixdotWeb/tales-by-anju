/**
 * Content-Security-Policy for pages. Scripts run only with this request's nonce ('strict-dynamic': scripts those load,
 * such as analytics or Turnstile after consent, are trusted too); no 'unsafe-inline' for scripts. Styles keep
 * 'unsafe-inline' because React/framer-motion set inline style attributes.
 * Third-party hosts are added only when their ids are set (at build time).
 */
type Env = Record<string, string | undefined>;

export function pageCsp(nonce: string, env: Env = process.env, dev = env.NODE_ENV !== "production") {
  const ga = env.NEXT_PUBLIC_GA_ID ? { script: ["https://www.googletagmanager.com"], connect: ["https://www.google-analytics.com", "https://*.google-analytics.com", "https://*.analytics.google.com", "https://www.googletagmanager.com"], img: ["https://www.google-analytics.com", "https://www.googletagmanager.com"] } : { script: [], connect: [], img: [] };
  const meta = env.NEXT_PUBLIC_META_PIXEL_ID ? { script: ["https://connect.facebook.net"], connect: ["https://www.facebook.com", "https://connect.facebook.net"], img: ["https://www.facebook.com"] } : { script: [], connect: [], img: [] };
  const turnstile = env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ? ["https://challenges.cloudflare.com"] : [];
  return [
    "default-src 'self'",
    // Host list and 'self' are ignored by browsers that support 'strict-dynamic'; they're there for older ones.
    ["script-src", "'self'", `'nonce-${nonce}'`, "'strict-dynamic'", ...(dev ? ["'unsafe-eval'"] : []), ...ga.script, ...meta.script, ...turnstile].join(" "),
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    ["img-src", "'self'", "data:", "blob:", "https://res.cloudinary.com", ...ga.img, ...meta.img].join(" "),
    "media-src 'self' https://res.cloudinary.com",
    ["connect-src", "'self'", "https://fonts.googleapis.com", "https://fonts.gstatic.com", ...ga.connect, ...meta.connect, ...turnstile].join(" "),
    ["frame-src", "https://maps.google.com", "https://www.google.com", ...turnstile].join(" "),
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
    ...(dev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

/** For API responses, files and anything that isn't a page: nothing may run or be framed. */
export const API_CSP = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";

/** A fresh random nonce (base64), using Web Crypto so it works in the middleware's edge runtime. */
export function newNonce() {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return btoa(String.fromCharCode(...b));
}
