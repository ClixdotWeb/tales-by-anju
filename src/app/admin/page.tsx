"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { useCatalog, useShop, useUI, useHydrated } from "@/lib/store";
import { categories } from "@/lib/books";
import { formatPrice } from "@/lib/currency";
import type { Book, OrderStatus, StockStatus } from "@/lib/types";
import { Trash } from "@/components/Icons";

const STATUSES: OrderStatus[] = ["Placed", "Packed", "Shipped", "Delivered", "Cancelled"];
const slugify = (s: string) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

function BooksTab() {
  const catalog = useCatalog();
  const patch = useShop((s) => s.patchBook);
  const toast = useUI((s) => s.toast);
  const [q, setQ] = useState("");
  const list = catalog.filter((b) => !q || `${b.title} ${b.titleEn} ${b.author}`.toLowerCase().includes(q.toLowerCase()));
  const num = (v: string) => (v === "" ? null : Math.max(0, Number(v)));

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search books…" aria-label="Search books" className="input max-w-xs" />
        <p className="text-sm text-muted">{list.length} books · changes save instantly</p>
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[900px] text-sm">
          <thead className="bg-page/60 text-left text-xs uppercase tracking-wider text-muted">
            <tr><th className="p-3">Book</th><th className="p-3">Category</th><th className="p-3">Price ₹</th><th className="p-3">Regular ₹</th><th className="p-3">Stock</th><th className="p-3">Status</th><th className="p-3" /></tr>
          </thead>
          <tbody className="divide-y divide-ink/10">
            {list.map((b) => (
              <tr key={b.id}>
                <td className="p-3">
                  <div className="flex items-center gap-3">
                    <span className="relative h-12 w-8 shrink-0 overflow-hidden rounded"><Image src={b.cover} alt="" fill sizes="32px" className="object-cover" /></span>
                    <div className="min-w-0"><Link href={`/book/${b.slug}`} className="block max-w-[220px] truncate font-semibold hover:underline">{b.titleEn ?? b.title}</Link><span className="text-xs text-muted">{b.author}</span></div>
                  </div>
                </td>
                <td className="p-3">
                  <select value={b.category} onChange={(e) => patch(b.id, { category: e.target.value })} aria-label="Category" className="rounded-lg border border-ink/10 bg-white px-2 py-1">
                    {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
                  </select>
                </td>
                <td className="p-3"><input type="number" min={0} defaultValue={b.price} onBlur={(e) => patch(b.id, { price: num(e.target.value) ?? b.price })} aria-label="Price" className="w-20 rounded-lg border border-ink/10 px-2 py-1" /></td>
                <td className="p-3"><input type="number" min={0} defaultValue={b.compareAt ?? ""} placeholder="—" onBlur={(e) => patch(b.id, { compareAt: num(e.target.value) })} aria-label="Regular price (for discount)" className="w-20 rounded-lg border border-ink/10 px-2 py-1" /></td>
                <td className="p-3"><input type="number" min={0} defaultValue={b.stock} onBlur={(e) => patch(b.id, { stock: num(e.target.value) ?? 0 })} aria-label="Stock" className="w-20 rounded-lg border border-ink/10 px-2 py-1" /></td>
                <td className="p-3">
                  <select value={b.status} onChange={(e) => patch(b.id, { status: e.target.value as StockStatus })} aria-label="Status" className="rounded-lg border border-ink/10 bg-white px-2 py-1">
                    <option value="in_stock">In stock</option><option value="preorder">Pre-order</option><option value="out_of_stock">Out of stock</option>
                  </select>
                </td>
                <td className="p-3">
                  <button onClick={() => { if (confirm(`Delete “${b.titleEn ?? b.title}”?`)) { patch(b.id, { deleted: true }); toast("Book deleted", { tone: "info" }); } }} className="icon-btn h-8 w-8 text-[#7A2E2E]" aria-label={`Delete ${b.titleEn ?? b.title}`}><Trash size={16} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function AddBookTab() {
  const addBook = useShop((s) => s.addBook);
  const catalog = useCatalog();
  const toast = useUI((s) => s.toast);
  const [f, setF] = useState({ title: "", titleEn: "", author: "", category: "novels", language: "English", format: "Paperback", price: "", compareAt: "", stock: "10", pages: "200", publisher: "Tales by Anju Press", description: "" });
  const [err, setErr] = useState("");
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.title || !f.author || !f.price || !f.description) return setErr("Title, author, price and description are required.");
    let slug = slugify(f.titleEn || f.title) || `book-${Date.now()}`;
    if (catalog.some((b) => b.slug === slug)) slug += `-${Date.now().toString(36)}`;
    const book: Book = {
      id: `n${Date.now().toString(36)}`, slug, title: f.title, titleEn: f.titleEn || null, author: f.author, authorSlug: slugify(f.author),
      category: f.category, language: f.language as Book["language"], format: f.format as Book["format"], price: Number(f.price),
      compareAt: f.compareAt ? Number(f.compareAt) : null, rating: 0, reviewCount: 0, stock: Number(f.stock), status: Number(f.stock) > 0 ? "in_stock" : "out_of_stock",
      isNew: true, signed: false, tags: ["new"], description: f.description, descriptionMl: null, pages: Number(f.pages), publisher: f.publisher,
      publishedAt: new Date().toISOString().slice(0, 10), releaseDate: null, isbn: "—", sold: 0,
      cover: catalog[0].cover, backCover: catalog[0].backCover,
    };
    addBook(book);
    toast(`Added “${book.titleEn ?? book.title}”`, { action: { label: "View", href: `/book/${slug}` } });
    setF({ ...f, title: "", titleEn: "", price: "", compareAt: "", description: "" });
    setErr("");
  };

  const inp = (k: keyof typeof f, label: string, type = "text") => (
    <div><label htmlFor={`nb-${k}`} className="label">{label}</label><input id={`nb-${k}`} type={type} value={f[k]} onChange={set(k)} className="input" /></div>
  );
  return (
    <form onSubmit={submit} className="card grid max-w-3xl gap-4 p-6 sm:grid-cols-2">
      {inp("title", "Title (original script)")}{inp("titleEn", "English title / translation")}
      {inp("author", "Author")}
      <div><label htmlFor="nb-category" className="label">Category</label><select id="nb-category" value={f.category} onChange={set("category")} className="input">{categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select></div>
      <div><label htmlFor="nb-language" className="label">Language</label><select id="nb-language" value={f.language} onChange={set("language")} className="input"><option>Malayalam</option><option>English</option><option>Hindi</option></select></div>
      <div><label htmlFor="nb-format" className="label">Format</label><select id="nb-format" value={f.format} onChange={set("format")} className="input"><option>Paperback</option><option>Hardcover</option><option>eBook</option></select></div>
      {inp("price", "Price (₹)", "number")}{inp("compareAt", "Regular price (₹, optional)", "number")}
      {inp("stock", "Stock", "number")}{inp("pages", "Pages", "number")}
      <div className="sm:col-span-2">{inp("publisher", "Publisher")}</div>
      <div className="sm:col-span-2"><label htmlFor="nb-desc" className="label">Description</label><textarea id="nb-desc" rows={4} value={f.description} onChange={set("description")} className="input" /></div>
      <p className="text-xs text-muted sm:col-span-2">A placeholder cover is used. Upload real covers in production (e.g. Supabase Storage).</p>
      {err && <p role="alert" className="text-sm text-[#7A2E2E] sm:col-span-2">{err}</p>}
      <button className="btn-gold sm:col-span-2 sm:justify-self-start">Add book</button>
    </form>
  );
}

function OrdersTab() {
  const orders = useShop((s) => s.orders);
  const setStatus = useShop((s) => s.setOrderStatus);
  if (!orders.length) return <p className="card p-8 text-center text-muted">No orders yet. Place a test order to see it here.</p>;
  return (
    <div className="card overflow-x-auto">
      <table className="w-full min-w-[760px] text-sm">
        <thead className="bg-page/60 text-left text-xs uppercase tracking-wider text-muted"><tr><th className="p-3">Order</th><th className="p-3">Customer</th><th className="p-3">Items</th><th className="p-3">Total</th><th className="p-3">Payment</th><th className="p-3">Status</th></tr></thead>
        <tbody className="divide-y divide-ink/10">
          {orders.map((o) => (
            <tr key={o.id}>
              <td className="p-3"><span className="font-mono font-bold">{o.id}</span><br /><span className="text-xs text-muted">{new Date(o.createdAt).toLocaleDateString()}</span></td>
              <td className="p-3">{o.address.name}<br /><span className="text-xs text-muted">{o.email}</span></td>
              <td className="p-3">{o.items.reduce((s, i) => s + i.qty, 0)}</td>
              <td className="p-3 font-semibold">{formatPrice(o.total)}</td>
              <td className="p-3 text-xs">{o.paymentMethod}</td>
              <td className="p-3">
                <select value={o.status} onChange={(e) => setStatus(o.id, e.target.value as OrderStatus)} aria-label={`Status for ${o.id}`} className={clsx("rounded-full border px-3 py-1 font-semibold", o.status === "Cancelled" ? "border-[#B23A3A] text-[#7A2E2E]" : o.status === "Delivered" ? "border-[#2F6B3A] text-[#2F6B3A]" : "border-gold")}>
                  {STATUSES.map((s) => <option key={s}>{s}</option>)}
                </select>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CategoriesTab() {
  const catalog = useCatalog();
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {categories.map((c) => (
        <div key={c.slug} className="card p-5">
          <p className="font-serif text-lg font-bold">{c.name} <span lang="ml" className="text-sm font-normal text-muted">{c.nameMl}</span></p>
          <p className="text-sm text-muted">{catalog.filter((b) => b.category === c.slug).length} books · /category/{c.slug}</p>
        </div>
      ))}
      <p className="text-xs text-muted sm:col-span-2 lg:col-span-3">Categories are defined in <code>src/lib/books.ts</code>. Reassign books to categories from the Books tab.</p>
    </div>
  );
}

export default function AdminPage() {
  const hydrated = useHydrated((s) => s.hydrated);
  const user = useShop((s) => s.user);
  const orders = useShop((s) => s.orders);
  const catalog = useCatalog();
  const router = useRouter();
  const [tab, setTab] = useState<"books" | "add" | "orders" | "categories">("books");

  useEffect(() => { if (hydrated && user?.role !== "admin") router.replace("/login?next=/admin"); }, [hydrated, user, router]);
  const stats = useMemo(() => ({
    revenue: orders.filter((o) => o.status !== "Cancelled").reduce((s, o) => s + o.total, 0),
    low: catalog.filter((b) => b.status === "in_stock" && b.stock <= 10 && b.format !== "eBook").length,
  }), [orders, catalog]);

  if (!hydrated || user?.role !== "admin") return <div className="container py-16"><div className="skeleton h-80" /></div>;

  return (
    <div className="container py-10">
      <p className="eyebrow">Admin</p>
      <h1 className="mt-1 text-4xl font-bold">Dashboard</h1>
      <p className="mt-2 max-w-2xl rounded-2xl bg-gold/15 p-3 text-xs">
        Demo admin: edits are saved in this browser&apos;s localStorage and apply across the storefront here. For a real store, connect Supabase or Firebase and protect this route with server-side auth (see README).
      </p>
      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[["Books", catalog.length], ["Orders", orders.length], ["Revenue", formatPrice(stats.revenue)], ["Low stock", stats.low]].map(([k, v]) => (
          <div key={k} className="card p-5"><p className="text-xs uppercase tracking-wider text-muted">{k}</p><p className="mt-1 font-serif text-3xl font-bold">{v}</p></div>
        ))}
      </div>
      <div className="mt-8 flex flex-wrap gap-2" role="tablist">
        {([["books", "Books & stock"], ["add", "Add book"], ["orders", "Orders"], ["categories", "Categories"]] as const).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={clsx("rounded-full px-4 py-2 text-sm font-semibold", tab === k ? "bg-gold" : "bg-white ring-1 ring-ink/10 hover:bg-page")}>{l}</button>
        ))}
      </div>
      <div className="mt-6">
        {tab === "books" && <BooksTab />}
        {tab === "add" && <AddBookTab />}
        {tab === "orders" && <OrdersTab />}
        {tab === "categories" && <CategoriesTab />}
      </div>
    </div>
  );
}
