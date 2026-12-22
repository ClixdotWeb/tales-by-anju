"use client";

import Image from "next/image";
import { useCallback, useState } from "react";
import clsx from "clsx";
import Overlay from "../Overlay";
import { QtyStepper } from "../ui";
import { usePrice } from "@/lib/hooks";
import { shopCurrency } from "@/lib/currency";
import { fromInr } from "@/lib/priceConvert";
import { addPreBooking } from "@/lib/actions";
import { EMAIL_RE, FEATURED_PREBOOKS, isPhone, type FeaturedPreBook } from "@/lib/prebook";
import { Confirmation, FieldError } from "./shared";

const fmtDate = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

/** Cover, or a styled placeholder when the book has no image yet. */
function Cover({ book }: { book: FeaturedPreBook }) {
  return (
    <div className="relative mx-auto aspect-[2/3] w-36 overflow-hidden rounded-r-md rounded-l-sm shadow-[6px_10px_22px_-8px_rgba(43,27,20,.45)] sm:w-40">
      {book.cover ? (
        <Image src={book.cover} alt={`Cover of ${book.title}`} fill sizes="160px" className="object-cover" />
      ) : (
        <div className="grid h-full place-items-center bg-gradient-to-br from-ink to-[#4A3428] p-4 text-center" role="img" aria-label={`${book.title} (cover coming soon)`}>
          <div>
            <p className="font-display text-lg font-bold leading-tight text-cream">{book.title}</p>
            <p className="mt-2 text-[11px] uppercase tracking-wider text-gold-light">{book.author}</p>
          </div>
        </div>
      )}
      <span aria-hidden className="absolute inset-y-0 left-0 w-2 bg-gradient-to-r from-black/25 to-transparent" />
    </div>
  );
}

type F = { name: string; email: string; phone: string };

function PreBookModal({ book, onClose }: { book: FeaturedPreBook | null; onClose: () => void }) {
  const [f, setF] = useState<F>({ name: "", email: "", phone: "" });
  const [qty, setQty] = useState(1);
  const [errors, setErrors] = useState<Partial<F>>({});
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState("");
  const [done, setDone] = useState<{ title: string; email: string } | null>(null);
  const [shown, setShown] = useState<string | null>(null);

  // Reset the form each time a different book opens the modal.
  if (book && book.id !== shown) {
    setShown(book.id);
    setF({ name: "", email: "", phone: "" }); setQty(1); setErrors({}); setFailed(""); setDone(null);
  }

  const set = (k: keyof F) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setF((v) => ({ ...v, [k]: e.target.value }));
    if (errors[k]) setErrors((er) => ({ ...er, [k]: undefined }));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!book || sending) return;
    const er: Partial<F> = {};
    if (f.name.trim().length < 2) er.name = "Please enter your name.";
    if (!f.email.trim()) er.email = "Please enter your email.";
    else if (!EMAIL_RE.test(f.email.trim())) er.email = "Please enter a valid email, like name@example.com.";
    if (f.phone.trim() && !isPhone(f.phone.trim())) er.phone = "Please enter a valid phone number.";
    setErrors(er);
    if (Object.keys(er).length) {
      document.getElementById(`pb-${Object.keys(er)[0]}`)?.focus();
      return;
    }
    setSending(true); setFailed("");
    const payload = {
      type: "featured" as const,
      name: f.name.trim(),
      email: f.email.trim(),
      phone: f.phone.trim() || undefined,
      books: [{ title: book.title, author: book.author, qty }],
    };
    try {
      const r = await addPreBooking(payload);
      if (!r.ok) return setFailed(r.error);
      setDone({ title: book.title, email: payload.email });
    } catch {
      setFailed("Something went wrong. Please check your connection and try again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <Overlay open={!!book} onClose={onClose} label={book ? `Pre-book ${book.title}` : "Pre-book"} className="!max-w-md">
      {book && (
        <div className="p-6 sm:p-7">
          {done ? (
            <Confirmation titles={done.title} email={done.email} onDone={onClose} doneLabel="Close" />
          ) : (
            <form onSubmit={submit} noValidate>
              <h2 className="pr-10 text-2xl font-bold">Pre-book this book</h2>
              <div className="mt-4 flex items-center gap-3 rounded-2xl bg-page p-3">
                <div className="w-12 shrink-0">
                  {book.cover ? (
                    <Image src={book.cover} alt="" width={96} height={144} className="aspect-[2/3] w-12 rounded-sm object-cover shadow-soft" />
                  ) : (
                    <span className="grid aspect-[2/3] w-12 place-items-center rounded-sm bg-ink text-[9px] font-bold text-cream">Soon</span>
                  )}
                </div>
                <div className="min-w-0">
                  <label htmlFor="pb-book" className="text-[11px] font-semibold uppercase tracking-wider text-muted">Book</label>
                  <input id="pb-book" value={book.title} readOnly aria-readonly="true" tabIndex={-1} className="block w-full truncate bg-transparent font-semibold text-ink focus:outline-none" />
                  <p className="truncate text-xs text-muted">by {book.author}</p>
                </div>
              </div>

              <div className="mt-5 space-y-4">
                <div>
                  <label htmlFor="pb-name" className="label">Name <span aria-hidden className="text-[#7A2E2E]">*</span></label>
                  <input id="pb-name" data-autofocus value={f.name} onChange={set("name")} autoComplete="name" required aria-invalid={!!errors.name} aria-describedby={errors.name ? "pb-name-err" : undefined} className="input" />
                  <FieldError id="pb-name-err" msg={errors.name} />
                </div>
                <div>
                  <label htmlFor="pb-email" className="label">Email ID <span aria-hidden className="text-[#7A2E2E]">*</span></label>
                  <input id="pb-email" type="email" value={f.email} onChange={set("email")} autoComplete="email" required aria-invalid={!!errors.email} aria-describedby={errors.email ? "pb-email-err" : undefined} className="input" />
                  <FieldError id="pb-email-err" msg={errors.email} />
                </div>
                <div className="grid grid-cols-[1fr_auto] items-start gap-3">
                  <div>
                    <label htmlFor="pb-phone" className="label">Phone <span className="font-normal normal-case tracking-normal">(optional)</span></label>
                    <input id="pb-phone" type="tel" value={f.phone} onChange={set("phone")} autoComplete="tel" inputMode="tel" aria-invalid={!!errors.phone} aria-describedby={errors.phone ? "pb-phone-err" : undefined} className="input" />
                    <FieldError id="pb-phone-err" msg={errors.phone} />
                  </div>
                  <div>
                    <span className="label" id="pb-qty-l">Quantity</span>
                    <div className="flex h-12 items-center"><QtyStepper value={qty} onChange={setQty} label="Quantity" /></div>
                  </div>
                </div>
              </div>

              {failed && <p role="alert" className="mt-4 rounded-xl bg-[#7A2E2E]/10 p-3 text-sm text-[#7A2E2E]">{failed}</p>}
              <button type="submit" disabled={sending} aria-busy={sending} className="btn-gold mt-6 w-full py-3 disabled:cursor-wait disabled:opacity-60 disabled:hover:translate-y-0">
                {sending ? "Sending…" : "Confirm Pre-book"}
              </button>
              <p className="mt-3 text-center text-xs text-muted">No payment now. We&apos;ll contact you before the book arrives.</p>
            </form>
          )}
        </div>
      )}
    </Overlay>
  );
}

