"use client";

import { useCallback } from "react";
import { useShop, useUI, useHydrated } from "./store";
import { formatPrice } from "./currency";
import type { Book } from "./types";

export function usePrice() {
  const currency = useShop((s) => s.currency);
  const hydrated = useHydrated((s) => s.hydrated);
  // Before hydration render INR so server/client markup match.
  return useCallback((inr: number) => formatPrice(inr, hydrated ? currency : "INR"), [currency, hydrated]);
}

export function useCartActions() {
  const addToCart = useShop((s) => s.addToCart);
  const toggleWishlist = useShop((s) => s.toggleWishlist);
  const toggleCompare = useShop((s) => s.toggleCompare);
  const { toast, setCartOpen } = useUI.getState();

  return {
    add(book: Book, qty = 1, openDrawer = true) {
      if (book.status === "out_of_stock") return toast("Sorry, this book is out of stock.", { tone: "error" });
      addToCart(book.id, qty);
      toast(`${book.status === "preorder" ? "Pre-ordered" : "Added"}: ${book.titleEn ?? book.title}`, {
        action: { label: "View cart", href: "/cart" },
      });
      if (openDrawer) setCartOpen(true);
    },
    wishlist(book: Book) {
      const added = toggleWishlist(book.id);
      toast(added ? "Saved to your wishlist" : "Removed from wishlist", {
        tone: added ? "success" : "info",
        action: added ? { label: "View", href: "/wishlist" } : undefined,
      });
    },
    compare(book: Book) {
      const r = toggleCompare(book.id);
      if (r === "full") toast("You can compare up to 4 books. Remove one first.", { tone: "error", action: { label: "Compare", href: "/compare" } });
      else toast(r === "added" ? "Added to compare" : "Removed from compare", { tone: r === "added" ? "success" : "info", action: r === "added" ? { label: "Compare", href: "/compare" } : undefined });
    },
  };
}
