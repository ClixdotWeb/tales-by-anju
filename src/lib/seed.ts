import raw from "@data/books.json";
import type { Book, Category } from "./types";

/**
 * Starting catalogue (demo data). Only used to fill an empty development database, or production with SEED_DEMO=true.
 * It carries no ratings, review counts or sales: those are always computed from real reviews and paid orders.
 */
export const seedBooks = (raw as Omit<Book, "rating" | "reviewCount" | "sold">[]).map((b) => ({ ...b, rating: 0, reviewCount: 0, sold: 0 }) as Book);

export const seedCategories: Category[] = [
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
