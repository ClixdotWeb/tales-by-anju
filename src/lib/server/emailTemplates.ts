import { site } from "../site";
import { formatMoney, shopCurrency } from "../currency";
import { cdn } from "../cdn";
import type { Order, OrderStatus } from "../types";
import type { Enquiry, PreBooking, PreBookStatus, ReturnRequest } from "../shop";

/**
 * Every email the shop sends, in one branded design.
 *
 * Built for email clients, not browsers: table layout, inline styles only, 600px wide and fluid below
 * that, so Gmail, Outlook and phone mail apps all render it. Every email also has a plain-text copy.
 * All customer-supplied text goes through `esc()` before it touches HTML.
 */

export type Email = { subject: string; html: string; text: string };

/* ================= Design tokens ================= */
export const C = { ink: "#2B1B14", soft: "#4A362B", muted: "#6F6155", gold: "#D4A24C", goldDark: "#87601F", cream: "#FBF3EA", page: "#F3E6D3", line: "#E8D9C3", white: "#FFFFFF" };
export const SERIF = "Georgia,'Times New Roman',serif";
export const SANS = "'Segoe UI',Helvetica,Arial,sans-serif";

export const esc = (s: unknown) =>
  String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
/** Escapes and keeps the line breaks people typed (messages, notes, addresses). */
export const escLines = (s: unknown) => esc(s).replace(/\r?\n/g, "<br>");
/** An amount in the given currency (an order's own currency; the shop currency otherwise). */
export const inr = (n: number, currency?: string) => formatMoney(n, currency ?? shopCurrency());
const firstName = (name: string) => name.trim().split(/\s+/)[0] || "reader";
const url = (path: string) => site.url.replace(/\/$/, "") + path;
const LABEL = `font:700 12px ${SANS};color:${C.goldDark};letter-spacing:2px;text-transform:uppercase;`;

/* ================= Building blocks ================= */

/** Eyebrow label, big serif title and an intro paragraph. `intro` is trusted HTML: escape user text first. */
export function heading(eyebrow: string, title: string, intro?: string) {
  return `<div style="${LABEL}">${esc(eyebrow)}</div>
    <h1 style="margin:8px 0 10px;font:700 28px/1.25 ${SERIF};color:${C.ink};">${esc(title)}</h1>
    ${intro ? `<p style="margin:0;font:400 15px/1.6 ${SANS};color:${C.soft};">${intro}</p>` : ""}`;
}

/** Plain paragraph. `html` is trusted: escape user text first. */
export function paragraph(html: string) {
  return `<p style="margin:0 0 14px;font:400 15px/1.6 ${SANS};color:${C.soft};">${html}</p>`;
}

/** Gold pill button (also works in Outlook, which ignores border-radius but keeps the colour). */
export function button(href: string, label: string) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 auto;"><tr>
    <td align="center" bgcolor="${C.gold}" style="border-radius:999px;background:${C.gold};">
      <a href="${esc(href)}" style="display:inline-block;color:${C.ink};font:700 15px ${SANS};text-decoration:none;padding:14px 34px;border-radius:999px;">${esc(label)}</a>
    </td></tr></table>`;
}

/** White rounded card for grouping content. */
export function panel(inner: string) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.white};border-radius:14px;"><tr><td style="padding:8px 22px 20px;">${inner}</td></tr></table>`;
}

/** Soft gold box for something the reader must not miss (refunds, next steps, quoted messages). */
export function callout(html: string) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.page};border-left:4px solid ${C.gold};border-radius:10px;"><tr>
    <td style="padding:14px 18px;font:400 14px/1.6 ${SANS};color:${C.ink};">${html}</td></tr></table>`;
}

export type Info = { label: string; html: string };
/** Label/value blocks that sit two-up on wide screens and stack on phones (no media queries needed). */
export function infoBlock(items: Info[]) {
  // Each cell carries its own right gap, so a wrapped cell still lines up on the left.
  // 2 × 250px fits the 536px content width of a 600px email (and the 516px of a 600px phone screen).
  const cell = (i: Info) =>
    `<div style="display:inline-block;vertical-align:top;width:100%;max-width:250px;box-sizing:border-box;padding:0 16px 16px 0;">
      <div style="${LABEL}padding-bottom:6px;">${esc(i.label)}</div>
      <div style="font:400 14px/1.6 ${SANS};color:${C.ink};word-break:break-word;">${i.html}</div></div>`;
  let out = "";
  for (let k = 0; k < items.length; k += 2) {
    const a = items[k], b = items[k + 1];
    out += `<!--[if mso]><table role="presentation" width="100%"><tr><td width="50%" valign="top"><![endif]-->${cell(a)}<!--[if mso]></td><td width="50%" valign="top"><![endif]-->${b ? cell(b) : ""}<!--[if mso]></td></tr></table><![endif]-->`;
  }
  return `<div style="font-size:0;">${out}</div>`;
}

export type ItemRow = { title: string; sub?: string; amount?: string };
export type TotalRow = { label: string; value: string; strong?: boolean };
/** Line items (title, small sub-line, amount) with optional totals underneath. Plain strings: escaped here. */
export function itemsTable(rows: ItemRow[], totals: TotalRow[] = []) {
  const r = rows.map((i) => `<tr>
      <td style="padding:12px 0;border-bottom:1px solid ${C.line};font:600 15px/1.4 ${SANS};color:${C.ink};">${esc(i.title)}${i.sub ? `<div style="font:400 13px ${SANS};color:${C.muted};padding-top:2px;">${esc(i.sub)}</div>` : ""}</td>
      <td align="right" valign="top" style="padding:12px 0 12px 12px;border-bottom:1px solid ${C.line};font:600 15px ${SANS};color:${C.ink};white-space:nowrap;">${esc(i.amount ?? "")}</td></tr>`).join("");
  const t = totals.map((x) => {
    const f = x.strong ? `700 17px ${SANS}` : `400 14px ${SANS}`;
    const pad = x.strong ? `padding:12px 0 0;border-top:2px solid ${C.ink};` : "padding:4px 0;";
    const col = x.strong ? C.ink : C.soft;
    return `<tr><td style="${pad}font:${f};color:${col};">${esc(x.label)}</td><td align="right" style="${pad}font:${f};color:${col};white-space:nowrap;">${esc(x.value)}</td></tr>`;
  }).join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${r}${t ? `<tr><td colspan="2" style="height:12px;"></td></tr>${t}` : ""}</table>`;
}