/** Option 1: featured upcoming books, each with its own direct pre-book button. */
export default function FeaturedPreBooks({ books = FEATURED_PREBOOKS }: { books?: FeaturedPreBook[] }) {
  const price = usePrice();
  // Prices in this list are written in rupees; shown in the shop currency (hidden when there's no conversion rate).
  const shown = (inr: number) => fromInr(inr, shopCurrency());
  const [open, setOpen] = useState<FeaturedPreBook | null>(null);
  const close = useCallback(() => setOpen(null), []);

  return (
    <>
      <ul className={clsx("grid gap-5 sm:grid-cols-2 md:gap-6", books.length >= 3 && "lg:grid-cols-3")}>
        {books.map((b) => (
          <li key={b.id} className="card flex flex-col p-5 sm:p-6">
            <div className="rounded-2xl bg-page px-4 py-6"><Cover book={b} /></div>
            <h3 className="mt-5 text-xl font-bold leading-snug">{b.title}</h3>
            <p className="text-sm text-muted">by {b.author}</p>
            {b.description && <p className="mt-2 text-sm text-ink/80">{b.description}</p>}
            {((b.price != null && shown(b.price) != null) || b.releaseDate) && (
              <dl className="mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm">
                {b.price != null && shown(b.price) != null && (<><dt className="sr-only">Price</dt><dd className="text-lg font-bold">{price(shown(b.price)!)}</dd></>)}
                {b.releaseDate && (<><dt className="sr-only">Expected release</dt><dd className="text-muted">Expected {fmtDate(b.releaseDate)}</dd></>)}
              </dl>
            )}
            {/* mt-auto keeps the buttons level when descriptions differ in length */}
            <div className="mt-auto pt-5">
              <button onClick={() => setOpen(b)} className="btn-gold w-full py-3" aria-haspopup="dialog" aria-label={`Pre-book This Book: ${b.title}`}>
                Pre-book This Book
              </button>
            </div>
          </li>
        ))}
      </ul>
      <PreBookModal book={open} onClose={close} />
    </>
  );
}
