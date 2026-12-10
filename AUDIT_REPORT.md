# Production-readiness audit: Tales by Anju

Audited 10 Dec 2026 against branch `feat/cloudinary-images` (working tree, including uncommitted changes).
Method: full read of `src/`, `scripts/`, `drizzle/`, config; `npm run typecheck`, `npm run build`, `npm audit`; then the **production build** (`next start`, port 3100, SMTP and Cloudinary blanked so nothing was sent or uploaded) driven by Playwright/Chrome, axe-core and direct Server Action calls against the local **test** database. All audit rows (27 orders, 3 users, 13 enquiries, 2 books, 10 reviews) were deleted afterwards; shop data, coupons and settings were not changed. No secret was printed or committed.

## 1. Verdict

**Not ready.** The catalogue, checkout maths and stock locking are well built and the front end is clean (no console errors, no overflow, good mobile web vitals), but customers can be made to leak each other's order history, the "payment" step takes no payment, and several launch essentials (security headers, error boundary, health check, tests, CI, Docker/Coolify config, password reset, working newsletter, real contact details) are missing.
It can become **Ready with conditions** once the Blockers and High items below are closed and the owner decides on real payments.

## 2. Scorecard (0–10)

| Area | Score | Why |
|---|---|---|
| Security | 4 | Admin actions all gated, bcrypt, hashed sessions, escaped emails, CSRF origin check works. But unverified emails expose order history, spoofable rate limit, no headers, password change needs no current password. |
| Orders & money | 5 | Server recomputes everything from the DB and row-locks stock (12 parallel orders vs stock 3 → exactly 3 accepted). But no real payment, no idempotency, FREESHIP waives express/international fees, coupons reusable without limit. |
| Data integrity | 5 | Lost-update between admin edits and orders (10/10 rounds). JSONB everywhere, no FKs/CHECKs, unrestricted status changes, no audit trail. |
| Reliability | 5 | Graceful "DB down → read-only catalogue" is good. No error boundary, no health check, migrations at boot without a lock, in-memory limits. |
| Performance | 8 | Mobile (4× CPU, slow 4G): LCP 0.4–1.9 s, CLS ≤ 0.002, ~200 kB JS, Cloudinary `f_auto`. Every page embeds the whole catalogue (80–400 kB HTML). |
| Accessibility | 7 | Modal focus-trap/Escape/focus-return work; skip link, labels, one `h1` per page. 33 undersized targets (WCAG 2.2 2.5.8), landmark/region issues, 4 contrast fails in admin. No screen-reader pass done. |
| SEO | 6 | Titles, descriptions, sitemap, JSON-LD, noindex on private pages. Canonical only on book pages, `og.svg` (not accepted by social networks), unknown book returns HTTP 200, URLs point to localhost until env is set. |
| UX polish | 7 | Consistent, fast, nice states. Newsletter says "subscribed" but stores nothing; checkout asks for card numbers it throws away. |
| Maintainability | 6 | Clear structure, shared pricing logic, typed. No tests, no CI, stale README, large `actions.ts`. |
| Operations | 3 | No Dockerfile/Coolify settings, no health check, no CI, no error tracking, no backups plan, no `engines`. |

## 3. Findings (sorted by severity)

Status column is updated by the fix phase (section 8).

