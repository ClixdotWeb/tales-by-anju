# Prompt: Tales by Anju – Admin Dashboard & Reports

Copy everything below into Claude Code, opened in this project folder.

---

## ROLE
You are a senior full-stack engineer and data-dashboard designer. Extend the existing **Tales by Anju** online bookshop with a professional **Admin Dashboard and Reports** module. Read `README.md`, `src/lib/types.ts`, `src/lib/store.ts`, `src/lib/books.ts`, `src/lib/site.ts`, `tailwind.config.ts` and `src/app/admin/page.tsx` before writing code. Do not break the storefront.

## EXISTING PROJECT (build on this)
- **Stack:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 3, Zustand 5 (persisted to localStorage under `tales-by-anju`), Framer Motion, Lenis smooth scroll, clsx.
- **Storefront:** Home, About, Shop (filters, sort, grid/list), Categories, Category, Product, Pre-Order, Gallery, Contact, Search, Wishlist, Compare (max 4), Cart, Checkout, Order success, Login, Register, Account (orders, tracking, addresses), Policies.
- **Catalog:** `data/books.json`, 30 books. Languages: English 23, Malayalam 6, Hindi 1. Formats: Paperback 29, Hardcover 1 (eBook supported). Status: 26 in stock, 3 pre-order, 1 out of stock.
- **Categories:** Novels, History, Stories, Self Help, Romance, Kids, Biography, Poetry, Religion (each with a Malayalam name).
- **Book fields:** id, slug, title, titleEn, author, authorSlug, category, language, format, price, compareAt, rating, reviewCount, stock, status, isNew, signed, tags, description, descriptionMl, pages, publisher, publishedAt, releaseDate, isbn, sold, cover, backCover, coverRatio.
- **Order fields:** id (`TBA-…`), createdAt, email, items[{id,title,qty,price}], subtotal, discount, shipping, total, currency, paymentMethod, shippingMethod, address, status (Placed, Packed, Shipped, Delivered, Cancelled), notes.
- **Business rules:** prices stored and charged in INR (GBP/USD are display only). Coupons: `TALES10` (10%), `WELCOME50` (₹50), `FREESHIP`. India shipping: standard ₹49 (free from ₹999), express ₹129; UK ₹899 / ₹1499; rest of world ₹1199 / ₹1999. Payments (test/mock): card, UPI, Razorpay, cash on delivery.
- **Existing `/admin`:** 4 stat cards (books, orders, revenue, low stock ≤10) and tabs Books & stock, Add book, Orders, Categories. Auth is a client-side demo.

## DESIGN SYSTEM (reuse, do not invent a new one)
- Colours: cream `#FBF3EA`, page `#F3E6D3`, gold `#D4A24C` (dark `#87601F`, light `#EBCB8B`), ink `#2B1B14` (soft `#4A362B`), muted `#6F6155`.
- Fonts: Montserrat (UI and headings), Playfair Display (logo only), Malayalam font via `font-ml` with `lang="ml"`.
- Existing classes and components: `card`, `input`, `label`, `btn-gold`, `btn-ink`, `btn-outline`, `icon-btn`, `eyebrow`, `skeleton`, `Select`, `Toaster`, `Overlay`, `Icons`. Shadows `shadow-soft`, `shadow-card`; rounded-2xl cards and pill buttons.

## STEP 1: DATA LAYER (do this first)
Today everything lives in one browser's localStorage, so an admin cannot see other customers' orders. Move shared data to **Supabase (Postgres + Auth)**:
- Tables: `books`, `categories`, `profiles` (role), `addresses`, `orders`, `order_items`, `order_status_history`, `reviews`, `coupons`, `newsletter_subscribers`, `contact_messages`, `preorder_alerts`, `events` (product view, add to cart, wishlist, search, checkout start, purchase).
- The newsletter, contact and "Notify me" forms currently only show a success message and **save nothing**: persist all three.
- Add fields: `books.cost_price` (for profit), `orders.coupon_code`, `orders.payment_status`.
- Row Level Security; server-side role check on `/admin/*` (middleware), not client-side only. Remove the demo admin password from the client code and the login page hint.
- Calculate order totals and reduce stock **on the server** in one transaction. Verify Razorpay signatures server-side (test keys only).
- Seed script: import `data/books.json`, plus clearly labelled **demo** orders spread over 12 months for testing charts, with a one-click delete. If no Supabase keys are set, fall back to the current local demo mode with a "Demo data" badge.

