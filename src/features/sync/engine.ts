/**
 * One sync: send what the server does not have, then take in everything newer than the cursor.
 * Safe to stop at any point; the next one goes on from there. Free of React Native, so tests
 * run it against a real server.
 */
import type { Change } from '@/data/records';

export type SyncErrorKind = 'offline' | 'invalid_code' | 'accounts_full' | 'server' | 'storage';

export class SyncError extends Error {
  constructor(readonly kind: SyncErrorKind) {
    super(`Sync failed: ${kind}`);
    this.name = 'SyncError';
  }
}

export interface PullPage {
  changes: Change[];
  cursor: number;
  more: boolean;
}

export interface SyncApi {
  push(changes: Change[]): Promise<void>;
  pull(after: number): Promise<PullPage>;
}

/** The device's side: its records and how far it has read. */
export interface SyncStore {
  pending(limit: number): Change[];
  confirm(sent: Change[]): void;
  /** Done once the changes are on the device: only then may the cursor pass them. */
  receive(changes: Change[]): Promise<void>;
  getCursor(): number;
  setCursor(cursor: number): void;
}

const PUSH_LIMIT = 400;
/** Guards against a loop that never settles. */
const MAX_ROUNDS = 500;

/** `stopped` is asked before anything is written, so nothing is after disconnecting. */
export async function sync(api: SyncApi, store: SyncStore, stopped: () => boolean = () => false): Promise<void> {
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const changes = store.pending(PUSH_LIMIT);
    if (changes.length === 0) break;
    await api.push(changes);
    if (stopped()) return;
    store.confirm(changes);
  }
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const page = await api.pull(store.getCursor());
    if (stopped()) return;
    await store.receive(page.changes);
    if (stopped()) return;
    store.setCursor(page.cursor);
    if (!page.more) break;
  }
}

const TIMEOUT = 20_000;

/** A JSON call that fails only with a SyncError. */
export async function callJson<T>(url: string, init: RequestInit = {}): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT);
  try {
    let response: Response;
    try {
      response = await fetch(url, { ...init, signal: controller.signal });
    } catch {
      throw new SyncError('offline');
    }
    if (response.status === 401) throw new SyncError('invalid_code');
    if (response.status === 403) {
      const { error } = (await response.json().catch(() => ({}))) as { error?: string };
      throw new SyncError(error === 'accounts_full' ? 'accounts_full' : 'server');
    }
    // The site's gateway could not reach the server.
    if (response.status === 502) throw new SyncError('offline');
    if (!response.ok) throw new SyncError('server');
    try {
      return (await response.json()) as T;
    } catch {
      throw new SyncError('server');
    }
  } finally {
    clearTimeout(timer);
  }
}
