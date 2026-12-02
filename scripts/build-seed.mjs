// Builds data/books.json from the catalogue below. Run: node scripts/build-seed.mjs
// Then fetch covers: node scripts/fetch-covers.mjs   (and `npm run art` for generated back covers)
//
// Real books. Sources: cover images, ISBNs and most page counts come from Open Library
// (https://openlibrary.org, covers via covers.openlibrary.org). ISBNs may belong to a different
// edition than the cover shown. Descriptions are original short summaries.
// DEMO VALUES to replace with the shop's own: price, compareAt, rating, reviewCount, stock, sold,
// status/releaseDate (pre-orders are "new print run" arrivals) and the "signed" flag.
import fs from "node:fs";

const slugify = (s) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

/* eslint-disable max-len */
const BOOKS = [
  // ---------------- Novels ----------------
  { slug: "randamoozham", title: "രണ്ടാമൂഴം", titleEn: "Randamoozham (The Second Turn)", author: "M. T. Vasudevan Nair", category: "novels", language: "Malayalam", format: "Paperback", price: 450, compareAt: 499, rating: 4.9, reviewCount: 312, stock: 25, tags: ["bestseller", "favourite"], pages: 344, publisher: "Current Books", publishedAt: "1984-01-01", isbn: "9788122613704", coverId: 9360354,
    description: "M. T. Vasudevan Nair's celebrated retelling of the Mahabharata through the eyes of Bhima, the second-born Pandava.",
    descriptionMl: "മഹാഭാരതകഥ ഭീമന്റെ കണ്ണിലൂടെ പുനരാഖ്യാനം ചെയ്യുന്ന എം. ടി.യുടെ പ്രശസ്ത നോവൽ." },
  { slug: "goat-days", title: "Goat Days", titleEn: null, author: "Benyamin", category: "novels", language: "English", format: "Paperback", price: 399, compareAt: 450, rating: 4.8, reviewCount: 268, stock: 30, tags: ["bestseller", "recent", "signed"], pages: 258, publisher: "Seagull Books", publishedAt: "2012-01-01", isbn: "9780857429582", coverId: 10368409,
    description: "The English translation of Aadujeevitham: Najeeb, a young man from Kerala, is trapped as a goatherd in the Saudi desert. Translated by Joseph Koyippally." },
  { slug: "khasakkinte-itihasam", title: "ഖസാക്കിന്റെ ഇതിഹാസം", titleEn: "Khasakkinte Itihasam (The Legends of Khasak)", author: "O. V. Vijayan", category: "novels", language: "Malayalam", format: "Paperback", price: 299, compareAt: 340, rating: 4.9, reviewCount: 141, stock: 14, tags: ["favourite"], pages: 231, publisher: "DC Books", publishedAt: "1969-01-01", isbn: "9788171301263", coverId: 9360351,
    description: "O. V. Vijayan's landmark Malayalam novel about Ravi, a young teacher who arrives in the remote Palakkad village of Khasak.",
    descriptionMl: "ഖസാക്ക് എന്ന ഗ്രാമത്തിലേക്ക് അധ്യാപകനായി എത്തുന്ന രവിയുടെ കഥ പറയുന്ന ഒ. വി. വിജയന്റെ ക്ലാസിക് നോവൽ." },
  { slug: "chemmeen", title: "ചെമ്മീൻ", titleEn: "Chemmeen", author: "Thakazhi Sivasankara Pillai", category: "novels", language: "Malayalam", format: "Paperback", price: 260, compareAt: 290, rating: 4.8, reviewCount: 233, stock: 22, tags: ["bestseller", "favourite"], pages: 228, publisher: "DC Books", publishedAt: "1956-01-01", isbn: "9788171305506", coverId: 15246165,
    description: "Thakazhi's classic of the fishing coast: the doomed love of Karuthamma and Pareekutty, set against the laws of the sea.",
    descriptionMl: "കടലോര ഗ്രാമത്തിലെ കറുത്തമ്മയുടെയും പരീക്കുട്ടിയുടെയും പ്രണയകഥ പറയുന്ന തകഴിയുടെ ക്ലാസിക്." },
  { slug: "the-god-of-small-things", title: "The God of Small Things", titleEn: null, author: "Arundhati Roy", category: "novels", language: "English", format: "Paperback", price: 399, compareAt: 499, rating: 4.7, reviewCount: 389, stock: 18, tags: ["bestseller", "favourite", "signed"], pages: 340, publisher: "Penguin India", publishedAt: "1997-01-01", isbn: "9780753158876", coverId: 10513792,
    description: "Arundhati Roy's Booker Prize-winning novel about the twins Estha and Rahel and their family in Ayemenem, Kerala." },
  { slug: "the-alchemist", title: "The Alchemist", titleEn: null, author: "Paulo Coelho", category: "novels", language: "English", format: "Paperback", price: 299, compareAt: 350, rating: 4.6, reviewCount: 455, stock: 40, tags: ["bestseller"], pages: 172, publisher: "HarperCollins", publishedAt: "1988-01-01", isbn: "9780722532935", coverId: 15256833,
    description: "Paulo Coelho's fable of Santiago, a shepherd boy who travels from Spain to the Egyptian desert in search of treasure." },

  // ---------------- History ----------------
  { slug: "a-survey-of-kerala-history", title: "A Survey of Kerala History", titleEn: null, author: "A. Sreedhara Menon", category: "history", language: "English", format: "Paperback", price: 595, compareAt: null, rating: 4.6, reviewCount: 87, stock: 12, tags: ["favourite"], pages: 440, publisher: "DC Books", publishedAt: "1967-01-01", isbn: "9788126415786", coverId: 10888924,
    description: "A. Sreedhara Menon's standard one-volume history of Kerala, from prehistory to the formation of the modern state." },
  { slug: "india-after-gandhi", title: "India After Gandhi", titleEn: null, author: "Ramachandra Guha", category: "history", language: "English", format: "Paperback", price: 899, compareAt: 999, rating: 4.8, reviewCount: 176, stock: 9, tags: ["recent", "signed"], pages: 919, publisher: "Picador India", publishedAt: "2007-01-01", isbn: "9789382616979", coverId: 9156355,
    description: "Ramachandra Guha's history of the world's largest democracy, from independence to the present day." },
  { slug: "the-discovery-of-india", title: "The Discovery of India", titleEn: null, author: "Jawaharlal Nehru", category: "history", language: "English", format: "Paperback", price: 595, compareAt: 650, rating: 4.5, reviewCount: 64, stock: 50, status: "preorder", releaseDate: "2027-01-20", tags: ["new"], pages: 582, publisher: "Oxford University Press", publishedAt: "1946-01-01", isbn: "9780195623598", coverId: 128122,
    description: "Jawaharlal Nehru's sweeping reflection on India's history and culture, written in prison in 1944. New print run: pre-order now." },

  // ---------------- Stories ----------------
  { slug: "pathummayude-aadu", title: "പാത്തുമ്മായുടെ ആട്", titleEn: "Pathummayude Aadu (Pathumma's Goat)", author: "Vaikom Muhammad Basheer", category: "stories", language: "Malayalam", format: "Paperback", price: 150, compareAt: 170, rating: 4.9, reviewCount: 204, stock: 35, tags: ["bestseller", "favourite"], pages: 124, publisher: "DC Books", publishedAt: "1959-01-01", isbn: "9788171302093", coverId: 10924479,
    description: "Basheer's warm, comic account of life in his crowded family home, and of the goat that eats everything, including his books.",
    descriptionMl: "ബഷീറിന്റെ വീട്ടിലെ ദൈനംദിന ജീവിതവും പാത്തുമ്മയുടെ ആടും നിറഞ്ഞ നർമ്മകഥ." },
  { slug: "malgudi-days", title: "Malgudi Days", titleEn: null, author: "R. K. Narayan", category: "stories", language: "English", format: "Paperback", price: 250, compareAt: null, rating: 4.7, reviewCount: 198, stock: 28, tags: ["favourite"], pages: 246, publisher: "Indian Thought Publications", publishedAt: "1943-01-01", isbn: "9788170730286", coverId: 7981639,
    description: "R. K. Narayan's best-loved short stories, set in the fictional South Indian town of Malgudi." },
  { slug: "mansarovar", title: "मानसरोवर", titleEn: "Mansarovar", author: "Premchand", category: "stories", language: "Hindi", format: "Paperback", price: 250, compareAt: null, rating: 4.6, reviewCount: 72, stock: 16, tags: ["recent"], pages: 280, publisher: "Prakash Books", publishedAt: "1936-01-01", isbn: "9789358564228", coverId: 14665830,
    description: "Premchand's Hindi short stories about village and small-town life, from the Mansarovar collection." },
  { slug: "the-blue-umbrella", title: "The Blue Umbrella", titleEn: null, author: "Ruskin Bond", category: "stories", language: "English", format: "Paperback", price: 150, compareAt: null, rating: 4.7, reviewCount: 96, stock: 0, status: "out_of_stock", tags: ["favourite"], pages: 76, publisher: "Rupa Publications", publishedAt: "1980-01-01", isbn: "9788171673407", coverId: 10389985,
    description: "Ruskin Bond's gentle story of Binya, a girl in a Garhwal village, and the beautiful blue umbrella that everyone wants."  },

  // ---------------- Self help ----------------
  { slug: "ikigai", title: "Ikigai", titleEn: null, author: "Héctor García & Francesc Miralles", category: "self-help", language: "English", format: "Paperback", price: 399, compareAt: 499, rating: 4.5, reviewCount: 287, stock: 45, tags: ["bestseller", "recent"], pages: 208, publisher: "Hutchinson", publishedAt: "2017-01-01", isbn: "9781473539600", coverId: 11300391,
    description: "The Japanese idea of ikigai, a reason for being, and what it can teach about a long and purposeful life." },
  { slug: "atomic-habits", title: "Atomic Habits", titleEn: null, author: "James Clear", category: "self-help", language: "English", format: "Paperback", price: 599, compareAt: 799, rating: 4.8, reviewCount: 512, stock: 60, tags: ["bestseller", "recent"], pages: 320, publisher: "Penguin Random House", publishedAt: "2018-01-01", isbn: "9781847941831", coverId: 12539702,
    description: "James Clear's practical guide to building good habits and breaking bad ones through small, consistent changes." },

  // ---------------- Romance ----------------
  { slug: "pride-and-prejudice", title: "Pride and Prejudice", titleEn: null, author: "Jane Austen", category: "romance", language: "English", format: "Paperback", price: 650, compareAt: null, rating: 4.7, reviewCount: 166, stock: 11, tags: ["favourite"], pages: 400, publisher: "W. W. Norton", publishedAt: "1813-01-01", isbn: "9780759398764", coverId: 13148521,
    description: "Jane Austen's comedy of manners about Elizabeth Bennet and Mr Darcy. Norton Critical Edition, with background essays." },
  { slug: "norwegian-wood", title: "Norwegian Wood", titleEn: null, author: "Haruki Murakami", category: "romance", language: "English", format: "Paperback", price: 499, compareAt: 550, rating: 4.4, reviewCount: 133, stock: 17, tags: ["recent"], pages: 400, publisher: "Vintage", publishedAt: "1987-01-01", isbn: "9780099448822", coverId: 13613167,
    description: "Haruki Murakami's nostalgic story of first love, friendship and loss in late-1960s Tokyo." },
  { slug: "love-in-the-time-of-cholera", title: "Love in the Time of Cholera", titleEn: null, author: "Gabriel García Márquez", category: "romance", language: "English", format: "Paperback", price: 499, compareAt: null, rating: 4.5, reviewCount: 119, stock: 13, tags: ["favourite"], pages: 368, publisher: "Penguin Books", publishedAt: "1985-01-01", isbn: "9780141189208", coverId: 10584356,
    description: "Gabriel García Márquez's novel of a love that waits more than fifty years." },

  // ---------------- Kids ----------------
  { slug: "matilda", title: "Matilda", titleEn: null, author: "Roald Dahl", category: "kids", language: "English", format: "Paperback", price: 350, compareAt: 399, rating: 4.9, reviewCount: 221, stock: 32, tags: ["bestseller", "favourite"], pages: 240, publisher: "Puffin", publishedAt: "1988-01-01", isbn: "9780141365466", coverId: 12889769,
    description: "Roald Dahl's story of a brilliant, book-loving girl and her wicked headmistress, illustrated by Quentin Blake." },
  { slug: "swami-and-friends", title: "Swami and Friends", titleEn: null, author: "R. K. Narayan", category: "kids", language: "English", format: "Paperback", price: 199, compareAt: null, rating: 4.6, reviewCount: 94, stock: 24, tags: ["recent"], pages: 184, publisher: "Indian Thought Publications", publishedAt: "1935-01-01", isbn: "9780434496136", coverId: 71697,
    description: "R. K. Narayan's first novel, following ten-year-old Swaminathan's school days and adventures in Malgudi." },
  { slug: "the-two-jungle-books", title: "The Two Jungle Books", titleEn: null, author: "Rudyard Kipling", category: "kids", language: "English", format: "Paperback", price: 399, compareAt: null, rating: 4.5, reviewCount: 58, stock: 15, tags: ["favourite"], pages: 371, publisher: "Macmillan", publishedAt: "1895-01-01", isbn: "9780670867974", coverId: 762390,
    description: "Rudyard Kipling's Mowgli stories and other tales from the Indian jungle, collected in one volume." },

  // ---------------- Biography ----------------
  { slug: "wings-of-fire", title: "Wings of Fire", titleEn: null, author: "A. P. J. Abdul Kalam", category: "biography", language: "English", format: "Paperback", price: 350, compareAt: 399, rating: 4.9, reviewCount: 406, stock: 38, tags: ["bestseller", "favourite"], pages: 180, publisher: "Universities Press", publishedAt: "1999-01-01", isbn: "9788173711466", coverId: 9153819,
    description: "The autobiography of A. P. J. Abdul Kalam, from his childhood in Rameswaram to leading India's missile programme. Written with Arun Tiwari." },
  { slug: "the-diary-of-a-young-girl", title: "The Diary of a Young Girl", titleEn: null, author: "Anne Frank", category: "biography", language: "English", format: "Paperback", price: 299, compareAt: null, rating: 4.8, reviewCount: 187, stock: 20, tags: ["favourite"], pages: 352, publisher: "Penguin Books", publishedAt: "1947-01-01", isbn: "9780141315188", coverId: 13526331,
    description: "Anne Frank's diary, written while her family hid from the Nazis in Amsterdam between 1942 and 1944." },
  { slug: "long-walk-to-freedom", title: "Long Walk to Freedom", titleEn: null, author: "Nelson Mandela", category: "biography", language: "English", format: "Paperback", price: 699, compareAt: 799, rating: 4.8, reviewCount: 92, stock: 40, status: "preorder", releaseDate: "2027-02-05", tags: ["new"], pages: 656, publisher: "Little, Brown", publishedAt: "1994-01-01", isbn: "9780349106533", coverId: 12702407,
    description: "Nelson Mandela's autobiography, from his rural childhood to his release from prison and the end of apartheid. New print run: pre-order now." },

  // ---------------- Poetry ----------------
  { slug: "gitanjali", title: "Gitanjali", titleEn: null, author: "Rabindranath Tagore", category: "poetry", language: "English", format: "Paperback", price: 199, compareAt: null, rating: 4.7, reviewCount: 83, stock: 26, tags: ["favourite"], pages: 110, publisher: "Macmillan", publishedAt: "1912-01-01", isbn: "9788497163118", coverId: 13764486,
    description: "Rabindranath Tagore's song offerings, with the introduction by W. B. Yeats that introduced them to the world." },
  { slug: "the-prophet", title: "The Prophet", titleEn: null, author: "Kahlil Gibran", category: "poetry", language: "English", format: "Paperback", price: 199, compareAt: 249, rating: 4.7, reviewCount: 148, stock: 30, tags: ["favourite"], pages: 112, publisher: "Alfred A. Knopf", publishedAt: "1923-01-01", isbn: "9780394404288", coverId: 418324,
    description: "Kahlil Gibran's prose poems on love, marriage, work, joy and sorrow." },
  { slug: "tonight-this-savage-rite", title: "Tonight, This Savage Rite", titleEn: null, author: "Kamala Das & Pritish Nandy", category: "poetry", language: "English", format: "Paperback", price: 299, compareAt: null, rating: 4.4, reviewCount: 22, stock: 40, status: "preorder", releaseDate: "2027-01-12", tags: ["new"], pages: 84, publisher: "Arnold-Heinemann", publishedAt: "1979-01-01", isbn: "9780862491055", coverId: 6682210,
    description: "Love poems by Kamala Das and Pritish Nandy. Long out of print; new print run: pre-order now." },

  // ---------------- Religion ----------------
  { slug: "bhagavad-gita-as-it-is", title: "Bhagavad-Gita As It Is", titleEn: null, author: "A. C. Bhaktivedanta Swami Prabhupada", category: "religion", language: "English", format: "Hardcover", price: 350, compareAt: null, rating: 4.8, reviewCount: 211, stock: 34, tags: ["favourite"], pages: 928, publisher: "The Bhaktivedanta Book Trust", publishedAt: "1972-01-01", isbn: "9780892133383", coverId: 1051534,
    description: "The Bhagavad Gita with Sanskrit verses, translation and commentary by A. C. Bhaktivedanta Swami Prabhupada." },
  { slug: "adhyathma-ramayanam-nellum-pathirum", title: "അദ്ധ്യാത്മരാമായണം: നെല്ലും പതിരും", titleEn: "Adhyathma Ramayanam: Nellum Pathirum", author: "M. K. Panikkotti", category: "religion", language: "Malayalam", format: "Paperback", price: 120, compareAt: null, rating: 4.5, reviewCount: 18, stock: 15, tags: ["recent"], pages: 106, publisher: "Chintha Publishers", publishedAt: "2014-01-01", isbn: "9789383903139", coverId: 12543319,
    description: "A reading of the Adhyathma Ramayanam that separates the grain from the chaff.",
    descriptionMl: "അദ്ധ്യാത്മരാമായണത്തിന്റെ വായനയും വ്യാഖ്യാനവും." },
  { slug: "harinama-keerthanam", title: "എഴുത്തച്ഛന്റെ ഹരിനാമകീർത്തനം", titleEn: "Ezhuthachan's Harinama Keerthanam", author: "K. Sankaran Namboothiri", category: "religion", language: "Malayalam", format: "Paperback", price: 150, compareAt: null, rating: 4.6, reviewCount: 25, stock: 19, tags: ["new"], pages: 132, publisher: "Thunchan Smaraka Samithi", publishedAt: "2006-01-01", isbn: null, coverId: 6670952,
    description: "Thunchath Ezhuthachan's devotional poem Harinama Keerthanam, with a simple commentary.",
    descriptionMl: "എഴുത്തച്ഛന്റെ ഹരിനാമകീർത്തനത്തിന് ലളിതമായ വ്യാഖ്യാനം." },
];

