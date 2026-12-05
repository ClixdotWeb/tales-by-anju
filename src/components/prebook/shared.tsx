"use client";

import { useEffect, useRef } from "react";

export function FieldError({ id, msg }: { id: string; msg?: string }) {
  if (!msg) return null;
  return <p id={id} className="mt-1 text-xs text-[#7A2E2E]">{msg}</p>;
}

/** Success message shared by both pre-book flows. Takes focus so screen readers announce it. */
export function Confirmation({ titles, email, onDone, doneLabel }: { titles: string; email: string; onDone: () => void; doneLabel: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.focus(); }, []);
  return (
    <div ref={ref} tabIndex={-1} role="status" className="text-center focus:outline-none">
      <span aria-hidden className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-gold/20 text-2xl text-gold-dark">✓</span>
      <p className="mt-4 text-2xl font-bold">Thank you!</p>
      <p className="mt-2 text-ink/80">
        Your pre-booking for <strong>{titles}</strong> has been received. We&apos;ll contact you at <strong>{email}</strong>.
      </p>
      <button type="button" onClick={onDone} className="btn-outline mt-6">{doneLabel}</button>
    </div>
  );
}