/** Four-step order tracker (Placed → Packed → Shipped → Delivered). */
const STEPS: OrderStatus[] = ["Confirmed", "Packed", "Shipped", "Delivered"];
export function progress(current: OrderStatus) {
  // "Placed" shows like Confirmed in mails sent after payment; "Out for delivery" sits between Shipped and Delivered.
  const at = current === "Placed" ? 0 : current === "Out for delivery" ? 2 : STEPS.indexOf(current);
  const cells = STEPS.map((s, i) => {
    const done = i <= at;
    return `<td align="center" style="width:25%;padding:0 2px;">
      <div style="height:6px;border-radius:3px;background:${done ? C.gold : C.line};font-size:0;line-height:0;">&nbsp;</div>
      <div style="font:${done ? 700 : 500} 12px ${SANS};color:${done ? C.ink : C.muted};padding-top:8px;">${s}</div></td>`;
  }).join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:22px 0 4px;"><tr>${cells}</tr></table>`;
}

/* ================= Page shell ================= */

type Section = string;
/**
 * The full email: brand header, gold rule, cream card holding the sections, sign-off and footer.
 * `sections` are HTML blocks placed one under another with consistent spacing.
 */
export function layout(o: { subject: string; preview: string; sections: Section[]; signoff?: boolean }) {
  // PNG (not f_auto) so Outlook renders it; Cloudinary URLs are public, so the logo also shows when testing from localhost.
  const cdnLogo = cdn("/logo/tales-by-anju-light.png", { w: 280 }).replace("f_auto", "f_png");
  const logo = cdnLogo.startsWith("https://") ? cdnLogo : site.url.startsWith("https://") ? url(cdnLogo) : "";
  const brand = logo
    ? `<img src="${esc(logo)}" alt="Tales by Anju" width="140" style="display:inline-block;width:140px;max-width:60%;height:auto;border:0;outline:none;text-decoration:none;">`
    : `<div style="font:700 34px ${SERIF};color:${C.cream};letter-spacing:.5px;">Tales</div><div style="font:700 11px ${SANS};color:${C.gold};letter-spacing:5px;padding-top:4px;">BY ANJU</div>`;
  const body = o.sections.map((s, i) => `<tr><td class="px" style="padding:${i === 0 ? "34px" : "18px"} 32px 0;">${s}</td></tr>`).join("");
  const link = (href: string, label: string) => `<a href="${esc(href)}" style="color:${C.goldDark};">${label}</a>`;

  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="x-apple-disable-message-reformatting"><title>${esc(o.subject)}</title>
<style>@media (max-width:480px){.px{padding-left:20px!important;padding-right:20px!important}h1{font-size:24px!important}}</style></head>
<body style="margin:0;padding:0;background:${C.page};-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${esc(o.preview)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.page};"><tr><td align="center" style="padding:24px 10px;">
 <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:${C.cream};border-radius:18px;overflow:hidden;">
  <tr><td align="center" bgcolor="${C.ink}" style="background:${C.ink};padding:28px 24px 24px;">${brand}</td></tr>
  <tr><td style="height:5px;background:${C.gold};font-size:0;line-height:0;">&nbsp;</td></tr>
  ${body}
  ${o.signoff === false ? `<tr><td style="height:30px;"></td></tr>` : `<tr><td align="center" class="px" style="padding:26px 32px 30px;font:400 14px/1.6 ${SANS};color:${C.soft};">With love from our shelves,<br><strong style="color:${C.ink};">Tales by Anju</strong></td></tr>`}
  <tr><td class="px" style="background:${C.page};padding:20px 32px;text-align:center;font:400 12px/1.7 ${SANS};color:${C.muted};">
    Questions? Reply to this email or write to ${link(`mailto:${site.email}`, esc(site.email))}<br>
    ${esc(site.phone)} &nbsp;·&nbsp; ${esc(site.address)}<br>
    ${link(site.social.instagram, "Instagram")} &nbsp;·&nbsp; ${link(url("/policies/returns"), "Returns")} &nbsp;·&nbsp; ${link(url("/policies/shipping"), "Shipping")}
  </td></tr>
 </table>
</td></tr></table></body></html>`;
}

/** Plain-text footer matching the HTML one. */
export function textFooter(signoff = true) {
  return `${signoff ? "With love from our shelves,\nTales by Anju\n\n" : ""}--\nQuestions? Reply to this email or write to ${site.email}\n${site.phone} · ${site.address}\nInstagram: ${site.social.instagram}\nReturns: ${url("/policies/returns")}\nShipping: ${url("/policies/shipping")}`;
}

/* ================= Shared pieces for orders ================= */
function addressLines(o: Order) {
  const a = o.address;
  return [a.name, a.line1, a.line2, [a.city, a.state, a.postcode].filter(Boolean).join(", "), a.country].filter(Boolean) as string[];
}
const orderItems = (o: Order): ItemRow[] => o.items.map((i) => ({ title: i.title, sub: `Qty ${i.qty} × ${inr(i.price, o.currency)}`, amount: inr(i.price * i.qty, o.currency) }));
const orderTotals = (o: Order): TotalRow[] => [
  { label: "Subtotal", value: inr(o.subtotal, o.currency) },
  ...(o.discount ? [{ label: "Discount", value: "−" + inr(o.discount, o.currency) }] : []),
  { label: "Shipping", value: o.shipping ? inr(o.shipping, o.currency) : "Free" },
  { label: "Total", value: inr(o.total, o.currency), strong: true },
];
const textItems = (o: Order) => o.items.map((i) => `  • ${i.title} × ${i.qty}: ${inr(i.price * i.qty, o.currency)}`).join("\n");
const textTotals = (o: Order) =>
  [`Subtotal: ${inr(o.subtotal, o.currency)}`, o.discount ? `Discount: -${inr(o.discount, o.currency)}` : "", `Shipping: ${o.shipping ? inr(o.shipping, o.currency) : "Free"}`, `Total: ${inr(o.total, o.currency)}`].filter(Boolean).join("\n");
const isCod = (o: Order) => /cash on delivery/i.test(o.paymentMethod);

/* ================= Customer: order emails ================= */
type OrderKind = "Placed" | "Confirmed" | "Shipped" | "Out for delivery" | "Delivery failed" | "Returned to origin" | "Delivered" | "Cancelled";
const ORDER_COPY: Record<OrderKind, { subject: (id: string) => string; preview: string; title: (n: string) => string; intro: string }> = {
  Placed: {
    // Neutral wording: until a payment gateway is connected, orders arrive unpaid and the shop confirms them by email.
    subject: (id) => `We've received your Tales by Anju order ${id}`,
    preview: "Thank you! We've received your order.",
    title: (n) => `Thank you, ${n}!`,
    intro: "We've received your order. We'll be in touch shortly to confirm it and, if it isn't paid yet, explain how to pay.",
  },
  Confirmed: {
    subject: (id) => `Your Tales by Anju order ${id} is confirmed`,
    preview: "Thank you! Your payment went through and your order is confirmed.",
    title: (n) => `Thank you, ${n}!`,
    intro: "Your payment went through and your order is confirmed. We're getting your books ready and will email you when they ship.",
  },
  Shipped: {
    subject: (id) => `Your Tales by Anju order ${id} has shipped`,
    preview: "Good news, your books are on their way.",
    title: (n) => `Your books are on their way, ${n}!`,
    intro: "Your order has left our shelves and is heading to you.",
  },
  "Out for delivery": {
    subject: (id) => `Your Tales by Anju order ${id} is out for delivery`,
    preview: "Your books arrive today.",
    title: (n) => `Your books arrive today, ${n}!`,
    intro: "Your parcel is out for delivery. Keep an eye out for the courier.",
  },
  "Delivery failed": {
    subject: (id) => `We couldn't deliver your Tales by Anju order ${id}`,
    preview: "The courier couldn't deliver your parcel.",
    title: (n) => `We missed you, ${n}`,
    intro: "The courier couldn't deliver your parcel. They usually try again; if you need to change the address or a delivery time, just reply to this email.",
  },
  "Returned to origin": {
    subject: (id) => `Your Tales by Anju order ${id} came back to us`,
    preview: "Your parcel was returned to us.",
    title: (n) => `Your parcel came back to us, ${n}`,
    intro: "The courier returned your parcel to us. We'll be in touch about sending it again or refunding you. Reply to this email if you'd like to tell us which you prefer.",
  },
  Delivered: {
    subject: (id) => `Your Tales by Anju order ${id} has been delivered`,
    preview: "Your books have arrived. Happy reading!",
    title: (n) => `Your books have arrived, ${n}!`,
    intro: "We hope you love every page. If anything isn't right, just reply to this email.",
  },
  Cancelled: {
    subject: (id) => `Your Tales by Anju order ${id} has been cancelled`,
    preview: "Your order has been cancelled.",
    title: (n) => `Your order has been cancelled, ${n}`,
    intro: "Your order below has been cancelled. If you didn't expect this, just reply to this email and we'll help.",
  },
};

