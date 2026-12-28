import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Task } from '@/data/model';
import { momentOf } from '@/lib/dates';

import { MOST, planReminders } from './plan';

const NOW = momentOf('2026-12-28', '14:00');
const task = (patch: Partial<Task> = {}): Task => ({
  id: 'a', title: 'قسط', note: '', categoryId: null, due: '2027-01-02', time: null, mode: 'by', total: null, unit: 'مورد', done: 0,
  completedAt: null, createdAt: 0, ...patch,
});
const moments = (tasks: Task[], now = NOW) => planReminders(tasks, now).map((r) => r.at);

test('three days before, the day before, and on the day', () => {
  assert.deepEqual(moments([task()]), [momentOf('2026-12-30', '09:00'), momentOf('2027-01-01', '09:00'), momentOf('2027-01-02', '09:00')]);
  // What is already behind is left out.
  assert.deepEqual(moments([task({ due: '2026-12-29' })]), [momentOf('2026-12-29', '09:00')]);
  assert.deepEqual(moments([task({ due: '2026-12-20' })]), []);
});

test('a task with a time also gets one an hour before, but not two close together', () => {
  assert.deepEqual(moments([task({ due: '2026-12-29', time: '17:30' })]), [momentOf('2026-12-29', '09:00'), momentOf('2026-12-29', '16:30')]);
  assert.deepEqual(moments([task({ due: '2026-12-29', time: '09:30' })]), [momentOf('2026-12-29', '08:30')]);
});

test('the text says which kind of day it is and what is left to do', () => {
  assert.match(planReminders([task({ total: 10, done: 5, unit: 'مدرک' })], NOW)[0].body, /سه روز تا مهلتش مانده\. ۵ مدرک مانده\./);
  assert.match(planReminders([task({ mode: 'on' })], NOW)[1].body, /فردا روزش است/);
});

test('finished tasks are quiet, and only the nearest reminders are kept', () => {
  assert.deepEqual(moments([task({ completedAt: NOW })]), []);
  const many = Array.from({ length: 40 }, (_, i) => task({ id: `t${i}`, due: i % 2 ? '2027-02-10' : '2027-01-10' }));
  const plan = planReminders(many, NOW);
  assert.equal(plan.length, MOST);
  assert.ok(plan.every((r, i) => i === 0 || plan[i - 1].at <= r.at));
});
