"use client";

/** Last resort when even the page layout fails. Plain markup, no app styles or data. */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ font: "16px/1.6 system-ui, sans-serif", background: "#FBF3EA", color: "#2B1B14", display: "grid", placeItems: "center", minHeight: "100vh", margin: 0, textAlign: "center", padding: 24 }}>
        <main>
          <h1>Something went wrong</h1>
          <p>Please try again in a moment.</p>
          <button onClick={reset} style={{ padding: "12px 28px", borderRadius: 999, border: 0, background: "#D4A24C", color: "#2B1B14", fontWeight: 700, cursor: "pointer" }}>Try again</button>
        </main>
      </body>
    </html>
  );
}
