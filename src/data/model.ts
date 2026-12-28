/** The app's own shapes, read from stored records. A record that is deleted or incomplete reads as null. */
import { isDayKey, type DayKey } from '@/lib/dates';
import { isCurrency, type Currency } from '@/lib/money';

import type { Rec, Scalar } from './records';

/** `by`: any day up to the due day. `on`: only on the day itself, like an exam. */
export type TaskMode = 'by' | 'on';

export interface Task {
  id: string;
  title: string;
  note: string;
  categoryId: string | null;
  due: DayKey;
  /** 'HH:MM', or null for the whole day. */
  time: string | null;
  mode: TaskMode;
  /** How many parts the task has, or null when it is simply done or not. */
  total: number | null;
  /** What a part is called («مورد»، «فصل»). */
  unit: string;
  done: number;
  completedAt: number | null;
  createdAt: number;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
  order: number;
}

export interface Expense {
  id: string;
  taskId: string;
  /** Minor units, see lib/money. */
  amount: number;
  currency: Currency;
  note: string;
  day: DayKey;
  createdAt: number;
}

export const DEFAULT_UNIT = 'مورد';
export const MAX_TOTAL = 999;

const text = (v: Scalar | undefined): string => (typeof v === 'string' ? v : '');
const number = (v: Scalar | undefined, fallback = 0): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);

export function toTask({ id, values: v }: Rec): Task | null {
  if (v.deleted === true || !text(v.title) || !isDayKey(v.due)) return null;
  const total = number(v.total) >= 1 ? Math.min(MAX_TOTAL, Math.floor(number(v.total))) : null;
  return {
    id,
    title: text(v.title),
    note: text(v.note),
    categoryId: text(v.categoryId) || null,
    due: v.due,
    time: /^([01]\d|2[0-3]):[0-5]\d$/.test(text(v.time)) ? text(v.time) : null,
    mode: v.mode === 'on' ? 'on' : 'by',
    total,
    unit: text(v.unit) || DEFAULT_UNIT,
    // The total may have been lowered on another device after these parts were done.
    done: total === null ? 0 : Math.min(total, Math.max(0, Math.floor(number(v.done)))),
    completedAt: number(v.completedAt) || null,
    createdAt: number(v.createdAt),
  };
}

export function toCategory({ id, values: v }: Rec): Category | null {
  if (v.deleted === true || !text(v.name)) return null;
  return { id, name: text(v.name), icon: text(v.icon), order: number(v.order) };
}

export function toExpense({ id, values: v }: Rec): Expense | null {
  if (v.deleted === true || !text(v.taskId) || number(v.amount) <= 0 || !isCurrency(v.currency) || !isDayKey(v.day)) return null;
  return {
    id,
    taskId: text(v.taskId),
    amount: Math.round(number(v.amount)),
    currency: v.currency,
    note: text(v.note),
    day: v.day,
    createdAt: number(v.createdAt),
  };
}
