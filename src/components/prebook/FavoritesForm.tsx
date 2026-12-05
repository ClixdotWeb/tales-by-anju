"use client";

import { useRef, useState } from "react";
import { addPreBooking } from "@/lib/actions";
import { EMAIL_RE, isPhone, joinTitles } from "@/lib/prebook";
import { QtyStepper } from "../ui";
import { Plus, Trash } from "../Icons";
import { Confirmation, FieldError } from "./shared";

type Row = { key: number; title: string; author: string; qty: number };
type F = { name: string; email: string; phone: string; notes: string };
type Errors = Partial<Record<keyof F, string>> & { rows?: Record<number, string> };
const MAX_ROWS = 10;

/** Option 2: general pre-book request for any book(s) not featured above. */
export default function FavoritesForm() {
  const nextKey = useRef(1);
  const blank = (): Row => ({ key: nextKey.current++, title: "", author: "", qty: 1 });
  const [f, setF] = useState<F>({ name: "", email: "", phone: "", notes: "" });
  const [rows, setRows] = useState<Row[]>(() => [{ key: 0, title: "", author: "", qty: 1 }]);
  const [errors, setErrors] = useState<Errors>({});
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState("");
  const [done, setDone] = useState<{ titles: string; email: string } | null>(null);

  const set = (k: keyof F) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setF((v) => ({ ...v, [k]: e.target.value }));
    if (errors[k]) setErrors((er) => ({ ...er, [k]: undefined }));
  };
  const setRow = (key: number, patch: Partial<Row>) => {
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
    if (patch.title !== undefined && errors.rows?.[key]) setErrors((er) => { const r = { ...er.rows }; delete r[key]; return { ...er, rows: r }; });
  };
  const addRow = () => {
    const r = blank();
    setRows((rs) => [...rs, r]);
    setTimeout(() => document.getElementById(`fv-title-${r.key}`)?.focus(), 30);
  };
  const removeRow = (key: number) => {
    const i = rows.findIndex((r) => r.key === key);
    setRows((rs) => rs.filter((r) => r.key !== key));
    const prev = rows[i - 1] ?? rows[i + 1];
    setTimeout(() => document.getElementById(prev ? `fv-title-${prev.key}` : "fv-add")?.focus(), 30);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;
    const er: Errors = {};
    if (f.name.trim().length < 2) er.name = "Please enter your full name.";
    if (!f.email.trim()) er.email = "Please enter your email.";
    else if (!EMAIL_RE.test(f.email.trim())) er.email = "Please enter a valid email, like name@example.com.";
    if (f.phone.trim() && !isPhone(f.phone.trim())) er.phone = "Please enter a valid phone number.";
    const rowErr: Record<number, string> = {};
    rows.forEach((r, i) => {
      // An empty extra row is simply ignored; the first row is always required.
      if (!r.title.trim() && (i === 0 || r.author.trim())) rowErr[r.key] = "Please enter the book title.";
    });
    if (Object.keys(rowErr).length) er.rows = rowErr;
    setErrors(er);
    const first = er.name ? "fv-name" : er.email ? "fv-email" : er.phone ? "fv-phone" : er.rows ? `fv-title-${Object.keys(er.rows)[0]}` : null;
    if (first) return document.getElementById(first)?.focus();

    const books = rows.filter((r) => r.title.trim()).map((r) => ({ title: r.title.trim(), author: r.author.trim() || undefined, qty: r.qty }));
    const payload = { type: "general" as const, name: f.name.trim(), email: f.email.trim(), phone: f.phone.trim() || undefined, books, notes: f.notes.trim() || undefined };
    setSending(true); setFailed("");
    try {
      const r = await addPreBooking(payload);
      if (!r.ok) return setFailed(r.error);
      setDone({ titles: joinTitles(books), email: payload.email });
    } catch {
      setFailed("Something went wrong. Please check your connection and try again.");
    } finally {
      setSending(false);
    }
  };

  const reset = () => {
    setF({ name: "", email: "", phone: "", notes: "" });
    setRows([blank()]); setErrors({}); setDone(null);
  };

  if (done)
    return (
      <div className="card p-8 sm:p-10">
        <Confirmation titles={done.titles} email={done.email} onDone={reset} doneLabel="Pre-book more books" />
      </div>
    );

  return (
    <form onSubmit={submit} noValidate className="card space-y-6 p-5 sm:p-8" aria-labelledby="fav-form-h">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="fv-name" className="label">Full name <span aria-hidden className="text-[#7A2E2E]">*</span></label>
          <input id="fv-name" value={f.name} onChange={set("name")} autoComplete="name" required aria-invalid={!!errors.name} aria-describedby={errors.name ? "fv-name-err" : undefined} className="input" />
          <FieldError id="fv-name-err" msg={errors.name} />
        </div>
        <div>
          <label htmlFor="fv-email" className="label">Email ID <span aria-hidden className="text-[#7A2E2E]">*</span></label>
          <input id="fv-email" type="email" value={f.email} onChange={set("email")} autoComplete="email" required aria-invalid={!!errors.email} aria-describedby={errors.email ? "fv-email-err" : undefined} className="input" />
          <FieldError id="fv-email-err" msg={errors.email} />
        </div>
        <div>
          <label htmlFor="fv-phone" className="label">Phone number <span className="font-normal normal-case tracking-normal">(optional)</span></label>
          <input id="fv-phone" type="tel" value={f.phone} onChange={set("phone")} autoComplete="tel" inputMode="tel" aria-invalid={!!errors.phone} aria-describedby={errors.phone ? "fv-phone-err" : undefined} className="input" />
          <FieldError id="fv-phone-err" msg={errors.phone} />
        </div>
      </div>

      <fieldset>
        <legend className="label">Book name(s) <span aria-hidden className="text-[#7A2E2E]">*</span></legend>
        <ol className="space-y-3">
          {rows.map((r, i) => (
            <li key={r.key} className="rounded-2xl bg-page p-3 sm:p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-ink/70">Book {i + 1}</span>
                {rows.length > 1 && (
                  <button type="button" onClick={() => removeRow(r.key)} className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium text-[#7A2E2E] hover:bg-white" aria-label={`Remove book ${i + 1}`}>
                    <Trash size={13} /> Remove
                  </button>
                )}
              </div>
              <div className="grid gap-3 sm:grid-cols-[1.4fr_1fr_auto] sm:items-start">
                <div>
                  <label htmlFor={`fv-title-${r.key}`} className="sr-only">Book {i + 1} title</label>
                  <input
                    id={`fv-title-${r.key}`}
                    value={r.title}
                    onChange={(e) => setRow(r.key, { title: e.target.value })}
                    placeholder="Book title"
                    aria-invalid={!!errors.rows?.[r.key]}
                    aria-describedby={errors.rows?.[r.key] ? `fv-title-${r.key}-err` : undefined}
                    className="input bg-white"
                  />
                  <FieldError id={`fv-title-${r.key}-err`} msg={errors.rows?.[r.key]} />
                </div>
                <div>
                  <label htmlFor={`fv-author-${r.key}`} className="sr-only">Book {i + 1} author (optional)</label>
                  <input id={`fv-author-${r.key}`} value={r.author} onChange={(e) => setRow(r.key, { author: e.target.value })} placeholder="Author (optional)" className="input bg-white" />
                </div>
                <div className="flex h-12 items-center justify-between gap-3 sm:justify-start">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted sm:sr-only">Quantity</span>
                  <QtyStepper value={r.qty} onChange={(n) => setRow(r.key, { qty: n })} label={`Book ${i + 1} quantity`} />
                </div>
              </div>
            </li>
          ))}
        </ol>
        {rows.length < MAX_ROWS && (
          <button id="fv-add" type="button" onClick={addRow} className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-dashed border-gold px-4 py-2 text-sm font-semibold text-gold-dark hover:bg-gold/10">
            <Plus size={15} /> Add another book
          </button>
        )}
      </fieldset>

      <div>
        <label htmlFor="fv-notes" className="label">Additional notes <span className="font-normal normal-case tracking-normal">(optional)</span></label>
        <textarea id="fv-notes" rows={4} value={f.notes} onChange={set("notes")} placeholder="Edition, language, gift wrap, anything else we should know" className="input" />
      </div>

      {failed && <p role="alert" className="rounded-xl bg-[#7A2E2E]/10 p-3 text-sm text-[#7A2E2E]">{failed}</p>}
      <button type="submit" disabled={sending} aria-busy={sending} className="btn-gold w-full py-3 disabled:cursor-wait disabled:opacity-60 disabled:hover:translate-y-0 sm:w-auto sm:px-10">
        {sending ? "Sending…" : "Submit Pre-book Request"}
      </button>
    </form>
  );
}
