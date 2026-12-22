import type { Metadata } from "next";
import { byAuthor, getBook, getCategory, related } from "@/lib/books";
import { getSnapshot } from "@/lib/server/data";
import { site } from "@/lib/site";
import { cdn } from "@/lib/cdn";
import { notFound } from "next/navigation";
import { jsonLd as ld } from "@/lib/jsonld";
import ProductDetail from "@/components/product/ProductDetail";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const b = getBook((await getSnapshot()).books, (await params).slug);
  if (!b) return { title: "Book" };
  const name = b.titleEn ? `${b.title} (${b.titleEn})` : b.title;
  return {
    title: `${name} by ${b.author}`,
    description: b.description.slice(0, 155),
    alternates: { canonical: `/book/${b.slug}` },
    openGraph: { type: "book", title: name, description: b.description, images: [{ url: cdn(b.cover, { w: 800 }), width: 800, height: 1200, alt: `Cover of ${name}` }] },
  };
}

export default async function BookPage({ params }: Props) {
  const { slug } = await params;
  const { books, categories, currency } = await getSnapshot();
  const book = getBook(books, slug);
  if (!book) notFound(); // a real 404, so search engines drop unknown addresses

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": ["Book", "Product"],
    name: book.title,
    alternateName: book.titleEn ?? undefined,
    author: { "@type": "Person", name: book.author },
    isbn: book.isbn,
    numberOfPages: book.pages,
    inLanguage: book.language,
    bookFormat: `https://schema.org/${book.format === "eBook" ? "EBook" : book.format}`,
    publisher: { "@type": "Organization", name: book.publisher },
    datePublished: book.publishedAt,
    image: `${site.url}${book.cover}`,
    description: book.description,
    genre: getCategory(categories, book.category)?.name,
    sku: book.id,
    ...(book.reviewCount ? { aggregateRating: { "@type": "AggregateRating", ratingValue: book.rating, reviewCount: book.reviewCount } } : {}),
    offers: {
      "@type": "Offer",
      price: book.price,
      priceCurrency: currency,
      url: `${site.url}/book/${book.slug}`,
      availability: `https://schema.org/${book.status === "in_stock" ? "InStock" : book.status === "preorder" ? "PreOrder" : "OutOfStock"}`,
    },
  };

  const byThisAuthor = byAuthor(books, book.authorSlug).filter((b) => b.id !== book.id);
  return (
    <>
      <ProductDetail book={book} related={related(books, book)} byAuthor={byThisAuthor} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld(jsonLd) }} />
    </>
  );
}
