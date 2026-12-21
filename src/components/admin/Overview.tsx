"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
import clsx from "clsx";
import { useCatalog, useData } from "@/lib/store";
import { formatPrice, shopCurrency } from "@/lib/currency";
import type { Order } from "@/lib/types";
import { countsAsRevenue, netMinor } from "@/lib/shop";
import { ChevronLeft, ChevronRight } from "@/components/Icons";

/* ---------- small icons used only here ---------- */
type I = { size?: number; className?: string };
const sv = (size = 16, className?: string) => ({ width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true, className });
export const TrendUp = ({ size, className }: I) => (<svg {...sv(size, className)}><path d="m3 17 6-6 4 4 8-8" /><path d="M15 7h6v6" /></svg>);
export const TrendDown = ({ size, className }: I) => (<svg {...sv(size, className)}><path d="m3 7 6 6 4-4 8 8" /><path d="M15 17h6v-6" /></svg>);
export const ArrowUpRight = ({ size, className }: I) => (<svg {...sv(size, className)}><path d="M7 17 17 7M8 7h9v9" /></svg>);
export const Refresh = ({ size, className }: I) => (<svg {...sv(size, className)}><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></svg>);
export const CalendarIcon = ({ size, className }: I) => (<svg {...sv(size, className)}><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M8 3v4M16 3v4M4 10h16" /></svg>);

export type Period = "Day" | "Week" | "Month" | "Year";
type Go = (tab: "orders" | "prebooks" | "customers" | "products" | "reports") => void;

const DAY = 864e5;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const fmtDate = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
/** Only paid orders count towards revenue and sales. */
const live = (o: Order) => countsAsRevenue(o);

/** Current and previous range for a period. */
function ranges(p: Period, now = new Date()) {
  const today = startOfDay(now);
  if (p === "Day") return { cur: [today, new Date(+today + DAY)], prev: [new Date(+today - DAY), today] } as const;
  if (p === "Week") { const s = new Date(+today - 6 * DAY); return { cur: [s, new Date(+today + DAY)], prev: [new Date(+s - 7 * DAY), s] } as const; }
  if (p === "Month") { const s = new Date(now.getFullYear(), now.getMonth(), 1); return { cur: [s, new Date(now.getFullYear(), now.getMonth() + 1, 1)], prev: [new Date(now.getFullYear(), now.getMonth() - 1, 1), s] } as const; }
  const s = new Date(now.getFullYear(), 0, 1);
  return { cur: [s, new Date(now.getFullYear() + 1, 0, 1)], prev: [new Date(now.getFullYear() - 1, 0, 1), s] } as const;
}
const inRange = (iso: string, [a, b]: readonly [Date, Date]) => { const t = new Date(iso).getTime(); return t >= +a && t < +b; };
const pct = (cur: number, prev: number) => (prev === 0 ? (cur > 0 ? 100 : 0) : ((cur - prev) / prev) * 100);
const compact = (n: number) => (n >= 1e5 ? `${+(n / 1e5).toFixed(1)}L` : n >= 1e3 ? `${+(n / 1e3).toFixed(1)}K` : String(Math.round(n)));

/** Bars for the revenue chart: last 7 days (Day/Week), last 6 months (Month), last 5 years (Year). */
function revenueBars(orders: Order[], p: Period) {
  const now = new Date();
  const sum = (a: Date, b: Date) => orders.filter((o) => live(o) && o.currency === shopCurrency() && inRange(o.createdAt, [a, b])).reduce((s, o) => s + netMinor(o) / 100, 0);
  if (p === "Day" || p === "Week")
    return Array.from({ length: 7 }, (_, i) => { const a = new Date(+startOfDay(now) - (6 - i) * DAY); return { label: a.toLocaleDateString("en-GB", { weekday: "short" }), value: sum(a, new Date(+a + DAY)) }; });
  if (p === "Month")
    return Array.from({ length: 6 }, (_, i) => { const a = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1); return { label: a.toLocaleDateString("en-GB", { month: "short" }), value: sum(a, new Date(a.getFullYear(), a.getMonth() + 1, 1)) }; });
  return Array.from({ length: 5 }, (_, i) => { const y = now.getFullYear() - 4 + i; return { label: String(y), value: sum(new Date(y, 0, 1), new Date(y + 1, 0, 1)) }; });
}

