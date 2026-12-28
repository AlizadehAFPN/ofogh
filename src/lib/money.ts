/**
 * Money, kept as whole minor units (cents for the lira, dollar and euro; the toman has none),
 * so adding amounts up never drifts. Currencies are never converted into each other.
 */
import { faDigits, faNumber, latinDigits } from './format';

export const CURRENCIES = ['IRT', 'TRY', 'USD', 'EUR'] as const;
export type Currency = (typeof CURRENCIES)[number];

const NAMES: Record<Currency, string> = { IRT: 'تومان', TRY: 'لیر', USD: 'دلار', EUR: 'یورو' };
const DECIMALS: Record<Currency, number> = { IRT: 0, TRY: 2, USD: 2, EUR: 2 };

export const currencyName = (currency: Currency): string => NAMES[currency];
export const isCurrency = (value: unknown): value is Currency => CURRENCIES.includes(value as Currency);

const unit = (currency: Currency) => 10 ** DECIMALS[currency];

/** "۱٬۲۵۰٬۰۰۰" */
export function amountText(minor: number, currency: Currency): string {
  const value = minor / unit(currency);
  return faNumber(DECIMALS[currency] && !Number.isInteger(value) ? Number(value.toFixed(DECIMALS[currency])) : value);
}

/** "۱٬۲۵۰٬۰۰۰ تومان" */
export const moneyText = (minor: number, currency: Currency): string => `${amountText(minor, currency)} ${NAMES[currency]}`;

const MAX_MINOR = 1e14;

/** What was typed ("۱٬۲۵۰٬۰۰۰", "12.5") as minor units, or null when it is not an amount above zero. */
export function parseAmount(text: string, currency: Currency): number | null {
  const plain = latinDigits(text).replace(/[٬,\s]/g, '').replace(/٫/g, '.');
  if (!/^\d*\.?\d*$/.test(plain) || !/\d/.test(plain)) return null;
  const minor = Math.round(Number(plain) * unit(currency));
  return minor > 0 && minor <= MAX_MINOR ? minor : null;
}

/** Groups the digits while they are being typed; keeps a decimal part only where the currency has one. */
export function amountInput(text: string, currency: Currency): string {
  const plain = latinDigits(text).replace(/[٬,\s]/g, '').replace(/[٫/]/g, '.').replace(/[^\d.]/g, '');
  const dot = DECIMALS[currency] ? plain.indexOf('.') : -1;
  const whole = (dot < 0 ? plain.replace(/\..*$/, '') : plain.slice(0, dot)).replace(/^0+(?=\d)/, '').slice(0, 13);
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '٬');
  if (dot < 0) return faDigits(grouped);
  return faDigits(`${grouped || '0'}٫${plain.slice(dot + 1).replace(/\./g, '').slice(0, DECIMALS[currency])}`);
}

const ONES = ['', 'یک', 'دو', 'سه', 'چهار', 'پنج', 'شش', 'هفت', 'هشت', 'نه', 'ده', 'یازده', 'دوازده', 'سیزده', 'چهارده', 'پانزده', 'شانزده', 'هفده', 'هجده', 'نوزده'];
const TENS = ['', '', 'بیست', 'سی', 'چهل', 'پنجاه', 'شصت', 'هفتاد', 'هشتاد', 'نود'];
const HUNDREDS = ['', 'صد', 'دویست', 'سیصد', 'چهارصد', 'پانصد', 'ششصد', 'هفتصد', 'هشتصد', 'نهصد'];
const SCALES = ['', 'هزار', 'میلیون', 'میلیارد', 'هزار میلیارد'];

function below1000(n: number): string {
  const rest = n % 100;
  const parts = [HUNDREDS[Math.floor(n / 100)]];
  if (rest < 20) parts.push(ONES[rest]);
  else parts.push(TENS[Math.floor(rest / 10)], ONES[rest % 10]);
  return parts.filter(Boolean).join(' و ');
}

/** A whole number in words, so one zero too many in a toman amount is seen at once. */
export function inWords(value: number): string {
  if (value === 0) return 'صفر';
  const parts: string[] = [];
  for (let rest = Math.floor(value), scale = 0; rest > 0 && scale < SCALES.length; rest = Math.floor(rest / 1000), scale++) {
    const group = rest % 1000;
    if (group === 0) continue;
    // «هزار», not «یک هزار».
    parts.unshift(scale === 1 && group === 1 ? 'هزار' : [below1000(group), SCALES[scale]].filter(Boolean).join(' '));
  }
  return parts.join(' و ');
}

export function amountInWords(minor: number, currency: Currency): string {
  const whole = Math.floor(minor / unit(currency));
  return `${inWords(whole)} ${NAMES[currency]}`;
}

/** Sums per currency, in the fixed order of CURRENCIES, leaving out the ones not used. */
export function totals(items: readonly { amount: number; currency: Currency }[]): { currency: Currency; amount: number }[] {
  return CURRENCIES.map((currency) => ({
    currency,
    amount: items.reduce((sum, item) => (item.currency === currency ? sum + item.amount : sum), 0),
  })).filter((t) => t.amount > 0);
}
