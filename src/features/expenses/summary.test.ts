import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Expense } from '@/data/model';

import { byDay, summarize } from './summary';

let made = 0;
const expense = (patch: Partial<Expense>): Expense => ({
  id: `e${made}`, taskId: 'a', amount: 100, currency: 'IRT', note: '', day: '2026-12-28', createdAt: made++, ...patch,
});

test('each currency is added up on its own, the largest share first', () => {
  const list = [
    expense({ taskId: 'a', amount: 250 }),
    expense({ taskId: 'b', amount: 600 }),
    expense({ taskId: 'a', amount: 150 }),
    expense({ taskId: 'b', amount: 45, currency: 'USD' }),
  ];
  assert.deepEqual(summarize(list, (e) => e.taskId), [
    { currency: 'IRT', total: 1000, count: 3, shares: [{ key: 'b', amount: 600, percent: 60 }, { key: 'a', amount: 400, percent: 40 }] },
    { currency: 'USD', total: 45, count: 1, shares: [{ key: 'b', amount: 45, percent: 100 }] },
  ]);
  assert.deepEqual(summarize([], (e) => e.taskId), []);
});

test('days come newest first, and so do the expenses of a day', () => {
  const first = expense({ day: '2026-12-27' });
  const second = expense({ day: '2026-12-28' });
  const third = expense({ day: '2026-12-27' });
  assert.deepEqual(byDay([first, second, third]), [
    { day: '2026-12-28', expenses: [second] },
    { day: '2026-12-27', expenses: [third, first] },
  ]);
});
