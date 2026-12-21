"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import clsx from "clsx";
import type { Book } from "@/lib/types";
import { useCatalog, useCategories, useShop, useUI, useData } from "@/lib/store";
import { currencySymbol, formatPrice } from "@/lib/currency";
import Select from "../Select";
import { resizeImage } from "@/lib/image";
import { Plus, Trash } from "../Icons";

const slugify = (s: string) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
const EMPTY = { title: "", titleEn: "", author: "", category: "novels", language: "English", format: "Paperback", price: "", compareAt: "", stock: "10", pages: "", weight: "", dimL: "", dimW: "", dimH: "", publisher: "", isbn: "", description: "", descriptionMl: "" };
type F = typeof EMPTY;


function Section({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <fieldset className="rounded-2xl border border-ink/10 p-4 sm:p-5">
      <legend className="flex items-center gap-2 px-1 text-sm font-semibold">
        <span className="grid h-6 w-6 place-items-center rounded-full bg-ink text-[11px] text-cream">{n}</span>
        {title}
      </legend>
      <div className="mt-2 grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

export default function AddBookForm() {
  const addBook = useData((s) => s.addBook);
  const catalog = useCatalog();
  const toast = useUI((s) => s.toast);
  const [f, setF] = useState<F>(EMPTY);
  const [cover, setCover] = useState<{ url: string; ratio: number } | null>(null);
  const [errors, setErrors] = useState<Partial<Record<keyof F | "cover", string>>>({});
  const [added, setAdded] = useState<{ slug: string; title: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const CAT_OPTIONS = useCategories().map((c) => ({ value: c.slug, label: c.name }));
  const set = (k: keyof F) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setF({ ...f, [k]: e.target.value });
    if (errors[k]) setErrors((er) => ({ ...er, [k]: undefined })); // clear the message once the field is edited
  };

  const pick = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setErrors((e) => ({ ...e, cover: "Please choose an image (JPG, PNG or WebP)." }));
    if (file.size > 8 * 1024 * 1024) return setErrors((e) => ({ ...e, cover: "Image is too large (max 8 MB)." }));
    try {
      setCover(await resizeImage(file));
      setErrors((e) => ({ ...e, cover: undefined }));
    } catch {
      setErrors((e) => ({ ...e, cover: "Couldn't read that image. Try another file." }));
    }
  };

  const [saving, setSaving] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const er: typeof errors = {};
    if (!f.title.trim()) er.title = "Title is required.";
    if (!f.author.trim()) er.author = "Author is required.";
    if (!f.price || Number(f.price) <= 0) er.price = "Enter a price above 0.";
    if (f.compareAt && Number(f.compareAt) <= Number(f.price)) er.compareAt = "Must be higher than the price, or leave empty.";
    if (!f.description.trim()) er.description = "Description is required.";
    setErrors(er);
    if (Object.keys(er).length) {
      document.getElementById(`nb-${Object.keys(er)[0]}`)?.focus();
      return;
    }
    let slug = slugify(f.titleEn || f.title) || `book-${Date.now()}`;
    if (catalog.some((b) => b.slug === slug)) slug += `-${Date.now().toString(36)}`;
    const stock = Math.max(0, Number(f.stock) || 0);
    const book: Book = {
      id: `n${Date.now().toString(36)}`, slug, title: f.title.trim(), titleEn: f.titleEn.trim() || null,
      author: f.author.trim(), authorSlug: slugify(f.author), category: f.category,
      language: f.language as Book["language"], format: f.format as Book["format"],
      price: Number(f.price), compareAt: f.compareAt ? Number(f.compareAt) : null,
      rating: 0, reviewCount: 0, stock, status: stock > 0 ? "in_stock" : "out_of_stock",
      isNew: true, signed: false, tags: ["new"], description: f.description.trim(), descriptionMl: f.descriptionMl.trim() || null,
      pages: Number(f.pages) || 0, publisher: f.publisher.trim() || "Not listed",
      weightGrams: Number(f.weight) || null,
      dimensions: f.dimL || f.dimW || f.dimH ? { l: Number(f.dimL) || 0, w: Number(f.dimW) || 0, h: Number(f.dimH) || 0 } : null, isbn: f.isbn.trim() || "Not listed",
      publishedAt: new Date().toISOString().slice(0, 10), releaseDate: null, sold: 0,
      cover: cover?.url ?? catalog[0].cover, backCover: cover?.url ?? catalog[0].backCover, coverRatio: cover?.ratio,
    };
    setSaving(true);
    const saved = await addBook(book);
    setSaving(false);
    if (!saved) return;
    toast(`Added “${saved.titleEn ?? saved.title}”`, { action: { label: "View", href: `/book/${saved.slug}` } });
    setAdded({ slug: saved.slug, title: saved.titleEn ?? saved.title });
    setF(EMPTY);
    setCover(null);
  };

  const field = (k: keyof F, label: string, opts: { type?: string; wide?: boolean; placeholder?: string } = {}) => (
    <div className={opts.wide ? "sm:col-span-2" : undefined}>
      <label htmlFor={`nb-${k}`} className="label">{label}</label>
      <input id={`nb-${k}`} type={opts.type ?? "text"} min={opts.type === "number" ? 0 : undefined} step={opts.type === "number" ? "any" : undefined} placeholder={opts.placeholder} value={f[k]} onChange={set(k)} aria-invalid={!!errors[k]} className={clsx("input", errors[k] && "border-[#B23A3A]")} />
      {errors[k] && <p className="mt-1 text-xs text-[#7A2E2E]">{errors[k]}</p>}
    </div>
  );

  const previewTitle = f.titleEn.trim() || f.title.trim() || "Book title";
  const ratio = Math.min(1.75, Math.max(1.3, cover?.ratio ?? 1.5));

  return (
    <form onSubmit={submit} noValidate className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
      {/* ---------- left: the form ---------- */}
      <div className="space-y-5">
        {added && (
          <p className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#E3F1E6] px-4 py-3 text-sm text-[#2F6B3A]">
            <span>“{added.title}” was added to the shop.</span>
            <Link href={`/book/${added.slug}`} className="font-semibold underline">View in shop</Link>
          </p>
        )}
        <Section n={1} title="Book details">
          {field("title", "Title (original script)", { placeholder: "e.g. ഖസാക്കിന്റെ ഇതിഹാസം" })}
          {field("titleEn", "English title (optional)", { placeholder: "e.g. The Legends of Khasak" })}
          {field("author", "Author")}
          <div><label htmlFor="nb-category" className="label">Category</label><Select id="nb-category" value={f.category} options={CAT_OPTIONS} onChange={(v) => setF({ ...f, category: v })} /></div>
          <div><label htmlFor="nb-language" className="label">Language</label><Select id="nb-language" value={f.language} options={["Malayalam", "English", "Hindi"]} onChange={(v) => setF({ ...f, language: v })} /></div>
          <div><label htmlFor="nb-format" className="label">Format</label><Select id="nb-format" value={f.format} options={["Paperback", "Hardcover", "eBook"]} onChange={(v) => setF({ ...f, format: v })} /></div>
          {field("publisher", "Publisher (optional)")}
          {field("pages", "Pages (optional)", { type: "number" })}
          {field("weight", "Shipping weight in g (optional)", { type: "number", placeholder: "400 if empty" })}
          {field("dimL", "Length cm (optional)", { type: "number" })}
          {field("dimW", "Width cm (optional)", { type: "number" })}
          {field("dimH", "Height cm (optional)", { type: "number" })}
          {field("isbn", "ISBN (optional)", { wide: true })}
        </Section>

        <Section n={2} title="Price & stock">
          {field("price", `Price (${currencySymbol()})`, { type: "number", placeholder: "e.g. 399" })}
          {field("compareAt", `Regular price (${currencySymbol()}, optional)`, { type: "number", placeholder: "Shows a discount" })}
          {field("stock", "Stock", { type: "number" })}
        </Section>

        <Section n={3} title="Description">
          <div className="sm:col-span-2">
            <label htmlFor="nb-description" className="label">Description</label>
            <textarea id="nb-description" rows={4} value={f.description} onChange={set("description")} aria-invalid={!!errors.description} className={clsx("input", errors.description && "border-[#B23A3A]")} placeholder="A few lines about the book" />
            {errors.description && <p className="mt-1 text-xs text-[#7A2E2E]">{errors.description}</p>}
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="nb-descriptionMl" className="label">Malayalam description (optional)</label>
            <textarea id="nb-descriptionMl" lang="ml" rows={3} value={f.descriptionMl} onChange={set("descriptionMl")} className="input" />
          </div>
        </Section>

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button type="button" onClick={() => { setF(EMPTY); setCover(null); setErrors({}); }} className="btn-ghost ring-1 ring-ink/10">Clear form</button>
          <button disabled={saving} className="btn-gold px-8 disabled:opacity-60"><Plus size={16} /> {saving ? "Saving…" : "Add book"}</button>
        </div>
      </div>

      {/* ---------- right: cover upload + live preview ---------- */}
      <aside className="space-y-5 xl:sticky xl:top-6 xl:self-start">
        <div className="rounded-2xl border border-ink/10 p-4 sm:p-5">
          <p className="text-sm font-semibold">Cover image</p>
          <input ref={fileRef} type="file" accept="image/*" className="sr-only" id="nb-cover" onChange={(e) => pick(e.target.files?.[0])} />
          {cover ? (
            <div className="mt-3 flex items-center gap-3">
              <span className="relative h-24 w-16 shrink-0 overflow-hidden rounded shadow-book">
                <Image src={cover.url} alt="Uploaded cover" fill sizes="64px" className="object-cover" />
              </span>
              <div className="flex flex-col gap-2">
                <label htmlFor="nb-cover" className="btn-outline btn-sm cursor-pointer">Change</label>
                <button type="button" onClick={() => setCover(null)} className="btn-ghost btn-sm text-[#7A2E2E]"><Trash size={14} /> Remove</button>
              </div>
            </div>
          ) : (
            <label
              htmlFor="nb-cover"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files?.[0]); }}
              className="mt-3 flex cursor-pointer flex-col items-center gap-1 rounded-2xl border-2 border-dashed border-ink/15 bg-[#F6F3EF] px-4 py-8 text-center transition hover:border-gold"
            >
              <span className="grid h-10 w-10 place-items-center rounded-full bg-white text-ink shadow-sm"><Plus size={18} /></span>
              <span className="mt-1 text-sm font-semibold">Upload cover</span>
              <span className="text-xs text-muted">Click or drop a JPG / PNG</span>
            </label>
          )}
          {errors.cover && <p className="mt-2 text-xs text-[#7A2E2E]">{errors.cover}</p>}
          {!cover && <p className="mt-2 text-xs text-muted">Without an image, a placeholder cover is used.</p>}
        </div>

        <div className="rounded-2xl bg-[#F6F3EF] p-4 sm:p-5">
          <p className="text-sm font-semibold">Preview</p>
          <div className="mt-3 rounded-2xl bg-white p-4 shadow-sm">
            <div className="mx-auto grid w-32 place-items-center rounded bg-page shadow-book" style={{ aspectRatio: `1 / ${ratio}` }}>
              {cover ? (
                <span className="relative block h-full w-full overflow-hidden rounded"><Image src={cover.url} alt="" fill sizes="128px" className="object-cover" /></span>
              ) : (
                <span className="px-3 text-center text-[11px] text-muted">No cover yet</span>
              )}
            </div>
            <p className="mt-4 truncate font-semibold" lang={f.language === "Malayalam" ? "ml" : undefined}>{f.title.trim() || "Book title"}</p>
            {f.titleEn.trim() && f.title.trim() && <p className="truncate text-xs italic text-muted">{f.titleEn}</p>}
            <p className="truncate text-xs text-muted">{f.author.trim() || "Author"}</p>
            <p className="mt-2 flex items-baseline gap-2">
              <span className="font-bold">{f.price ? formatPrice(Number(f.price)) : "—"}</span>
              {f.compareAt && Number(f.compareAt) > Number(f.price) && <s className="text-xs text-muted">{formatPrice(Number(f.compareAt))}</s>}
            </p>
            <p className="mt-1 text-xs text-muted">{CAT_OPTIONS.find((c) => c.value === f.category)?.label} · {f.language} · {f.format}</p>
          </div>
          <p className="mt-3 text-xs text-muted">This is how “{previewTitle}” will appear in the shop.</p>
        </div>
      </aside>
    </form>
  );
}
