/** Taking in and handing out changes. The merge rule is the app's own (src/data/records.ts). */
import { HttpError } from './http';

interface Change {
  kind: string;
  id: string;
  field: string;
  /** JSON text of a string, number, boolean or null. */
  value: string;
  at: number;
}

const MAX_CHANGES = 500;
const PAGE = 1000;
const KINDS = ['task', 'category', 'expense'];

export function readChanges(body: Record<string, unknown>): Change[] {
  const list = body.changes;
  if (!Array.isArray(list) || list.length > MAX_CHANGES) throw new HttpError(400, 'bad_changes');
  return list.map((item: unknown) => {
    const c = item as Partial<Change> | null;
    if (
      typeof c !== 'object' ||
      c === null ||
      !KINDS.includes(c.kind as string) ||
      typeof c.id !== 'string' ||
      !/^[a-z0-9]{8,40}$/.test(c.id) ||
      typeof c.field !== 'string' ||
      !/^[a-zA-Z]{1,30}$/.test(c.field) ||
      typeof c.value !== 'string' ||
      c.value.length > 20_000 ||
      !isScalar(c.value) ||
      !Number.isSafeInteger(c.at) ||
      c.at! <= 0
    ) {
      throw new HttpError(400, 'bad_changes');
    }
    return { kind: c.kind!, id: c.id, field: c.field, value: c.value, at: c.at! };
  });
}

function isScalar(text: string): boolean {
  try {
    const value: unknown = JSON.parse(text);
    return value === null || typeof value !== 'object';
  } catch {
    return false;
  }
}

export async function push(db: D1Database, account: string, changes: Change[]): Promise<void> {
  if (changes.length === 0) return;
  // A batch is one transaction: the numbers are taken and used together, so no two changes share one
  // and a device can never read past a change that is still on its way in.
  await db.batch([
    db.prepare('UPDATE account SET seq = seq + ?2 WHERE id = ?1').bind(account, changes.length),
    db
      .prepare(
        `INSERT INTO field (account_id, id, field, kind, value, at, seq)
         SELECT ?1, json_extract(j.value, '$.id'), json_extract(j.value, '$.field'), json_extract(j.value, '$.kind'),
                json_extract(j.value, '$.value'), json_extract(j.value, '$.at'),
                (SELECT seq FROM account WHERE id = ?1) - ?2 + j.key + 1
         FROM json_each(?3) AS j WHERE true
         ON CONFLICT (account_id, id, field) DO UPDATE SET value = excluded.value, at = excluded.at, seq = excluded.seq
         WHERE excluded.at > field.at OR (excluded.at = field.at AND excluded.value > field.value)`,
      )
      .bind(account, changes.length, JSON.stringify(changes)),
  ]);
}

export async function pull(db: D1Database, account: string, after: number): Promise<{ changes: Change[]; cursor: number; more: boolean }> {
  const { results } = await db
    .prepare('SELECT kind, id, field, value, at, seq FROM field WHERE account_id = ?1 AND seq > ?2 ORDER BY seq LIMIT ?3')
    .bind(account, after, PAGE)
    .all<Change & { seq: number }>();
  return {
    changes: results.map(({ kind, id, field, value, at }) => ({ kind, id, field, value, at })),
    cursor: results.length > 0 ? results[results.length - 1].seq : after,
    more: results.length === PAGE,
  };
}
