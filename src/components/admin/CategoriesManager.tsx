"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import clsx from "clsx";
import type { Category } from "@/lib/types";
import { categoryImage, useCatalog, useCategories, useShop, useUI, useData } from "@/lib/store";
import { resizeImage } from "@/lib/image";
import Overlay from "../Overlay";
import { Pen, Plus, Trash } from "../Icons";

const slugify = (s: string) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
type Form = { name: string; nameMl: string; blurb: string; image: string };

/** Add, edit and delete categories. Built-in categories can be edited; only added ones can be deleted. */
export default function CategoriesManager() {
  const cats = useCategories();
  const catalog = useCatalog();
  const add = useData((s) => s.addCategory);
  const update = useData((s) => s.updateCategory);
  const remove = useData((s) => s.deleteCategory);
  const toast = useUI((s) => s.toast);
  const [editing, setEditing] = useState<Category | "new" | null>(null);
  const [f, setF] = useState<Form>({ name: "", nameMl: "", blurb: "", image: "" });
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({});

  useEffect(() => {
    if (editing === "new") setF({ name: "", nameMl: "", blurb: "", image: "" });
    else if (editing) setF({ name: editing.name, nameMl: editing.nameMl, blurb: editing.blurb, image: editing.image ?? "" });
    setErrors({});
  }, [editing]);

  const count = (slug: string) => catalog.filter((b) => b.category === slug).length;
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setF({ ...f, [k]: e.target.value });
    if (errors[k]) setErrors((er) => ({ ...er, [k]: undefined }));
  };

  const pick = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setErrors((e) => ({ ...e, image: "Please choose an image file." }));
    try { setF((s) => ({ ...s, image: "" })); const { url } = await resizeImage(file, 500); setF((s) => ({ ...s, image: url })); setErrors((e) => ({ ...e, image: undefined })); }
    catch { setErrors((e) => ({ ...e, image: "Couldn't read that image." })); }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const er: typeof errors = {};
    const name = f.name.trim();
    if (!name) er.name = "Name is required.";
    const slug = slugify(name);
    if (editing === "new" && name && (!slug || cats.some((c) => c.slug === slug || c.name.toLowerCase() === name.toLowerCase())))
      er.name = "A category with this name already exists.";
    setErrors(er);
    if (Object.keys(er).length) return;
    const data = { name, nameMl: f.nameMl.trim(), blurb: f.blurb.trim() || `Books in ${name}.`, image: f.image || undefined };
    if (editing === "new") { if (!(await add({ slug, ...data }))) return; toast(`Added category “${name}”`); }
    else if (editing) { if (!(await update(editing.slug, data))) return; toast(`Saved “${name}”`); }
    setEditing(null);
  };

  const del = (c: Category) => {
    const n = count(c.slug);
    if (n > 0) return toast(`Move its ${n} book${n > 1 ? "s" : ""} to another category first.`, { tone: "error" });
    if (confirm(`Delete the category “${c.name}”?`)) remove(c.slug).then((ok) => ok && toast("Category deleted", { tone: "info" }));
  };

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">{cats.length} categories</p>
        <button onClick={() => setEditing("new")} className="btn-gold"><Plus size={16} /> Add category</button>
      </div>

      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {cats.map((c) => (
          <li key={c.slug} className="flex items-center gap-4 rounded-2xl border border-ink/10 p-3">
            <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded-full bg-page">
              <Image src={categoryImage(c)} alt="" fill sizes="64px" className="object-cover" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 truncate font-semibold">
                {c.name}
                {c.custom && <span className="rounded-full bg-gold/25 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide">New</span>}
              </p>
              {c.nameMl && <p lang="ml" className="truncate text-xs text-muted">{c.nameMl}</p>}
              <Link href={`/category/${c.slug}`} className="text-xs text-muted underline-offset-2 hover:underline">{count(c.slug)} books</Link>
            </div>
            <div className="flex shrink-0">
              <button onClick={() => setEditing(c)} className="icon-btn h-8 w-8 hover:bg-gold/30" aria-label={`Edit ${c.name}`} title="Edit"><Pen size={16} /></button>
              {c.custom && <button onClick={() => del(c)} className="icon-btn h-8 w-8 text-[#7A2E2E]" aria-label={`Delete ${c.name}`} title="Delete"><Trash size={16} /></button>}
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-xs text-muted">Built-in categories can be edited but not deleted. Categories you add can be deleted once no books use them.</p>

      <Overlay open={editing !== null} onClose={() => setEditing(null)} label={editing === "new" ? "Add category" : "Edit category"} className="!max-w-lg">
        <form onSubmit={save} noValidate className="p-6 md:p-8">
          <p className="eyebrow">{editing === "new" ? "New category" : "Edit category"}</p>
          <h2 className="mt-1 pr-10 text-2xl font-bold">{editing === "new" ? "Add a category" : f.name || "Category"}</h2>

          <div className="mt-6 flex items-center gap-4">
            <span className="relative grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-full bg-[#F6F3EF] text-muted">
              {f.image || (editing && editing !== "new") ? (
                <Image src={f.image || categoryImage(editing as Category)} alt="" fill sizes="80px" className="object-cover" />
              ) : (
                <Plus size={20} />
              )}
            </span>
            <div className="flex flex-wrap gap-2">
              <label htmlFor="cat-image" className="btn-outline btn-sm cursor-pointer">{f.image ? "Change photo" : "Upload photo"}</label>
              {f.image && <button type="button" onClick={() => setF({ ...f, image: "" })} className="btn-ghost btn-sm text-[#7A2E2E]">Remove</button>}
              <input id="cat-image" type="file" accept="image/*" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
            </div>
          </div>
          {errors.image && <p className="mt-2 text-xs text-[#7A2E2E]">{errors.image}</p>}

          <div className="mt-5 space-y-4">
            <div>
              <label htmlFor="cat-name" className="label">Name</label>
              <input id="cat-name" value={f.name} onChange={set("name")} placeholder="e.g. Travel" aria-invalid={!!errors.name} className={clsx("input", errors.name && "border-[#B23A3A]")} />
              {errors.name && <p className="mt-1 text-xs text-[#7A2E2E]">{errors.name}</p>}
              {editing === "new" && f.name.trim() && <p className="mt-1 text-xs text-muted">Page address: /category/{slugify(f.name)}</p>}
            </div>
            <div>
              <label htmlFor="cat-nameMl" className="label">Malayalam name (optional)</label>
              <input id="cat-nameMl" lang="ml" value={f.nameMl} onChange={set("nameMl")} placeholder="e.g. യാത്ര" className="input" />
            </div>
            <div>
              <label htmlFor="cat-blurb" className="label">Short description (optional)</label>
              <textarea id="cat-blurb" rows={2} value={f.blurb} onChange={set("blurb")} placeholder="One line shown on the category page" className="input" />
            </div>
          </div>

          <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button type="button" onClick={() => setEditing(null)} className="btn-ghost ring-1 ring-ink/10">Cancel</button>
            <button className="btn-gold px-8">{editing === "new" ? "Add category" : "Save changes"}</button>
          </div>
        </form>
      </Overlay>
    </div>
  );
}
