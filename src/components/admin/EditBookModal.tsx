"use client";
import { currencySymbol } from "@/lib/currency";

import Image from "next/image";
import { useEffect, useState } from "react";
import type { Book, StockStatus } from "@/lib/types";
import { useCategories, useShop, useUI, useData } from "@/lib/store";
import Overlay from "../Overlay";
import Select from "../Select";

const slugify = (s: string) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

type Form = {
  title: string; titleEn: string; author: string; category: string; language: string; format: string;
  price: string; compareAt: string; stock: string; status: StockStatus; pages: string; publisher: string;
  weight: string; dimL: string; dimW: string; dimH: string;
  isbn: string; description: string; descriptionMl: string;
};

const toForm = (b: Book): Form => ({
  title: b.title, titleEn: b.titleEn ?? "", author: b.author, category: b.category, language: b.language, format: b.format,
  price: String(b.price), compareAt: b.compareAt ? String(b.compareAt) : "", stock: String(b.stock), status: b.status,
  pages: String(b.pages), publisher: b.publisher,
  weight: b.weightGrams ? String(b.weightGrams) : "", dimL: b.dimensions ? String(b.dimensions.l) : "", dimW: b.dimensions ? String(b.dimensions.w) : "", dimH: b.dimensions ? String(b.dimensions.h) : "", isbn: b.isbn, description: b.description, descriptionMl: b.descriptionMl ?? "",
});

