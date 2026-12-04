"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { useMemo } from "react";
import type { Address, Book, CartItem, Category, Order, OrderStatus, User } from "./types";
import type { Currency } from "./currency";
import { books as seedBooks, categories as seedCategories } from "./books";

/* ---------------- Coupons, shipping & site content (editable in admin) ---------------- */
export type Coupon = { code: string; label: string; type: "pct" | "flat" | "ship"; value: number; active: boolean };
export const DEFAULT_COUPONS: Coupon[] = [
  { code: "TALES10", label: "10% off your order", type: "pct", value: 10, active: true },
  { code: "WELCOME50", label: "₹50 off", type: "flat", value: 50, active: true },
  { code: "FREESHIP", label: "Free shipping", type: "ship", value: 0, active: true },
];

export type ShippingRates = { freeThreshold: number; inStd: number; inExp: number; ukStd: number; ukExp: number; intlStd: number; intlExp: number };
export const DEFAULT_SHIPPING: ShippingRates = { freeThreshold: 999, inStd: 49, inExp: 129, ukStd: 899, ukExp: 1499, intlStd: 1199, intlExp: 1999 };

export type SiteContent = { announcements: string[]; heroTitle: string; heroSubtitle: string };
export const DEFAULT_CONTENT: SiteContent = {
  announcements: [
    "Malayalam & English books delivered worldwide",
    "Free shipping in India on orders over ₹999",
    "Welcome to Tales by Anju: use TALES10 for 10% off your first order",
  ],
  heroTitle: "Find the book you've been longing to read.",
  heroSubtitle: "Malayalam & English books, hand-picked in Kochi and delivered worldwide.",
};

export type ReturnStatus = "Requested" | "Approved" | "Rejected" | "Refunded";
export type ReturnRequest = { id: string; orderId: string; email: string; reason: string; status: ReturnStatus; createdAt: string };
export type EnquiryStatus = "New" | "Read" | "Replied";
export type Enquiry = { id: string; name: string; email: string; topic: string; message: string; status: EnquiryStatus; createdAt: string };

export type ShippingMethod = { id: string; label: string; eta: string; price: number };
export function shippingMethods(country: string, subtotal: number, r: ShippingRates = DEFAULT_SHIPPING): ShippingMethod[] {
  if (country === "India")
    return [
      { id: "std", label: "Standard (India Post / courier)", eta: "3–6 business days", price: subtotal >= r.freeThreshold ? 0 : r.inStd },
      { id: "exp", label: "Express courier", eta: "1–3 business days", price: r.inExp },
    ];
  if (country === "United Kingdom")
    return [
      { id: "std", label: "International Standard (UK)", eta: "7–12 business days", price: r.ukStd },
      { id: "exp", label: "International Express (UK)", eta: "4–6 business days", price: r.ukExp },
    ];
  return [
    { id: "std", label: "International Standard", eta: "8–14 business days", price: r.intlStd },
    { id: "exp", label: "International Express", eta: "5–8 business days", price: r.intlExp },
  ];
}

export function deliveryEstimate(input: string) {
  const v = input.trim();
  if (/^\d{6}$/.test(v)) {
    if (/^6[7-9]/.test(v)) return "Kerala: delivered in 2–3 business days";
    return "India: delivered in 4–6 business days";
  }
  if (/^[A-Za-z]{1,2}\d/.test(v)) return "United Kingdom: delivered in 7–12 business days";
  if (v.length > 1) return "International: delivered in 8–14 business days";
  return null;
}

/* ---------------- Persisted store ---------------- */
export type Review = { id: string; bookId: string; name: string; rating: number; text: string; date: string };
type BookPatch = Partial<Omit<Book, "id" | "slug">> & {
  deleted?: boolean;
};

