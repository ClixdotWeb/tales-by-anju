"use client";

/**
 * Google Analytics 4 and Meta Pixel. Nothing is loaded and nothing is sent until the visitor presses "Accept" on the
 * cookie banner, and only when NEXT_PUBLIC_GA_ID / NEXT_PUBLIC_META_PIXEL_ID are set (at build time).
 * Events: view_item, add_to_cart, begin_checkout, purchase (Meta: ViewContent, AddToCart, InitiateCheckout, Purchase).
 * No names, emails or addresses are ever sent.
 */
import { useShop } from "./store";

type W = Window & { dataLayer?: unknown[]; gtag?: (...a: unknown[]) => void; fbq?: ((...a: unknown[]) => void) & { queue?: unknown[]; loaded?: boolean; version?: string; callMethod?: (...a: unknown[]) => void; push?: unknown } ; _fbq?: unknown };

export const GA_ID = process.env.NEXT_PUBLIC_GA_ID || "";
export const PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID || "";
export const analyticsConfigured = () => !!(GA_ID || PIXEL_ID);

let loaded = false;

function addScript(src: string) {
  const s = document.createElement("script");
  s.async = true;
  s.src = src;
  document.head.appendChild(s);
}

/** Loads the trackers. Call only after consent. */
export function loadAnalytics() {
  if (loaded || typeof window === "undefined" || !analyticsConfigured()) return;
  loaded = true;
  const w = window as W;
  if (GA_ID) {
    w.dataLayer = w.dataLayer || [];
    // gtag must push the `arguments` object itself.
    w.gtag = function gtag() { (w.dataLayer as unknown[]).push(arguments); }; // eslint-disable-line prefer-rest-params
    w.gtag("js", new Date());
    w.gtag("config", GA_ID, { anonymize_ip: true });
    addScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`);
  }
  if (PIXEL_ID) {
    const q: unknown[] = [];
    const fbq = Object.assign((...a: unknown[]) => { if (fbq.callMethod) fbq.callMethod(...a); else q.push(a); }, { queue: q, loaded: true, version: "2.0" }) as NonNullable<W["fbq"]>;
    fbq.push = fbq;
    w.fbq = fbq;
    w._fbq = fbq;
    fbq("init", PIXEL_ID);
    fbq("track", "PageView");
    addScript("https://connect.facebook.net/en_US/fbevents.js");
  }
}

export type Item = { id: string; name: string; price: number; qty?: number };
const META: Record<string, string> = { view_item: "ViewContent", add_to_cart: "AddToCart", begin_checkout: "InitiateCheckout", purchase: "Purchase" };

/** Loads the trackers if the visitor has accepted (an event can fire before the loader's own effect runs). */
function ready() {
  if (!loaded && useShop.getState().cookieConsent === "accepted") loadAnalytics();
  return loaded;
}

/** Sends one ecommerce event (only after consent). */
export function track(event: "view_item" | "add_to_cart" | "begin_checkout" | "purchase", data: { currency: string; value: number; items: Item[]; transactionId?: string }) {
  if (typeof window === "undefined" || !ready()) return;
  const w = window as W;
  w.gtag?.("event", event, {
    currency: data.currency,
    value: data.value,
    ...(data.transactionId ? { transaction_id: data.transactionId } : {}),
    items: data.items.map((i) => ({ item_id: i.id, item_name: i.name, price: i.price, quantity: i.qty ?? 1 })),
  });
  w.fbq?.("track", META[event], {
    currency: data.currency,
    value: data.value,
    content_type: "product",
    content_ids: data.items.map((i) => i.id),
    contents: data.items.map((i) => ({ id: i.id, quantity: i.qty ?? 1 })),
    ...(data.transactionId ? { order_id: data.transactionId } : {}),
  }, data.transactionId ? { eventID: data.transactionId } : undefined);
}

/** Purchase is sent once per order per browser, even if the success page is reloaded. */
export function trackPurchaseOnce(orderId: string, data: Omit<Parameters<typeof track>[1], "transactionId">) {
  if (!ready()) return;
  try {
    const key = "tba-tracked-orders";
    const done: string[] = JSON.parse(localStorage.getItem(key) ?? "[]");
    if (done.includes(orderId)) return;
    track("purchase", { ...data, transactionId: orderId });
    localStorage.setItem(key, JSON.stringify([...done, orderId].slice(-50)));
  } catch {
    /* storage blocked: skip rather than double-count */
  }
}
