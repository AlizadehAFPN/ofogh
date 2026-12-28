import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Rec } from './records';
import { createSaver } from './saver';

const rec = (id: string, done: number): Rec => ({ id, kind: 'task', values: { done }, at: { done }, dirty: [] });

test('what could not be written goes along with the next write', async () => {
  const disk = new Map<string, Rec>();
  let broken = true;
  const saver = createSaver(async (records) => {
    if (broken) throw new Error('full');
    for (const r of records) disk.set(r.id, r);
  });
  saver.add([rec('a', 1)]);
  await assert.rejects(saver.flush());
  broken = false;
  saver.add([rec('b', 1)]);
  await saver.flush();
  assert.deepEqual([...disk.keys()], ['a', 'b']);
});

test('a flush also waits for what changed while it was writing, and keeps the newest', async () => {
  const disk = new Map<string, Rec>();
  const saver = createSaver(async (records) => {
    await new Promise((r) => setTimeout(r, 5));
    for (const r of records) disk.set(r.id, r);
  });
  saver.add([rec('a', 1)]);
  const first = saver.flush();
  saver.add([rec('a', 2), rec('b', 1)]);
  await Promise.all([first, saver.flush()]);
  assert.equal(disk.get('a')?.values.done, 2);
  assert.equal(disk.get('b')?.values.done, 1);
});
