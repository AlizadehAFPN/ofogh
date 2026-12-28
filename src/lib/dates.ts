/**
 * Calendar days as 'YYYY-MM-DD' in the device's own time zone, shown in the Persian or the
 * Gregorian calendar. Day arithmetic runs on UTC midnights, so clock changes never shift a day.
 */
import { faDigits } from './format';
import { dayKeyOfJalali, JALALI_MONTHS, jalaliMonthLength, jalaliOfDayKey } from './jalali';

export type DayKey = string;
export type CalendarKind = 'jalali' | 'gregorian';

const DAY = 86_400_000;

export const GREGORIAN_MONTHS = [
  'ژانویه',
  'فوریه',
  'مارس',
  'آوریل',
  'مه',
  'ژوئن',
  'ژوئیه',
  'اوت',
  'سپتامبر',
  'اکتبر',
  'نوامبر',
  'دسامبر',
] as const;

/** Sunday first, as Date counts them. */
const WEEKDAYS = ['یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنج‌شنبه', 'جمعه', 'شنبه'] as const;
const WEEKDAY_INITIALS = ['ی', 'د', 'س', 'چ', 'پ', 'ج', 'ش'] as const;

const pad = (n: number) => String(n).padStart(2, '0');

export function dayKey(ms: number): DayKey {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function isDayKey(value: unknown): value is DayKey {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && keyOf(utc(value)) === value;
}

function utc(key: DayKey): number {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

const keyOf = (ms: number): DayKey => (Number.isFinite(ms) ? new Date(ms).toISOString().slice(0, 10) : '');

export function addDays(key: DayKey, days: number): DayKey {
  return keyOf(utc(key) + days * DAY);
}

/** Whole days from `from` to `to`: 0 for the same day, negative when `to` is earlier. */
export function daysBetween(from: DayKey, to: DayKey): number {
  return Math.round((utc(to) - utc(from)) / DAY);
}

/** 0 Sunday … 6 Saturday. */
export const weekdayIndex = (key: DayKey): number => new Date(utc(key)).getUTCDay();

export const weekdayName = (key: DayKey): string => WEEKDAYS[weekdayIndex(key)];

/** The moment a day (and a 'HH:MM' time) is on this device's clock. */
export function momentOf(key: DayKey, time: string | null): number {
  const [y, m, d] = key.split('-').map(Number);
  const [h, min] = (time ?? '00:00').split(':').map(Number);
  return new Date(y, m - 1, d, h, min).getTime();
}

export interface MonthRef {
  calendar: CalendarKind;
  year: number;
  /** 1 to 12. */
  month: number;
}

export function monthOf(key: DayKey, calendar: CalendarKind): MonthRef {
  if (calendar === 'jalali') {
    const { jy, jm } = jalaliOfDayKey(key);
    return { calendar, year: jy, month: jm };
  }
  const [year, month] = key.split('-').map(Number);
  return { calendar, year, month };
}

export function shiftMonth({ calendar, year, month }: MonthRef, by: number): MonthRef {
  const index = year * 12 + (month - 1) + by;
  return { calendar, year: Math.floor(index / 12), month: (index % 12) + 1 };
}

export function firstDayOf({ calendar, year, month }: MonthRef): DayKey {
  return calendar === 'jalali' ? dayKeyOfJalali({ jy: year, jm: month, jd: 1 }) : `${year}-${pad(month)}-01`;
}

export function monthLength({ calendar, year, month }: MonthRef): number {
  return calendar === 'jalali' ? jalaliMonthLength(year, month) : new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export const lastDayOf = (month: MonthRef): DayKey => addDays(firstDayOf(month), monthLength(month) - 1);

export function monthName({ calendar, month }: MonthRef): string {
  return calendar === 'jalali' ? JALALI_MONTHS[month - 1] : GREGORIAN_MONTHS[month - 1];
}

export const monthTitle = (month: MonthRef): string => `${monthName(month)} ${faDigits(month.year)}`;

/** The day the week starts on: Saturday beside Persian months, Monday beside Gregorian ones. */
const weekStart = (calendar: CalendarKind): number => (calendar === 'jalali' ? 6 : 1);

export function weekdayHeaders(calendar: CalendarKind): { initial: string; name: string }[] {
  return Array.from({ length: 7 }, (_, i) => {
    const day = (weekStart(calendar) + i) % 7;
    return { initial: WEEKDAY_INITIALS[day], name: WEEKDAYS[day] };
  });
}

/** A month as rows of seven days; days of the neighbouring months are null. */
export function monthGrid(month: MonthRef): (DayKey | null)[][] {
  const first = firstDayOf(month);
  const lead = (weekdayIndex(first) - weekStart(month.calendar) + 7) % 7;
  const length = monthLength(month);
  const rows: (DayKey | null)[][] = [];
  for (let start = -lead; start < length; start += 7) {
    rows.push(Array.from({ length: 7 }, (_, i) => (start + i >= 0 && start + i < length ? addDays(first, start + i) : null)));
  }
  return rows;
}

/** The day of the month, in Persian digits. */
export function dayNumber(key: DayKey, calendar: CalendarKind): string {
  return faDigits(calendar === 'jalali' ? jalaliOfDayKey(key).jd : Number(key.slice(8)));
}

/** "۷ دی", or "۷ دی ۱۴۰۵" with the year. */
export function dayText(key: DayKey, calendar: CalendarKind, withYear = false): string {
  const month = monthOf(key, calendar);
  return `${dayNumber(key, calendar)} ${monthName(month)}${withYear ? ` ${faDigits(month.year)}` : ''}`;
}

/** "پنج‌شنبه ۱۰ دی"; the year is added when it is not `today`'s. */
export function dayWithWeekday(key: DayKey, calendar: CalendarKind, today: DayKey): string {
  const otherYear = monthOf(key, calendar).year !== monthOf(today, calendar).year;
  return `${weekdayName(key)} ${dayText(key, calendar, otherYear)}`;
}

export const otherCalendar = (calendar: CalendarKind): CalendarKind => (calendar === 'jalali' ? 'gregorian' : 'jalali');

export const timeText = (time: string): string => faDigits(time);
