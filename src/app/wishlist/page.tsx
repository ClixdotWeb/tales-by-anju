"use client";

import { useCatalog, useShop, useUI, useHydrated } from "@/lib/store";
import ProductCard, { ProductCardSkeleton } from "@/components/ProductCard";
import { EmptyState, PageHero } from "@/components/ui";

export default function WishlistPage() {
  const ids = useShop((s) => s.wishlist);
  const add = useShop((s) => s.addToCart);
  const hydrated = useHydrated((s) => s.hydrated);
  const catalog = useCatalog();
  const { toast, setCartOpen } = useUI.getState();
  const list = ids.map((id) => catalog.find((b) => b.id === id)).filter((b) => !!b);
  const available = list.filter((b) => b.status !== "out_of_stock");

  return (
    <>
      <PageHero title="Wishlist" eyebrow="Saved for later" crumbs={[{ label: "Wishlist" }]}>Books you&apos;ve saved, kept on this device.</PageHero>
      <section className="container py-10">
        {!hydrated ? (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <ProductCardSkeleton key={i} />)}</div>
        ) : list.length === 0 ? (
          <EmptyState title="Your wishlist is empty" text="Tap the heart on any book to save it here." cta={{ href: "/shop", label: "Discover books" }} />
        ) : (
          <>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <p className="text-muted">{list.length} saved {list.length === 1 ? "book" : "books"}</p>
              <button
                className="btn-gold"
                disabled={!available.length}
                onClick={() => { available.forEach((b) => add(b.id, 1)); toast(`Moved ${available.length} books to your cart`); setCartOpen(true); }}
              >
                Add all to cart
              </button>
            </div>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-6 lg:grid-cols-4">
              {list.map((b) => <ProductCard key={b.id} book={b} />)}
            </div>
          </>
        )}
      </section>
    </>
  );
}
