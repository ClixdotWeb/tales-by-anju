import type { Book, Category } from "./types";

/* Pure helpers over a catalogue list. The list comes from the database (server) or the data store (browser). */
export const getBook = (books: Book[], slug: string) => books.find((b) => b.slug === slug);
export const getBookById = (books: Book[], id: string) => books.find((b) => b.id === id);
export const getCategory = (categories: Category[], slug: string) => categories.find((c) => c.slug === slug);
export const byTag = (books: Book[], tag: string) => books.filter((b) => b.tags.includes(tag));
export const byCategory = (books: Book[], slug: string) => books.filter((b) => b.category === slug);
export const byAuthor = (books: Book[], authorSlug: string) => books.filter((b) => b.authorSlug === authorSlug);
export const authorsOf = (books: Book[]) =>
  Array.from(new Map(books.map((b) => [b.authorSlug, b.author])).entries()).map(
    ([slug, name]) => ({ slug, name, count: books.filter((b) => b.authorSlug === slug).length })
  );

export const discountPct = (b: Book) =>
  b.compareAt && b.compareAt > b.price ? Math.round(((b.compareAt - b.price) / b.compareAt) * 100) : 0;

export function related(books: Book[], book: Book, n = 8) {
  return books
    .filter((b) => b.id !== book.id && (b.category === book.category || b.language === book.language))
    .sort((a, b) => Number(b.category === book.category) - Number(a.category === book.category) || b.sold - a.sold)
    .slice(0, n);
}

export function search(books: Book[], categories: Category[], q: string, limit = 50) {
  const t = q.trim().toLowerCase();
  if (!t) return [];
  return books
    .map((b) => {
      const cat = getCategory(categories, b.category)?.name ?? "";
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