/** Full edit form for one book. Saves through the store's patchBook, so changes show across the shop. */
export default function EditBookModal({ book, onClose }: { book: Book | null; onClose: () => void }) {
  const patch = useData((s) => s.patchBook);
  const toast = useUI((s) => s.toast);
  const categories = useCategories();
  const [f, setF] = useState<Form | null>(null);
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({});

  useEffect(() => { setF(book ? toForm(book) : null); setErrors({}); }, [book]);

  if (!book || !f) return <Overlay open={false} onClose={onClose} label="Edit book"><span /></Overlay>;

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setF({ ...f, [k]: e.target.value });
    if (errors[k]) setErrors((er) => ({ ...er, [k]: undefined }));
  };
  const n = (v: string) => Math.max(0, Math.round(Number(v)));
  /** Money keeps pence/cents. */
  const m = (v: string) => Math.max(0, Math.round(Number(v) * 100) / 100);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const er: typeof errors = {};
    if (!f.title.trim()) er.title = "Title is required.";
    if (!f.author.trim()) er.author = "Author is required.";
    if (!f.price || Number.isNaN(Number(f.price)) || Number(f.price) <= 0) er.price = "Enter a price above 0.";
    if (f.compareAt && (Number.isNaN(Number(f.compareAt)) || Number(f.compareAt) <= Number(f.price))) er.compareAt = "Must be higher than the price, or leave empty.";
    if (f.stock === "" || Number.isNaN(Number(f.stock))) er.stock = "Enter a number.";
    if (!f.description.trim()) er.description = "Description is required.";
    setErrors(er);
    if (Object.keys(er).length) return;

    const saved = await patch(book.id, {
      title: f.title.trim(), titleEn: f.titleEn.trim() || null, author: f.author.trim(), authorSlug: slugify(f.author),
      category: f.category, language: f.language as Book["language"], format: f.format as Book["format"],
      price: m(f.price), compareAt: f.compareAt ? m(f.compareAt) : null, stock: n(f.stock), status: f.status,
      pages: f.pages ? n(f.pages) : book.pages, publisher: f.publisher.trim(),
      weightGrams: f.weight ? n(f.weight) : null,
      dimensions: f.dimL || f.dimW || f.dimH ? { l: Number(f.dimL) || 0, w: Number(f.dimW) || 0, h: Number(f.dimH) || 0 } : null, isbn: f.isbn.trim() || "Not listed",
      description: f.description.trim(), descriptionMl: f.descriptionMl.trim() || null,
    });
    if (!saved) return;
    toast(`Saved “${f.titleEn.trim() || f.title.trim()}”`);
    onClose();
  };

  const field = (k: keyof Form, label: string, type = "text", wide = false) => (
    <div className={wide ? "sm:col-span-2" : undefined}>
      <label htmlFor={`eb-${k}`} className="label">{label}</label>
      <input id={`eb-${k}`} type={type} min={type === "number" ? 0 : undefined} step={type === "number" ? "any" : undefined} value={f[k]} onChange={set(k)} aria-invalid={!!errors[k]} className="input" />
      {errors[k] && <p className="mt-1 text-xs text-[#7A2E2E]">{errors[k]}</p>}
    </div>
  );

  return (
    <Overlay open={!!book} onClose={onClose} label={`Edit ${book.titleEn ?? book.title}`} className="!max-w-3xl">
      <form onSubmit={save} noValidate className="p-6 md:p-8">
        <div className="flex items-center gap-4 pr-10">
          <span className="relative h-20 w-14 shrink-0 overflow-hidden rounded shadow-book">
            <Image src={book.cover} alt="" fill sizes="56px" className="object-cover" />
          </span>
          <div className="min-w-0">
            <p className="eyebrow">Edit book</p>
            <h2 className="truncate text-2xl font-bold">{book.titleEn ?? book.title}</h2>
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {field("title", "Title (original script)")}
          {field("titleEn", "English title (optional)")}
          {field("author", "Author")}
          <div>
            <label htmlFor="eb-category" className="label">Category</label>
            <Select id="eb-category" value={f.category} options={categories.map((c) => ({ value: c.slug, label: c.name }))} onChange={(v) => setF({ ...f, category: v })} />
          </div>
          <div>
            <label htmlFor="eb-language" className="label">Language</label>
            <Select id="eb-language" value={f.language} options={["Malayalam", "English", "Hindi"]} onChange={(v) => setF({ ...f, language: v })} />
          </div>
          <div>
            <label htmlFor="eb-format" className="label">Format</label>
            <Select id="eb-format" value={f.format} options={["Paperback", "Hardcover", "eBook"]} onChange={(v) => setF({ ...f, format: v })} />
          </div>
          {field("price", `Price (${currencySymbol()})`, "number")}
          {field("compareAt", `Regular price (${currencySymbol()}, for discount)`, "number")}
          {field("stock", "Stock", "number")}
          <div>
            <label htmlFor="eb-status" className="label">Status</label>
            <Select
              id="eb-status"
              value={f.status}
              options={[{ value: "in_stock", label: "In stock" }, { value: "preorder", label: "Pre-order" }, { value: "out_of_stock", label: "Out of stock" }]}
              onChange={(v) => setF({ ...f, status: v as StockStatus })}
            />
          </div>
          {field("pages", "Pages", "number")}
          {field("weight", "Shipping weight (g)", "number")}
          {field("dimL", "Length (cm)", "number")}
          {field("dimW", "Width (cm)", "number")}
          {field("dimH", "Height (cm)", "number")}
          {field("publisher", "Publisher")}
          {field("isbn", "ISBN", "text", true)}
          <div className="sm:col-span-2">
            <label htmlFor="eb-description" className="label">Description</label>
            <textarea id="eb-description" rows={4} value={f.description} onChange={set("description")} aria-invalid={!!errors.description} className="input" />
            {errors.description && <p className="mt-1 text-xs text-[#7A2E2E]">{errors.description}</p>}
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="eb-descriptionMl" className="label">Malayalam description (optional)</label>
            <textarea id="eb-descriptionMl" lang="ml" rows={3} value={f.descriptionMl} onChange={set("descriptionMl")} className="input" />
          </div>
        </div>

        <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} className="btn-ghost ring-1 ring-ink/10">Cancel</button>
          <button className="btn-gold px-8">Save changes</button>
        </div>
      </form>
    </Overlay>
  );
}
