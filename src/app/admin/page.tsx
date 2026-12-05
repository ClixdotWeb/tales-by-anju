"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { useCatalog, useCategories, useUI, useData } from "@/lib/store";
import { formatPrice } from "@/lib/currency";
import type { Book, OrderStatus, StockStatus } from "@/lib/types";
import { Play, Trash, Pen, Grid, Globe, Logout, Plus, Cart, Bank, Undo, Box, Tag, FileText, Truck, Users, Ticket, StarLine, Chart, Mail, Gear, BookOpen } from "@/components/Icons";
import Select from "@/components/Select";
import EditBookModal from "@/components/admin/EditBookModal";
import AddBookForm from "@/components/admin/AddBookForm";
import CategoriesManager from "@/components/admin/CategoriesManager";
import TutorialModal from "@/components/admin/TutorialModal";
import {
  PaymentsSection, ReturnsSection, ContentsSection, ShippingSection, CustomersSection,
  CouponsSection, ReviewsSection, ReportsSection, EnquiriesSection, PreBooksSection, SettingsSection,
} from "@/components/admin/sections";

const STOCK_OPTIONS = [{ value: "in_stock", label: "In stock" }, { value: "preorder", label: "Pre-order" }, { value: "out_of_stock", label: "Out of stock" }];
const STATUSES: OrderStatus[] = ["Placed", "Packed", "Shipped", "Delivered", "Cancelled"];
const slugify = (s: string) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

