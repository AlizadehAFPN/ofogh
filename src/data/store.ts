/**
 * Everything the user has, in memory. Screens read from here, edits show at once, and each
 * changed record is written to the device behind them. Sync works on the same records.
 */
import { create } from 'zustand';

import { toCategory, toExpense, toTask, type Category, type Expense, type Task } from './model';
import { loadRecords, onOtherTab, saveRecords } from './persist';
import { confirm, edit, latestStamp, mergeCopies, nextStamp, pending, receive, type Change, type Kind, type Rec, type Scalar } from './records';
import { createSaver } from './saver';

interface DataStore {
  ready: boolean;
  /** Loading the stored records failed. */
  failed: boolean;
  records: Record<string, Rec>;
  tasks: Task[];
  categories: Category[];
  expenses: Expense[];
}

export const useData = create<DataStore>()(() => ({
  ready: false,
  failed: false,
  records: {},
  tasks: [],
  categories: [],
  expenses: [],
}));

let latestSeen = 0;
const saver = createSaver(saveRecords);
const editListeners = new Set<() => void>();

/** Called after every edit made on this device (not after ones that arrived by sync). */
export function onEdit(listener: () => void): () => void {
  editListeners.add(listener);
  return () => editListeners.delete(listener);
}

const read = new WeakMap<Rec, Task | Category | Expense | null>();

/** An unchanged record keeps reading as the same object, so only what changed renders again. */
function readAs<T extends Task | Category | Expense>(rec: Rec, parse: (rec: Rec) => T | null): T | null {
  if (!read.has(rec)) read.set(rec, parse(rec));
  return read.get(rec) as T | null;
}

const present = <T>(value: T | null): value is T => value !== null;

function put(changed: readonly Rec[], save = true): void {
  if (changed.length === 0) return;
  for (const rec of changed) latestSeen = Math.max(latestSeen, latestStamp(rec));
  useData.setState((state) => {
    const records = { ...state.records };
    for (const rec of changed) records[rec.id] = rec;
    const all = Object.values(records);
    const kinds = new Set(changed.map((rec) => rec.kind));
    const of = <T extends Task | Category | Expense>(kind: Kind, parse: (rec: Rec) => T | null): T[] =>
      all.filter((rec) => rec.kind === kind).map((rec) => readAs(rec, parse)).filter(present);
    return {
      records,
      tasks: kinds.has('task') ? of('task', toTask) : state.tasks,
      categories: kinds.has('category')
        ? of('category', toCategory).sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, 'fa'))
        : state.categories,
      expenses: kinds.has('expense') ? of('expense', toExpense) : state.expenses,
    };
  });
  if (save) {
    saver.add(changed);
    saver.flush().catch((e: unknown) => console.warn('Could not save:', e));
  }
}

let loading: Promise<void> | null = null;

export function loadData(): Promise<void> {
  loading ??= loadRecords().then(
    (records) => {
      put(records, false);
      useData.setState({ ready: true });
      onOtherTab((others) => put(others.map((rec) => mergeCopies(useData.getState().records[rec.id], rec)), false));
    },
    (e: unknown) => {
      console.warn('Could not load:', e);
      loading = null;
      useData.setState({ failed: true });
    },
  );
  return loading;
}

export interface Edit {
  kind: Kind;
  id: string;
  patch: Record<string, Scalar>;
}

/** Applies edits made by the user, all with one stamp. */
export function commit(edits: readonly Edit[]): void {
  const { records } = useData.getState();
  const at = nextStamp(Date.now(), latestSeen);
  const next = new Map<string, Rec>();
  for (const e of edits) next.set(e.id, edit(next.get(e.id) ?? records[e.id], e.kind, e.id, e.patch, at));
  const changed = [...next.values()].filter((rec) => rec !== records[rec.id]);
  if (changed.length === 0) return;
  put(changed);
  editListeners.forEach((listener) => listener());
}

const ID_ALPHABET = 'abcdefghijkmnpqrstuvwxyz23456789';

/** 80 random bits: unique across devices without asking anyone. Not a secret. */
export function newId(): string {
  return Array.from({ length: 16 }, () => ID_ALPHABET[Math.floor(Math.random() * 32)]).join('');
}

// ── For sync ────────────────────────────────────────────────────────────────

/** Up to `limit` fields the server does not have yet. */
export function pendingChanges(limit: number): Change[] {
  const out: Change[] = [];
  for (const rec of Object.values(useData.getState().records)) {
    if (rec.dirty.length > 0) out.push(...pending(rec));
    if (out.length >= limit) break;
  }
  return out.slice(0, limit);
}

export function confirmChanges(sent: readonly Change[]): void {
  const { records } = useData.getState();
  const byId = groupById(sent);
  put([...byId].map(([id, changes]) => confirm(records[id], changes)).filter((rec) => rec !== records[rec.id]));
}

function groupById(changes: readonly Change[]): Map<string, Change[]> {
  const map = new Map<string, Change[]>();
  for (const change of changes) map.set(change.id, [...(map.get(change.id) ?? []), change]);
  return map;
}

/** Resolves once they are on the device, not only on the screen. */
export function receiveChanges(changes: readonly Change[]): Promise<void> {
  const { records } = useData.getState();
  const next = new Map<string, Rec>();
  for (const change of changes) {
    const before = next.get(change.id) ?? records[change.id];
    const after = receive(before, change);
    if (after && after !== before) next.set(change.id, after);
  }
  put([...next.values()]);
  return saver.flush();
}

/** Marks everything as unsent, for connecting to a sync code that may not have it. */
export function sendEverythingAgain(): void {
  put(Object.values(useData.getState().records).map((rec) => ({ ...rec, dirty: Object.keys(rec.values) })));
}
