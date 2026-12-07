# Prompt: "Tales by Anju" – Online Book Store

Copy everything below into your AI builder / Claude Code.

---

## ROLE
You are a senior front-end + full-stack engineer and UI designer. Build a complete, production-quality **ecommerce website for selling books** named **"Tales by Anju"**.

## REFERENCES
1. **Functionality & structure:** replicate the structure and shopping flow of https://bookshelfuk.com/ (a Shopify-style Malayalam/UK book store). Do NOT copy its logo, images, text, or code. Write all code, copy and assets fresh and brand everything as "Tales by Anju".
2. **Visual style:** follow the attached "BOOKS" UI shot: warm cream/beige background, soft gold/amber accent, elegant serif headings, rounded pill buttons, soft shadows, a "shelf" motif where book covers stand on a shelf with a subtle shadow, rounded white cards, vertical side labels (e.g. "Recent Bestsellers"), 3D-style book covers with a spine edge, star ratings, outline "Buy Now" pill buttons.

## BRAND
- Name: **Tales by Anju**. Tagline: "Stories worth turning pages for."
- Logo: text wordmark in a serif display font with a small open-book/quill mark. Create it as inline SVG.
- Palette: cream `#FBF3EA`, page beige `#F3E6D3`, gold `#D4A24C`, deep brown/ink `#2B1B14`, white `#FFFFFF`, muted text `#8A7B6E`.
- Fonts: headings **Playfair Display** (or Cormorant), body **Montserrat/Inter**; add a Malayalam-capable font (**Noto Sans Malayalam / Manjari**) for Malayalam titles and descriptions.

## TECH STACK
- Next.js (App Router) + TypeScript + Tailwind CSS, or plain HTML/CSS/JS if simpler; fully responsive (mobile-first, 360px to 1440px+).
- **Smooth scrolling:** use **Lenis** (or Locomotive Scroll) for buttery page scroll, plus `scroll-behavior: smooth` for anchor links, plus GSAP ScrollTrigger / Framer Motion for scroll-reveal animations (fade-up on sections, staggered product cards, parallax on hero cover, horizontal drag-scroll for carousels with snap). Respect `prefers-reduced-motion`.
- State: cart, wishlist and compare lists in a store (Zustand/Context) persisted to localStorage.
- Data: start with a `books.json` seed (at least 24 books across categories, with placeholder cover images), then optionally a backend (Supabase/Firebase or Node + MongoDB) for products, orders, users.
- Payments: Razorpay / Stripe in **test mode** only; also "Order via WhatsApp" button.

## SITE MAP (mirror bookshelfuk.com)
Home `/`, About Us `/about`, Shop (all books) `/shop`, Categories `/categories`, Category page `/category/[slug]`, Pre-Order `/pre-order`, Gallery `/gallery`, Contact `/contact`, Product `/book/[slug]`, Search `/search`, Wishlist `/wishlist`, Compare `/compare`, Cart `/cart`, Checkout `/checkout`, Login `/login`, Sign Up `/register`, Account `/account` (orders, addresses), Policies (shipping, returns, privacy, terms).

## GLOBAL LAYOUT
1. **Announcement bar** (top, closable, slider with prev/next): e.g. "Malayalam & English books delivered worldwide | Free shipping over ₹999 | Welcome to Tales by Anju".
2. **Sticky header** (shrinks + blurs on scroll): logo left; centered nav pills (Home, About Us, Shop, Categories, Pre Order, Gallery, Contact) with the active item as a gold pill; right side: search icon (opens full-screen search overlay with live suggestions), currency selector (INR ₹ / GBP £ / USD $), account dropdown (Login, Sign Up, Wishlist, Compare), wishlist icon with count, cart icon with count (opens a slide-in mini-cart drawer). Mobile: hamburger opens a drawer with the same links.
3. **Footer:** brand blurb, quick links, categories, policies, contact (email, phone, WhatsApp), Instagram/Facebook/YouTube icons, newsletter signup, payment icons, copyright "© Tales by Anju".
4. Floating WhatsApp chat button and a back-to-top button.

## HOME PAGE SECTIONS (in order)
1. **Hero "New & Trending"**: large serif headline + subline "Explore new worlds from authors", pill search input ("Titles, author, or topics"), a big featured 3D book cover on a shelf (slight parallax/tilt on mouse move), beside it an **Author of the Week** card (gold card, author photo, "78 books") and a **Last viewed / Continue** mini card. Hero can also be a banner slider (desktop + mobile images) with CTAs: Shop Now, Pre-Order.
2. **Marquee/stat strip** (infinite scrolling text): "500+ Authors · 1000+ Titles · Fresh Reads & Timeless Favourites · Trusted Home for Malayalam Books".
3. **Top Categories**: grid of image tiles (Novels, History, Stories, Self Help, Romance, Kids, Biography, Poetry, Religion) with hover zoom and "Browse all" link.
4. **Current Bestsellers**: product grid/carousel on a shelf background.
5. **Recent Bestsellers** shelf row with cover, title, author, star rating, "Buy Now" pill.
6. **All-Time Favourites** product grid.
7. **Pre-Order spotlight** banner with countdown/launch date.
8. **Author Signed Copies** carousel.
9. **Testimonials** slider (customer reviews).
10. **Gallery / Instagram strip.**
11. **Newsletter** signup block (email field + subscribe, success toast).