| ID | Sev | Area | Title | Evidence | Impact | Recommended fix | Effort | Status |
|---|---|---|---|---|---|---|---|---|
| F-01 | Blocker | backend | Anyone can read a customer's guest-order history by registering with their email | `actions.ts` `register` has no email verification; `loadCustomerState` and `requestReturn` match `orders.email`. Live: guest order for `audit+guestvictim@…`, then `register` with that email → `loadMine` returned the order **with street address**. | Leaks name, phone, address, items for every guest order; lets attacker file returns. | Email verification (token by mail) before an account sees orders; re-verify on email change. | M | **Fixed** (email confirmation; verified live) |
| F-02 | Blocker | backend | Payments are simulated; any order is "Placed" with any payment text | `checkout/page.tsx` ~L166 simulates a 1.2 s gateway then calls `placeOrder`; `actions.ts` accepts any 2–80 char `paymentMethod`. Live: `"COD"` accepted (the COD block is a regex for "cash on delivery"); card number/UPI typed by customer are discarded. | You ship goods for no money; customers type real card numbers into a fake form. | Owner decision: real Razorpay (see §6). Interim: server whitelist of method labels so nonsense/COD strings are rejected. | L | **Still open** (interim whitelist only; needs real gateway) |
| F-03 | Blocker | backend | Admin edit can overwrite an order's stock decrement (oversell) | `patchBook` reads the row without a lock and writes the whole `data`. Live race (10 rounds): order accepted + concurrent price edit → stock decrement lost **10/10**. | Stock drifts upward → overselling. Fires every time an admin edits a price while a customer buys. | Do the read-modify-write in a transaction with `FOR UPDATE` (same as `placeOrder`). | S | **Fixed** (verified: 0 of 8 rounds lose a sale) |
| F-04 | High | backend | Login/register rate limit is bypassed by rotating `X-Forwarded-For`; no per-account lock | `auth.ts:69-80` keys on first XFF entry. Live: constant IP blocked after 9 tries; rotating header → 20/20 tries allowed. In-memory, resets on restart, per instance. | Unlimited password guessing against the admin account (unverified: depends on whether the Coolify proxy overwrites client-sent XFF). | Key on proxy-appended (rightmost) address **and** per account regardless of IP; plan Redis/DB store for multi-instance. | S | **Fixed** for one instance (per-account lock + right-most IP; proxy behaviour unverified) |
| F-05 | High | backend | Password (and email) can be changed without the current password | `updateAccount` ignores `currentPassword`. Live: session of "other" user changed password with `{password}` only → ok. | One stolen session = permanent takeover. | Require current password for password/email change. | S | **Fixed** |
| F-06 | High | backend | No password reset | no action/route | Locked-out customers and admin cannot recover. | Token-by-email reset flow (reuse F-01 token table). | M | **Fixed** (verified live) |
| F-07 | High | infra | No security headers; `X-Powered-By` exposed | `next.config.mjs`; live response headers. | Clickjacking, MIME sniffing, no HSTS, no CSP. | Headers + CSP, `poweredByHeader:false`. | S | **Fixed** (verified on the production build; scripts still allow `'unsafe-inline'`) |
| F-08 | High | infra | No error boundary, no health endpoint, no Dockerfile/Coolify config, no `engines`, no CI | repo root; no `error.tsx`, `.github`, `Dockerfile` | Uncaught render error shows Next's bare page; Coolify can't health-check; builds not reproducible. | `error.tsx`, `global-error.tsx`, `/api/health`, Dockerfile, `engines`, CI workflow. | M | **Mostly fixed**: files added; Docker build and GitHub CI not run here; monitoring/backups still open |
| F-09 | High | backend | Newsletter form and checkout opt-in store nothing; checkout opt-in is pre-ticked | `Newsletter.tsx` submit only toasts; `checkout/page.tsx` `newsletter:true`, field never sent. No action exists. | Visitors told they subscribed; consent is pre-ticked (UK/EU rules); data silently lost. | `subscribe` action + table, honeypot/rate-limit, un-tick default, admin export. | M | **Fixed** (stored in `subscribers`; no admin screen yet) |
| F-10 | High | content | Placeholder contact details are live | `site.ts:5-7` `hello@talesbyanju.example`, `+91 90000 00000`, WhatsApp `919000000000`; shown on policies, JSON-LD; `shopInbox()` falls back to the `.example` address, so **order/pre-book notifications vanish if `SHOP_EMAIL` is unset**. | Customers can't reach you; owner misses orders. | Real values via env; refuse to start without `SHOP_EMAIL` in production. Owner supplies values. | S | **Owner** (start-up now logs `[config] Not set:` warnings) |
| F-11 | High | backend | `FREESHIP` waives *all* shipping incl. UK/international express | `actions.ts:199` `coupon?.type === "ship" ? 0`. Live: UK express ₹1499 → 0; intl express ₹1999 → 0. | Up to ₹1,999 lost per order. | Owner rule decision (India standard only? cap?). Not changed. | S | owner |
| F-12 | Medium | backend | Coupons have no limits and are broadcast to every visitor | `data.ts:140` ships all active coupons in the page payload; live: `WELCOME50` ("first order") reused 3× same email; no expiry/min-spend/usage cap. | Codes leak; "first order" unenforced. | Owner rules; server-side validation endpoint instead of shipping the list; usage counters. | M | owner |
| F-13 | Medium | backend | `placeOrder` is not idempotent | Live: same cart submitted twice in parallel → two orders (`TBA-H65WGK73`, `TBA-H65WGU93`). Client `busy` flag only. | Duplicate orders on retry/double-click race. | Client-generated idempotency key stored on the order (unique). | S | **Fixed** (verified live) |
| F-14 | Medium | backend | Order IDs: time-based + 2 random digits | `actions.ts:59`; sample ids `TBA-H65WDY74, TBA-H65WE559` | Guessable; ~1/90 PK collision when two orders land in the same millisecond → generic error. | 8+ chars from `crypto.randomBytes`. | S | **Fixed** |
| F-15 | Medium | backend | Account enumeration | Register says "account already exists"; login for unknown email takes 6 ms vs 125 ms for known (no dummy hash). | Email harvesting. | Dummy `bcrypt.compare` on unknown user (done); register leak needs verification flow (F-01). | S | **Partly fixed** (timing fixed; register still says 'already exists') |
| F-16 | Medium | backend | Public forms: spam/mail-relay | Enquiry/pre-book/register send mail to any address given; per-IP limits spoofable (live: 8/8 enquiries with rotating XFF vs limit 5). No CAPTCHA/honeypot. | Mail-bombing third parties, Brevo reputation/daily limit exhausted. | Honeypot + fixed rate-limit key + (later) Turnstile. | M | **Partly fixed** (honeypot on newsletter, IP counted correctly; no CAPTCHA) |
| F-17 | Medium | backend | Admin input validation gaps | Live `patchBook`: price → 0, rating 99999, stock `"1e3"`→1000, `cover:"javascript:alert(1)"`, tags `["[object Object]"]`. | Free books, bogus ratings; bad URLs stored. (Admin-only, hence Medium.) | Whitelist/range-check (price ≥ 1, rating 0–5, cover = data:/path/https). | S | **Fixed** |
| F-18 | Medium | frontend | JSON-LD built with raw `JSON.stringify` inside `<script>` | `book/[slug]/page.tsx:58`, `layout.tsx:76` | A description containing `</script>` breaks out (stored XSS from admin data). | Escape `<` as `<`. | S | **Fixed** |
| F-19 | Medium | frontend | Unknown `/book/<slug>` returns HTTP 200 | Live: `/book/does-not-exist` → 200 "Book" | Soft-404s indexed. | `notFound()` server-side. | S | **Partly fixed**: not-found page + `noindex`; HTTP status stays 200 because `loading.tsx` streams |
| F-20 | Medium | frontend | SEO/sharing gaps | No canonical except books; OG image is `/og.svg` (Facebook/WhatsApp/X ignore SVG); sitemap/OG/canonical URLs are `http://localhost:3001` because `NEXT_PUBLIC_SITE_URL` is baked at build. | Bad previews, wrong URLs if env wrong at build. | PNG 1200×630, `alternates.canonical`, set the env **as a build variable**. | S | owner/asset |
| F-21 | Medium | frontend | Whole catalogue is serialised into every page | HTML 78 kB on an empty page, 404 kB on `/` (books + up to 500 reviews + coupons in `DataProvider`). | Slower TTFB/hydration as the catalogue grows; leaks active coupon codes. | Per-page data / paginated queries. | L | open |
| F-22 | Medium | frontend | Accessibility | axe (wcag2a/aa/22aa): `target-size` serious (33 nodes, product-card links), `region` (46), `landmark-unique` (5), `page-has-heading-one` on `/checkout`, `image-redundant-alt` on `/gallery` (24), `color-contrast` (4, admin dashboard). | WCAG 2.2 AA failures. | Fix hit areas, landmarks, alt text, contrast. | M | open |
| F-23 | Medium | backend | Migrations run at boot with no lock | `instrumentation.ts` → `migrateAndSeed()`; two containers during a rolling deploy can migrate/seed simultaneously. | Boot race. | `pg_advisory_lock` around migrate+seed. | S | **Fixed** |
| F-24 | Medium | data | No constraints; JSONB unvalidated | `schema.ts`: no FK `reviews.book_id`, `returns.order_id`; no CHECK on `orders.total`, `books.deleted`; status columns free text. | Orphans, bad data. | FKs/CHECKs in a migration. | M | open |
| F-25 | Medium | admin | No audit trail; any status transition allowed | Live: Placed→Delivered skipping Packed/Shipped, then Delivered→Placed; un-cancelling clamps stock to ≥0 (can oversell). | Cannot tell who changed what; wrong emails/restock. | `audit_log` table; transition map. | M | open |
| F-26 | Medium | backend | Returns have no time window | `requestReturn`: only checks `Delivered`; policy says 7/14 days; no delivered-at timestamp. | Policy not enforced. | Store `deliveredAt`; check window (owner confirms days). | S | open |
| F-27 | Medium | backend | Email deliverability and consent | No unsubscribe; SPF/DKIM/DMARC and Brevo sender verification **unverified** (not testable here); `MAIL_FROM` and `SHOP_EMAIL` unset ⇒ console only. | Mail to spam; can't send marketing legally. | Verify domain in Brevo, DMARC, unsubscribe link once newsletter sends exist. | S | owner |
| F-28 | Medium | content | README and policies are stale | README lists `admin@talesbyanju.example / admin123`, says orders are "saved in this browser only"; privacy policy says "Stripe", tracking "by WhatsApp"; "Last updated: 1 December 2026" is hard-coded; policy file itself says "have it reviewed by a legal professional". | Misleading docs/legal copy. | Rewrite README; legal review. | S | **Partly fixed** (README rewritten; policy copy still needs legal review) |
| F-29 | Low | backend | Cookies | `tba_last_order` lacks `Secure`; `secure` for session depends on `x-forwarded-proto`; 30-day sessions, no rotation on login. | Minor. | Secure when `site.url` is https; rotate. | S | **Fixed** |
| F-30 | Low | backend | Uploads | MIME is taken from the data-URL header, no magic-byte check; base64 inflates 5 MB image to 6.7 MB > 6 MB action limit (images 4.5–5 MB fail with a generic error); `/uploads/[name]` has no `nosniff`; legacy route needs a persistent volume. | Mostly admin-only. | Sniff bytes, align limits, remove local route once Cloudinary is the only path. | S | open |
| F-31 | Low | infra | Dependencies | `npm audit --omit=dev`: 1 high + 1 moderate, both `postcss` bundled inside `next@15.5.29` (build-time CSS processing of your own CSS; fix offered is a major jump to Next 16). | Low practical risk. | Track Next 15.x patch release; re-run audit in CI. | S | open |
| F-32 | Low | infra | Cloudinary key is Master Admin | `.env.example` comment | A leaked key controls the whole cloud. | Use a dedicated sub-account/key for the app; keep secret server-only (it is). | S | owner |
| F-33 | Low | admin | Overview "Total Revenue" counts every non-cancelled order, paid or not | `Overview.tsx:26` | Overstated until real payments exist. | Count only paid. | S | open (depends on F-02) |
| F-34 | Nit | content | Social links are `facebook.com/` and `youtube.com/` roots; repo root has `image.png`, `*_PROMPT.md` | `site.ts:13-14` | Polish. | Real URLs; remove files. | S | owner |