function refundNote(o: Order) {
  return isCod(o)
    ? "This order was cash on delivery, so nothing was charged and no refund is needed."
    : `If you've already paid, your refund of ${inr(o.total, o.currency)} will go back to your original payment method within 5–7 business days.`;
}

export function orderEmail(kind: OrderKind, o: Order): Email {
  const first = firstName(o.address.name);
  const copy = ORDER_COPY[kind];
  const addr = addressLines(o);
  const cancelled = kind === "Cancelled";
  const subject = copy.subject(o.id);

  const html = layout({
    subject,
    preview: copy.preview,
    sections: [
      heading(`Order ${o.id}`, copy.title(first), esc(copy.intro)) + (cancelled ? "" : progress(kind)),
      ...(cancelled ? [callout(`<strong>About your payment:</strong> ${esc(refundNote(o))}`)] : []),
      ...(!cancelled && o.tracking ? [callout(`<strong>Tracking:</strong> ${esc(o.tracking.carrier)} ${esc(o.tracking.number)}${o.tracking.url ? `<div style="padding-top:10px;">${button(o.tracking.url, "Track your parcel")}</div>` : ""}`)] : []),
      panel(itemsTable(orderItems(o), orderTotals(o))),
      infoBlock([
        { label: cancelled ? "Was shipping to" : "Shipping to", html: addr.map(esc).join("<br>") },
        { label: "Delivery & payment", html: `${esc(o.shippingMethod)}<br><span style="color:${C.muted};">${esc(o.paymentMethod)}</span>` },
      ]),
      `<div style="padding-top:8px;">${cancelled ? button(url("/shop"), "Browse the shop") : button(url("/account"), "Track your order")}</div>`,
    ],
  });

  const tracking = !cancelled && o.tracking ? `Tracking: ${o.tracking.carrier} ${o.tracking.number}${o.tracking.url ? ` ${o.tracking.url}` : ""}\n` : "";
  const text = `${copy.title(first)}\n\n${copy.intro}\nOrder: ${o.id}\n${tracking}${cancelled ? `\n${refundNote(o)}\n` : ""}\n${textItems(o)}\n\n${textTotals(o)}\nDelivery: ${o.shippingMethod}\nPayment: ${o.paymentMethod}\n\n${cancelled ? "Was shipping to" : "Shipping to"}:\n${addr.join("\n")}\n\n${cancelled ? `Browse the shop: ${url("/shop")}` : `Track your order: ${url("/account")}`}\n\n${textFooter()}`;
  return { subject, html, text };
}

