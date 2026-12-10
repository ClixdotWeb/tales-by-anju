"use client";

import Link from "next/link";
import { useEffect } from "react";

/** Shown when a page crashes while rendering. The details stay in the server log; visitors only see this. */
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <div className="container flex min-h-[50vh] flex-col items-center justify-center py-16 text-center">
      <h1 className="text-4xl font-bold">Something went wrong</h1>
      <p className="mt-3 max-w-md text-muted">We couldn&apos;t load this page. Please try again. If it keeps happening, tell us and we&apos;ll fix it.</p>
      {error.digest && <p className="mt-2 text-xs text-muted">Reference: {error.digest}</p>}
      <div className="mt-6 flex gap-3">
        <button onClick={reset} className="btn-gold">Try again</button>
        <Link href="/" className="btn-ghost">Back to the shop</Link>
      </div>
    </div>
  );
}
