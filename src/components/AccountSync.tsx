"use client";

import { useEffect, useRef } from "react";
import { useData, useHydrated, useShop } from "@/lib/store";
import { saveAddress, saveCart, syncCart } from "@/lib/actions";

/**
 * For signed-in customers: merges this browser's cart with the one saved on the server (on login and page load), then
 * saves every change, so the cart follows them between devices. Addresses saved in this browser by older versions of
 * the site are moved into the account once. Guests are untouched (their cart stays in the browser).
 */
export default function AccountSync() {
  const user = useData((s) => s.user);
  const loadPrivate = useData((s) => s.loadPrivate);
  const hydrated = useHydrated((s) => s.hydrated);
  const synced = useRef<string | null>(null);

  useEffect(() => {
    if (!hydrated || !user || user.role === "admin" || synced.current === user.email) return;
    synced.current = user.email;
    let unsub = () => {};
    let timer: ReturnType<typeof setTimeout> | undefined;
    void (async () => {
      const r = await syncCart(useShop.getState().cart);
      if (r.ok) useShop.setState({ cart: r.data });
      const legacy = useShop.getState().addresses;
      if (legacy.length) {
        for (const a of legacy) await saveAddress({ ...a, id: undefined });
        useShop.setState({ addresses: [] });
        void loadPrivate();
      }
      unsub = useShop.subscribe((s, prev) => {
        if (s.cart === prev.cart) return;
        clearTimeout(timer);
        timer = setTimeout(() => void saveCart(s.cart), 800);
      });
    })();
    return () => { unsub(); clearTimeout(timer); };
  }, [hydrated, user, loadPrivate]);

  // Signing out: forget the cart in this browser (it stays saved in the account).
  const was = useRef(!!user);
  useEffect(() => {
    if (was.current && !user) { useShop.getState().clearCart(); synced.current = null; }
    was.current = !!user;
  }, [user]);
  return null;
}
