import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Task } from '@/data/model';
import { momentOf } from '@/lib/dates';
import { contrast } from '@/ui/color';
import { skyFor, sunHeight } from '@/ui/theme/sky';

import { canFinish, deadlineOf, isReady, paceText } from './deadline';
import { matches, openSections } from './sections';

const TODAY = '2026-12-28';
const NOW = momentOf(TODAY, '14:00');
const task = (patch: Partial<Task> = {}): Task => ({
  id: 'a', title: 'امتحان', note: '', categoryId: null, due: TODAY, time: null, mode: 'by', total: null, unit: 'مورد', done: 0,
  completedAt: null, createdAt: 0, ...patch,
});

test('what is left is said in days, then hours, then minutes', () => {
  const say = (patch: Partial<Task>) => deadlineOf(task(patch), NOW, TODAY).text;
  assert.equal(say({ due: '2026-12-31' }), '۳ روز مانده');
  assert.equal(say({ due: '2026-12-26' }), '۲ روز گذشته');
  assert.equal(say({ time: '19:30' }), '۵ ساعت مانده');
  assert.equal(say({ time: '14:40' }), '۴۰ دقیقه مانده');
  assert.equal(say({ time: '13:00' }), '۱ ساعت گذشته');
  assert.equal(say({}), 'امروز آخرین روز است');
  assert.equal(say({ mode: 'on' }), 'امروز روزش است');
  assert.equal(deadlineOf(task({ time: '13:00' }), NOW, TODAY).stage, 'past');
});

test('a fixed-day task cannot be finished early, only be ready', () => {
  const exam = task({ mode: 'on', due: '2027-01-07', total: 10, done: 10 });
  assert.equal(canFinish(exam, TODAY), false);
  assert.equal(isReady(exam, TODAY), true);
  assert.equal(canFinish(exam, '2027-01-07'), true);
  assert.equal(canFinish(task({ due: '2027-01-07' }), TODAY), true);
});

test('the pace fits what is left into the days there are', () => {
  assert.equal(paceText(task({ due: '2026-12-31', total: 10, done: 5 }), TODAY), 'روزی ۲ مورد');
  // The day of an exam is not a day to study on.
  assert.equal(paceText(task({ due: '2026-12-31', total: 10, done: 4, mode: 'on', unit: 'فصل' }), TODAY), 'روزی ۲ فصل');
  assert.equal(paceText(task({ due: '2027-01-08', total: 4 }), TODAY), 'هر ۳ روز ۱ مورد');
  assert.equal(paceText(task({ due: '2026-12-20', total: 4 }), TODAY), null);
  assert.equal(paceText(task({ total: 4, done: 4 }), TODAY), null);
});

test('sections follow the deadline', () => {
  const list = [
    task({ id: 'later', due: '2027-02-01' }), task({ id: 'week', due: '2027-01-04' }), task({ id: 'all-day' }),
    task({ id: 'evening', time: '18:00' }), task({ id: 'missed', time: '09:00' }), task({ id: 'done', completedAt: 5 }),
  ];
  assert.deepEqual(openSections(list, NOW, TODAY).map((s) => [s.key, s.tasks.map((t) => t.id)]), [
    ['past', ['missed']], ['today', ['evening', 'all-day']], ['week', ['week']], ['later', ['later']],
  ]);
});

test('a task of a deleted category counts as having none', () => {
  assert.ok(matches(task({ categoryId: 'gone' }), 'none', '', new Set()));
  assert.ok(!matches(task({ categoryId: 'gone' }), 'gone', '', new Set()));
  assert.ok(matches(task(), null, 'امتحان', new Set()));
});

test('text is readable on every day of the sky, in both themes', () => {
  for (let day = -10; day <= 100; day += 0.5) {
    for (const dark of [false, true]) {
      const sky = skyFor(day, dark);
      const ink = dark ? '#B4C0D6' : '#44546D';
      const where = `day ${day}, ${dark ? 'dark' : 'light'}`;
      assert.ok(contrast('#FFFFFF', sky.ground) >= 7, `ground, ${where}: ${contrast('#FFFFFF', sky.ground).toFixed(2)}`);
      assert.ok(contrast(sky.accent, sky.card) >= 4.5, `accent, ${where}: ${contrast(sky.accent, sky.card).toFixed(2)}`);
      assert.ok(contrast(ink, sky.card) >= 4.5, `soft ink, ${where}: ${contrast(ink, sky.card).toFixed(2)}`);
    }
  }
});

test('the sun only ever goes down', () => {
  for (let day = 1; day <= 40; day++) assert.ok(sunHeight(day) >= sunHeight(day - 1));
  assert.equal(sunHeight(0), 0);
  assert.equal(sunHeight(30), 1);
});
