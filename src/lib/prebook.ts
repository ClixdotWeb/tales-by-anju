import type { PreBookLine, PreBookType } from "./shop";

/* =====================================================================
   FEATURED PRE-BOOK BOOKS
   Edit this list to change the books in "Pre-book Now" on /pre-order.
   Add, remove or reorder entries; the page layout adapts (2–3 look best).
   - cover:       path in /public (e.g. "/covers/my-book.jpg"). Leave out for a placeholder.
   - price:       in rupees (INR); shown converted to the shop currency (see src/lib/priceConvert.ts). Optional.
   - releaseDate: "YYYY-MM-DD". Optional.
   ===================================================================== */
export type FeaturedPreBook = {
  id: string;
  title: string;
  author: string;
  cover?: string;
  description?: string;
  price?: number;
  releaseDate?: string;
};

export const FEATURED_PREBOOKS: FeaturedPreBook[] = [
  {
    id: "the-discovery-of-india",
    title: "The Discovery of India",
    author: "Jawaharlal Nehru",
    cover: "/covers/the-discovery-of-india.jpg",
    description: "Nehru's sweeping story of India's history and culture, written in prison.",
    price: 595,
    releaseDate: "2027-01-20",
  },
  {
    id: "long-walk-to-freedom",
    title: "Long Walk to Freedom",
    author: "Nelson Mandela",
    cover: "/covers/long-walk-to-freedom.jpg",
    description: "Mandela's autobiography, from village childhood to the presidency.",
    price: 699,
    releaseDate: "2027-02-05",
  },
  {
    id: "tonight-this-savage-rite",
    title: "Tonight, This Savage Rite",
    author: "Kamala Das & Pritish Nandy",
    cover: "/covers/tonight-this-savage-rite.jpg",
    description: "Love poems by Kamala Das and Pritish Nandy, back in print at last.",
    price: 299,
    releaseDate: "2027-01-12",
  },
];

/* ---------- shared form helpers ---------- */
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Optional phone: digits, spaces, +, -, ( ) with 7–15 digits. */
export const isPhone = (v: string) => /^[+\d\s()-]+$/.test(v) && (v.match(/\d/g)?.length ?? 0) >= 7 && (v.match(/\d/g)?.length ?? 0) <= 15;

export type PreBookPayload = {
  type: PreBookType;
  name: string;
  email: string;
  phone?: string;
  books: PreBookLine[];
  notes?: string;
};

/** "A", "A and B", "A, B and C" */
export const joinTitles = (books: PreBookLine[]) => {
  const t = books.map((b) => b.title);
  return t.length < 2 ? t.join("") : `${t.slice(0, -1).join(", ")} and ${t[t.length - 1]}`;
};