/* ---------- building blocks ---------- */
export function StatCard({ label, value, change, prevLabel, dark, onClick }: { label: string; value: React.ReactNode; change: number; prevLabel: string; dark?: boolean; onClick?: () => void }) {
  const up = change >= 0;
  return (
    <button
      onClick={onClick}
      className={clsx(
        "relative overflow-hidden rounded-[22px] p-5 text-left transition hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40",
        dark ? "bg-ink text-cream" : "bg-white text-ink"
      )}
    >
      {dark && <span aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(115deg,transparent_35%,rgba(255,255,255,.06)_35%,rgba(255,255,255,.06)_60%,transparent_60%)]" />}
      <span className={clsx("relative block text-sm", dark ? "text-cream/85" : "text-muted")}>{label}</span>
      <span className="relative mt-3 block truncate text-[26px] font-semibold leading-none tracking-tight">{value}</span>
      <span className={clsx("relative mt-3 flex items-center gap-1 text-xs", dark ? "text-cream/75" : "text-muted")}>
        {up ? <TrendUp size={14} className={dark ? "text-[#7BD88F]" : "text-[#2F8A46]"} /> : <TrendDown size={14} className={dark ? "text-[#FF9C9C]" : "text-[#B23A3A]"} />}
        <span className={clsx("font-medium", up ? (dark ? "text-[#7BD88F]" : "text-[#2F8A46]") : dark ? "text-[#FF9C9C]" : "text-[#B23A3A]")}>{Math.abs(change).toFixed(1)}%</span>
        from {prevLabel}
      </span>
    </button>
  );
}

export function RoundIconButton({ label, onClick, children }: { label: string; onClick?: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} aria-label={label} title={label} className="grid h-9 w-9 place-items-center rounded-full bg-page/70 text-ink transition hover:bg-page focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40">
      {children}
    </button>
  );
}

