import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Unsubscribe", robots: { index: false } };
export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ e?: string; t?: string; done?: string }> };

/** Link from marketing emails: one button to stop them (no account needed). */
export default async function UnsubscribePage({ searchParams }: Props) {
  const { e, t, done } = await searchParams;
  return (
    <div className="container py-16">
      <div className="card mx-auto max-w-lg px-6 py-12 text-center">
        {done ? (
          <>
            <h1 className="text-3xl font-bold">You&apos;re unsubscribed</h1>
            <p className="mt-3 text-muted">We won&apos;t send you news or reminders any more. You&apos;ll still get emails about orders you place.</p>
          </>
        ) : e && t ? (
          <form method="post" action={`/api/unsubscribe?e=${encodeURIComponent(e)}&t=${encodeURIComponent(t)}`}>
            <h1 className="text-3xl font-bold">Stop news and reminders?</h1>
            <p className="mt-3 break-words text-muted">For {e}. Order emails are not affected.</p>
            <input type="hidden" name="confirm" value="1" />
            <button className="btn-gold mt-6">Unsubscribe</button>
          </form>
        ) : (
          <>
            <h1 className="text-3xl font-bold">Unsubscribe</h1>
            <p className="mt-3 text-muted">Please use the link in one of our emails, or write to us and we&apos;ll take you off the list.</p>
          </>
        )}
        <Link href="/" className="mt-6 block text-sm font-semibold underline">Back to the shop</Link>
      </div>
    </div>
  );
}