interface ShopState {
  cart: CartItem[];
  wishlist: string[];
  compare: string[];
  recent: string[];
  currency: Currency;
  coupon: string | null;
  orderNote: string;
  user: User | null;
  users: (User & { password: string })[];
  addresses: Address[];
  orders: Order[];
  reviews: Review[];
  overrides: Record<string, BookPatch>;
  addedBooks: Book[];
  addedCategories: Category[];
  categoryEdits: Record<string, Partial<Omit<Category, "slug">>>;
  cookieConsent: "accepted" | "declined" | null;
  announcementClosed: boolean;
  coupons: Coupon[];
  shipping: ShippingRates;
  content: SiteContent;
  returns: ReturnRequest[];
  enquiries: Enquiry[];

  addToCart: (id: string, qty?: number) => void;
  setQty: (id: string, qty: number) => void;
  removeFromCart: (id: string) => void;
  clearCart: () => void;
  toggleWishlist: (id: string) => boolean;
  toggleCompare: (id: string) => "added" | "removed" | "full";
  removeCompare: (id: string) => void;
  pushRecent: (id: string) => void;
  setCurrency: (c: Currency) => void;
  setCoupon: (c: string | null) => void;
  setOrderNote: (n: string) => void;
  register: (u: { name: string; email: string; password: string }) => string | null;
  login: (email: string, password: string) => string | null;
  loginWithGoogleDemo: () => void;
  logout: () => void;
  saveAddress: (a: Omit<Address, "id"> & { id?: string }) => void;
  deleteAddress: (id: string) => void;
  placeOrder: (o: Omit<Order, "id" | "createdAt" | "status">) => Order;
  setOrderStatus: (id: string, s: OrderStatus) => void;
  addReview: (r: Omit<Review, "id" | "date">) => void;
  patchBook: (id: string, patch: BookPatch) => void;
  addBook: (b: Book) => void;
  addCategory: (c: Category) => void;
  updateCategory: (slug: string, patch: Partial<Omit<Category, "slug">>) => void;
  deleteCategory: (slug: string) => void;
  setCookieConsent: (v: "accepted" | "declined") => void;
  saveCoupon: (c: Coupon, originalCode?: string) => void;
  deleteCoupon: (code: string) => void;
  setShipping: (r: ShippingRates) => void;
  setContent: (c: SiteContent) => void;
  requestReturn: (orderId: string, email: string, reason: string) => void;
  setReturnStatus: (id: string, s: ReturnStatus) => void;
  addEnquiry: (e: Omit<Enquiry, "id" | "status" | "createdAt">) => void;
  setEnquiryStatus: (id: string, s: EnquiryStatus) => void;
  deleteEnquiry: (id: string) => void;
  deleteReview: (id: string) => void;
  updateAccount: (email: string, patch: { name?: string; email?: string; password?: string }) => string | null;
  resetDemoData: () => void;
  closeAnnouncement: () => void;
}

const ADMIN_DEMO = { name: "Anju (Admin)", email: "admin@talesbyanju.example", password: "admin123", role: "admin" as const };