const books = BOOKS.map((b, i) => {
  const status = b.status ?? "in_stock";
  return {
    id: String(i + 1).padStart(3, "0"),
    slug: b.slug,
    title: b.title,
    titleEn: b.titleEn ?? null,
    author: b.author,
    authorSlug: slugify(b.author),
    category: b.category,
    language: b.language,
    format: b.format,
    price: b.price,
    compareAt: b.compareAt ?? null,
    rating: b.rating,
    reviewCount: b.reviewCount,
    stock: b.stock,
    status,
    isNew: b.tags.includes("new"),
    signed: b.tags.includes("signed"),
    tags: b.tags,
    description: b.description,
    descriptionMl: b.descriptionMl ?? null,
    pages: b.pages,
    publisher: b.publisher,
    publishedAt: b.publishedAt,
    releaseDate: status === "preorder" ? b.releaseDate : null,
    isbn: b.isbn ?? "Not listed",
    sold: Math.round(b.reviewCount * 9 + ((i * 13) % 50)),
    coverId: b.coverId,
    cover: `/covers/${b.slug}.jpg`,
    backCover: `/covers/${b.slug}-back.webp`,
  };
});

fs.writeFileSync(new URL("../data/books.json", import.meta.url), JSON.stringify(books, null, 2) + "\n");
console.log(`${books.length} books written to data/books.json`);
