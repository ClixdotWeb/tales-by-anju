# Production-readiness audit: Tales by Anju

Paste everything below into a fresh Claude Code session opened in this repository.

---

You are a senior full-stack engineer, QA lead and security reviewer. Audit the **Tales by Anju** book store end to end and decide whether it is ready for production. Repository: https://github.com/ClixdotWeb/tales-by-anju.git (local checkout is the working directory). Running site: http://localhost:3001. Do the audit first and fix after, so the report stays honest.

## 0. What the project is
- Next.js 15 (App Router) + React 19 + TypeScript, Tailwind 3, Zustand (cart/wishlist/compare in localStorage), Framer Motion, Lenis smooth scroll.
- PostgreSQL via drizzle-orm (`src/lib/server/schema.ts`: books, categories, settings, users, sessions, orders, reviews, returns, enquiries, prebookings). Server Actions in `src/lib/actions.ts` (login, register, placeOrder, addReview, addEnquiry, addPreBooking, requestReturn, admin CRUD, status changes). Cookie sessions in `src/lib/server/auth.ts`.
- Email through Brevo SMTP (`src/lib/server/mail.ts`, templates in `emailTemplates.ts`, dev preview at `/api/dev/email-preview`). Images and tutorial video on Cloudinary (`src/lib/cdn.ts`, `imageLoader.ts`, `scripts/upload-to-cloudinary.mjs`; admin uploads in `src/lib/server/uploads.ts`).
- Routes: `/`, `/shop`, `/search`, `/category/[slug]`, `/categories`, `/book/[slug]`, `/cart`, `/checkout`, `/checkout/success`, `/wishlist`, `/compare`, `/pre-order`, `/gallery`, `/about`, `/contact`, `/policies/[slug]`, `/login`, `/register`, `/account`, `/admin`, `/uploads/[name]`, sitemap and robots.
- Prices in INR (GBP/USD display only). Coupons TALES10, WELCOME50, FREESHIP. Payment methods are currently mock/test (card, UPI, Razorpay test, COD).
- Target host: Coolify (Docker), Postgres inside the same project.

## 1. Rules of engagement
- Read the code first (whole `src/`, `scripts/`, `next.config.mjs`, `drizzle/`, `.env.example`, README), then test the running site at http://localhost:3001 with the built-in browser. Run `npm run typecheck` and `npm run build`.
- Never print, log, commit or paste secrets (`.env.local`, SMTP key, Cloudinary secret, DB URL, admin password). Refer to variables by name only.
- Use test data only. Never place real orders, never send mail to real customers, never touch the production database or live payment keys. Use throwaway addresses such as `audit+1@example.com`.
- Write nothing destructive. Audit first; apply fixes only in the "Fix phase" (section 8) on a new branch `audit/production-readiness`.
- Every finding must cite evidence: `file:line` or exact reproduction steps, plus the observed result. No speculation presented as fact; mark unverified items "unverified".

## 2. Frontend audit (every page, every control)
For each route above, at 360, 768, 1280 and 1920 px, in light and reduced-motion modes, check and record pass/fail:
1. **Rendering**: no layout shift, overflow, clipped text, overlapping elements, broken or missing images, wrong aspect ratios, console errors or warnings, hydration mismatches, failed network requests.
2. **Every button, link and form control** (build a checklist from the DOM, not from memory): header (logo, nav, search, account, wishlist, cart, currency switch, mobile menu), announcement bar, hero CTAs, carousels (arrows, dots, swipe, keyboard), category tiles, product card (add to cart, quick view, wishlist, compare, cover hover), quick view modal, product page (quantity, formats, stock states, reviews form, related books, share, gallery), cart drawer and cart page (qty +/-, remove, coupon, shipping estimate, empty state), checkout (each field, validation, shipping methods, payment methods, coupon, place order, double-click protection), success page, wishlist, compare, search overlay and results, filters, sorting, pagination, pre-order forms (featured and general), contact form, newsletter form, footer links, social links, WhatsApp button, back-to-top, cookie/consent UI if any, login, register, account (orders, returns, profile, password), admin.
   For each control record: expected behaviour, actual behaviour, keyboard operable, focus visible, accessible name, disabled/loading state, error state, success feedback.
