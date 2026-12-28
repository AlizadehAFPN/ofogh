/** Records in the browser: IndexedDB, with word sent to the other open tabs of the site. */
import { openDB, type IDBPDatabase } from 'idb';

import { mergeCopies, type Rec } from './records';

let opening: Promise<IDBPDatabase> | null = null;

function database(): Promise<IDBPDatabase> {
  opening ??= openDB('ofogh', 1, {
    upgrade(db) {
      db.createObjectStore('record', { keyPath: 'id' });
    },
  });
  return opening;
}

const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('ofogh-records');

export async function loadRecords(): Promise<Rec[]> {
  return (await (await database()).getAll('record')) as Rec[];
}

export async function saveRecords(records: readonly Rec[]): Promise<void> {
  if (records.length === 0) return;
  const tx = (await database()).transaction('record', 'readwrite');
  for (const record of records) {
    // Another tab may have written this record a moment ago.
    const stored = (await tx.store.get(record.id)) as Rec | undefined;
    await tx.store.put(stored ? mergeCopies(record, stored) : record);
  }
  await tx.done;
  channel?.postMessage(records);
}

export function onOtherTab(listener: (records: Rec[]) => void): void {
  if (channel) channel.onmessage = (event: MessageEvent<Rec[]>) => listener(event.data);
}