export const useShop = create<ShopState>()(
  persist(
    (set, get) => ({
      cart: [],
      wishlist: [],
      compare: [],
      recent: [],
      currency: "INR",
      coupon: null,
      orderNote: "",
      user: null,
      users: [ADMIN_DEMO],
      addresses: [],
      orders: [],
      reviews: [],
      overrides: {},
      addedBooks: [],
      addedCategories: [],
      categoryEdits: {},
      cookieConsent: null,
      announcementClosed: false,
      coupons: DEFAULT_COUPONS,
      shipping: DEFAULT_SHIPPING,
      content: DEFAULT_CONTENT,
      returns: [],
      enquiries: [],

      addToCart: (id, qty = 1) =>
        set((s) => {
          const found = s.cart.find((i) => i.id === id);
          return {
            cart: found ? s.cart.map((i) => (i.id === id ? { ...i, qty: Math.min(99, i.qty + qty) } : i)) : [...s.cart, { id, qty }],
          };
        }),
      setQty: (id, qty) =>
        set((s) => ({ cart: qty <= 0 ? s.cart.filter((i) => i.id !== id) : s.cart.map((i) => (i.id === id ? { ...i, qty: Math.min(99, qty) } : i)) })),
      removeFromCart: (id) => set((s) => ({ cart: s.cart.filter((i) => i.id !== id) })),
      clearCart: () => set({ cart: [], coupon: null, orderNote: "" }),
      toggleWishlist: (id) => {
        const has = get().wishlist.includes(id);
        set((s) => ({ wishlist: has ? s.wishlist.filter((x) => x !== id) : [...s.wishlist, id] }));
        return !has;
      },
      toggleCompare: (id) => {
        const list = get().compare;
        if (list.includes(id)) {
          set({ compare: list.filter((x) => x !== id) });
          return "removed";
        }
        if (list.length >= 4) return "full";
        set({ compare: [...list, id] });
        return "added";
      },
      removeCompare: (id) => set((s) => ({ compare: s.compare.filter((x) => x !== id) })),
      pushRecent: (id) => set((s) => ({ recent: [id, ...s.recent.filter((x) => x !== id)].slice(0, 12) })),
      setCurrency: (currency) => set({ currency }),
      setCoupon: (coupon) => set({ coupon }),
      setOrderNote: (orderNote) => set({ orderNote }),

      // Demo auth only — stored in this browser. Replace with NextAuth/Supabase for production.
      register: ({ name, email, password }) => {
        const e = email.trim().toLowerCase();
        if (get().users.some((u) => u.email === e)) return "An account with this email already exists.";
        const user = { name, email: e, password, role: "customer" as const };
        set((s) => ({ users: [...s.users, user], user: { name, email: e, role: "customer" } }));
        return null;
      },
      login: (email, password) => {
        const u = get().users.find((x) => x.email === email.trim().toLowerCase());
        if (!u || u.password !== password) return "Email or password is incorrect.";
        set({ user: { name: u.name, email: u.email, role: u.role } });
        return null;
      },
      loginWithGoogleDemo: () => set({ user: { name: "Google Reader", email: "reader@gmail.example", role: "customer" } }),
      logout: () => set({ user: null }),

      saveAddress: (a) =>
        set((s) => {
          if (a.id) return { addresses: s.addresses.map((x) => (x.id === a.id ? ({ ...a, id: a.id } as Address) : x)) };
          return { addresses: [...s.addresses, { ...a, id: crypto.randomUUID() } as Address] };
        }),
      deleteAddress: (id) => set((s) => ({ addresses: s.addresses.filter((a) => a.id !== id) })),

      placeOrder: (o) => {
        const order: Order = {
          ...o,
          id: "TBA-" + Date.now().toString(36).toUpperCase().slice(-6) + Math.floor(Math.random() * 90 + 10),
          createdAt: new Date().toISOString(),
          status: "Placed",
        };
        set((s) => ({
          orders: [order, ...s.orders],
          overrides: o.items.reduce((acc, it) => {
            const base = [...seedBooks, ...s.addedBooks].find((b) => b.id === it.id);
            if (!base || base.status === "preorder" || base.format === "eBook") return acc;
            const cur = acc[it.id]?.stock ?? base.stock;
            return { ...acc, [it.id]: { ...acc[it.id], stock: Math.max(0, cur - it.qty) } };
          }, s.overrides),
        }));
        return order;
      },
      setOrderStatus: (id, status) => set((s) => ({ orders: s.orders.map((o) => (o.id === id ? { ...o, status } : o)) })),
      addReview: (r) =>
        set((s) => ({ reviews: [{ ...r, id: crypto.randomUUID(), date: new Date().toISOString() }, ...s.reviews] })),
      patchBook: (id, patch) => set((s) => ({ overrides: { ...s.overrides, [id]: { ...s.overrides[id], ...patch } } })),
      addBook: (b) => set((s) => ({ addedBooks: [...s.addedBooks, b] })),
      addCategory: (c) => set((s) => ({ addedCategories: [...s.addedCategories, { ...c, custom: true }] })),
      updateCategory: (slug, patch) =>
        set((s) =>
          s.addedCategories.some((c) => c.slug === slug)
            ? { addedCategories: s.addedCategories.map((c) => (c.slug === slug ? { ...c, ...patch } : c)) }
            : { categoryEdits: { ...s.categoryEdits, [slug]: { ...s.categoryEdits[slug], ...patch } } }
        ),
      deleteCategory: (slug) => set((s) => ({ addedCategories: s.addedCategories.filter((c) => c.slug !== slug) })),
      setCookieConsent: (cookieConsent) => set({ cookieConsent }),
      saveCoupon: (c, originalCode) =>
        set((s) => {
          const code = c.code.trim().toUpperCase();
          const rest = s.coupons.filter((x) => x.code !== (originalCode ?? code) && x.code !== code);
          return { coupons: [...rest, { ...c, code }].sort((a, b) => a.code.localeCompare(b.code)) };
        }),
      deleteCoupon: (code) => set((s) => ({ coupons: s.coupons.filter((c) => c.code !== code), coupon: s.coupon === code ? null : s.coupon })),
      setShipping: (shipping) => set({ shipping }),
      setContent: (content) => set({ content }),
      requestReturn: (orderId, email, reason) =>
        set((s) => ({ returns: [{ id: "RET-" + Date.now().toString(36).toUpperCase(), orderId, email, reason, status: "Requested", createdAt: new Date().toISOString() }, ...s.returns] })),
      setReturnStatus: (id, status) => set((s) => ({ returns: s.returns.map((r) => (r.id === id ? { ...r, status } : r)) })),
      addEnquiry: (e) => set((s) => ({ enquiries: [{ ...e, id: crypto.randomUUID(), status: "New", createdAt: new Date().toISOString() }, ...s.enquiries] })),
      setEnquiryStatus: (id, status) => set((s) => ({ enquiries: s.enquiries.map((e) => (e.id === id ? { ...e, status } : e)) })),
      deleteEnquiry: (id) => set((s) => ({ enquiries: s.enquiries.filter((e) => e.id !== id) })),
      deleteReview: (id) => set((s) => ({ reviews: s.reviews.filter((r) => r.id !== id) })),
      updateAccount: (email, patch) => {
        const s = get();
        const newEmail = patch.email?.trim().toLowerCase();
        if (newEmail && newEmail !== email && s.users.some((u) => u.email === newEmail)) return "Another account already uses that email.";
        const users = s.users.map((u) => (u.email === email ? { ...u, ...(patch.name ? { name: patch.name } : {}), ...(newEmail ? { email: newEmail } : {}), ...(patch.password ? { password: patch.password } : {}) } : u));
        const me = users.find((u) => u.email === (newEmail ?? email));
        set({ users, user: me && s.user?.email === email ? { name: me.name, email: me.email, role: me.role } : s.user });
        return null;
      },
      resetDemoData: () =>
        set({ orders: [], reviews: [], overrides: {}, addedBooks: [], addedCategories: [], categoryEdits: {}, coupons: DEFAULT_COUPONS, shipping: DEFAULT_SHIPPING, content: DEFAULT_CONTENT, returns: [], enquiries: [], coupon: null }),
      closeAnnouncement: () => set({ announcementClosed: true }),
    }),
    {
      name: "tales-by-anju",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true, // rehydrated in <Providers/> after mount to avoid SSR mismatches
    }
  )
);