/* ================= Shop: new order ================= */
export function orderShopEmail(o: Order): Email {
  const subject = `New order ${o.id}: ${inr(o.total, o.currency)} from ${o.address.name}`;
  const addr = addressLines(o);
  const html = layout({
    subject,
    preview: `${o.items.reduce((n, i) => n + i.qty, 0)} book(s), ${inr(o.total, o.currency)}, ${o.paymentMethod}`,
    signoff: false,
    sections: [
      heading(`New order ${o.id}`, `${inr(o.total, o.currency)} from ${o.address.name}`, esc(`Placed ${new Date(o.createdAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" })} (IST).`)),
      panel(itemsTable(orderItems(o), orderTotals(o))),
      infoBlock([
        { label: "Customer", html: `${esc(o.address.name)}<br><a href="mailto:${esc(o.email)}" style="color:${C.goldDark};">${esc(o.email)}</a><br>${esc(o.address.phone)}` },
        { label: "Payment", html: esc(o.paymentMethod) },
        { label: "Ship to", html: addr.map(esc).join("<br>") },
        { label: "Delivery", html: esc(o.shippingMethod) },
      ]),
      ...(o.notes ? [callout(`<strong>Customer note:</strong><br>${escLines(o.notes)}`)] : []),
      `<div style="padding-top:8px;">${button(url("/admin"), "Open in admin")}</div>`,
    ],
  });
  const text = `New order ${o.id}\nCustomer: ${o.address.name} <${o.email}>, ${o.address.phone}\nPayment: ${o.paymentMethod}\n\n${textItems(o)}\n\n${textTotals(o)}\nDelivery: ${o.shippingMethod}\n\nShip to:\n${addr.join("\n")}${o.notes ? `\n\nNote: ${o.notes}` : ""}\n\nOpen in admin: ${url("/admin")}`;
  return { subject, html, text };
}

