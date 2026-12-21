# Visitor IP behind Coolify (Traefik) and Cloudflare: TRUSTED_PROXY_HOPS

Rate limits (login, sign-up, password reset, forms) count per visitor IP, read from the `X-Forwarded-For` header.
Visitors can put anything at the **start** of that header, so the app counts from the **right**: the entry
`TRUSTED_PROXY_HOPS` places from the end was written by a proxy we trust. The counters themselves live in Postgres
(`rate_limits`, keys hashed), so they survive restarts and are shared by every app instance.

| Setup | What the app receives | `TRUSTED_PROXY_HOPS` |
|---|---|---|
| Visitor → Coolify proxy (Traefik) → app (DNS-only / grey cloud in Cloudflare) | Traefik appends the visitor's IP: `…, <visitor>` | **1** (default) |
| Visitor → Cloudflare (orange cloud) → Traefik → app, Traefik told to trust Cloudflare's ranges | `<visitor>, <cloudflare>` | **2** |
| Cloudflare proxying but Traefik NOT configured to trust it | only `<cloudflare>` (every visitor looks the same) | fix Traefik first (below) |

talesbyanju.com currently uses DNS-only (grey cloud), so **1** is right.

## Verify after each deploy

1. Log in as the admin and open `https://talesbyanju.com/api/admin/client-ip` from your phone on mobile data.
2. `ipUsed` must be your own public IP (check it on https://ifconfig.me). If it shows a `172.x`/`10.x` (Docker) or a
   Cloudflare address, the hop count is wrong.
3. Open it again from a different network: `ipUsed` must change.

## If you turn on Cloudflare's proxy (orange cloud)

Tell Traefik to trust Cloudflare's addresses so it keeps the visitor IP: in Coolify → Servers → hetzner-server4 →
Proxy, add to the Traefik command:
```
--entrypoints.https.forwardedHeaders.trustedIPs=<Cloudflare IPv4 and IPv6 ranges from https://www.cloudflare.com/ips/>
```
restart the proxy, set `TRUSTED_PROXY_HOPS=2` on the app, redeploy, and verify as above.
