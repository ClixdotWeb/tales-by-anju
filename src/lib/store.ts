"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { useMemo } from "react";
import type { Address, Book, CartItem, Order, OrderStatus, User } from "./types";
import type { Currency } from "./currency";
import { books as seedBooks } from "./books";

/* ---------------- Coupons & shipping (demo rules) ---------------- */
export const COUPONS: Record<string, { label: string; type: "pct" | "flat" | "ship"; value: number }> = {
  TALES10: { label: "10% off your order", type: "pct", value: 10 },
  WELCOME50: { label: "₹50 off", type: "flat", value: 50 },
  FREESHIP: { label: "Free shipping", type: "ship", value: 0 },
};

export type ShippingMethod = { id: string; label: string; eta: string; price: number };
export function shippingMethods(country: string, subtotal: number): ShippingMethod[] {
  if (country === "India")
    return [
      { id: "std", label: "Standard (India Post / courier)", eta: "3–6 business days", price: subtotal >= 999 ? 0 : 49 },
      { id: "exp", label: "Express courier", eta: "1–3 business days", price: 129 },
    ];
  if (country === "United Kingdom")
    return [
      { id: "std", label: "International Standard (UK)", eta: "7–12 business days", price: 899 },
      { id: "exp", label: "International Express (UK)", eta: "4–6 business days", price: 1499 },
    ];
  return [
    { id: "std", label: "International Standard", eta: "8–14 business days", price: 1199 },
    { id: "exp", label: "International Express", eta: "5–8 business days", price: 1999 },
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
type Review = { id: string; bookId: string; name: string; rating: number; text: string; date: string };
type BookPatch = Partial<Pick<Book, "price" | "compareAt" | "stock" | "status" | "title" | "category" | "description">> & {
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
  cookieConsent: "accepted" | "declined" | null;
  announcementClosed: boolean;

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
  setCookieConsent: (v: "accepted" | "declined") => void;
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
      cookieConsent: null,
      announcementClosed: false,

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
      setCookieConsent: (cookieConsent) => set({ cookieConsent }),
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

export function useBook(book: Book): Book {
  const p = useShop((s) => s.overrides[book.id]);
  return useMemo(() => applyPatch(book, p), [book, p]);
}

export function useCartLines() {
  const cart = useShop((s) => s.cart);
  const catalog = useCatalog();
  const coupon = useShop((s) => s.coupon);
  return useMemo(() => {
    const lines = cart
      .map((i) => ({ ...i, book: catalog.find((b) => b.id === i.id)! }))
      .filter((l) => l.book);
    const subtotal = lines.reduce((s, l) => s + l.book.price * l.qty, 0);
    const c = coupon ? COUPONS[coupon] : null;
    const discount = !c ? 0 : c.type === "pct" ? Math.round((subtotal * c.value) / 100) : c.type === "flat" ? Math.min(c.value, subtotal) : 0;
    const count = lines.reduce((s, l) => s + l.qty, 0);
    return { lines, subtotal, discount, count, freeShip: c?.type === "ship" };
  }, [cart, catalog, coupon]);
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