/* ================= Contact enquiries ================= */
export function enquiryCustomerEmail(en: Enquiry): Email {
  const subject = "We got your message | Tales by Anju";
  const html = layout({
    subject,
    preview: "Thanks for writing to us. We'll reply soon.",
    sections: [
      heading("Message received", `Thanks for writing, ${firstName(en.name)}!`, "We've got your message and will reply to this email address as soon as we can."),
      callout(`<div style="${LABEL}padding-bottom:6px;">Your message · ${esc(en.topic)}</div>${escLines(en.message)}`),
      paragraph("While you wait, have a look at what's new on our shelves."),
      button(url("/shop"), "Browse the shop"),
    ],
  });
  const text = `Thanks for writing, ${firstName(en.name)}!\n\nWe've got your message and will reply to this email address as soon as we can.\n\nYour message (${en.topic}):\n${en.message}\n\nBrowse the shop: ${url("/shop")}\n\n${textFooter()}`;
  return { subject, html, text };
}

export function enquiryShopEmail(en: Enquiry): Email {
  const subject = `New enquiry (${en.topic}) from ${en.name}`;
  const reply = `mailto:${en.email}?subject=${encodeURIComponent(`Re: ${en.topic}`)}`;
  const html = layout({
    subject,
    preview: en.message.slice(0, 120),
    signoff: false,
    sections: [
      heading("New enquiry", en.topic, esc(`From the Contact page, ${new Date(en.createdAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" })} (IST).`)),
      infoBlock([
        { label: "Name", html: esc(en.name) },
        { label: "Email", html: `<a href="mailto:${esc(en.email)}" style="color:${C.goldDark};">${esc(en.email)}</a>` },
      ]),
      callout(escLines(en.message)),
      `<div style="padding-top:8px;">${button(reply, `Reply to ${firstName(en.name)}`)}</div>`,
    ],
  });
  const text = `New enquiry: ${en.topic}\nFrom: ${en.name} <${en.email}>\n\n${en.message}\n\nReply to this email to answer ${firstName(en.name)} directly.`;
  return { subject, html, text };
}

/* ================= Pre-bookings ================= */
const prebookRows = (p: PreBooking): ItemRow[] => p.books.map((b) => ({ title: b.title, sub: b.author ? `by ${b.author}` : undefined, amount: `× ${b.qty}` }));
const prebookText = (p: PreBooking) => p.books.map((b) => `  • ${b.title}${b.author ? ` by ${b.author}` : ""} × ${b.qty}`).join("\n");
const titles = (p: PreBooking) => {
  const t = p.books.map((b) => b.title);
  return t.length < 2 ? t.join("") : `${t.slice(0, -1).join(", ")} and ${t[t.length - 1]}`;
};

export function prebookCustomerEmail(p: PreBooking): Email {
  const subject = `We've received your pre-booking (${p.id})`;
  const html = layout({
    subject,
    preview: `Your pre-booking for ${titles(p)} is in.`,
    sections: [
      heading(`Pre-booking ${p.id}`, `Thank you, ${firstName(p.name)}!`, `Your pre-booking for <strong>${esc(titles(p))}</strong> has been received. We'll contact you at <strong>${esc(p.email)}</strong> when it's ready.`),
      panel(itemsTable(prebookRows(p))),
      callout("<strong>No payment yet.</strong> We'll be in touch before your books arrive to confirm the price and delivery."),
      button(url("/pre-order"), "See upcoming books"),
    ],
  });
  const text = `Thank you, ${firstName(p.name)}!\n\nYour pre-booking for ${titles(p)} has been received:\n${prebookText(p)}\n\nNo payment yet. We'll contact you at ${p.email} before your books arrive to confirm the price and delivery.\n\nSee upcoming books: ${url("/pre-order")}\n\n${textFooter()}`;
  return { subject, html, text };
}

export function prebookShopEmail(p: PreBooking): Email {
  const kind = p.type === "featured" ? "Featured book" : "General request";
  const subject = `New ${p.type} pre-book ${p.id}: ${titles(p)}`;
  const html = layout({
    subject,
    preview: `${kind} from ${p.name}: ${p.quantity} cop${p.quantity === 1 ? "y" : "ies"}`,
    signoff: false,
    sections: [
      heading(`New pre-book ${p.id}`, titles(p), esc(`${kind} · ${p.quantity} cop${p.quantity === 1 ? "y" : "ies"} in total.`)),
      panel(itemsTable(prebookRows(p))),
      infoBlock([
        { label: "Sign-up type", html: esc(kind) },
        { label: "Name", html: esc(p.name) },
        { label: "Email", html: `<a href="mailto:${esc(p.email)}" style="color:${C.goldDark};">${esc(p.email)}</a>` },
        { label: "Phone", html: p.phone ? esc(p.phone) : `<span style="color:${C.muted};">Not given</span>` },
      ]),
      ...(p.notes ? [callout(`<strong>Notes:</strong><br>${escLines(p.notes)}`)] : []),
      `<div style="padding-top:8px;">${button(url("/admin"), "Open in admin")}</div>`,
    ],
  });
  const text = `New pre-book ${p.id}\nType: ${kind}\nName: ${p.name}\nEmail: ${p.email}\nPhone: ${p.phone || "-"}\nBooks:\n${prebookText(p)}\nNotes: ${p.notes ?? "-"}\n\nOpen in admin: ${url("/admin")}`;
  return { subject, html, text };
}

