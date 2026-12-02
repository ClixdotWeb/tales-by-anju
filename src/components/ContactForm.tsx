"use client";

import { useState } from "react";
import { useUI } from "@/lib/store";

type F = { name: string; email: string; topic: string; message: string };

export default function ContactForm() {
  const [f, setF] = useState<F>({ name: "", email: "", topic: "Order question", message: "" });
  const [errors, setErrors] = useState<Partial<F>>({});
  const [sent, setSent] = useState(false);
  const toast = useUI((s) => s.toast);
  const set = (k: keyof F) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const er: Partial<F> = {};
    if (f.name.trim().length < 2) er.name = "Please enter your name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) er.email = "Please enter a valid email.";
    if (f.message.trim().length < 10) er.message = "Please write a few more words.";
    setErrors(er);
    if (Object.keys(er).length) return;
    setSent(true);
    toast("Message sent! We'll reply within one working day.");
  };

  if (sent)
    return (
      <div className="card grid place-items-center p-10 text-center">
        <div>
          <p className="font-serif text-3xl font-bold">Thank you, {f.name.split(" ")[0]}!</p>
          <p className="mt-2 text-muted">Your message is on its way. We&apos;ll reply to {f.email} soon.</p>
          <button onClick={() => { setSent(false); setF({ name: "", email: "", topic: "Order question", message: "" }); }} className="btn-outline mt-6">Send another</button>
        </div>
      </div>
    );

  const err = (k: keyof F) => errors[k] && <p id={`ct-${k}-err`} className="mt-1 text-xs text-[#7A2E2E]">{errors[k]}</p>;
  return (
    <form onSubmit={submit} noValidate className="card grid content-start gap-4 self-start p-6 sm:grid-cols-2 md:p-8">
      <h2 className="text-2xl font-bold sm:col-span-2">Send us a message</h2>
      <div><label htmlFor="ct-name" className="label">Name</label><input id="ct-name" value={f.name} onChange={set("name")} aria-invalid={!!errors.name} aria-describedby={errors.name ? "ct-name-err" : undefined} className="input" autoComplete="name" />{err("name")}</div>
      <div><label htmlFor="ct-email" className="label">Email</label><input id="ct-email" type="email" value={f.email} onChange={set("email")} aria-invalid={!!errors.email} aria-describedby={errors.email ? "ct-email-err" : undefined} className="input" autoComplete="email" />{err("email")}</div>
      <div className="sm:col-span-2">
        <label htmlFor="ct-topic" className="label">Topic</label>
        <select id="ct-topic" value={f.topic} onChange={set("topic")} className="input">
          {["Order question", "Book request", "Bulk / book club order", "Author or publisher enquiry", "Something else"].map((t) => <option key={t}>{t}</option>)}
        </select>
      </div>
      <div className="sm:col-span-2"><label htmlFor="ct-message" className="label">Message</label><textarea id="ct-message" rows={6} value={f.message} onChange={set("message")} aria-invalid={!!errors.message} aria-describedby={errors.message ? "ct-message-err" : undefined} className="input" />{err("message")}</div>
      <button className="btn-gold self-start py-3 sm:col-span-2 sm:justify-self-start sm:px-10">Send message</button>
    </form>
  );
}
