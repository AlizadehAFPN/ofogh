/**
 * What is stored and synced: records made of fields, each field stamped with when it was last
 * changed. Two devices that edited the same task offline merge field by field, the latest edit
 * of each field winning, so a title changed on the web and a step ticked on the phone both stay.
 *
 * Pure, and shared by the store, the sync engine and their tests.
 */

export type Kind = 'task' | 'category' | 'expense';
export type Scalar = string | number | boolean | null;

export interface Rec {
  id: string;
  kind: Kind;
  values: Record<string, Scalar>;
  /** When each field was last changed (see `nextStamp`). */
  at: Record<string, number>;
  /** Fields the server has not confirmed yet. */
  dirty: string[];
}

/** One field of one record, as it travels between the app and the sync server. */
export interface Change {
  kind: Kind;
  id: string;
  field: string;
  /** JSON text of the value. */
  value: string;
  at: number;
}

const KINDS: readonly string[] = ['task', 'category', 'expense'];

/**
 * The stamp of a new edit: the clock, but always later than every stamp seen so far. An edit made
 * after seeing another one therefore wins over it even when this device's clock runs behind.
 */
export const nextStamp = (now: number, latestSeen: number): number => Math.max(now, latestSeen + 1);

export function latestStamp(rec: Rec): number {
  return Object.values(rec.at).reduce((max, at) => Math.max(max, at), 0);
}

/** Applies an edit made here. Returns the same record when nothing really changes. */
export function edit(rec: Rec | undefined, kind: Kind, id: string, patch: Record<string, Scalar>, at: number): Rec {
  const changed = Object.keys(patch).filter((field) => !rec || rec.values[field] !== patch[field]);
  if (rec && changed.length === 0) return rec;
  const next: Rec = {
    id,
    kind,
    values: { ...rec?.values },
    at: { ...rec?.at },
    dirty: [...new Set([...(rec?.dirty ?? []), ...changed])],
  };
  for (const field of changed) {
    next.values[field] = patch[field];
    next.at[field] = at;
  }
  return next;
}

/** Applies a field from another device, unless this one has a later edit of it. */
export function receive(rec: Rec | undefined, change: Change): Rec | undefined {
  if (!KINDS.includes(change.kind)) return rec;
  const value = parseScalar(change.value);
  if (value === undefined) return rec;
  const mine = rec?.at[change.field];
  // Equal stamps are settled by the value itself, the same way on every device and on the server.
  const wins =
    mine === undefined || change.at > mine || (change.at === mine && change.value > JSON.stringify(rec!.values[change.field]));
  if (!wins) return rec;
  return {
    id: change.id,
    kind: change.kind,
    values: { ...rec?.values, [change.field]: value },
    at: { ...rec?.at, [change.field]: change.at },
    dirty: (rec?.dirty ?? []).filter((field) => field !== change.field),
  };
}

function parseScalar(text: string): Scalar | undefined {
  try {
    const value: unknown = JSON.parse(text);
    return value === null || ['string', 'number', 'boolean'].includes(typeof value) ? (value as Scalar) : undefined;
  } catch {
    return undefined;
  }
}

/** The fields of a record still to be sent. */
export function pending(rec: Rec): Change[] {
  return rec.dirty.map((field) => ({
    kind: rec.kind,
    id: rec.id,
    field,
    value: JSON.stringify(rec.values[field] ?? null),
    at: rec.at[field],
  }));
}

/** Notes that the server has these fields. One edited again meanwhile stays to be sent. */
export function confirm(rec: Rec, sent: readonly Change[]): Rec {
  const done = new Set(sent.filter((c) => c.id === rec.id && rec.at[c.field] === c.at).map((c) => c.field));
  return done.size === 0 ? rec : { ...rec, dirty: rec.dirty.filter((field) => !done.has(field)) };
}

/** Two copies of one record, e.g. from two tabs of the same browser. */
export function mergeCopies(mine: Rec | undefined, other: Rec): Rec {
  if (!mine) return other;
  let next = mine;
  for (const field of Object.keys(other.at)) {
    const before = next;
    next = receive(next, { kind: other.kind, id: other.id, field, value: JSON.stringify(other.values[field]), at: other.at[field] })!;
    if (next !== before && other.dirty.includes(field)) next = { ...next, dirty: [...next.dirty, field] };
    // The other tab already sent this very edit.
    if (next === before && next.at[field] === other.at[field] && !other.dirty.includes(field) && next.dirty.includes(field)) {
      next = { ...next, dirty: next.dirty.filter((f) => f !== field) };
    }
  }
  return next;
}
