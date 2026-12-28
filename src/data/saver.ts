import type { Rec } from './records';

/**
 * Writes changed records to the device, in order. One that could not be written stays in line and
 * goes along with the next write, so a passing failure loses nothing.
 */
export function createSaver(write: (records: readonly Rec[]) => Promise<void>) {
  const waiting = new Map<string, Rec>();
  let running: Promise<void> | null = null;

  async function run(): Promise<void> {
    while (waiting.size > 0) {
      const batch = [...waiting.values()];
      await write(batch);
      // One changed again meanwhile is written again.
      for (const rec of batch) if (waiting.get(rec.id) === rec) waiting.delete(rec.id);
    }
  }

  return {
    add(records: readonly Rec[]): void {
      for (const rec of records) waiting.set(rec.id, rec);
    },
    /** Resolves once everything added so far is on the device; rejects when it could not be written. */
    flush(): Promise<void> {
      running ??= run().finally(() => {
        running = null;
      });
      return running;
    },
  };
}
