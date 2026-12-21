import { getCurrentUser } from "@/lib/server/auth";
import { documentByNumber } from "@/lib/server/invoices";
import { renderInvoicePdf } from "@/lib/server/invoiceDoc";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** An invoice or credit note as a PDF: for the shop admin, or the customer whose (confirmed) email the order is under. */
export async function GET(_req: Request, { params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;
  if (!/^(INV|CN)-\d{4}-\d{6}$/.test(number)) return new Response("Not found", { status: 404 });
  const [me, doc] = await Promise.all([getCurrentUser(), documentByNumber(number)]);
  if (!doc || !me || !(me.role === "admin" || (me.verified && me.email === doc.email))) return new Response("Not found", { status: 404 });
  const pdf = await renderInvoicePdf(doc.inv.data, { number: doc.inv.number, kind: doc.inv.kind, issuedAt: doc.inv.issuedAt, currency: doc.inv.currency, invoiceNumber: doc.inv.invoiceNumber });
  return new Response(Buffer.from(pdf), {
    headers: { "content-type": "application/pdf", "content-disposition": `inline; filename="${number}.pdf"`, "cache-control": "private, no-store" },
  });
}
