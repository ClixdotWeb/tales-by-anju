import raw from "@data/books.json";
import type { Book, Category } from "./types";

export const books = raw as Book[];

export const categories: Category[] = [
  { slug: "novels", name: "Novels", nameMl: "നോവലുകൾ", blurb: "Long, immersive stories to live inside." },
  { slug: "history", name: "History", nameMl: "ചരിത്രം", blurb: "The coasts, courts and people who came before." },
  { slug: "stories", name: "Stories", nameMl: "കഥകൾ", blurb: "Short fiction for one sitting, or one ferry ride." },
  { slug: "self-help", name: "Self Help", nameMl: "സ്വയം സഹായം", blurb: "Gentle, practical books for everyday growth." },
  { slug: "romance", name: "Romance", nameMl: "പ്രണയം", blurb: "Letters, moonlight and second chances." },
  { slug: "kids", name: "Kids", nameMl: "കുട്ടികൾ", blurb: "Picture books and tales for young readers." },
  { slug: "biography", name: "Biography", nameMl: "ജീവചരിത്രം", blurb: "Real lives, honestly told." },
  { slug: "poetry", name: "Poetry", nameMl: "കവിത", blurb: "Small poems about big feelings." },
  { slug: "religion", name: "Religion", nameMl: "ആത്മീയം", blurb: "Reflections on faith and quiet hope." },
];

export const getBook = (slug: string) => books.find((b) => b.slug === slug);
export const getBookById = (id: string) => books.find((b) => b.id === id);
export const getCategory = (slug: string) => categories.find((c) => c.slug === slug);
export const byTag = (tag: string) => books.filter((b) => b.tags.includes(tag));
export const byCategory = (slug: string) => books.filter((b) => b.category === slug);
export const byAuthor = (authorSlug: string) => books.filter((b) => b.authorSlug === authorSlug);
export const authors = Array.from(new Map(books.map((b) => [b.authorSlug, b.author])).entries()).map(
  ([slug, name]) => ({ slug, name, count: books.filter((b) => b.authorSlug === slug).length })
);

export const discountPct = (b: Book) =>
  b.compareAt && b.compareAt > b.price ? Math.round(((b.compareAt - b.price) / b.compareAt) * 100) : 0;

export function related(book: Book, n = 8) {
  return books
    .filter((b) => b.id !== book.id && (b.category === book.category || b.language === book.language))
    .sort((a, b) => Number(b.category === book.category) - Number(a.category === book.category) || b.sold - a.sold)
    .slice(0, n);
}

export function search(q: string, limit = 50) {
  const t = q.trim().toLowerCase();
  if (!t) return [];
  return books
    .map((b) => {
      const cat = getCategory(b.category)?.name ?? "";
      const hay = [b.title, b.titleEn, b.author, cat, b.language, b.publisher].filter(Boolean).join(" ").toLowerCase();
      let score = 0;
      if (b.title.toLowerCase().startsWith(t) || b.titleEn?.toLowerCase().startsWith(t)) score += 5;
      if (b.author.toLowerCase().includes(t)) score += 3;
      if (hay.includes(t)) score += 2;
      return { b, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || b.b.sold - a.b.sold)
    .slice(0, limit)
    .map((x) => x.b);
}

export type SortKey = "featured" | "best" | "price-asc" | "price-desc" | "newest" | "az";
export const sortOptions: { value: SortKey; label: string }[] = [
  { value: "featured", label: "Featured" },
  { value: "best", label: "Best selling" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "newest", label: "Newest" },
  { value: "az", label: "A–Z" },
];

export function sortBooks(list: Book[], key: SortKey) {
  const l = [...list];
  switch (key) {
    case "best": return l.sort((a, b) => b.sold - a.sold);
    case "price-asc": return l.sort((a, b) => a.price - b.price);
    case "price-desc": return l.sort((a, b) => b.price - a.price);
    case "newest": return l.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
    case "az": return l.sort((a, b) => (a.titleEn ?? a.title).localeCompare(b.titleEn ?? b.title));
    default: return l.sort((a, b) => Number(b.tags.includes("bestseller")) - Number(a.tags.includes("bestseller")) || b.rating - a.rating);
  }
}
