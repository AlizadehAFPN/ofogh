import assert from 'node:assert/strict';
import { test } from 'node:test';

import { toTask } from './model';
import { confirm, edit, mergeCopies, nextStamp, pending, receive, type Change, type Rec } from './records';

const base = (): Rec => {
  const rec = edit(undefined, 'task', 't1', { title: 'بیمه', due: '2027-01-10', done: 5, total: 10 }, 100);
  return confirm(rec, pending(rec));
};
const sendTo = (rec: Rec, target: Rec): Rec => pending(rec).reduce<Rec>((r, c) => receive(r, c)!, target);

test('edits of different fields on two devices both survive', () => {
  const phone = edit(base(), 'task', 't1', { done: 6 }, 200);
  const web = edit(base(), 'task', 't1', { title: 'بیمهٔ ماشین' }, 210);
  const a = sendTo(web, phone);
  const b = sendTo(phone, web);
  assert.deepEqual(a.values, b.values);
  assert.equal(a.values.done, 6);
  assert.equal(a.values.title, 'بیمهٔ ماشین');
});

test('the later edit of one field wins on both sides, and equal stamps settle the same way', () => {
  for (const [atPhone, atWeb] of [[200, 210], [210, 200], [200, 200]]) {
    const phone = edit(base(), 'task', 't1', { done: 6 }, atPhone);
    const web = edit(base(), 'task', 't1', { done: 8 }, atWeb);
    assert.equal(sendTo(web, phone).values.done, sendTo(phone, web).values.done);
  }
});

test('an edit made after seeing another wins even when the clock runs behind', () => {
  assert.equal(nextStamp(50, 200), 201);
  assert.equal(nextStamp(500, 200), 500);
});

test('a field edited again while it was being sent is sent again', () => {
  const first = edit(base(), 'task', 't1', { done: 6 }, 200);
  const sent = pending(first);
  const second = edit(first, 'task', 't1', { done: 7 }, 220);
  assert.deepEqual(confirm(second, sent).dirty, ['done']);
  assert.deepEqual(confirm(first, sent).dirty, []);
});

test('an edit that changes nothing leaves the record alone', () => {
  const rec = base();
  assert.equal(edit(rec, 'task', 't1', { done: 5 }, 300), rec);
});

test('unreadable changes are ignored', () => {
  const rec = base();
  const change = (patch: Partial<Change>): Change => ({ kind: 'task', id: 't1', field: 'done', value: '9', at: 900, ...patch });
  assert.equal(receive(rec, change({ value: '{' })), rec);
  assert.equal(receive(rec, change({ value: '[1]' })), rec);
  assert.equal(receive(rec, change({ kind: 'other' as never })), rec);
});

test('two tabs agree, and what one already sent is not sent by the other', () => {
  const edited = edit(base(), 'task', 't1', { done: 6 }, 200);
  const sent = confirm(edited, pending(edited));
  assert.deepEqual(mergeCopies(base(), edited).dirty, ['done']);
  assert.deepEqual(mergeCopies(edited, sent).dirty, []);
  assert.equal(mergeCopies(base(), edited).values.done, 6);
});

test('a task reads only when it is whole, and never with more done than there is', () => {
  assert.equal(toTask({ ...base(), values: { title: 'x' } }), null);
  assert.equal(toTask({ ...base(), values: { ...base().values, deleted: true } }), null);
  assert.equal(toTask({ ...base(), values: { ...base().values, total: 3 } })?.done, 3);
});
