"use client";

import { useState } from "react";
import { orderDocuments } from "@/lib/actions";
import { formatMinor } from "@/lib/currency";

type Doc = { number: string; kind: "invoice" | "credit_note"; amountMinor: number; currency: string; issuedAt: string };

/** "Invoice" link for a paid order; loads the invoice and any credit notes on first click. */
export default function OrderDocuments({ orderId, className }: { orderId: string; className?: string }) {
  const [docs, setDocs] = useState<Doc[] | null>(null);
  const [err, setErr] = useState("");
  if (docs === null)
    return (
      <button type="button" className={className ?? "text-sm font-semibold underline"} onClick={async () => { const r = await orderDocuments(orderId); if (r.ok) setDocs(r.data); else setErr(r.error); }}>
        {err || "Invoice"}
      </button>
    );
  if (!docs.length) return <span className="text-xs text-muted">No invoice yet</span>;
  return (
    <span className="inline-flex flex-wrap gap-x-3 gap-y-1 text-sm">
      {docs.map((d) => (
        <a key={d.number} href={`/api/invoices/${d.number}`} target="_blank" rel="noopener" className="font-semibold underline">
          {d.kind === "invoice" ? "Invoice" : "Credit note"} {d.number}{d.kind === "credit_note" ? ` (${formatMinor(d.amountMinor, d.currency)})` : ""}
        </a>
      ))}
    </span>
  );
}
