# Staging app on Coolify

A second copy of the shop to try changes before they reach customers. It must never share anything with the live
shop: its own database, Stripe **test** keys, no real customers, hidden from search engines.

## 1. Database

Coolify → project "tales by anju" → environment **staging** (create it) → **+ New** → PostgreSQL. Copy its
**Postgres URL (internal)**. Never point staging at the production database.

## 2. App

**+ New** → the same GitHub repo, branch to test (for example `launch-hardening`), build pack Railpack, same server.
Domain: `https://staging.talesbyanju.com` (DNS: an A record `staging` → `2.31.171.240`, set by whoever manages DNS).

## 3. Environment variables (staging)

```env
DATABASE_URL=<staging Postgres URL (internal)>
NEXT_PUBLIC_SITE_URL=https://staging.talesbyanju.com        # Available at Buildtime
SITE_NOINDEX=true                                           # robots.txt Disallow: /, noindex on every page, empty sitemap
SEED_DEMO=true                                              # fills the EMPTY staging database with demo books once
ADMIN_EMAIL=<staging admin email>
ADMIN_PASSWORD=<12+ characters, different from production>
CHECKOUT_ENABLED=true
SHOP_CURRENCY=<same as production>
STRIPE_SECRET_KEY=sk_test_...                               # TEST keys only
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...              # Available at Buildtime
STRIPE_WEBHOOK_SECRET=whsec_...                             # from the staging webhook endpoint below
CRON_SECRET=<a different random string>
# Email: either leave SMTP_* unset (emails are only written to the log) or use a separate Brevo sender.
# Analytics: leave NEXT_PUBLIC_GA_ID / NEXT_PUBLIC_META_PIXEL_ID empty so test traffic doesn't pollute reports.
# Turnstile: Cloudflare's test keys (1x00000000000000000000AA / 1x0000000000000000000000000000000AA) or empty.
```

Do **not** set `STRIPE_API_BASE` on staging (that is only for the automated tests).

## 4. Stripe (test mode)

Stripe dashboard → **Test mode** → Developers → Webhooks → **Add endpoint**
`https://staging.talesbyanju.com/api/stripe/webhook` with the events listed in `docs/STRIPE_TESTING.md`; copy its signing
secret into `STRIPE_WEBHOOK_SECRET`. Pay with the test cards from that file.

## 5. Scheduled tasks

Same as production (`docs/SCHEDULED_JOBS.md`), with staging's own `CRON_SECRET`.

## 6. Check it is really hidden

- `https://staging.talesbyanju.com/robots.txt` → `Disallow: /`
- Any page's response headers include `x-robots-tag: noindex, nofollow`
- `https://staging.talesbyanju.com/sitemap.xml` is empty

Optionally protect it with a password too: Coolify → app → **Basic Auth** (then the Stripe webhook needs the
endpoint excluded or use `stripe listen` instead).