const PREBOOK_STATUS_COPY: Partial<Record<PreBookStatus, { subject: (p: PreBooking) => string; title: (n: string) => string; intro: (p: PreBooking) => string; text: string }>> = {
  Arrived: {
    subject: (p) => `Your pre-booked ${p.books.length > 1 ? "books have" : "book has"} arrived (${p.id})`,
    title: (n) => `Good news, ${n}!`,
    intro: (p) => `<strong>${esc(titles(p))}</strong> ${p.books.length > 1 ? "have" : "has"} arrived at our shop and ${p.books.length > 1 ? "are" : "is"} set aside for you.`,
    text: "We'll contact you shortly to confirm payment and delivery. Questions? Just reply to this email.",
  },
  "Ready to ship": {
    subject: () => "Your pre-booking is packed and ready to ship",
    title: (n) => `Almost with you, ${n}!`,
    intro: (p) => `Your pre-booked <strong>${esc(titles(p))}</strong> ${p.books.length > 1 ? "are" : "is"} packed and ready to ship.`,
    text: "We'll let you know as soon as it's on its way. Questions? Just reply to this email.",
  },
};

/** Email for a pre-book status change, or null if that status doesn't notify the customer. */
export function prebookStatusEmail(p: PreBooking, status: PreBookStatus): Email | null {
  const copy = PREBOOK_STATUS_COPY[status];
  if (!copy) return null;
  const subject = copy.subject(p);
  const html = layout({
    subject,
    preview: `${titles(p)}: ${status.toLowerCase()}`,
    sections: [
      heading(`Pre-booking ${p.id} · ${status}`, copy.title(firstName(p.name)), copy.intro(p)),
      panel(itemsTable(prebookRows(p))),
      callout(esc(copy.text)),
      button(url("/shop"), "Visit the shop"),
    ],
  });
  const plainIntro = copy.intro(p).replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
  const text = `${copy.title(firstName(p.name))}\n\n${plainIntro}\n\n${prebookText(p)}\n\n${copy.text}\n\n${textFooter()}`;
  return { subject, html, text };
}

/* ================= Accounts ================= */
export function welcomeEmail(u: { name: string; email: string }, verifyUrl?: string): Email {
  const subject = verifyUrl ? "Welcome to Tales by Anju: please confirm your email" : "Welcome to Tales by Anju";
  const perks: [string, string][] = [
    ["Track every order", "See where your books are, from packing to your doorstep."],
    ["Pre-order new releases", "Reserve upcoming and back-in-print books before they sell out."],
    ["Save your favourites", "Keep a wishlist and come back to it any time."],
  ];
  const html = layout({
    subject,
    preview: verifyUrl ? "One more step: confirm your email address." : "Your account is ready. Happy reading!",
    sections: [
      heading("Welcome", `Welcome to the shelves, ${firstName(u.name)}!`, verifyUrl ? "Your Tales by Anju account is almost ready. Please confirm that this email address is yours:" : "Your Tales by Anju account is ready. Here's what you can do with it:"),
      ...(verifyUrl ? [button(verifyUrl, "Confirm my email"), callout("The link works for 48 hours. If you didn't create this account, you can ignore this email.")] : []),
      panel(perks.map(([t, d], i) => `<div style="padding:12px 0;${i < perks.length - 1 ? `border-bottom:1px solid ${C.line};` : ""}"><div style="font:600 15px ${SANS};color:${C.ink};">${t}</div><div style="font:400 14px/1.5 ${SANS};color:${C.muted};padding-top:2px;">${d}</div></div>`).join("")),
      button(url("/shop"), "Start browsing"),
    ],
  });
  const text = `Welcome to the shelves, ${firstName(u.name)}!\n\n${verifyUrl ? `Please confirm your email address (${u.email}) by opening this link within 48 hours:\n${verifyUrl}\n\nIf you didn't create this account, ignore this email.\n\n` : `Your Tales by Anju account is ready (${u.email}).\n\n`}Here's what you can do with it:\n${perks.map(([t, d]) => `  • ${t}: ${d}`).join("\n")}\n\nStart browsing: ${url("/shop")}\n\n${textFooter()}`;
  return { subject, html, text };
}

/** "Confirm your email" on its own, for resends and email changes. */
export function verifyEmail(u: { name: string; email: string }, link: string): Email {
  const subject = "Confirm your email for Tales by Anju";
  const html = layout({
    subject,
    preview: "Confirm your email address.",
    sections: [
      heading("Confirm your email", `Hi ${firstName(u.name)}, is this your address?`, "Tap the button to confirm. The link works for 48 hours."),
      button(link, "Confirm my email"),
      callout("If you didn't ask for this, you can ignore this email."),
    ],
  });
  return { subject, html, text: `Hi ${firstName(u.name)},\n\nConfirm your email address by opening this link within 48 hours:\n${link}\n\nIf you didn't ask for this, ignore this email.\n\n${textFooter()}` };
}