## PRODUCT CARD (reuse everywhere)
- Cover image with **hover image swap** (back cover/second image) and 3D tilt.
- Badges: `-12%` discount, `New`, `Author Signed`, `Out of stock`.
- Hover action icons: **Add to wishlist, Quick view, Add to compare**.
- Title (links to product), author (links to filtered list), short description (Malayalam/English, truncated), price with strike-through regular price when on sale, star rating.
- Quantity stepper (− 1 +) and **Add to cart** button (outline gold pill, fills on hover). Toast + mini-cart opens on add.
- **Quick view modal**: larger image, details, qty, add to cart.

## SHOP / COLLECTION PAGE
- Breadcrumbs, title, result count.
- Filters sidebar (drawer on mobile): category, **author**, language (Malayalam/English/Hindi), format (Paperback/Hardcover/eBook), price range slider, availability (in stock/pre-order), rating, discounts.
- Sort: Featured, Best selling, Price low→high, high→low, Newest, A–Z.
- Grid/list view toggle, pagination or infinite load, skeleton loaders, empty state.
- Active filter chips with "Clear all".

## PRODUCT PAGE
- Image gallery with zoom + thumbnails, title, author link, rating + review count, price/discount, stock status, language, format, ISBN, pages, publisher.
- Qty stepper, **Add to cart**, **Buy now**, wishlist, compare, share, "Order on WhatsApp".
- Tabs: Description, Details, Reviews (with write-review form), Shipping & returns.
- Delivery estimate by pincode/country, "Frequently bought together", "Related books", "More by this author".
- Recently viewed carousel (localStorage).
- Sticky mobile add-to-cart bar.

## CART & CHECKOUT
- Mini-cart drawer + full cart page: line items, qty change, remove, subtotal, coupon code field, free-shipping progress bar, order notes, "Continue shopping".
- Checkout: contact, shipping address, shipping method (with rates by country/pincode), payment (card/UPI/Razorpay or Stripe test mode, Cash on Delivery option), order summary, validation, order confirmation page with order ID, and confirmation email (or mock).
- Account: login/signup (email + Google), order history, track order, saved addresses, wishlist.
- Admin (basic, protected): add/edit/delete books, stock, prices, discounts, categories, view orders and change status.

## OTHER FEATURES
- Wishlist and Compare pages (side-by-side comparison table up to 4 books).
- Multi-currency selector (formatting only is fine).
- Live search with suggestions (title, author, category), search results page.
- Pre-order page with pre-order form/button per book.
- Contact form + map/WhatsApp; Gallery page (masonry grid with lightbox).
- SEO: meta tags, Open Graph, JSON-LD `Book`/`Product` schema, sitemap, alt text, semantic HTML.
- Accessibility: skip-to-content link, keyboard navigation, focus rings, aria labels, contrast AA.
- Performance: lazy-loaded images (next/image), code splitting, Lighthouse 90+.
- Cookie banner, 404 page, loading states, toast notifications.

## ANIMATION & SMOOTH SCROLL SPEC
- Lenis smooth scroll site-wide (duration ~1.1, easing ease-out expo); anchor links and "back to top" scroll smoothly; disable inside modals/drawers while open.
- Scroll-reveal on every section (fade + 24px translate, stagger 80ms).
- Hero: parallax cover, floating shelf shadow; header hides on scroll down, shows on scroll up.
- Carousels: drag/swipe with scroll-snap, arrow buttons.
- Buttons/cards: 200–300ms ease transitions, subtle lift on hover.
- Page transitions (fade) between routes.

## DELIVERABLES
1. Complete working project with folder structure, `README` with setup/run steps.
2. Seed data of 24+ books (mix Malayalam and English titles, authors, categories, prices, discounts).
3. Reusable components (Header, Footer, ProductCard, QuickView, CartDrawer, Filters, Carousel, Marquee, Toast).
4. Fully responsive and tested on mobile, tablet, desktop.
5. Start by listing the file structure, then build page by page, running the app and fixing errors before moving on.

## RULES
- Do not copy any original text, images, logos or code from bookshelfuk.com; all content is original for Tales by Anju.
- Use placeholder cover images (generated or royalty-free) until real ones are supplied.
- Payments in test mode only; no real keys committed.