function BooksTab({ onAdd }: { onAdd: () => void }) {
  const catalog = useCatalog();
  const patch = useData((s) => s.patchBook);
  const toast = useUI((s) => s.toast);
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Book | null>(null);
  const catOptions = useCategories().map((c) => ({ value: c.slug, label: c.name }));
  const list = catalog.filter((b) => !q || `${b.title} ${b.titleEn} ${b.author}`.toLowerCase().includes(q.toLowerCase()));
  const num = (v: string) => (v === "" ? null : Math.max(0, Number(v)));

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search books…" aria-label="Search books" className="input max-w-xs" />
        <p className="text-sm text-muted">{list.length} books · changes save instantly</p>
        <button onClick={onAdd} className="btn-gold ml-auto"><Plus size={16} /> Add book</button>
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[900px] text-sm">
          <thead className="bg-page/60 text-left text-xs uppercase tracking-wider text-muted">
            <tr><th className="p-3">Book</th><th className="p-3">Category</th><th className="p-3">Price ₹</th><th className="p-3">Regular ₹</th><th className="p-3">Stock</th><th className="p-3">Status</th><th className="p-3 text-right">Actions</th></tr>
          </thead>
          <tbody className="divide-y divide-ink/10">
            {list.map((b) => (
              <tr key={`${b.id}-${b.price}-${b.compareAt}-${b.stock}`}>
                <td className="p-3">
                  <div className="flex items-center gap-3">
                    <span className="relative h-12 w-8 shrink-0 overflow-hidden rounded"><Image src={b.cover} alt="" fill sizes="32px" className="object-cover" /></span>
                    <div className="min-w-0"><Link href={`/book/${b.slug}`} className="block max-w-[220px] truncate font-semibold hover:underline">{b.titleEn ?? b.title}</Link><span className="text-xs text-muted">{b.author}</span></div>
                  </div>
                </td>
                <td className="p-3">
                  <Select variant="compact" label="Category" className="w-36" value={b.category} options={catOptions} onChange={(v) => patch(b.id, { category: v })} />
                </td>
                <td className="p-3"><input type="number" min={0} defaultValue={b.price} onBlur={(e) => patch(b.id, { price: num(e.target.value) ?? b.price })} aria-label="Price" className="w-20 rounded-lg border border-ink/10 px-2 py-1" /></td>
                <td className="p-3"><input type="number" min={0} defaultValue={b.compareAt ?? ""} placeholder="—" onBlur={(e) => patch(b.id, { compareAt: num(e.target.value) })} aria-label="Regular price (for discount)" className="w-20 rounded-lg border border-ink/10 px-2 py-1" /></td>
                <td className="p-3"><input type="number" min={0} defaultValue={b.stock} onBlur={(e) => patch(b.id, { stock: num(e.target.value) ?? 0 })} aria-label="Stock" className="w-20 rounded-lg border border-ink/10 px-2 py-1" /></td>
                <td className="p-3">
                  <Select variant="compact" label="Status" className="w-36" value={b.status} options={STOCK_OPTIONS} onChange={(v) => patch(b.id, { status: v as StockStatus })} />
                </td>
                <td className="whitespace-nowrap p-3">
                  <button onClick={() => setEditing(b)} className="icon-btn h-8 w-8 text-ink hover:bg-gold/30" aria-label={`Edit ${b.titleEn ?? b.title}`} title="Edit"><Pen size={16} /></button>
                  <button onClick={async () => { if (confirm(`Delete “${b.titleEn ?? b.title}”?`) && (await patch(b.id, { deleted: true }))) toast("Book deleted", { tone: "info" }); }} className="icon-btn h-8 w-8 text-[#7A2E2E]" aria-label={`Delete ${b.titleEn ?? b.title}`}><Trash size={16} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <EditBookModal book={editing} onClose={() => setEditing(null)} />
    </div>
  );
}

function OrdersTab() {
  const orders = useData((s) => s.orders);
  const setStatus = useData((s) => s.setOrderStatus);
  if (!orders.length) return <p className="card p-8 text-center text-muted">No orders yet. They appear here as soon as a customer checks out.</p>;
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
                <Select
                  variant="compact"
                  label={`Status for ${o.id}`}
                  className="w-36"
                  buttonClassName={clsx("!rounded-full font-semibold", o.status === "Cancelled" ? "!border-[#B23A3A] text-[#7A2E2E]" : o.status === "Delivered" ? "!border-[#2F6B3A] text-[#2F6B3A]" : "!border-gold")}
                  value={o.status}
                  options={STATUSES}
                  onChange={(v) => setStatus(o.id, v as OrderStatus)}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CategoriesTab() {
  return <CategoriesManager />;
}

function ProductsTab() {
  const [adding, setAdding] = useState(false);
  return adding ? (
    <div>
      <button onClick={() => setAdding(false)} className="mb-4 text-sm font-semibold text-muted hover:text-ink">← Back to products</button>
      <AddBookForm />
    </div>
  ) : (
    <BooksTab onAdd={() => setAdding(true)} />
  );
}

type Tab =
  | "dashboard" | "orders" | "prebooks" | "payments" | "returns" | "products" | "categories" | "contents"
  | "shipping" | "customers" | "coupons" | "reviews" | "reports" | "enquiries" | "settings";

type IconC = (p: { size?: number }) => React.ReactElement;
const TABS: { key: Tab; label: string; hint: string; Icon: IconC }[] = [
  { key: "dashboard", label: "Dashboard", hint: "", Icon: Grid },
  { key: "orders", label: "Orders", hint: "Track every order and update its status.", Icon: Cart },
  { key: "prebooks", label: "Pre-books", hint: "Pre-book requests from the Pre-Order page: featured books and general requests.", Icon: BookOpen },
  { key: "payments", label: "Payments", hint: "How each order was paid, with totals by method.", Icon: Bank },
  { key: "returns", label: "Returns", hint: "Return requests from customers. Approve, reject or mark refunded.", Icon: Undo },
  { key: "products", label: "Products", hint: "Edit prices, stock and details, or add a new book.", Icon: Box },
  { key: "categories", label: "Categories", hint: "Add, edit and remove the shelves your books sit on.", Icon: Tag },
  { key: "contents", label: "Contents", hint: "Text shown on the site: announcement bar and home page heading.", Icon: FileText },
  { key: "shipping", label: "Shipping", hint: "Delivery rates used at checkout.", Icon: Truck },
  { key: "customers", label: "Customers", hint: "Everyone who has signed up or ordered.", Icon: Users },
  { key: "coupons", label: "Coupons", hint: "Discount codes customers can use at checkout.", Icon: Ticket },
  { key: "reviews", label: "Reviews", hint: "Reviews customers have written on book pages.", Icon: StarLine },
  { key: "reports", label: "Reports", hint: "Sales at a glance.", Icon: Chart },
  { key: "enquiries", label: "Enquiries", hint: "Messages sent from the Contact page.", Icon: Mail },
  { key: "settings", label: "Settings", hint: "Your admin login.", Icon: Gear },
];

export default function AdminPage() {
  const user = useData((s) => s.user);
  const loaded = useData((s) => s.privateLoaded);
  const loadPrivate = useData((s) => s.loadPrivate);
  const logout = useData((s) => s.logout);
  const orders = useData((s) => s.orders);
  const newEnquiries = useData((s) => s.enquiries.filter((e) => e.status === "New").length);
  const newPreBooks = useData((s) => s.prebookings.filter((p) => p.status === "New").length);
  const openReturns = useData((s) => s.returns.filter((r) => r.status === "Requested").length);
  const catalog = useCatalog();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("dashboard");
  const [help, setHelp] = useState(false);

  useEffect(() => { if (user?.role !== "admin") router.replace("/login?next=/admin"); else loadPrivate(); }, [user, router, loadPrivate]);
  useEffect(() => { window.scrollTo(0, 0); }, [tab]);
  const stats = useMemo(() => ({
    revenue: orders.filter((o) => o.status !== "Cancelled").reduce((s, o) => s + o.total, 0),
    low: catalog.filter((b) => b.status === "in_stock" && b.stock <= 10 && b.format !== "eBook").length,
  }), [orders, catalog]);

  if (!loaded || user?.role !== "admin") return <div className="min-h-screen bg-[#EEEBE7] p-6"><div className="skeleton h-80 rounded-3xl" /></div>;

  const current = TABS.find((t) => t.key === tab)!;
  const badges: Partial<Record<Tab, number>> = { prebooks: newPreBooks, enquiries: newEnquiries, returns: openReturns, orders: orders.filter((o) => o.status === "Placed").length };
  const cards = [
    { label: "Total revenue", value: formatPrice(stats.revenue), note: "from non-cancelled orders", dark: true, go: "reports" as Tab },
    { label: "Orders", value: orders.length, note: "all time", go: "orders" as Tab },
    { label: "Books", value: catalog.length, note: "in the catalogue", go: "products" as Tab },
    { label: "Low stock", value: stats.low, note: "10 or fewer left", go: "products" as Tab },
  ];
  const signOut = async () => { await logout(); router.push("/login"); router.refresh(); };

  return (
    <div className="min-h-screen bg-[#EEEBE7] lg:flex">
      {/* ---------- white sidebar (top bar on phones) ---------- */}
      <aside className="sticky top-0 z-30 border-b border-ink/10 bg-white lg:h-screen lg:w-64 lg:shrink-0 lg:border-b-0 lg:border-r" aria-label="Admin navigation">
        <div className="flex h-full flex-col gap-3 p-3 lg:gap-0 lg:px-5 lg:py-5">
          <div className="flex items-center justify-between">
            <Link href="/admin" onClick={() => setTab("dashboard")} aria-label="Tales by Anju admin, dashboard" className="flex items-center">
              <Image src="/logo/tales-by-anju.png" alt="Tales by Anju" width={908} height={388} priority className="h-10 w-auto lg:h-14" />
            </Link>
            <div className="flex shrink-0 items-center lg:hidden">
              <button onClick={() => setHelp(true)} aria-label="How to use (video tutorial)" title="How to use" className="grid h-9 w-9 place-items-center rounded-full text-gold-dark hover:bg-[#EEEBE7]"><Play size={16} /></button>
              <Link href="/" aria-label="View site" title="View site" className="grid h-9 w-9 place-items-center rounded-full text-ink/70 hover:bg-[#EEEBE7]"><Globe size={17} /></Link>
              <button onClick={signOut} aria-label="Log out" title="Log out" className="grid h-9 w-9 place-items-center rounded-full text-ink/70 hover:bg-[#EEEBE7]"><Logout size={17} /></button>
            </div>
          </div>

          <nav
            className="no-scrollbar -mx-1 flex gap-1 overflow-x-auto px-1 lg:mx-0 lg:mt-6 lg:flex-1 lg:flex-col lg:overflow-y-auto lg:px-0"
            role="tablist"
            aria-label="Sections"
            data-lenis-prevent
          >
            {TABS.map(({ key, label, Icon }) => (
              <button
                key={key}
                role="tab"
                aria-selected={tab === key}
                onClick={() => setTab(key)}
                className={clsx(
                  "flex shrink-0 items-center gap-3 whitespace-nowrap rounded-xl px-3 py-2 text-[14px] font-medium transition lg:py-[6px]",
                  tab === key ? "bg-ink text-cream" : "text-ink/70 hover:bg-[#EEEBE7] hover:text-ink"
                )}
              >
                <Icon size={18} />
                <span className="flex-1 text-left">{label}</span>
                {!!badges[key] && (
                  <span className={clsx("grid h-5 min-w-[20px] place-items-center rounded-full px-1 text-[10px] font-semibold", tab === key ? "bg-gold text-ink" : "bg-ink text-cream")}>{badges[key]}</span>
                )}
              </button>
            ))}
          </nav>

          <div className="mt-3 hidden items-center gap-1 border-t border-ink/10 pt-3 lg:flex">
            <button onClick={() => setHelp(true)} className="flex flex-1 items-center gap-2 rounded-xl px-3 py-2 text-[14px] font-medium text-gold-dark hover:bg-[#EEEBE7]"><Play size={16} /> How to use</button>
            <Link href="/" aria-label="View site" title="View site" className="grid h-9 w-9 place-items-center rounded-xl text-ink/70 hover:bg-[#EEEBE7] hover:text-ink"><Globe size={18} /></Link>
            <button onClick={signOut} aria-label="Log out" title="Log out" className="grid h-9 w-9 place-items-center rounded-xl text-ink/70 hover:bg-[#EEEBE7] hover:text-ink"><Logout size={18} /></button>
          </div>
        </div>
      </aside>

      {/* ---------- main ---------- */}
      <div className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
        {tab === "dashboard" ? (
          <>
            <header className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-semibold md:text-3xl">Dashboard</h1>
                <p className="mt-0.5 text-sm text-muted">Welcome back, {user.name.split(" ")[0]}</p>
              </div>
              <div className="flex items-center gap-2">
                <span title={user.email} className="grid h-10 w-10 place-items-center rounded-full bg-ink text-sm font-semibold text-cream">{user.name.charAt(0)}</span>
              </div>
            </header>
            <section className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4" aria-label="Shop summary">
              {cards.map((c) => (
                <button key={c.label} onClick={() => setTab(c.go)} className={clsx("rounded-2xl p-4 text-left transition hover:-translate-y-0.5 sm:p-5", c.dark ? "bg-ink text-cream" : "bg-white text-ink")}>
                  <p className={clsx("text-sm", c.dark ? "text-cream/80" : "text-muted")}>{c.label}</p>
                  <p className="mt-2 truncate text-2xl font-semibold sm:text-3xl">{c.value}</p>
                  <p className={clsx("mt-1 text-xs", c.dark ? "text-cream/60" : "text-muted")}>{c.note}</p>
                </button>
              ))}
            </section>
            <button onClick={() => setHelp(true)} className="group mt-4 flex w-full items-center gap-4 rounded-2xl bg-white p-4 text-left transition hover:-translate-y-0.5 sm:p-5">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-gold text-ink transition group-hover:scale-105"><Play size={20} /></span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">New here? Watch the dashboard tutorial</span>
                <span className="block text-sm text-muted">A 2-minute video showing every section, with chapters you can jump to.</span>
              </span>
              <span className="hidden text-sm font-semibold text-gold-dark sm:inline">Watch →</span>
            </button>
            {(newEnquiries > 0 || openReturns > 0 || newPreBooks > 0) && (
              <section className="mt-4 flex flex-wrap gap-3">
                {newPreBooks > 0 && <button onClick={() => setTab("prebooks")} className="rounded-full bg-gold/25 px-4 py-2 text-sm font-semibold">{newPreBooks} new pre-book request{newPreBooks > 1 ? "s" : ""} →</button>}
                {newEnquiries > 0 && <button onClick={() => setTab("enquiries")} className="rounded-full bg-gold/25 px-4 py-2 text-sm font-semibold">{newEnquiries} new enquir{newEnquiries > 1 ? "ies" : "y"} →</button>}
                {openReturns > 0 && <button onClick={() => setTab("returns")} className="rounded-full bg-gold/25 px-4 py-2 text-sm font-semibold">{openReturns} return request{openReturns > 1 ? "s" : ""} →</button>}
              </section>
            )}
          </>
        ) : (
          <section className="rounded-2xl bg-white p-4 sm:p-6" aria-labelledby="admin-section-h">
            <div className="border-b border-ink/10 pb-4">
              <h2 id="admin-section-h" className="text-lg font-semibold">{current.label}</h2>
              <p className="text-sm text-muted">{current.hint}</p>
            </div>
            <div className="mt-5">
              {tab === "orders" && <OrdersTab />}
              {tab === "prebooks" && <PreBooksSection />}
              {tab === "payments" && <PaymentsSection />}
              {tab === "returns" && <ReturnsSection />}
              {tab === "products" && <ProductsTab />}
              {tab === "categories" && <CategoriesTab />}
              {tab === "contents" && <ContentsSection />}
              {tab === "shipping" && <ShippingSection />}
              {tab === "customers" && <CustomersSection />}
              {tab === "coupons" && <CouponsSection />}
              {tab === "reviews" && <ReviewsSection />}
              {tab === "reports" && <ReportsSection />}
              {tab === "enquiries" && <EnquiriesSection />}
              {tab === "settings" && <SettingsSection />}
            </div>
          </section>
        )}
      </div>
      <TutorialModal open={help} onClose={() => setHelp(false)} />
    </div>
  );
}