export function resetEmail(u: { name: string; email: string }, link: string): Email {
  const subject = "Reset your Tales by Anju password";
  const html = layout({
    subject,
    preview: "Choose a new password.",
    sections: [
      heading("Password reset", `Hi ${firstName(u.name)}, let's get you back in`, "Use the button to choose a new password. The link works for one hour and can be used once."),
      button(link, "Choose a new password"),
      callout("If you didn't ask for this, ignore this email: your password stays as it is."),
    ],
  });
  return { subject, html, text: `Hi ${firstName(u.name)},\n\nChoose a new password by opening this link within one hour:\n${link}\n\nIf you didn't ask for this, ignore this email: your password stays as it is.\n\n${textFooter()}` };
}

/* ================= Returns ================= */
type ReturnKind = "Requested" | "Approved" | "Rejected" | "Received";
const RETURN_COPY: Record<ReturnKind, { subject: (r: ReturnRequest) => string; title: string; intro: string; next: string }> = {
  Requested: {
    subject: (r) => `We've received your return request (${r.id})`,
    title: "We've got your return request",
    intro: "Thanks for letting us know. We'll review your request and reply within 2 business days.",
    next: "Please keep the books and their packaging until we reply with the next steps.",
  },
  Approved: {
    subject: (r) => `Your return ${r.id} has been approved`,
    title: "Your return is approved",
    intro: "We've approved your return request.",
    next: "We'll email you how to send the books back. Your refund is issued to your original payment method once they reach us, usually within 5–7 business days.",
  },
  Received: {
    subject: (r) => `We've received your returned books (${r.id})`,
    title: "Your books are back with us",
    intro: "Your returned books have arrived and we've checked them.",
    next: "Your refund goes to your original payment method shortly; we'll email you as soon as it's sent.",
  },
  Rejected: {
    subject: (r) => `Update on your return request ${r.id}`,
    title: "About your return request",
    intro: "We're sorry, but we can't accept this return. This is usually because the request is outside our returns window or the books aren't eligible under our returns policy.",
    next: "If you think we've got this wrong, just reply to this email and we'll take another look.",
  },
};

export function returnEmail(kind: ReturnKind, r: ReturnRequest, name?: string): Email {
  const copy = RETURN_COPY[kind];
  const subject = copy.subject(r);
  const hi = name ? `${copy.title}, ${firstName(name)}` : copy.title;
  const html = layout({
    subject,
    preview: copy.intro,
    sections: [
      heading(`Return ${r.id} · Order ${r.orderId}`, hi, esc(copy.intro)),
      callout(`<div style="${LABEL}padding-bottom:6px;">Your reason</div>${escLines(r.reason)}`),
      paragraph(esc(copy.next)),
      button(kind === "Rejected" ? url("/policies/returns") : url("/account"), kind === "Rejected" ? "Read our returns policy" : "View your orders"),
    ],
  });
  const text = `${hi}\n\n${copy.intro}\nReturn: ${r.id} (order ${r.orderId})\n\nYour reason:\n${r.reason}\n\n${copy.next}\n\n${kind === "Rejected" ? `Returns policy: ${url("/policies/returns")}` : `View your orders: ${url("/account")}`}\n\n${textFooter()}`;
  return { subject, html, text };
}

export function returnShopEmail(r: ReturnRequest): Email {
  const subject = `Return requested for order ${r.orderId} (${r.id})`;
  const html = layout({
    subject,
    preview: r.reason.slice(0, 120),
    signoff: false,
    sections: [
      heading(`Return ${r.id}`, `Return requested for ${r.orderId}`),
      infoBlock([
        { label: "Customer", html: `<a href="mailto:${esc(r.email)}" style="color:${C.goldDark};">${esc(r.email)}</a>` },
        { label: "Order", html: esc(r.orderId) },
      ]),
      callout(`<strong>Reason:</strong><br>${escLines(r.reason)}`),
      `<div style="padding-top:8px;">${button(url("/admin"), "Review in admin")}</div>`,
    ],
  });
  const text = `Return ${r.id} requested for order ${r.orderId}\nCustomer: ${r.email}\n\nReason:\n${r.reason}\n\nReview in admin: ${url("/admin")}`;
  return { subject, html, text };
}

/* ================= Payments (Stripe) ================= */
/** To the customer when a refund goes through (amount in minor units). */
export function refundEmail(o: Order, amountMinor: number, full: boolean): Email {
  const amount = inr(amountMinor / 100, o.currency);
  const subject = `Refund of ${amount} for your Tales by Anju order ${o.id}`;
  const intro = `We've refunded ${amount}${full ? " (the full amount)" : ""} to your original payment method. Depending on your bank it can take 5–10 business days to show on your statement.`;
  const html = layout({
    subject,
    preview: `Refund of ${amount} on its way.`,
    sections: [heading(`Order ${o.id}`, `Your refund is on its way, ${firstName(o.address.name)}`, esc(intro)), `<div style="padding-top:8px;">${button(url("/account"), "View my orders")}</div>`],
  });
  return { subject, html, text: `Your refund is on its way, ${firstName(o.address.name)}.\n\nOrder: ${o.id}\n${intro}\n\nYour orders: ${url("/account")}\n\n${textFooter()}` };
}