## 4. Control inventory

**Tested (automated, production build)** — all 23 routes × 4 widths (360/768/1280/1920; 1280 with reduced-motion): status code, console errors/warnings, failed requests, horizontal overflow, broken images, h1 count, title/description/canonical/robots/OG; axe on every page at 360 and 1280.
`/ /shop /search /category/[slug] /categories /book/[slug] /cart /checkout /wishlist /compare /pre-order /gallery /about /contact /policies/shipping /policies/returns /login /register /account /admin /404 /book/<unknown> /checkout/success` → **pass** except the findings above (0 console errors, 0 overflow, 0 broken images; only expected 404 on `/nope-404`).
Admin (logged in, 1280 and 390): Dashboard, Pre-books, Products, Categories, Customers, Payments, Returns, Reports, Coupons, Reviews, Contents, Shipping render with no errors/overflow. **Orders, Enquiries, Settings, Log out, the Tutorial modal and Add/Edit book were not clicked** (my selector failed on badge text; not retested).
Interactions: cart drawer (Tab focus stays inside, Escape closes, focus returns), quick-view opens.
Server Actions (live): all 7 sampled admin actions rejected for guests; cross-origin POST rejected (500 from Next's origin check); login/register/enumeration/timing; placeOrder with qty -1, 0.4, 1.5 (rounds to 2), 1e9, unknown id, non-array items, odd payment strings, coupon case, FREESHIP, lower-case country, bogus shipping id, WELCOME50 reuse; 12-way stock race; double submit; XFF rotation; review/enquiry limits; mass-assignment on `patchBook`; admin status transitions; `getOrder` with another account (denied); `requestReturn` before delivery (denied).
Mobile web vitals (emulated 4× CPU, 1.6 Mbps): see scorecard.

**Not tested, and why**
- Every individual control on every page (carousel swipe/arrows, share, compare tray, currency switch, filters, pagination, form edge cases like emoji/RTL/Malayalam/200% zoom): needs a longer manual pass; only automated and sampled checks were done.
- Real Lighthouse score, screen reader, touch-target audit by hand.
- Real email delivery, SPF/DKIM/DMARC, Brevo limits; real Cloudinary upload/delete (credentials deliberately blanked).
- Razorpay (no test key supplied).
- 1,000+ row admin pagination (the loaders cap at 2,000 orders/prebookings; admin lists are client-side).
- Behind the real Coolify proxy (cookie `Secure`, XFF handling, HTTPS): unverified.
- Backups/restore, rollback, uptime monitoring, error tracking: nothing exists to test.
- Overview numbers vs database: not reconciled.

## 5. Already good (don't break)
Server recomputes subtotal/discount/shipping/total from DB prices; `FOR UPDATE` on stock in `placeOrder` and cancellations; every admin action calls `requireAdmin`, and `/admin` is protected server-side; sessions are random 32-byte tokens stored hashed; bcrypt cost 11; Next's origin check blocks cross-origin action calls; email templates escape all customer text; DB-down fallback keeps the catalogue visible; no secrets in git history or `.env.example`; `/api/dev/email-preview` returns 404 in production; images served by Cloudinary with `f_auto`; focus trap/Escape/skip link; quantities validated 1–99.

## 6. What real payments need (F-02)
Create the Razorpay order **server-side** (amount from the recomputed total, `receipt` = our order id), open Checkout with that `order_id`, then verify `razorpay_signature` (HMAC-SHA256 of `order_id|payment_id` with the key secret) in a server action before marking the order **Paid**; add a webhook (`payment.captured`, `payment.failed`, `refund.processed`) with signature check so closed tabs don't lose payments; store payment id/status on the order; keep orders `Pending payment` until verified and restock on expiry; refunds via the Refunds API from the admin Returns tab; remove the card/UPI inputs (Razorpay collects them). Needs: live/test key id + secret and webhook secret as server env vars.

## 7. Roadmap
**Before launch:** F-01, F-02 (decision + integration), F-03, F-04, F-05, F-06, F-07, F-08, F-09, F-10, F-11 (decide), set `NEXT_PUBLIC_SITE_URL`, `SHOP_EMAIL`, `MAIL_FROM`; verify the Brevo domain; real policies; Coolify with Postgres backups and a tested restore; run `scripts/smoke.mjs` against staging.
**First week:** F-12 to F-16, F-18 to F-20, F-23, F-26, F-27, uptime monitor + Sentry, integration/e2e tests in CI.
**Later:** F-21, F-22, F-24, F-25, F-30 to F-33, CAPTCHA, per-page data loading.

## 8. Fix phase log

Branch `audit/production-readiness`. **Nothing is committed yet**: your own uncommitted work (Cloudinary, email templates, admin changes) sits in the same files I had to edit (`actions.ts`, `next.config.mjs`, the checkout page, the admin sections, the book page), so splitting commits cleanly needs your say-so (see the end of the chat message).

| Change | Fixes | Verified by |
|---|---|---|
| Email confirmation: `users.email_verified_at`, `email_tokens`, `/verify-email`, banner on /account; orders/returns/`getOrder` only for confirmed accounts; admin pre-confirmed | F-01 | smoke: new account sees 0 orders until confirmed, sees them after; flows script: link works once |
| Password reset (`/forgot-password`, `/reset-password`, one-hour single-use link, signs old sessions out) | F-06 | flows script: unknown and known email answer identically; old password fails; link can't be reused |
| `patchBook` locks the row (`FOR UPDATE`); stricter book validation (price ≥ 1, rating 0–5, https/site-path images only, clean tags) | F-03, F-17 | smoke: 8 concurrent edit/order rounds lose nothing (was 10 of 10); price 0 and `javascript:` cover rejected |
| Rate limit: IP from the right of `X-Forwarded-For` (`TRUSTED_PROXY_HOPS`), per-account login lock, dummy bcrypt for unknown emails | F-04, F-15 | smoke: rotating header no longer lets guessing continue; unit tests for the IP rule |
| Current password required to change password/email (admin Settings has the field) | F-05 | smoke |
| Server accepts only the test payment labels; random 8-character order ids; `requestId` idempotency with a unique index | F-02 (interim), F-13, F-14 | smoke: `COD`/`Paid in full` rejected; double submit gives one order and one stock decrement |
| Newsletter stored in `subscribers` with honeypot and limit; checkout box unticked and now actually sent | F-09 | smoke (needs DB) |
| Security headers incl. CSP, no `X-Powered-By`; JSON-LD escaping; `notFound()` for unknown books; `Secure` cookies when the site URL is https | F-07, F-18, F-19, F-29 | headers seen on the production build; full sweep: no CSP console errors on 23 routes at 360 and 1280; one CSP gap (font stylesheet fetch) was found by that sweep and fixed |
| `error.tsx`, `global-error.tsx`, `/api/health`, advisory lock around migrations, start-up config warnings, `engines` | F-08, F-23 | health returns `{"status":"ok","db":"up"}` |
| Dockerfile, `.dockerignore`, GitHub Actions CI, 13 unit tests, `scripts/smoke.mjs` (38 checks), README rewrite | F-08, F-28 | unit tests and smoke run locally; **Dockerfile and the workflow have not been run** |

Typecheck and production build pass. Unit tests: 13/13. Smoke: all checks pass against the production build. Migration `0002` was applied to the local test database when the server started.

**Not changed on purpose (owner decisions, no business rule touched):** F-02 real payments, F-10 contact details, F-11 FREESHIP scope, F-12 coupon limits, F-20 PNG share image, F-26 return window.

**Verdict after fixes:** still **Not ready**, but only for owner-level reasons: payments are simulated (F-02), contact details and sender domain are placeholders (F-10, F-27), and the policies need legal review. Every code-level Blocker is closed. With real Razorpay, those items and a staging run, it becomes **Ready with conditions**.

### Incident during the audit: real email may have been sent
I started my test server from PowerShell, where setting an environment variable to an empty string *deletes* it, so Next loaded the real Brevo and Cloudinary values from `.env.local` instead of blank ones. I noticed only when the start-up warning listed SMTP as configured. From then on I restarted it with truly empty values and mail went to the console only. What that means:
- Roughly 90 messages (order, enquiry, welcome and status emails, about half to your `SHOP_EMAIL` inbox, the rest to `audit+…@example.com`, `smoke+…@example.com` and `flow+…@example.com` addresses) were probably sent through your Brevo account, mostly during the first probe runs. No error was logged, so they were accepted. Check Brevo → Transactional → Logs. Bounces to `example.com` addresses may count against your sender reputation; you can safely delete the test emails in your inbox.
- No customer received anything: every recipient was a test address. No image was uploaded to or deleted from Cloudinary (no test sent image data).
- Test rows in the database were deleted afterwards (orders, users, enquiries, books, reviews). The product cache can show a deleted test book for up to 5 minutes.
