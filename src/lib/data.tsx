"use client";

/**
 * Shop data from the server (catalogue, settings, signed-in user, and for the admin: orders etc.).
 * A fresh store is made for every request, filled with what the server rendered, so nothing leaks
 * between visitors. Changes go through server actions in ./actions and the store is updated with
 * what the server saved.
 */
import { createContext, useContext, useEffect, useRef } from "react";
import { createStore, useStore, type StoreApi } from "zustand";
import * as api from "./actions";
import type { Result } from "./actions";
import type { Snapshot } from "./server/data";
import type { Address, Book, Category, Order, OrderStatus, User } from "./types";
import type { Coupon, Customer, Enquiry, EnquiryStatus, PreBookStatus, PreBooking, ReturnRequest, ReturnStatus, Review, ReviewStatus, ShippingRates, SiteContent } from "./shop";
import { useUI } from "./store";
import { setClientCurrency } from "./currency";

export type InitialData = Snapshot & { user: User | null };

export interface DataState extends InitialData {
  /** Signed-in customer: saved delivery addresses (from the account). */
  addresses: Address[];
  saveAddress: (a: Omit<Address, "id"> & { id?: string }) => Promise<boolean>;
  deleteAddress: (id: string) => Promise<boolean>;
  /** Admin: every order. Customer: their own orders. */
  orders: Order[];
  returns: ReturnRequest[];
  enquiries: Enquiry[];
  prebookings: PreBooking[];
  customers: Customer[];
  /** Admin only: every coupon with its rules, and how often each code has been used (cancelled orders excluded). */
  adminCoupons: Coupon[];
  couponUses: Record<string, number>;
  /** Admin: every review, including pending and rejected ones (`reviews` only has approved ones). */
  allReviews: Review[];
  privateLoaded: boolean;

  login: (email: string, password: string, captcha?: string, totp?: string) => Promise<string | null>;
  register: (u: { name: string; email: string; password: string; captcha?: string }) => Promise<string | null>;
  logout: () => Promise<void>;
  updateAccount: (patch: { name?: string; email?: string; password?: string; currentPassword?: string }) => Promise<string | null>;
  loadPrivate: () => Promise<void>;
  fetchOrder: (id: string) => Promise<Order | null>;

  placeOrder: (o: api.PlaceOrderInput) => Promise<api.PlacedOrder | string>;
  addReview: (r: Omit<Review, "id" | "date"> & { captcha?: string }) => Promise<boolean>;
  addEnquiry: (e: Omit<Enquiry, "id" | "status" | "createdAt"> & { captcha?: string }) => Promise<boolean>;
  requestReturn: (orderId: string, reason: string, photos?: string[]) => Promise<boolean>;

  patchBook: (id: string, patch: Partial<Book> & { deleted?: boolean }) => Promise<boolean>;
  addBook: (b: Book) => Promise<Book | null>;
  addCategory: (c: Category) => Promise<boolean>;
  updateCategory: (slug: string, patch: Partial<Omit<Category, "slug">>) => Promise<boolean>;
  deleteCategory: (slug: string) => Promise<boolean>;
  saveCoupon: (c: Coupon, originalCode?: string) => Promise<string | null>;
  deleteCoupon: (code: string) => Promise<boolean>;
  setShipping: (r: ShippingRates) => Promise<boolean>;
  setContent: (c: SiteContent) => Promise<boolean>;
  setOrderStatus: (id: string, s: OrderStatus) => Promise<boolean>;
  setReturnStatus: (id: string, s: ReturnStatus, note?: string) => Promise<boolean>;
  refundReturn: (id: string, amountMinor?: number) => Promise<boolean>;
  setEnquiryStatus: (id: string, s: EnquiryStatus) => Promise<boolean>;
  deleteEnquiry: (id: string) => Promise<boolean>;
  setPreBookingStatus: (id: string, s: PreBookStatus) => Promise<boolean>;
  deletePreBooking: (id: string) => Promise<boolean>;
  setReviewStatus: (id: string, s: ReviewStatus) => Promise<boolean>;
  replyToReview: (id: string, text: string) => Promise<boolean>;
  deleteReview: (id: string) => Promise<boolean>;
}

/** Shows the server's message as a toast when an action fails. */
function ok<T>(r: Result<T>): r is { ok: true; data: T } {
  if (!r.ok) useUI.getState().toast(r.error, { tone: "error" });
  return r.ok;
}

