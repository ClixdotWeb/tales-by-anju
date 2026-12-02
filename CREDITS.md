# Image credits

## Category tiles (`public/categories/*.jpg`)

Demo photos from [Unsplash](https://unsplash.com), free to use under the
[Unsplash License](https://unsplash.com/license) (commercial use allowed, attribution not required, but appreciated).
Replace them with your own photography whenever you like; keep the same file names.

| Category | Photo | Photographer |
|---|---|---|
| Novels | [Woman reading by a lake](https://unsplash.com/photos/vGReyBvIX-o) | Percy Laird |
| History | [Old hardbound books on a wooden table](https://unsplash.com/photos/KNfj7yDVMF0) | Prateek Katyal |
| Stories | [Boat on the Kerala backwaters](https://unsplash.com/photos/rGzN1tDBxag) | Meriç Dağlı |
| Self Help | [Woman writing in a notebook by a window](https://unsplash.com/photos/NXiIVnzBwZ8) | Hannah Olinger |
| Romance | [Pink rose on an open book](https://unsplash.com/photos/UhdlN7u87nA) | Thoa Ngo |
| Kids | [Girl reading a book](https://unsplash.com/photos/TKoPa1xRu7I) | Streetwindy |
| Biography | [Vintage typewriter](https://unsplash.com/photos/05KRvhc6B8g) | mk. s |
| Poetry | [Open books with flowers](https://unsplash.com/photos/xkx93Q2Pe8E) | nadi borodina |
| Religion | [Lit nilavilakku lamps](https://unsplash.com/photos/LKElNdPKeVo) | Anjana Nair |

## Gallery / "From our shelves" (`public/gallery/gallery-*.jpg`)

Demo photos from Unsplash, free under the Unsplash License. Swap in real photos of the shop with the same file names.

| File | Photo |
|---|---|
| gallery-1 | [Bookshelves in a dimly lit store](https://unsplash.com/photos/f8lDkvjsIqc) |
| gallery-2 | [Interior of a bookstore](https://unsplash.com/photos/lUVOWdpPEW4) |
| gallery-3 | [Book near eyeglasses and cappuccino](https://unsplash.com/photos/nGrfKmtwv24) |
| gallery-4 | [Bookshelves in a cozy bookstore](https://unsplash.com/photos/UbYS5TovKdo) |
| gallery-5 | [Open book with tea and flowers by a window](https://unsplash.com/photos/IS-rtG07kgg) |
| gallery-6 | [Brown books close-up](https://unsplash.com/photos/_nm_mZ4Cs2I) |
| gallery-7 | [Person reading on a blanket](https://unsplash.com/photos/w_qTfiPbjbg) |
| gallery-8 | [Window sill with books and candles](https://unsplash.com/photos/uWNxBHCCQs4) |
| gallery-9 | [Bookshelves and a swing](https://unsplash.com/photos/7Mn56yzLsqQ) |
| gallery-10 | [Stack of books with a cup of coffee](https://unsplash.com/photos/RH-WY45Y0l0) |
| gallery-11 | [Open book beside a teacup](https://unsplash.com/photos/OfaDD5o8hpk) |
| gallery-12 | [Assorted books](https://unsplash.com/photos/eeSdJfLfx1A) |

## Book covers and book data (`public/covers/*.jpg`, `data/books.json`)

Cover images, ISBNs and most page counts come from [Open Library](https://openlibrary.org)
(covers via the [Open Library Covers API](https://openlibrary.org/dev/docs/api/covers)).
Cover artwork is copyright of the respective publishers and designers; it is shown to identify and sell
those books. A cover may come from a different edition than the ISBN listed.
Re-download with `node scripts/fetch-covers.mjs --force`.

Demo values still to replace with the shop's own: prices, discounts, ratings, review counts, stock,
the "signed" flag and pre-order dates.

## Other art

The generated back covers and author portraits come from `scripts/generate-art.mjs`.
The home hero photo (`public/hero-books.png`) was supplied by the site owner.
