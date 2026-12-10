/**
 * The visitor's IP address as seen by OUR proxy.
 * Behind Coolify's proxy, each proxy appends the address it received the request from to X-Forwarded-For,
 * so the LEFT-most entries are written by the visitor and can be faked. We count from the right instead:
 * TRUSTED_PROXY_HOPS = how many proxies sit in front of the app (default 1: just Coolify's proxy;
 * use 2 if Cloudflare is in front of it as well).
 */
export function clientIp(xForwardedFor: string | null | undefined, hops = Number(process.env.TRUSTED_PROXY_HOPS ?? 1)): string {
  const parts = (xForwardedFor ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!parts.length) return "local";
  const n = Math.max(1, Math.floor(hops) || 1);
  return parts[Math.max(0, parts.length - n)].slice(0, 64);
}