/** To the shop when a payment needs a person to look at it (mismatch, late payment, chargeback). */
export function paymentIssueShopEmail(orderId: string, note: string): Email {
  const subject = `Payment issue on order ${orderId}`;
  const html = layout({
    subject, preview: note.slice(0, 90), signoff: false,
    sections: [heading("Action needed", `Payment issue on order ${orderId}`), callout(esc(note)), `<div style="padding-top:8px;">${button(url("/admin"), "Open in admin")}</div>`],
  });
  return { subject, html, text: `Payment issue on order ${orderId}\n\n${note}\n\nOpen in admin: ${url("/admin")}` };
}

/** To the shop when a customer cancels their own order. */
export function customerCancelShopEmail(o: Order, refunded: boolean): Email {
  const subject = `Order ${o.id} cancelled by the customer`;
  const note = refunded ? `The customer cancelled order ${o.id} before it was packed. A full refund of ${inr(o.total, o.currency)} was sent to Stripe and the stock was put back.` : `The customer cancelled unpaid order ${o.id}. The stock was put back.`;
  const html = layout({ subject, preview: note.slice(0, 90), signoff: false, sections: [heading("Order cancelled", subject), callout(esc(note)), `<div style="padding-top:8px;">${button(url("/admin"), "Open in admin")}</div>`] });
  return { subject, html, text: `${subject}\n\n${note}\n\nOpen in admin: ${url("/admin")}` };
}

/* ================= Review requests ================= */
/** "How did you like your books?" — sent once, a few days after delivery. */
export function reviewRequestEmail(o: Order, books: { title: string; url: string }[]): Email {
  const subject = `How did you like your books, ${firstName(o.address.name)}?`;
  const intro = "We hope your books arrived safely and that you're enjoying them. A short review helps other readers choose, and helps a small bookshop like ours a lot.";
  const html = layout({
    subject,
    preview: "A short review helps other readers choose.",
    sections: [
      heading(`Order ${o.id}`, subject, esc(intro)),
      ...books.map((b) => `<div style="padding:6px 0;">${button(b.url, `Review “${b.title}”`)}</div>`),
      paragraph(esc("Only customers who bought a book can review it, so your review appears with a “Verified purchase” label.")),
    ],
  });
  return { subject, html, text: `${subject}\n\n${intro}\n\n${books.map((b) => `Review “${b.title}”: ${b.url}`).join("\n")}\n\n${textFooter()}` };
}

/* ================= Abandoned cart ================= */
export function cartReminderEmail(name: string, items: { title: string; qty: number }[], cartUrl: string, unsubscribeUrl: string): Email {
  const subject = "You left some books in your cart";
  const intro = "Your cart is saved and the books are waiting for you. If you have any questions about them, just reply to this email.";
  const list = items.map((i) => `${i.title}${i.qty > 1 ? ` × ${i.qty}` : ""}`);
  const html = layout({
    subject,
    preview: list.slice(0, 2).join(", "),
    sections: [
      heading("Your cart", `Still thinking it over, ${firstName(name)}?`, esc(intro)),
      paragraph(list.map(esc).join("<br>")),
      `<div style="padding-top:8px;">${button(cartUrl, "Go to my cart")}</div>`,
      paragraph(`<span style="font-size:12px;color:${C.muted};">You're getting this because you signed up for news from Tales by Anju. <a href="${esc(unsubscribeUrl)}" style="color:${C.muted};">Unsubscribe</a>.</span>`),
    ],
  });
  return { subject, html, text: `Still thinking it over, ${firstName(name)}?\n\n${intro}\n\n${list.join("\n")}\n\nGo to my cart: ${cartUrl}\n\nUnsubscribe: ${unsubscribeUrl}\n\n${textFooter()}` };
}

/* ================= Low stock (shop) ================= */
export function lowStockEmail(books: { title: string; stock: number; isbn: string }[], limit: number): Email {
  const subject = `${books.length} book${books.length === 1 ? "" : "s"} running low on stock`;
  const rows = books.map((b) => `${b.title}: ${b.stock === 0 ? "sold out" : `${b.stock} left`}${b.isbn && b.isbn !== "Not listed" ? ` (ISBN ${b.isbn})` : ""}`);
  const html = layout({
    subject, preview: rows.slice(0, 2).join(", "), signoff: false,
    sections: [heading("Daily stock check", subject, esc(`Books with ${limit} or fewer copies left.`)), paragraph(rows.map(esc).join("<br>")), `<div style="padding-top:8px;">${button(url("/admin"), "Open products")}</div>`],
  });
  return { subject, html, text: `${subject}\n\n${rows.join("\n")}\n\nOpen products: ${url("/admin")}` };
}