## STEP 2: DASHBOARD (`/admin`)
Layout: left sidebar (collapsible; drawer on mobile), top bar with global search, date-range picker (Today, 7 days, 30 days, This month, This year, Custom) with "compare with previous period", notifications, admin menu.

**KPI cards** (value, % change, sparkline): Net revenue, Orders, Average order value, Books sold, Gross profit, New customers, Pending orders, Low/out of stock.

**Charts** (Recharts):
- Revenue and orders over time (day/week/month)
- Sales by category and by language
- Order status breakdown
- Payment method split
- Sales by country (India, UK, other) and top Indian states
- Conversion funnel: view → cart → checkout → purchase

**Lists:** recent orders, top 10 bestsellers, low-stock alerts (≤10), upcoming pre-orders with release countdown, latest reviews, unread messages.

## STEP 3: MANAGEMENT PAGES
- `/admin/books`: searchable, sortable, paginated table; add/edit form with cover upload (Supabase Storage); stock, price, cost, status, tags, signed/new flags; bulk edit; CSV import/export; archive instead of hard delete.
- `/admin/orders`: filters (status, payment, date, country), detail drawer, status timeline, tracking number, printable invoice and packing slip, bulk status update, cancel with restock.
- `/admin/customers`: profile, order history, lifetime value, wishlist.
- `/admin/categories`, `/admin/coupons` (create, expiry, usage limit), `/admin/preorders`, `/admin/reviews` (approve/hide), `/admin/messages`, `/admin/subscribers`.
- `/admin/settings`: store details, shipping rates, free-shipping threshold, low-stock threshold, currency rates, staff roles.

## STEP 4: REPORTS (`/admin/reports`)
Each report has date range, filters, summary cards, a chart, a detail table, and export to **CSV, Excel and PDF**, plus print view.
1. **Sales:** gross, discounts, shipping, net, orders, AOV by day/week/month.
2. **Product performance:** units, revenue, profit, views, conversion; best and slow sellers.
3. **Category / author / language / format** performance.
4. **Inventory:** stock on hand, stock value, low, out, dead stock (no sale in 90 days), reorder suggestions.
5. **Orders & fulfilment:** status, average time to ship and deliver, cancellations.
6. **Customers:** new vs returning, top spenders, location.
7. **Payments:** by method, COD pending, failed.
8. **Coupons & discounts:** usage and revenue impact.
9. **Shipping:** charges collected by country and method.
10. **Pre-orders:** reservations, alert sign-ups, release dates.
11. **Marketing & engagement:** newsletter growth, wishlist demand, top searches and searches with no result, abandoned carts.
12. **Tax summary:** configurable GST rate per item, export for the accountant (do not hard-code tax rates).

Also: saved report presets, and an optional weekly/monthly email summary (Resend), off until an API key is set.

## QUALITY RULES
- Money as integers (paise) in the database; format with the existing `formatPrice`. Reports use INR and the Asia/Kolkata timezone.
- Define each metric once in a shared module (e.g. net revenue excludes cancelled orders); cards, charts and exports must match.
- Loading skeletons, empty states and error states everywhere. No made-up numbers outside labelled demo data.
- Responsive from 360px; keyboard accessible; AA contrast; charts have a table alternative. Disable Lenis inside `/admin` so tables and drawers scroll natively.
- Unit tests for metric calculations; Playwright test: place order → appears on dashboard → change status → report and CSV update.
- Keep secrets in `.env.local`; update `.env.example` and `README.md`.

## HOW TO WORK
First give a short plan and the database schema and wait for approval. Then build in order: data layer → dashboard → management → reports. After each step run `npm run typecheck` and `npm run build` and fix errors before continuing.