/* ---------------- Hydration flag ---------------- */
export const useHydrated = create<{ hydrated: boolean; set: () => void }>((set) => ({
  hydrated: false,
  set: () => set({ hydrated: true }),
}));

/* ---------------- Catalog with admin overrides ---------------- */
function applyPatch(b: Book, p?: BookPatch): Book {
  if (!p) return b;
  const merged = { ...b, ...p } as Book;
  if (p.stock !== undefined && b.status !== "preorder" && p.status === undefined) {
    merged.status = p.stock > 0 ? "in_stock" : "out_of_stock";
  }
  return merged;
}

export function useCatalog(): Book[] {
  const overrides = useShop((s) => s.overrides);
  const added = useShop((s) => s.addedBooks);
  return useMemo(
    () => [...seedBooks, ...added].map((b) => applyPatch(b, overrides[b.id])).filter((b) => !overrides[b.id]?.deleted),
    [overrides, added]
  );
}

/* ---------------- Categories (built-in + added in admin) ---------------- */
export const categoryImage = (c: Category) => c.image || (c.custom ? "/gallery/gallery-6.jpg" : `/categories/${c.slug}.jpg`);

export function useCategories(): Category[] {
  const added = useShop((s) => s.addedCategories);
  const edits = useShop((s) => s.categoryEdits);
  const hydrated = useHydrated((s) => s.hydrated);
  return useMemo(() => {
    if (!hydrated) return seedCategories; // match server render
    return [...seedCategories.map((c) => ({ ...c, ...edits[c.slug] })), ...added];
  }, [added, edits, hydrated]);
}

