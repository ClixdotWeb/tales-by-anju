import Link from "next/link";

export default function NotFound() {
  return (
    <section className="container flex flex-col items-center py-24 text-center">
      <p className="eyebrow">Error 404</p>
      <h1 className="mt-3 text-5xl font-bold md:text-6xl">This page wandered off the shelf.</h1>
      <p className="mt-4 max-w-md text-muted">
        The page you were looking for has been moved, sold out or never existed. Let&apos;s find you a better story.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/" className="btn-gold">Back to home</Link>
        <Link href="/shop" className="btn-outline">Browse all books</Link>
      </div>
    </section>
  );
}