3. **Forms**: required/optional, validation messages, max lengths, trimming, paste of emoji/RTL/Malayalam text, very long input, HTML/script injection, double submit, offline/slow network behaviour, server error display.
4. **State**: cart/wishlist/compare persistence across reload and tabs, stale prices or stock after admin changes, localStorage tampering (change prices/quantities in storage and confirm the server ignores it), logged-in vs guest.
5. **Accessibility (WCAG 2.2 AA)**: landmarks, heading order, labels, alt text, colour contrast, focus trap and return in modals/drawers, Escape to close, aria-live for toasts, skip link, touch target size, zoom to 200%, screen-reader names for icon buttons. Run an automated pass (axe via playwright-core) and a manual keyboard-only pass.
6. **Performance**: Lighthouse mobile on `/`, `/shop`, `/book/[slug]`, `/checkout`; LCP, CLS, INP, JS size per route, image sizes and formats actually delivered (Cloudinary URLs), font loading, Lenis impact on scroll and on touch devices, memory leaks on long sessions.
7. **SEO and sharing**: titles, meta descriptions, canonical URLs, Open Graph/Twitter images, JSON-LD (Product, Organization, BreadcrumbList), sitemap content, robots rules (admin, account, checkout, api must not be indexed), 404 and error pages, `lang` attribute, Malayalam font rendering.
8. **Content**: placeholder text and demo data still present (`hello@talesbyanju.example`, `+91 90000 00000`, placeholder SVG covers, demo admin credentials in README), broken links, spelling, policy pages complete and consistent with real behaviour (shipping charges, returns window, privacy for stored data).

## 3. Backend audit (code and live)
1. **Authentication and sessions**: password hashing parameters, session token entropy and storage (hashed?), cookie flags (httpOnly, secure behind the Coolify proxy, sameSite), expiry and rotation, logout invalidation, brute-force and rate limiting (`rateLimit` in auth.ts: is it per IP and per account, does it survive restarts, can it be bypassed with `x-forwarded-for`), account enumeration through login/register/error messages, password rules, no password reset flow (flag it), email verification absence, admin bootstrap through `ADMIN_EMAIL`/`ADMIN_PASSWORD` (what happens if unset or weak).
2. **Authorization**: every admin Server Action calls `requireAdmin`; every customer action checks ownership (orders, returns, `getOrder`, `tba_last_order` cookie); `/admin` and `/account` protected on the server, not only in the UI; IDOR tests with a second account; there is no `middleware.ts`, so confirm nothing relies on one.
3. **Server Actions as an API**: they are public POST endpoints. Verify input validation and size limits on every field, type coercion, negative or fractional quantities, huge arrays, unknown ids, mass assignment (`patchBook`, `setContent`, `saveCoupon` accept objects: check whitelisting), error messages leaking internals, CSRF/origin checks, body size limit (6 MB) abuse.
4. **Orders and money**: server recomputes subtotal, discount, shipping, total from the database (confirm), stock decrement under concurrency (row locks, overselling with parallel requests), cancellation restocking, coupon rules (expiry, usage limits, minimum spend, stacking, case sensitivity, per-user reuse), free-shipping threshold, rounding, currency handling, order id predictability, idempotency of placeOrder on retry or double click, COD limits. **Payments are mock**: record exactly what happens today (is any order marked paid without verification?) and specify what a real Razorpay integration needs (server-side order creation, signature verification, webhooks, refund path).
5. **Database**: schema review, missing indexes and constraints (unique emails, foreign keys, check constraints), JSONB `data` columns with no validation, migrations in `drizzle/` versus `migrate.ts` auto-setup at boot (safe in production? concurrent instances?), connection pooling and timeouts, behaviour when the DB is down (the site shows a read-only catalogue: confirm no data loss or stale writes), backups and restore plan, PII stored (names, phones, addresses, emails) and retention.
6. **Uploads and media**: MIME and magic-byte checks, size limits, SVG rejection, Cloudinary signed-upload flow, orphaned files, the legacy `/uploads/[name]` route and `UPLOAD_DIR`, path traversal, hotlinking, deletion on book/category removal, Cloudinary key role (Master Admin is broad: recommend a least-privilege approach).
7. **Email**: SMTP failure handling, no PII or secrets in logs, header injection through name/subject/reply-to, HTML escaping in every template, unsubscribe and consent for the newsletter, SPF/DKIM/DMARC for the sending domain, sender verified in Brevo, daily send limits, the shop-inbox notification address.
8. **Public forms stored in the DB** (newsletter, contact, pre-book): spam and bot protection (honeypot, rate limit, CAPTCHA), duplicate handling, consent, admin handling.
9. **Secrets and config**: `.env.example` completeness, every `process.env` read listed, no `NEXT_PUBLIC_` secret, `.gitignore` coverage, secrets in git history (`git log -p` search for keys, passwords, DB URLs; run a scanner such as gitleaks if available), `site.url` and CORS/origin settings, Dockerfile or Coolify build settings (none in the repo: flag it).
10. **Dependencies**: `npm audit`, outdated majors, unused packages, licence check of fonts and imagery (see `CREDITS.md`), Next.js and React versions and known advisories.
11. **Observability and operations**: error pages (no `error.tsx`/global error boundary), structured logging, health-check endpoint for Coolify, uptime monitoring, error tracking (Sentry or similar), log retention, graceful shutdown, caching headers and revalidation tags (`STORE_TAG`), ISR/dynamic mix, behaviour behind a reverse proxy (`isHttps`, forwarded headers).
12. **Security headers**: CSP, HSTS, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, frame-ancestors; `next.config.mjs` currently sets none. Test cookie and header behaviour on the built production server (`npm run build && npm run start`), not just dev.