export function useCategory(slug: string): Category | undefined {
  return useCategories().find((c) => c.slug === slug);
}

export function useBook(book: Book): Book {
  const p = useShop((s) => s.overrides[book.id]);
  return useMemo(() => applyPatch(book, p), [book, p]);
}

export function useCartLines() {
  const cart = useShop((s) => s.cart);
  const catalog = useCatalog();
  const coupon = useShop((s) => s.coupon);
  const coupons = useShop((s) => s.coupons);
  return useMemo(() => {
    const lines = cart
      .map((i) => ({ ...i, book: catalog.find((b) => b.id === i.id)! }))
      .filter((l) => l.book);
    const subtotal = lines.reduce((s, l) => s + l.book.price * l.qty, 0);
    const c = coupon ? coupons.find((x) => x.code === coupon && x.active) ?? null : null;
    const discount = !c ? 0 : c.type === "pct" ? Math.round((subtotal * c.value) / 100) : c.type === "flat" ? Math.min(c.value, subtotal) : 0;
    const count = lines.reduce((s, l) => s + l.qty, 0);
    return { lines, subtotal, discount, count, freeShip: c?.type === "ship" };
  }, [cart, catalog, coupon, coupons]);
}

/* ---------------- UI (not persisted) ---------------- */
type Toast = { id: number; message: string; tone?: "success" | "error" | "info"; action?: { label: string; href: string } };

interface UIState {
  cartOpen: boolean;
  searchOpen: boolean;
  menuOpen: boolean;
  quickView: Book | null;
  toasts: Toast[];
  setCartOpen: (v: boolean) => void;
  setSearchOpen: (v: boolean) => void;
  setMenuOpen: (v: boolean) => void;
  setQuickView: (b: Book | null) => void;
  toast: (message: string, opts?: Omit<Toast, "id" | "message">) => void;
  dismiss: (id: number) => void;
}

export const useUI = create<UIState>((set, get) => ({
  cartOpen: false,
  searchOpen: false,
  menuOpen: false,
  quickView: null,
  toasts: [],
  setCartOpen: (cartOpen) => set({ cartOpen }),
  setSearchOpen: (searchOpen) => set({ searchOpen }),
  setMenuOpen: (menuOpen) => set({ menuOpen }),
  setQuickView: (quickView) => set({ quickView }),
  toast: (message, opts) => {
    const id = Date.now() + Math.random();
    set((s) => ({ toasts: [...s.toasts.slice(-2), { id, message, tone: "success", ...opts }] }));
    setTimeout(() => get().dismiss(id), 3200);
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

export const useAnyOverlayOpen = () =>
  useUI((s) => s.cartOpen || s.searchOpen || s.menuOpen || s.quickView !== null);
