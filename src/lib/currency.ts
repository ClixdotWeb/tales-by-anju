export type Currency = "INR" | "GBP" | "USD";

// Indicative display rates only (prices are stored and charged in INR).
export const RATES: Record<Currency, number> = { INR: 1, GBP: 1 / 108, USD: 1 / 85 };
export const CURRENCIES: { code: Currency; symbol: string; label: string }[] = [
  { code: "INR", symbol: "₹", label: "INR ₹" },
  { code: "GBP", symbol: "£", label: "GBP £" },
  { code: "USD", symbol: "$", label: "USD $" },
];

const fmt: Partial<Record<Currency, Intl.NumberFormat>> = {};

export function formatPrice(inr: number, currency: Currency = "INR") {
  const value = inr * RATES[currency];
  fmt[currency] ??= new Intl.NumberFormat(currency === "INR" ? "en-IN" : currency === "GBP" ? "en-GB" : "en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: currency === "INR" ? 0 : 2,
    minimumFractionDigits: currency === "INR" ? 0 : 2,
  });
  return fmt[currency]!.format(value);
}