const createDataStore = (init: InitialData) =>
  createStore<DataState>()((set, get) => {
    // Ratings, review counts and sales are computed by the server's catalogue query, so an edit keeps the ones already shown.
    const upsertBook = (b: Book) => set((s) => {
      const old = s.books.find((x) => x.id === b.id);
      if (!old) return { books: [...s.books, { ...b, rating: 0, reviewCount: 0, sold: 0 }] };
      return { books: s.books.map((x) => (x.id === b.id ? { ...b, rating: old.rating, reviewCount: old.reviewCount, sold: old.sold } : x)) };
    });
    return {
      ...init,
      addresses: [],
      orders: [],
      returns: [],
      enquiries: [],
      prebookings: [],
      customers: [],
      adminCoupons: [],
      couponUses: {},
      allReviews: [],
      privateLoaded: false,

      /* ----- accounts ----- */
      login: async (email, password, captcha, totp) => {
        const r = await api.login({ email, password, captcha, totp });
        if (!r.ok) return r.error;
        set({ user: r.data, privateLoaded: false, orders: [], returns: [] });
        return null;
      },
      register: async (u) => {
        const r = await api.register(u);
        if (!r.ok) return r.error;
        set({ user: r.data, privateLoaded: false, orders: [], returns: [] });
        return null;
      },
      logout: async () => {
        await api.logout();
        set({ user: null, addresses: [], orders: [], returns: [], enquiries: [], prebookings: [], customers: [], adminCoupons: [], couponUses: {}, allReviews: [], privateLoaded: false });
      },
      updateAccount: async (patch) => {
        const r = await api.updateAccount(patch);
        if (!r.ok) return r.error;
        set({ user: r.data });
        return null;
      },
      loadPrivate: async () => {
        const u = get().user;
        if (!u) return;
        if (u.role === "admin") {
          const r = await api.loadAdmin();
          if (ok(r)) { const { coupons, ...rest } = r.data; set({ ...rest, adminCoupons: coupons, privateLoaded: true }); }
        } else {
          const r = await api.loadMine();
          if (ok(r)) set({ ...r.data, privateLoaded: true });
        }
      },
      fetchOrder: async (id) => {
        const have = get().orders.find((o) => o.id === id);
        if (have) return have;
        const r = await api.getOrder(id);
        return r.ok ? r.data : null;
      },

      /* ----- checkout & customer submissions ----- */
      placeOrder: async (input) => {
        const r = await api.placeOrder(input);
        if (!r.ok) return r.error;
        const order = r.data;
        set((s) => ({
          orders: [order, ...s.orders],
          books: s.books.map((b) => {
            const it = order.items.find((i) => i.id === b.id);
            if (!it || b.status === "preorder" || b.format === "eBook") return b;
            const stock = Math.max(0, b.stock - it.qty);
            return { ...b, stock, status: stock > 0 ? "in_stock" : "out_of_stock" };
          }),
        }));
        return order;
      },
      // New reviews wait for the admin, so they are not added to the public list here.
      addReview: async (rev) => ok(await api.addReview(rev)),
      addEnquiry: async (e) => ok(await api.addEnquiry(e)),
      saveAddress: async (a) => {
        const r = await api.saveAddress(a);
        if (!ok(r)) return false;
        set({ addresses: r.data });
        return true;
      },
      deleteAddress: async (id) => {
        const r = await api.deleteAddress(id);
        if (!ok(r)) return false;
        set({ addresses: r.data });
        return true;
      },
      requestReturn: async (orderId, reason, photos) => {
        const r = await api.requestReturn({ orderId, reason, photos });
        if (!ok(r)) return false;
        set((s) => ({ returns: [r.data, ...s.returns] }));
        return true;
      },

      /* ----- admin ----- */
      patchBook: async (id, patch) => {
        const r = await api.patchBook(id, patch);
        if (!ok(r)) return false;
        if (patch.deleted) set((s) => ({ books: s.books.filter((b) => b.id !== id) }));
        else upsertBook(r.data);
        return true;
      },
      addBook: async (b) => {
        const r = await api.addBook(b);
        if (!ok(r)) return null;
        upsertBook(r.data);
        return r.data;
      },
      addCategory: async (c) => {
        const r = await api.addCategory(c);
        if (!ok(r)) return false;
        set((s) => ({ categories: [...s.categories, r.data] }));
        return true;
      },
      updateCategory: async (slug, patch) => {
        const r = await api.updateCategory(slug, patch);
        if (!ok(r)) return false;
        set((s) => ({ categories: s.categories.map((c) => (c.slug === slug ? r.data : c)) }));
        return true;
      },
      deleteCategory: async (slug) => {
        if (!ok(await api.deleteCategory(slug))) return false;
        set((s) => ({ categories: s.categories.filter((c) => c.slug !== slug) }));
        return true;
      },
      saveCoupon: async (c, original) => {
        const r = await api.saveCoupon(c, original);
        if (!r.ok) return r.error;
        set({ adminCoupons: r.data });
        return null;
      },
      deleteCoupon: async (code) => {
        const r = await api.deleteCoupon(code);
        if (!ok(r)) return false;
        set({ adminCoupons: r.data });
        return true;
      },
      setShipping: async (rates) => {
        const r = await api.setShipping(rates);
        if (!ok(r)) return false;
        set({ shipping: r.data });
        return true;
      },
      setContent: async (c) => {
        const r = await api.setContent(c);
        if (!ok(r)) return false;
        set({ content: r.data });
        return true;
      },
      setOrderStatus: async (id, status) => {
        const r = await api.setOrderStatus(id, status);
        if (!ok(r)) return false;
        set((s) => ({ orders: s.orders.map((o) => (o.id === id ? r.data : o)) }));
        return true;
      },
      setReturnStatus: async (id, status, note) => {
        const r = await api.setReturnStatus(id, status, note);
        if (!ok(r)) return false;
        set((s) => ({ returns: s.returns.map((x) => (x.id === id ? r.data : x)) }));
        return true;
      },
      refundReturn: async (id, amountMinor) => {
        const r = await api.refundReturn(id, amountMinor);
        if (!ok(r)) return false;
        set((s) => ({ returns: s.returns.map((x) => (x.id === id ? r.data : x)) }));
        return true;
      },
      setEnquiryStatus: async (id, status) => {
        if (!ok(await api.setEnquiryStatus(id, status))) return false;
        set((s) => ({ enquiries: s.enquiries.map((e) => (e.id === id ? { ...e, status } : e)) }));
        return true;
      },
      deleteEnquiry: async (id) => {
        if (!ok(await api.deleteEnquiry(id))) return false;
        set((s) => ({ enquiries: s.enquiries.filter((e) => e.id !== id) }));
        return true;
      },
      setPreBookingStatus: async (id, status) => {
        if (!ok(await api.setPreBookingStatus(id, status))) return false;
        set((s) => ({ prebookings: s.prebookings.map((p) => (p.id === id ? { ...p, status } : p)) }));
        return true;
      },
      deletePreBooking: async (id) => {
        if (!ok(await api.deletePreBooking(id))) return false;
        set((s) => ({ prebookings: s.prebookings.filter((p) => p.id !== id) }));
        return true;
      },
      setReviewStatus: async (id, status) => {
        const r = await api.setReviewStatus(id, status);
        if (!ok(r)) return false;
        set((s) => ({
          allReviews: s.allReviews.map((x) => (x.id === id ? r.data : x)),
          reviews: status === "approved" ? [r.data, ...s.reviews.filter((x) => x.id !== id)] : s.reviews.filter((x) => x.id !== id),
        }));
        return true;
      },
      replyToReview: async (id, text) => {
        const r = await api.replyToReview(id, text);
        if (!ok(r)) return false;
        set((s) => ({ allReviews: s.allReviews.map((x) => (x.id === id ? r.data : x)), reviews: s.reviews.map((x) => (x.id === id ? r.data : x)) }));
        return true;
      },
      deleteReview: async (id) => {
        if (!ok(await api.deleteReview(id))) return false;
        set((s) => ({ reviews: s.reviews.filter((r) => r.id !== id), allReviews: s.allReviews.filter((r) => r.id !== id) }));
        return true;
      },
    };
  });

const Ctx = createContext<StoreApi<DataState> | null>(null);

export function DataProvider({ initial, children }: { initial: InitialData; children: React.ReactNode }) {
  // Prices are formatted in the shop currency the server rendered with, before any child renders.
  setClientCurrency(initial.currency);
  const ref = useRef<StoreApi<DataState>>(null);
  if (!ref.current) ref.current = createDataStore(initial);
  // When the server sends fresher data (e.g. after a change), take the new catalogue and settings.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    ref.current!.setState(initial);
  }, [initial]);
  return <Ctx.Provider value={ref.current}>{children}</Ctx.Provider>;
}

export function useData<T>(selector: (s: DataState) => T): T {
  const store = useContext(Ctx);
  if (!store) throw new Error("useData must be used inside <DataProvider>");
  return useStore(store, selector);
}
