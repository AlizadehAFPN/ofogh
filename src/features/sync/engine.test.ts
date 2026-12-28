import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Change } from '@/data/records';

import { sync, type SyncApi } from './engine';

const change = (id: string): Change => ({ kind: 'task', id, field: 'done', value: '1', at: 1 });

/** Two pages of one change each. */
const api: SyncApi = {
  push: async () => {},
  pull: async (after) => ({ changes: after < 2 ? [change(`t${after}`)] : [], cursor: Math.min(after + 1, 2), more: after < 1 }),
};

const device = (save: (changes: Change[]) => Promise<void>) => {
  const state = { cursor: 0 };
  return {
    state,
    store: {
      pending: () => [],
      confirm: () => {},
      receive: save,
      getCursor: () => state.cursor,
      setCursor: (cursor: number) => void (state.cursor = cursor),
    },
  };
};

test('the cursor moves only after what came is on the device', async () => {
  const saved: string[] = [];
  const { state, store } = device(async (changes) => {
    const before = state.cursor;
    await new Promise((r) => setTimeout(r, 5));
    assert.equal(state.cursor, before);
    saved.push(...changes.map((c) => c.id));
  });
  await sync(api, store);
  assert.deepEqual(saved, ['t0', 't1']);
  assert.equal(state.cursor, 2);
});

test('what could not be saved is asked for again', async () => {
  let broken = true;
  const saved: string[] = [];
  const { state, store } = device(async (changes) => {
    if (broken) throw new Error('full');
    saved.push(...changes.map((c) => c.id));
  });
  await assert.rejects(sync(api, store));
  assert.equal(state.cursor, 0);
  broken = false;
  await sync(api, store);
  assert.deepEqual(saved, ['t0', 't1']);
});

test('nothing moves after disconnecting in the middle', async () => {
  let stopped = false;
  const { state, store } = device(async () => {
    stopped = true;
  });
  await sync(api, store, () => stopped);
  assert.equal(state.cursor, 0);
});
