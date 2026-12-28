/** Records on a phone: one row each in SQLite. The web keeps them in IndexedDB (persist.web.ts). */
import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

import type { Rec } from './records';

let opening: Promise<SQLiteDatabase> | null = null;

function database(): Promise<SQLiteDatabase> {
  opening ??= (async () => {
    const db = await openDatabaseAsync('ofogh.db');
    await db.execAsync(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS record (id TEXT PRIMARY KEY NOT NULL, body TEXT NOT NULL);
    `);
    return db;
  })();
  return opening;
}

export async function loadRecords(): Promise<Rec[]> {
  const rows = await (await database()).getAllAsync<{ body: string }>('SELECT body FROM record');
  return rows.map((row) => JSON.parse(row.body) as Rec);
}

export async function saveRecords(records: readonly Rec[]): Promise<void> {
  if (records.length === 0) return;
  await (await database()).runAsync(
    `INSERT INTO record (id, body) SELECT json_extract(value, '$.id'), value FROM json_each(?) WHERE true
     ON CONFLICT (id) DO UPDATE SET body = excluded.body`,
    JSON.stringify(records),
  );
}

/** Only the web has other tabs to hear from. */
export function onOtherTab(_listener: (records: Rec[]) => void): void {}
