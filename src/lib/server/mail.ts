import nodemailer, { type Transporter } from "nodemailer";
import { site } from "../site";

/**
 * Sends email through SMTP (Brevo: smtp-relay.brevo.com:587).
 * Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS and MAIL_FROM to send for real.
 * Until they are all set, emails are only logged to the server console.
 * Sending never throws: a failed email must not fail the order or form that triggered it.
 */
/** `unsubscribeUrl`: marketing mail only; adds List-Unsubscribe headers (one-click, RFC 8058). */
type Mail = { to: string; subject: string; text: string; html?: string; replyTo?: string; unsubscribeUrl?: string };

const g = globalThis as unknown as { __tbaMail?: Transporter };

function transport(): Transporter | null {
  const { SMTP_HOST, SMTP_USER, SMTP_PASS, MAIL_FROM } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS || !MAIL_FROM) return null;
  if (!g.__tbaMail) {
    const port = Number(process.env.SMTP_PORT) || 587;
    g.__tbaMail = nodemailer.createTransport({
      host: SMTP_HOST,
      port,
      secure: port === 465, // 587 upgrades to TLS with STARTTLS
      auth: { user: SMTP_USER, pass: SMTP_PASS },
    });
  }
  return g.__tbaMail;
}

/** Where the shop's own notifications (new pre-book, enquiry, order) go. */
export const shopInbox = () => process.env.SHOP_EMAIL || site.email;

export async function sendMail(m: Mail): Promise<boolean> {
  const t = transport();
  if (!t) {
    console.log(`\n📧 [email not sent: SMTP not configured]\nTo: ${m.to}\nSubject: ${m.subject}\n\n${m.text}\n`);
    return false;
  }
  try {
    await t.sendMail({
      from: process.env.MAIL_FROM, to: m.to, subject: m.subject, text: m.text, html: m.html, replyTo: m.replyTo ?? process.env.REPLY_TO ?? shopInbox(),
      ...(m.unsubscribeUrl ? { headers: { "List-Unsubscribe": `<${m.unsubscribeUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } } : {}),
    });
    return true;
  } catch (e) {
    console.error(`[mail] could not send "${m.subject}" to ${m.to}:`, (e as Error).message);
    return false;
  }
}

/** Sends in the background so the visitor isn't kept waiting on the mail server. */
export function sendMailLater(...mails: Mail[]) {
  for (const m of mails) void sendMail(m);
}
