/**
 * Invoice and credit-note documents: building the frozen data and drawing the PDF. No database here (unit-tested).
 *
 * The PDF uses the standard Helvetica font, which only covers Western European characters. Text it can't print
 * (Malayalam titles, the ₹ sign) is replaced: amounts are shown with the currency CODE (e.g. "GBP 12.99"), and a title
 * with no printable characters becomes "Book <id>". The full title is still in the order itself.
 */
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import type { InvoiceData, Order } from "../types";

/** Books are HSN 4901 (printed books); the code is shown on every line. */
export const HSN_BOOKS = "4901";

export const invoiceNumber = (kind: "invoice" | "credit_note", year: number, n: number) => `${kind === "invoice" ? "INV" : "CN"}-${year}-${String(n).padStart(6, "0")}`;
export const counterKey = (kind: "invoice" | "credit_note", year: number) => `${kind}:${year}`;

/** Keeps only characters Helvetica (WinAnsi) can draw. */
export function printable(s: string) {
  return s.normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^\x20-\x7E -ÿ]/g, "").replace(/\s+/g, " ").trim();
}
export const money = (minor: number, currency: string) => `${currency} ${(minor / 100).toFixed(2)}`;

type Seller = { legalName: string; name: string; registeredAddress: string; address: string; gstin: string; email: string };

/** Frozen invoice data for a paid order. */
export function invoiceDataFor(o: Order & { totalMinor?: number; taxMinor?: number; paymentRef?: string | null }, seller: Seller, taxIncluded: boolean): InvoiceData {
  const a = o.amounts ?? { subtotal: Math.round(o.subtotal * 100), discount: Math.round(o.discount * 100), shipping: Math.round(o.shipping * 100), tax: 0, total: Math.round(o.total * 100) };
  const tax = o.taxMinor ?? 0;
  return {
    seller: { name: seller.legalName || seller.name, address: seller.registeredAddress || seller.address, taxId: seller.gstin, email: seller.email },
    buyer: { name: o.address.name, email: o.email, address: [o.address.line1, o.address.line2, `${o.address.city} ${o.address.state} ${o.address.postcode}`.trim(), o.address.country].filter((x): x is string => !!x && !!x.trim()) },
    orderId: o.id,
    orderDate: o.createdAt,
    lines: o.items.map((i) => ({ description: i.title, hsn: HSN_BOOKS, qty: i.qty, unitMinor: Math.round(i.price * 100), totalMinor: Math.round(i.price * 100) * i.qty })),
    subtotalMinor: a.subtotal,
    discountMinor: a.discount,
    shippingMinor: a.shipping,
    taxMinor: tax,
    totalMinor: (o.totalMinor ?? a.total),
    taxNote: tax > 0 ? "Tax calculated by Stripe Tax for the delivery address." : taxIncluded ? "Prices include all applicable taxes." : "",
    paymentRef: o.paymentRef ?? null,
  };
}

/** Credit note data for a refund (amount in minor units) against an invoice. */
export function creditNoteDataFor(invoice: InvoiceData, amountMinor: number, reason: string): InvoiceData {
  return { ...invoice, lines: [{ description: `Refund for order ${invoice.orderId}`, hsn: HSN_BOOKS, qty: 1, unitMinor: amountMinor, totalMinor: amountMinor }], subtotalMinor: amountMinor, discountMinor: 0, shippingMinor: 0, taxMinor: 0, totalMinor: amountMinor, reason };
}

