"use client";
import Captcha, { captchaOn } from "./Captcha";

import { useState } from "react";
import { useShop, useUI, useData } from "@/lib/store";

type F = { name: string; email: string; topic: string; message: string };

export default function ContactForm() {
  const [f, setF] = useState<F>({ name: "", email: "", topic: "Order question", message: "" });
  const [errors, setErrors] = useState<Partial<F>>({});
  const [sent, setSent] = useState(false);
  const toast = useUI((s) => s.toast);
  const addEnquiry = useData((s) => s.addEnquiry);
  const [captcha, setCaptcha] = useState("");
  const [tries, setTries] = useState(0);
  const set = (k: keyof F) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const er: Partial<F> = {};
    if (f.name.trim().length < 2) er.name = "Please enter your name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) er.email = "Please enter a valid email.";
    if (f.message.trim().length < 10) er.message = "Please write a few more words.";
    setErrors(er);
    if (Object.keys(er).length) return;
    if (captchaOn && !captcha) return toast("Please wait for the security check to finish.", { tone: "error" });
    const sentOk = await addEnquiry({ name: f.name.trim(), email: f.email.trim(), topic: f.topic, message: f.message.trim(), captcha });
    setTries((n) => n + 1);
    if (!sentOk) return;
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
      <fieldset className="sm:col-span-2">
        <legend className="label">Topic</legend>
        <div className="flex flex-wrap gap-1.5 sm:gap-2">
          {["Order question", "Book request", "Bulk order", "Author / publisher", "Something else"].map((t) => (
            <label key={t} className="cursor-pointer">
              <input type="radio" name="topic" value={t} checked={f.topic === t} onChange={set("topic")} className="peer sr-only" />
              <span className="inline-block rounded-full border border-ink/15 bg-white px-3 py-1.5 text-xs font-medium sm:px-4 sm:py-2 sm:text-sm text-ink/80 transition hover:border-gold peer-checked:border-gold peer-checked:bg-gold peer-checked:font-semibold peer-checked:text-ink peer-focus-visible:ring-2 peer-focus-visible:ring-gold/50 peer-focus-visible:ring-offset-2">
                {t}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="sm:col-span-2"><label htmlFor="ct-message" className="label">Message</label><textarea id="ct-message" rows={6} value={f.message} onChange={set("message")} aria-invalid={!!errors.message} aria-describedby={errors.message ? "ct-message-err" : undefined} className="input" />{err("message")}</div>
      <div className="sm:col-span-2"><Captcha action="contact" onToken={setCaptcha} resetKey={tries} /></div>
      <button className="btn-gold self-start py-3 sm:col-span-2 sm:justify-self-start sm:px-10">Send message</button>
    </form>
  );
}
