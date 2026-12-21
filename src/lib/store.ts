"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { useMemo } from "react";
import type { Address, Book, CartItem, Category } from "./types";
import type { Currency } from "./currency";
import { couponDiscount, type PublicCoupon } from "./shop";
import { useData } from "./data";

// Shared shop rules and types live in ./shop so the server can use them too.
export {
  DEFAULT_CONTENT, DEFAULT_COUPONS, DEFAULT_SHIPPING, deliveryEstimate, shippingMethods,
  PREBOOK_STATUSES, type Coupon, type Enquiry, type EnquiryStatus, type PreBookLine, type PreBookStatus, type PreBookType, type PreBooking, type ReturnRequest, type ReturnStatus, type Review, type ShippingMethod, type ShippingRates, type SiteContent,
} from "./shop";
export { useData } from "./data";

/* ---------------- This browser only (persisted in localStorage) ----------------
   Cart, wishlist, compare list, recently viewed, currency, saved addresses and small UI flags.
   Everything shared (books, orders, accounts, settings) lives on the server: see ./data and ./actions. */
interface ShopState {
  cart: CartItem[];
  wishlist: string[];
  compare: string[];
  recent: string[];
  currency: Currency;
  /** A code the server has checked (with what it gives). Checked again when the order is placed. */
  coupon: PublicCoupon | null;
  orderNote: string;
  addresses: Address[];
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
  setCoupon: (c: PublicCoupon | null) => void;
  setOrderNote: (n: string) => void;
  saveAddress: (a: Omit<Address, "id"> & { id?: string }) => void;
  deleteAddress: (id: string) => void;
  setCookieConsent: (v: "accepted" | "declined") => void;
  closeAnnouncement: () => void;
}

const LOCAL_KEYS = ["cart", "wishlist", "compare", "recent", "currency", "coupon", "orderNote", "addresses", "cookieConsent", "announcementClosed"] as const;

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
      addresses: [],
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
      saveAddress: (a) =>
        set((s) => {
          if (a.id) return { addresses: s.addresses.map((x) => (x.id === a.id ? ({ ...a, id: a.id } as Address) : x)) };
          return { addresses: [...s.addresses, { ...a, id: crypto.randomUUID() } as Address] };
        }),
      deleteAddress: (id) => set((s) => ({ addresses: s.addresses.filter((a) => a.id !== id) })),
      setCookieConsent: (cookieConsent) => set({ cookieConsent }),
      closeAnnouncement: () => set({ announcementClosed: true }),
    }),
    {
      name: "tales-by-anju",
      version: 3,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true, // rehydrated in <Providers/> after mount to avoid SSR mismatches
      partialize: (s) => Object.fromEntries(LOCAL_KEYS.map((k) => [k, s[k]])) as Partial<ShopState>,
      // v1 kept demo orders, accounts and admin edits in the browser; keep only the local bits.
      // v2 stored the coupon as a bare code string; v3 needs the server-checked details, so an old code is dropped.
      migrate: (old) => {
        const kept = Object.fromEntries(LOCAL_KEYS.filter((k) => old && k in (old as object)).map((k) => [k, (old as Record<string, unknown>)[k]])) as Partial<ShopState>;
        if (kept.coupon && typeof kept.coupon !== "object") kept.coupon = null;
        return kept;
      },
    }
  )
);

/* ---------------- Hydration flag ---------------- */
export const useHydrated = create<{ hydrated: boolean; set: () => void }>((set) => ({
  hydrated: false,
  set: () => set({ hydrated: true }),
}));

/* ---------------- Catalogue (from the server) ---------------- */
export function useCatalog(): Book[] {
  return useData((s) => s.books);
}

export const categoryImage = (c: Category) => c.image || (c.custom ? "/gallery/gallery-6.jpg" : `/categories/${c.slug}.jpg`);

export function useCategories(): Category[] {
  return useData((s) => s.categories);
}

export function useCategory(slug: string): Category | undefined {
  return useData((s) => s.categories.find((c) => c.slug === slug));
}

/** The latest copy of a book (e.g. after an admin edit or a purchase), falling back to what the page rendered with. */
export function useBook(book: Book): Book {
  return useData((s) => s.books.find((b) => b.id === book.id)) ?? book;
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
    // An estimate: the server checks the code again (dates, limits) when the order is placed.
    const discount = couponDiscount(coupon, subtotal);
    const count = lines.reduce((s, l) => s + l.qty, 0);
    return { lines, subtotal, discount, count, coupon };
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
