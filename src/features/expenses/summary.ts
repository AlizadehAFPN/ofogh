/** Adding up expenses for the page that shows them. Pure. */
import type { Expense } from '@/data/model';
import type { DayKey } from '@/lib/dates';
import { CURRENCIES, type Currency } from '@/lib/money';

export interface Share {
  /** A category or task id, or null for expenses without one. */
  key: string | null;
  amount: number;
  /** Of everything in this currency, in whole percent. */
  percent: number;
}

export interface CurrencySummary {
  currency: Currency;
  total: number;
  count: number;
  shares: Share[];
}

/** One summary per currency that was used; amounts in different currencies are never added together. */
export function summarize(expenses: readonly Expense[], keyOf: (expense: Expense) => string | null): CurrencySummary[] {
  return CURRENCIES.flatMap((currency) => {
    const own = expenses.filter((e) => e.currency === currency);
    if (own.length === 0) return [];
    const sums = new Map<string | null, number>();
    for (const e of own) sums.set(keyOf(e), (sums.get(keyOf(e)) ?? 0) + e.amount);
    const total = own.reduce((sum, e) => sum + e.amount, 0);
    const shares = [...sums]
      .map(([key, amount]) => ({ key, amount, percent: Math.round((amount / total) * 100) }))
      .sort((a, b) => b.amount - a.amount);
    return [{ currency, total, count: own.length, shares }];
  });
}

/** Newest day first, and within a day what was written down last. */
export function byDay(expenses: readonly Expense[]): { day: DayKey; expenses: Expense[] }[] {
  const days: { day: DayKey; expenses: Expense[] }[] = [];
  for (const e of [...expenses].sort((a, b) => b.day.localeCompare(a.day) || b.createdAt - a.createdAt)) {
    const last = days[days.length - 1];
    if (last?.day === e.day) last.expenses.push(e);
    else days.push({ day: e.day, expenses: [e] });
  }
  return days;
}
