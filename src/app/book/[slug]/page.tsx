import type { Metadata } from "next";
import { books, byAuthor, getBook, getCategory, related } from "@/lib/books";
import { site } from "@/lib/site";
import ProductDetail, { AddedBookFallback } from "@/components/product/ProductDetail";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return books.map((b) => ({ slug: b.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const b = getBook((await params).slug);
  if (!b) return { title: "Book" };
  const name = b.titleEn ? `${b.title} (${b.titleEn})` : b.title;
  return {
    title: `${name} by ${b.author}`,
    description: b.description.slice(0, 155),
    alternates: { canonical: `/book/${b.slug}` },
    openGraph: { type: "book", title: name, description: b.description, images: [{ url: b.cover, width: 400, height: 600, alt: `Cover of ${name}` }] },
  };
}

export default async function BookPage({ params }: Props) {
  const { slug } = await params;
  const book = getBook(slug);
  if (!book) return <AddedBookFallback slug={slug} />; // books added in the admin demo live in localStorage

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
    genre: getCategory(book.category)?.name,
    sku: book.id,
    ...(book.reviewCount ? { aggregateRating: { "@type": "AggregateRating", ratingValue: book.rating, reviewCount: book.reviewCount } } : {}),
    offers: {
      "@type": "Offer",
      price: book.price,
      priceCurrency: "INR",
      url: `${site.url}/book/${book.slug}`,
      availability: `https://schema.org/${book.status === "in_stock" ? "InStock" : book.status === "preorder" ? "PreOrder" : "OutOfStock"}`,
    },
  };

  const byThisAuthor = byAuthor(book.authorSlug).filter((b) => b.id !== book.id);
  return (
    <>
      <ProductDetail book={book} related={related(book)} byAuthor={byThisAuthor} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    </>
  );
}
