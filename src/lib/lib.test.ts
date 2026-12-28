import assert from 'node:assert/strict';
import { test } from 'node:test';

import { addDays, dayText, daysBetween, dayWithWeekday, isDayKey, lastDayOf, monthGrid, monthOf, monthTitle, shiftMonth, weekdayHeaders } from './dates';
import { foldText } from './format';
import { amountInput, amountInWords, inWords, moneyText, parseAmount, totals } from './money';

test('days are counted by the calendar, across months, years and clock changes', () => {
  assert.equal(daysBetween('2026-12-28', '2027-01-02'), 5);
  assert.equal(daysBetween('2026-03-28', '2026-03-30'), 2);
  assert.equal(daysBetween('2026-12-28', '2026-12-26'), -2);
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
  assert.ok(isDayKey('2028-02-29'));
  assert.ok(!isDayKey('2027-02-29') && !isDayKey('soon') && !isDayKey(null));
});

test('a day reads in either calendar', () => {
  assert.equal(dayText('2026-12-28', 'jalali', true), '۷ دی ۱۴۰۵');
  assert.equal(dayText('2026-12-28', 'gregorian'), '۲۸ دسامبر');
  assert.equal(dayWithWeekday('2026-12-31', 'jalali', '2026-12-28'), 'پنج‌شنبه ۱۰ دی');
  assert.equal(dayWithWeekday('2027-03-21', 'jalali', '2026-12-28'), 'یکشنبه ۱ فروردین ۱۴۰۶');
});

test('month grids start on Saturday for Persian months and on Monday for Gregorian ones', () => {
  const dey = monthOf('2026-12-28', 'jalali');
  assert.equal(monthTitle(dey), 'دی ۱۴۰۵');
  const grid = monthGrid(dey);
  // 1 Dey 1405 is Tuesday 22 December 2026: three empty cells before it.
  assert.deepEqual(grid[0], [null, null, null, '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25']);
  assert.equal(grid.flat().filter(Boolean).length, 30);
  assert.equal(weekdayHeaders('jalali')[0].name, 'شنبه');
  assert.equal(weekdayHeaders('gregorian')[0].name, 'دوشنبه');
  assert.deepEqual(shiftMonth({ calendar: 'jalali', year: 1405, month: 12 }, 1), { calendar: 'jalali', year: 1406, month: 1 });
  assert.deepEqual(shiftMonth({ calendar: 'jalali', year: 1405, month: 1 }, -1), { calendar: 'jalali', year: 1404, month: 12 });
  assert.equal(lastDayOf(dey), '2027-01-20');
});

test('amounts are read as people type them', () => {
  assert.equal(parseAmount('۱٬۲۵۰٬۰۰۰', 'IRT'), 1_250_000);
  assert.equal(parseAmount('12.5', 'TRY'), 1250);
  assert.equal(parseAmount('۱۲٫۵', 'USD'), 1250);
  for (const bad of ['', '0', 'abc', '1.2.3', '.']) assert.equal(parseAmount(bad, 'TRY'), null, bad);
  assert.equal(amountInput('1250000', 'IRT'), '۱٬۲۵۰٬۰۰۰');
  assert.equal(amountInput('1250.5', 'IRT'), '۱٬۲۵۰');
  assert.equal(amountInput('0012.345', 'TRY'), '۱۲٫۳۴');
  assert.equal(amountInput('۱۲/', 'TRY'), '۱۲٫');
  assert.equal(moneyText(125050, 'TRY'), '۱٬۲۵۰٫۵ لیر');
});

test('amounts in words, and totals per currency', () => {
  assert.equal(inWords(1_250_000), 'یک میلیون و دویست و پنجاه هزار');
  assert.equal(inWords(1_001), 'هزار و یک');
  assert.equal(inWords(21_000), 'بیست و یک هزار');
  assert.equal(amountInWords(1_200_000, 'IRT'), 'یک میلیون و دویست هزار تومان');
  assert.deepEqual(
    totals([{ amount: 10, currency: 'TRY' }, { amount: 5, currency: 'IRT' }, { amount: 7, currency: 'TRY' }]),
    [{ currency: 'IRT', amount: 5 }, { currency: 'TRY', amount: 17 }],
  );
});

test('search forgives keyboard differences', () => {
  assert.equal(foldText('پيگيري  بانك'), foldText('پیگیری بانک'));
  assert.equal(foldText('می‌شود'), foldText('می شود'));
});