## 4. Admin dashboard audit
For every tab and control in `/admin` (Overview, Books, Add book, Edit book, Categories, Orders, Returns, Enquiries, Pre-bookings, Reviews, Coupons, Shipping, Content, Tutorial modal): create, edit, delete, status transitions (which are allowed, side effects such as emails and restocking), bulk actions, search/filter/sort, validation, image upload, confirmation dialogs for destructive actions, pagination with large data (generate 1,000+ test rows locally), stale data after another admin edits, mobile layout, accessibility, and an audit trail (who changed what; flag if absent). Verify numbers on Overview against the database.

## 5. Test suite
There are no automated tests and no CI. Produce a plan and, in the fix phase, implement:
- Unit tests for pure logic (pricing, coupons, shipping, stock status, validators).
- Integration tests for Server Actions against a disposable Postgres.
- Playwright (already a dependency) end-to-end flows: browse → add to cart → coupon → checkout → success email preview; register/login/logout; return request; pre-book; contact; admin login → add book → change order status; plus a mobile viewport run.
- A GitHub Actions workflow: install, typecheck, build, tests, `npm audit` (non-blocking), on every PR.

## 6. Production deployment checklist (Coolify)
Verify or specify: Dockerfile/Nixpacks build, Node version pinned in `engines`, `npm ci`, environment variables per section 0 and `.env.example`, persistent volume needs (none if Cloudinary is used: confirm), Postgres backups with a tested restore, domain and HTTPS, `NEXT_PUBLIC_SITE_URL` set to the real https domain, `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` present at build time, health check, zero-downtime restart, log access, rollback plan, staging environment, and a pre-launch smoke-test script.

## 7. Report format (deliver as `AUDIT_REPORT.md`)
1. Verdict: **Ready / Ready with conditions / Not ready**, in three sentences.
2. Scorecard (0-10) for: security, correctness of orders and money, data integrity, reliability, performance, accessibility, SEO, UX polish, maintainability, operations.
3. Findings table, sorted by severity. Columns: ID, severity (Blocker, High, Medium, Low, Nit), area (frontend/backend/admin/infra/content), title, evidence (`file:line` or steps with screenshots), impact, recommended fix, effort (S/M/L). Blockers are anything that can lose money, leak data, oversell stock, let someone act as admin, or take the site down.
4. Control inventory: the complete checklist of pages, buttons, forms and actions tested with pass/fail, so nothing is silently skipped. List what you could **not** test and why.
5. What is already good (briefly), so it is not broken during fixes.
6. A prioritised roadmap: "before launch", "first week", "later".

## 8. Fix phase
After delivering the report, and only for Blocker and High items that are code changes (not decisions for the owner): fix them on `audit/production-readiness` in small commits, one concern each, with tests where practical. Do not change business rules (prices, policies, coupon values, shipping charges) without asking. Re-run typecheck, build and the test suite; re-test each fixed item and update the report with "fixed" or "still open". Do not push, open a PR or deploy unless asked.

Known starting points to verify (not conclusions): no `middleware.ts`; no security headers; no `error.tsx`; no tests or CI; mock payments accepted by `placeOrder`; newsletter form has no matching server action to confirm; password reset missing; demo admin credentials mentioned in README; `hello@talesbyanju.example` demo contact in `site.ts`; localhost URLs in emails when `NEXT_PUBLIC_SITE_URL` is unset.