function BarChart({ bars }: { bars: { label: string; value: number }[] }) {
  const max = Math.max(...bars.map((b) => b.value), 0);
  const top = max <= 0 ? 1000 : (() => { const p = 10 ** Math.floor(Math.log10(max)); return Math.ceil(max / p) * p; })();
  const ticks = [1, 0.8, 0.6, 0.4, 0.2, 0].map((f) => top * f);
  const hi = bars.length - 1; // the current period is highlighted, like the reference
  return (
    <div className="mt-4 flex h-[230px] gap-3" role="img" aria-label={`Revenue: ${bars.map((b) => `${b.label} ${formatPrice(b.value)}`).join(", ")}`}>
      <div className="flex flex-col justify-between pb-7 text-right text-xs text-muted">
        {ticks.map((t) => <span key={t} className="leading-none">{compact(t)}</span>)}
      </div>
      <div className="flex flex-1 items-end justify-around gap-2 sm:gap-4">
        {bars.map((b, i) => (
          <div key={b.label + i} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2">
            <div className="flex w-full flex-1 items-end justify-center">
              <div
                title={`${b.label}: ${formatPrice(b.value)}`}
                className={clsx(
                  "w-full max-w-[46px] rounded-[12px] transition-all duration-500",
                  i === hi ? "bg-gold" : "bg-ink bg-[linear-gradient(120deg,transparent_40%,rgba(255,255,255,.07)_40%,rgba(255,255,255,.07)_62%,transparent_62%)]"
                )}
                style={{ height: `${Math.max(4, (b.value / top) * 100)}%` }}
              />
            </div>
            <span className={clsx("truncate text-xs", i === hi ? "font-semibold text-ink" : "text-muted")}>{b.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Ring({ value }: { value: number }) {
  const r = 22, c = 2 * Math.PI * r;
  return (
    <svg width="60" height="60" viewBox="0 0 60 60" role="img" aria-label={`${Math.round(value)}%`} className="shrink-0">
      <circle cx="30" cy="30" r={r} fill="none" stroke="#F3E6D3" strokeWidth="7" />
      <circle cx="30" cy="30" r={r} fill="none" stroke="#D4A24C" strokeWidth="7" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - value / 100)} transform="rotate(-90 30 30)" />
      <text x="30" y="34" textAnchor="middle" className="fill-ink text-[12px] font-semibold">{Math.round(value)}%</text>
    </svg>
  );
}

/** Week strip calendar: highlights today, shows a dot on days with orders. */
function WeekCalendar({ orders }: { orders: Order[] }) {
  const [offset, setOffset] = useState(0); // in weeks
  const today = startOfDay(new Date());
  const center = new Date(+today + offset * 7 * DAY);
  const days = Array.from({ length: 5 }, (_, i) => new Date(+center + (i - 2) * DAY));
  const count = (d: Date) => orders.filter((o) => inRange(o.createdAt, [d, new Date(+d + DAY)])).length;
  return (
    <div>
      <div className="flex items-center justify-center gap-6">
        <button onClick={() => setOffset((o) => o - 1)} aria-label="Previous week" className="grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-page/70"><ChevronLeft size={18} /></button>
        <p className="min-w-[150px] text-center text-[17px] font-medium">{center.toLocaleDateString("en-GB", { month: "long", year: "numeric" })}</p>
        <button onClick={() => setOffset((o) => o + 1)} aria-label="Next week" className="grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-page/70"><ChevronRight size={18} /></button>
      </div>
      <ul className="mt-5 grid grid-cols-5 gap-1 text-center">
        {days.map((d) => {
          const isToday = +d === +today;
          const n = count(d);
          return (
            <li key={+d} title={`${n} order${n === 1 ? "" : "s"} on ${fmtDate(d)}`} className={clsx("mx-auto flex w-full max-w-[52px] flex-col items-center gap-5 rounded-[14px] py-3", isToday && "bg-gold text-ink shadow-[0_8px_18px_-8px_rgba(135,96,31,.6)]")}>
              <span className={clsx("text-sm", isToday ? "font-semibold" : "text-muted")}>{d.toLocaleDateString("en-GB", { weekday: "short" })}</span>
              <span className="relative text-sm font-semibold">
                {d.getDate()}
                {n > 0 && <span aria-hidden className={clsx("absolute -bottom-2 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full", "bg-ink")} />}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const STATUS_PILL: Record<string, string> = {
  Placed: "bg-page text-muted",
  Confirmed: "bg-[#E4F0E6] text-[#2F6B3A]",
  Packed: "bg-gold-light/60 text-ink",
  Shipped: "bg-gold text-ink",
  "Out for delivery": "bg-gold text-ink",
  "Delivery failed": "bg-[#F6E3E3] text-[#7A2E2E]",
  "Returned to origin": "bg-[#F6E3E3] text-[#7A2E2E]",
  Delivered: "bg-ink text-cream",
  Cancelled: "bg-[#F6E3E3] text-[#7A2E2E]",
};

/* ---------- the dashboard ---------- */
export default function Overview({ go, period }: { go: Go; period: Period }) {
  const orders = useData((s) => s.orders);
  const customers = useData((s) => s.customers);
  const prebookings = useData((s) => s.prebookings);
  const loadPrivate = useData((s) => s.loadPrivate);
  const catalog = useCatalog();
  const [refreshing, setRefreshing] = useState(false);

  const stats = useMemo(() => {
    const { cur, prev } = ranges(period);
    // Net of refunds, in the shop currency.
    const rev = (r: readonly [Date, Date]) => orders.filter((o) => live(o) && o.currency === shopCurrency() && inRange(o.createdAt, r)).reduce((s, o) => s + netMinor(o) / 100, 0);
    const cnt = (r: readonly [Date, Date]) => orders.filter((o) => inRange(o.createdAt, r)).length;
    const units = (r: readonly [Date, Date]) => orders.filter((o) => live(o) && inRange(o.createdAt, r)).reduce((s, o) => s + o.items.reduce((a, i) => a + i.qty, 0), 0);
    const cust = (r: readonly [Date, Date]) => customers.filter((c) => inRange(c.createdAt, r)).length;
    return {
      cur,
      revenue: [rev(cur), pct(rev(cur), rev(prev))],
      orders: [cnt(cur), pct(cnt(cur), cnt(prev))],
      customers: [cust(cur), pct(cust(cur), cust(prev))],
      units: [units(cur), pct(units(cur), units(prev))],
    } as const;
  }, [orders, customers, period]);

  const bars = useMemo(() => revenueBars(orders, period), [orders, period]);
  const handled = prebookings.length ? (prebookings.filter((p) => p.status !== "New").length / prebookings.length) * 100 : 0;
  const newPre = prebookings.filter((p) => p.status === "New").length;
  const prevLabel = { Day: "yesterday", Week: "last week", Month: "last month", Year: "last year" }[period];
  const latest = orders.slice(0, 8);
  const cover = (id: string) => catalog.find((b) => b.id === id)?.cover;

  const refresh = async () => { setRefreshing(true); await loadPrivate(); setRefreshing(false); };

  return (
    <div className="space-y-5">
      <p className="flex items-center justify-end gap-2 text-sm text-muted sm:hidden">
        <CalendarIcon size={15} /> {fmtDate(stats.cur[0])} – {fmtDate(new Date(+stats.cur[1] - DAY))}
      </p>

      {/* KPI cards */}
      <section aria-label="Shop summary" className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 xl:grid-cols-4">
        <StatCard dark label="Total Revenue" value={formatPrice(stats.revenue[0])} change={stats.revenue[1]} prevLabel={prevLabel} onClick={() => go("reports")} />
        <StatCard label="Orders" value={stats.orders[0].toLocaleString("en-IN")} change={stats.orders[1]} prevLabel={prevLabel} onClick={() => go("orders")} />
        <StatCard label="New Customers" value={stats.customers[0].toLocaleString("en-IN")} change={stats.customers[1]} prevLabel={prevLabel} onClick={() => go("customers")} />
        <StatCard label="Books Sold" value={stats.units[0].toLocaleString("en-IN")} change={stats.units[1]} prevLabel={prevLabel} onClick={() => go("products")} />
      </section>

      {/* chart + calendar */}
      <section className="grid gap-5 lg:grid-cols-[1.45fr_1fr]">
        <div className="rounded-[22px] bg-white p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-[17px] font-medium">Total Revenue</h2>
            <RoundIconButton label="Open reports" onClick={() => go("reports")}><ArrowUpRight size={16} /></RoundIconButton>
          </div>
          <BarChart bars={bars} />
        </div>

        <div className="flex flex-col gap-4 rounded-[22px] bg-white p-5 sm:p-6">
          <WeekCalendar orders={orders} />
          <button onClick={() => go("prebooks")} className="mt-auto flex items-center justify-between gap-3 rounded-[18px] border border-ink/10 p-4 text-left shadow-[0_6px_20px_-14px_rgba(43,27,20,.3)] transition hover:bg-cream">
            <span>
              <span className="block text-[15px] font-medium">Pre-book requests</span>
              <span className="mt-1.5 flex items-center gap-1 text-xs text-muted">
                <TrendUp size={14} className="text-[#2F8A46]" />
                <span className="font-medium text-[#2F8A46]">{newPre} new</span> · {prebookings.length} total
              </span>
            </span>
            <Ring value={handled} />
          </button>
        </div>
      </section>

      {/* latest orders */}
      <section className="overflow-hidden rounded-[22px] bg-white" aria-labelledby="latest-h">
        <div className="flex items-center justify-between px-5 py-4 sm:px-6">
          <h2 id="latest-h" className="text-[17px] font-medium">Latest Orders</h2>
          <div className="flex gap-2">
            <RoundIconButton label="Refresh" onClick={refresh}><Refresh size={16} className={refreshing ? "animate-spin" : undefined} /></RoundIconButton>
            <RoundIconButton label="All orders" onClick={() => go("orders")}><ArrowUpRight size={16} /></RoundIconButton>
          </div>
        </div>
        {latest.length === 0 ? (
          <p className="border-t border-ink/10 px-6 py-10 text-center text-sm text-muted">No orders yet. They appear here as soon as a customer checks out.</p>
        ) : (
          <>
          {/* phones: stacked rows */}
          <ul className="divide-y divide-ink/5 border-t border-ink/10 sm:hidden">
            {latest.map((o) => {
              const first = o.items[0];
              const img = first && cover(first.id);
              return (
                <li key={o.id} className="flex items-center gap-3 px-5 py-3">
                  <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-page/70">{img && <Image src={img} alt="" fill sizes="48px" className="object-cover" />}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{o.address.name}</span>
                    <span className="block truncate text-xs text-muted">#{o.id} · {formatPrice(o.total)}</span>
                  </span>
                  <span className={clsx("shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold", STATUS_PILL[o.status])}>{o.status}</span>
                </li>
              );
            })}
          </ul>
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full min-w-[680px] text-sm">
              <thead>
                <tr className="border-y border-ink/10 text-left text-[15px] text-muted">
                  <th className="px-6 py-3 font-normal">Book</th><th className="px-4 py-3 font-normal">Customer</th><th className="px-4 py-3 font-normal">Order ID</th><th className="px-4 py-3 font-normal">Amount</th><th className="px-6 py-3 font-normal">Status</th>
                </tr>
              </thead>
              <tbody>
                {latest.map((o) => {
                  const first = o.items[0];
                  const img = first && cover(first.id);
                  const more = o.items.length - 1;
                  return (
                    <tr key={o.id} className="border-b border-ink/5 last:border-0">
                      <td className="px-6 py-3">
                        <div className="flex items-center gap-3">
                          <span className="relative h-10 w-16 shrink-0 overflow-hidden rounded-lg bg-page/70">{img && <Image src={img} alt="" fill sizes="64px" className="object-cover" />}</span>
                          <span className="min-w-0">
                            <span className="block max-w-[220px] truncate font-semibold">{first?.title ?? "—"}</span>
                            {more > 0 && <span className="text-xs text-muted">+{more} more</span>}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-medium">{o.address.name}</td>
                      <td className="px-4 py-3 font-medium">#{o.id}</td>
                      <td className="px-4 py-3 font-medium">{formatPrice(o.total)}</td>
                      <td className="px-6 py-3"><span className={clsx("inline-block min-w-[86px] rounded-full px-4 py-1.5 text-center text-xs font-semibold", STATUS_PILL[o.status])}>{o.status}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          </>
        )}
      </section>
    </div>
  );
}

export { ranges, fmtDate, DAY };
