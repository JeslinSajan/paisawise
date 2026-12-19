import { CURRENCIES } from "./constants";
import type { CurrencyCode } from "./types";

export function getCurrencyMeta(currency: string) {
  return CURRENCIES.find((c) => c.code === currency) ?? CURRENCIES[0];
}

export function formatMoney(amount: number, currency: CurrencyCode | string = "INR"): string {
  const meta = getCurrencyMeta(currency);
  const safe = Number.isFinite(amount) ? amount : 0;
  try {
    return new Intl.NumberFormat(meta.locale, {
      style: "currency",
      currency: meta.code,
      maximumFractionDigits: Math.abs(safe) >= 1000 ? 0 : 2,
      minimumFractionDigits: 0,
    }).format(safe);
  } catch {
    return `${meta.symbol}${safe.toFixed(0)}`;
  }
}

export function formatCompactMoney(amount: number, currency: CurrencyCode | string = "INR"): string {
  const meta = getCurrencyMeta(currency);
  const abs = Math.abs(amount);
  const sign = amount < 0 ? "-" : "";
  if (currency === "INR") {
    if (abs >= 10000000) return `${sign}${meta.symbol}${(abs / 10000000).toFixed(1)}Cr`;
    if (abs >= 100000) return `${sign}${meta.symbol}${(abs / 100000).toFixed(1)}L`;
    if (abs >= 1000) return `${sign}${meta.symbol}${(abs / 1000).toFixed(abs >= 10000 ? 0 : 1)}k`;
    return `${sign}${meta.symbol}${Math.round(abs)}`;
  }
  if (abs >= 1000000) return `${sign}${meta.symbol}${(abs / 1000000).toFixed(1)}M`;
  if (abs >= 1000) return `${sign}${meta.symbol}${(abs / 1000).toFixed(abs >= 10000 ? 0 : 1)}k`;
  return `${sign}${meta.symbol}${Math.round(abs)}`;
}

export function getCurrentMonth(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getMonthRange(month: string): { start: string; end: string; daysInMonth: number } {
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  const now = new Date();
  const year = match ? Number(match[1]) : now.getFullYear();
  const monthIdx = match ? Number(match[2]) - 1 : now.getMonth();
  const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
  const mm = String(monthIdx + 1).padStart(2, "0");
  return {
    start: `${year}-${mm}-01`,
    end: `${year}-${mm}-${String(daysInMonth).padStart(2, "0")}`,
    daysInMonth,
  };
}

export function shiftMonth(month: string, delta: number): string {
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  const now = new Date();
  const year = match ? Number(match[1]) : now.getFullYear();
  const monthIdx = match ? Number(match[2]) - 1 : now.getMonth();
  const target = new Date(year, monthIdx + delta, 1);
  return `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, "0")}`;
}

export function formatMonthLabel(month: string, style: "short" | "long" = "long"): string {
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  if (!match) return month;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, 1);
  return date.toLocaleDateString("en-US", {
    month: style === "short" ? "short" : "long",
    year: style === "short" ? undefined : "numeric",
  });
}

export function formatShortDate(isoDate: string): string {
  const clean = isoDate.slice(0, 10);
  const parts = clean.split("-");
  if (parts.length !== 3) return isoDate;
  const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

export function normalizeDateString(value: unknown): string {
  if (value instanceof Date) {
    const y = value.getUTCFullYear();
    const m = String(value.getUTCMonth() + 1).padStart(2, "0");
    const d = String(value.getUTCDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  return String(value ?? "").slice(0, 10);
}
