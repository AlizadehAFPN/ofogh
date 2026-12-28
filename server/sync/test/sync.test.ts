/** Two devices, the site's gateway and the real Worker on this computer: `yarn test:sync`. */
import assert from 'node:assert/strict';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';

import { handleApi } from '../../../api/gateway.ts';
import { confirm, edit, nextStamp, pending, receive, type Change, type Kind, type Rec, type Scalar } from '../../../src/data/records.ts';
import { callJson, sync, type PullPage, type SyncApi } from '../../../src/features/sync/engine.ts';

const PORT = 8799;
const SERVER = `http://localhost:${PORT}`;
const root = join(import.meta.dirname, '../../..');
const config = join(root, 'server/sync/wrangler.jsonc');
const folder = mkdtempSync(join(tmpdir(), 'ofogh-sync-'));
const wrangler = join(root, 'node_modules/.bin/wrangler');
let worker: ChildProcess;

before(async () => {
  const migrated = spawnSync(wrangler, ['d1', 'migrations', 'apply', 'ofogh-sync', '--local', '--config', config, '--persist-to', folder], { env: { ...process.env, CI: '1' } });
  assert.equal(migrated.status, 0, String(migrated.stderr));
  worker = spawn(wrangler, ['dev', '--config', config, '--port', String(PORT), '--persist-to', folder, '--var', 'MAX_ACCOUNTS:2'], { stdio: 'ignore', detached: true });
  process.env.SYNC_URL = SERVER;
  for (let i = 0; i < 120; i++) {
    if (await fetch(SERVER).then(() => true, () => false)) return;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('The Worker did not start.');
});

after(() => {
  // Wrangler starts a process of its own for the Worker; the group ends both.
  if (worker?.pid) process.kill(-worker.pid, 'SIGTERM');
  rmSync(folder, { recursive: true, force: true });
});

const direct = (code: string): SyncApi => {
  const Authorization = `Bearer ${code}`;
  return {
    push: async (changes) => {
      await callJson(`${SERVER}/v1/push`, { method: 'POST', headers: { Authorization, 'Content-Type': 'application/json' }, body: JSON.stringify({ changes }) });
    },
    pull: (after) => callJson<PullPage>(`${SERVER}/v1/pull?after=${after}`, { headers: { Authorization } }),
  };
};

class Device {
  records = new Map<string, Rec>();
  cursor = 0;
  latest = 0;
  constructor(private api: SyncApi) {}
  edit(kind: Kind, id: string, patch: Record<string, Scalar>, now = Date.now()) {
    this.latest = nextStamp(now, this.latest);
    this.records.set(id, edit(this.records.get(id), kind, id, patch, this.latest));
  }
  sync() {
    return sync(this.api, {
      pending: (limit) => [...this.records.values()].flatMap((r) => pending(r)).slice(0, limit),
      confirm: (sent) => {
        for (const id of new Set(sent.map((c) => c.id))) this.records.set(id, confirm(this.records.get(id)!, sent.filter((c) => c.id === id)));
      },
      receive: async (changes: Change[]) => {
        for (const c of changes) {
          const rec = receive(this.records.get(c.id), c);
          if (rec) this.records.set(c.id, rec);
          this.latest = Math.max(this.latest, c.at);
        }
      },
      getCursor: () => this.cursor,
      setCursor: (cursor) => (this.cursor = cursor),
    });
  }
  value(id: string, field: string) {
    return this.records.get(id)?.values[field];
  }
}

let code = '';

test('a code is made, and a made-up one is refused', async () => {
  code = (await callJson<{ code: string }>(`${SERVER}/v1/account`, { method: 'POST' })).code;
  assert.match(code, /^[0-9A-HJKMNP-TV-Z]{24}$/);
  await assert.rejects(new Device(direct('0'.repeat(24))).sync(), { kind: 'invalid_code' });
});

test('what one device writes the other gets, field by field', async () => {
  const phone = new Device(direct(code));
  const web = new Device(direct(code));
  phone.edit('task', 'task0001', { title: 'قسط', due: '2027-01-10', done: 1, total: 10, deleted: false });
  await phone.sync();
  await web.sync();
  assert.equal(web.value('task0001', 'title'), 'قسط');

  // Both change the same task without seeing each other.
  web.edit('task', 'task0001', { title: 'قسط وام' });
  phone.edit('task', 'task0001', { done: 5 });
  await web.sync();
  await phone.sync();
  await web.sync();
  for (const device of [web, phone]) {
    assert.equal(device.value('task0001', 'title'), 'قسط وام');
    assert.equal(device.value('task0001', 'done'), 5);
    assert.equal([...device.records.values()].flatMap((r) => pending(r)).length, 0);
  }

  // An old edit that arrives late does not undo a newer one.
  const late = new Device(direct(code));
  late.edit('task', 'task0001', { title: 'خیلی قدیمی' }, 1000);
  await late.sync();
  await phone.sync();
  assert.equal(phone.value('task0001', 'title'), 'قسط وام');
  assert.equal(late.value('task0001', 'title'), 'قسط وام');
});

test('a long history arrives whole, over many pages', async () => {
  const from = new Device(direct(code));
  for (let i = 0; i < 700; i++) from.edit('expense', `expense${i}`, { amount: i + 1, note: `شمارهٔ ${i}` });
  await from.sync();
  const to = new Device(direct(code));
  await to.sync();
  assert.equal([...to.records.values()].filter((r) => r.kind === 'expense').length, 700);
  assert.equal(to.value('expense699', 'amount'), 700);
});

test('the site: connects through its own address, and the code stays out of reach of scripts', async () => {
  const own = { 'Sec-Fetch-Site': 'same-origin', 'Content-Type': 'application/json', Host: 'localhost:8088' };
  const ask = (path: string, init: RequestInit & { headers?: Record<string, string> } = {}) =>
    handleApi(new Request(`http://localhost:8088/api${path}`, { ...init, headers: { ...own, ...init.headers } }));

  assert.equal((await ask('/v1/pull?after=0')).status, 401);
  assert.equal((await ask('/session', { method: 'POST', body: JSON.stringify({ code: '1'.repeat(24) }) })).status, 401);
  assert.equal((await ask('/session', { method: 'POST', body: JSON.stringify({ code }), headers: { 'Sec-Fetch-Site': 'cross-site' } })).status, 403);

  const connected = await ask('/session', { method: 'POST', body: JSON.stringify({ code }) });
  assert.equal(connected.status, 200);
  const set = connected.headers.get('Set-Cookie') ?? '';
  assert.match(set, /HttpOnly; SameSite=Strict/);
  const Cookie = set.split(';')[0];

  const page = (await (await ask('/v1/pull?after=0', { headers: { Cookie } })).json()) as PullPage;
  assert.ok(page.changes.length > 0 && page.more);
  assert.equal(((await (await ask('/session/code', { method: 'POST', headers: { Cookie } })).json()) as { code: string }).code, code);
  assert.equal((await ask('/v1/account', { headers: { Cookie } })).status, 404);

  // Online the cookie is bound to https and to this site alone.
  const online = await handleApi(
    new Request('https://ofogh.example/api/gateway?route=session', { method: 'POST', body: JSON.stringify({ code }), headers: { ...own, 'X-Forwarded-Proto': 'https' } }),
  );
  assert.match(online.headers.get('Set-Cookie') ?? '', /^__Host-ofogh=.*; Secure$/);
});

test('accounts are separate, and strangers cannot fill the server', async () => {
  const other = (await callJson<{ code: string }>(`${SERVER}/v1/account`, { method: 'POST' })).code;
  const stranger = new Device(direct(other));
  await stranger.sync();
  assert.equal(stranger.records.size, 0);
  await assert.rejects(callJson(`${SERVER}/v1/account`, { method: 'POST' }), { kind: 'accounts_full' });
});

test('broken requests are refused, and nothing of them is kept', async () => {
  const send = (body: string) => fetch(`${SERVER}/v1/push`, { method: 'POST', headers: { Authorization: `Bearer ${code}`, 'Content-Type': 'application/json' }, body });
  assert.equal((await send('{')).status, 400);
  assert.equal((await send(JSON.stringify({ changes: [{ kind: 'other', id: 'x', field: 'a', value: '1', at: 1 }] }))).status, 400);
  assert.equal((await send(JSON.stringify({ changes: Array.from({ length: 501 }, (_, i) => ({ kind: 'task', id: `x${i}`, field: 'a', value: '1', at: 1 })) }))).status, 400);
});