/** Draws the PDF. */
export async function renderInvoicePdf(d: InvoiceData, meta: { number: string; kind: "invoice" | "credit_note"; issuedAt: Date; currency: string; invoiceNumber?: string | null }) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`${meta.kind === "invoice" ? "Invoice" : "Credit note"} ${meta.number}`);
  pdf.setProducer("Tales by Anju");
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  let page = pdf.addPage([595.28, 841.89]); // A4
  let y = 800;
  const ink = rgb(0.17, 0.11, 0.08), muted = rgb(0.45, 0.4, 0.37);
  const text = (p: PDFPage, s: string, x: number, yy: number, f: PDFFont = font, size = 10, color = ink) => p.drawText(printable(s), { x, y: yy, size, font: f, color });
  const right = (p: PDFPage, s: string, xr: number, yy: number, f: PDFFont = font, size = 10) => { const t = printable(s); p.drawText(t, { x: xr - f.widthOfTextAtSize(t, size), y: yy, size, font: f, color: ink }); };

  text(page, meta.kind === "invoice" ? "INVOICE" : "CREDIT NOTE", 50, y, bold, 20);
  right(page, meta.number, 545, y + 4, bold, 12);
  right(page, `Issued ${meta.issuedAt.toISOString().slice(0, 10)}`, 545, y - 12);
  if (meta.invoiceNumber) right(page, `For invoice ${meta.invoiceNumber}`, 545, y - 24);
  y -= 50;
  text(page, d.seller.name, 50, y, bold, 11);
  for (const l of [d.seller.address, d.seller.taxId ? `GSTIN / Tax ID: ${d.seller.taxId}` : "", d.seller.email].filter(Boolean)) { y -= 13; text(page, l, 50, y, font, 9, muted); }
  let by = 750 - 50;
  text(page, "Bill to", 330, by, bold, 9);
  for (const l of [d.buyer.name, ...d.buyer.address, d.buyer.email]) { by -= 13; text(page, l, 330, by, font, 9); }
  y = Math.min(y, by) - 30;
  text(page, `Order ${d.orderId} · ${d.orderDate.slice(0, 10)}`, 50, y, font, 9, muted);
  y -= 22;
  const head = () => {
    page.drawRectangle({ x: 45, y: y - 5, width: 505, height: 18, color: rgb(0.96, 0.94, 0.9) });
    text(page, "Description", 50, y, bold, 9); text(page, "HSN", 330, y, bold, 9); right(page, "Qty", 390, y, bold, 9); right(page, "Unit", 470, y, bold, 9); right(page, "Amount", 545, y, bold, 9);
    y -= 20;
  };
  head();
  d.lines.forEach((l, i) => {
    if (y < 120) { page = pdf.addPage([595.28, 841.89]); y = 800; head(); }
    const desc = printable(l.description) || `Book ${i + 1}`;
    text(page, desc.length > 55 ? `${desc.slice(0, 52)}...` : desc, 50, y, font, 9);
    text(page, l.hsn, 330, y, font, 9); right(page, String(l.qty), 390, y, font, 9);
    right(page, money(l.unitMinor, meta.currency), 470, y, font, 9); right(page, money(l.totalMinor, meta.currency), 545, y, font, 9);
    y -= 16;
  });
  y -= 10;
  const totals: [string, number, boolean][] = [["Subtotal", d.subtotalMinor, false]];
  if (d.discountMinor) totals.push(["Discount", -d.discountMinor, false]);
  if (meta.kind === "invoice") totals.push(["Shipping", d.shippingMinor, false]);
  if (d.taxMinor) totals.push(["Tax", d.taxMinor, false]);
  totals.push([meta.kind === "invoice" ? "Total paid" : "Total refunded", d.totalMinor, true]);
  for (const [label, v, strong] of totals) { text(page, label, 380, y, strong ? bold : font, 10); right(page, (v < 0 ? "-" : "") + money(Math.abs(v), meta.currency), 545, y, strong ? bold : font, 10); y -= 15; }
  y -= 15;
  for (const note of [d.taxNote, d.reason ? `Reason: ${d.reason}` : "", d.paymentRef ? `Payment reference: ${d.paymentRef}` : "", `Amounts in ${meta.currency}.`].filter(Boolean)) { text(page, note, 50, y, font, 8, muted); y -= 12; }
  return pdf.save();
}
