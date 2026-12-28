/**
 * Keeps this device in step by itself: when the app opens or is come back to, a moment after
 * every edit, and once a minute while it is on screen. Without a code nothing leaves the device.
 */
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { kv } from '@/data/kv';
import { confirmChanges, onEdit, pendingChanges, receiveChanges, sendEverythingAgain, useData } from '@/data/store';

import { sync, SyncError, type SyncErrorKind } from './engine';
import { api, connectCode, createCode, forgetCode } from './link';

interface SyncState {
  connected: boolean;
  /** Names this connection, so open tabs notice when one of them changes the code. */
  link: number | null;
  cursor: number;
  lastSyncedAt: number | null;
  running: boolean;
  error: SyncErrorKind | null;
}

const OFF = { connected: false, link: null, cursor: 0, lastSyncedAt: null, running: false, error: null } satisfies SyncState;

export const useSync = create<SyncState>()(
  persist((): SyncState => OFF, {
    name: 'sync',
    version: 1,
    storage: createJSONStorage(() => kv),
    partialize: ({ connected, link, cursor, lastSyncedAt }) => ({ connected, link, cursor, lastSyncedAt }),
  }),
);

/** Goes up with every connect and disconnect, so a sync begun before it knows to stop. */
let session = 0;
let running: Promise<void> | null = null;
let again = false;

kv.onOtherTab((key) => {
  if (key !== 'sync') return;
  const { link } = (JSON.parse(kv.getItem('sync') ?? 'null') as { state: SyncState } | null)?.state ?? OFF;
  // The same code in both tabs: each keeps its own place in it.
  if (link === useSync.getState().link) return;
  session++;
  void useSync.persist.rehydrate();
  useSync.setState({ running: false, error: null });
  void syncNow();
});

export function syncNow(): Promise<void> {
  if (!useSync.getState().connected || !useData.getState().ready) return Promise.resolve();
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    do {
      again = false;
      await once();
    } while (again);
  })().finally(() => {
    running = null;
  });
  return running;
}

async function once(): Promise<void> {
  const mine = session;
  const stopped = () => session !== mine;
  useSync.setState({ running: true });
  try {
    await sync(
      api(),
      {
        pending: pendingChanges,
        confirm: confirmChanges,
        receive: (changes) =>
          receiveChanges(changes).catch(() => {
            throw new SyncError('storage');
          }),
        getCursor: () => useSync.getState().cursor,
        setCursor: (cursor) => useSync.setState({ cursor }),
      },
      stopped,
    );
    if (!stopped()) useSync.setState({ running: false, error: null, lastSyncedAt: Date.now() });
  } catch (e) {
    if (!stopped()) useSync.setState({ running: false, error: e instanceof SyncError ? e.kind : 'server' });
  }
}

/** Asked for by hand: reads everything on the server again, which also mends whatever is missing here. */
export function syncAll(): Promise<void> {
  useSync.setState({ cursor: 0 });
  return syncNow();
}

function begin(): void {
  session++;
  sendEverythingAgain();
  useSync.setState({ ...OFF, connected: true, link: Date.now() });
  void syncNow();
}

/** Makes a new code and starts keeping this device's tasks with it. Returns the code, to be shown once. */
export async function startSync(): Promise<string> {
  const code = await createCode();
  begin();
  return code;
}

/** Joins the devices that share a code: what is here and what is there come together. */
export async function joinSync(code: string): Promise<void> {
  await connectCode(code);
  begin();
}

/** Forgets the code. The tasks stay on this device. */
export async function stopSync(): Promise<void> {
  await forgetCode();
  session++;
  useSync.setState(OFF);
}

const AFTER_EDIT = 1500;
const WHILE_OPEN = 60_000;

export function useAutoSync(): void {
  const ready = useData((s) => s.ready);
  useEffect(() => {
    if (!ready) return;
    void syncNow();
    let soon: ReturnType<typeof setTimeout> | undefined;
    const offEdit = onEdit(() => {
      clearTimeout(soon);
      soon = setTimeout(() => void syncNow(), AFTER_EDIT);
    });
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') void syncNow();
    });
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') void syncNow();
    }, WHILE_OPEN);
    return () => {
      clearTimeout(soon);
      clearInterval(timer);
      offEdit();
      appState.remove();
    };
  }, [ready]);
}

export const ERROR_TEXT: Record<SyncErrorKind, string> = {
  offline: 'اینترنت یا سرور در دسترس نیست. تغییرها همین‌جا می‌مانند و بعداً فرستاده می‌شوند.',
  invalid_code: 'این کد پذیرفته نشد. کد را دوباره از دستگاه دیگر کپی کن.',
  accounts_full: 'سرور کد تازه نمی‌سازد. اگر روی دستگاه دیگری کد داری، همان را وارد کن.',
  server: 'سرور جواب درستی نداد. کمی بعد دوباره امتحان کن.',
  storage: 'حافظهٔ این دستگاه ذخیره نکرد. کمی جا باز کن و دوباره امتحان کن.',
};

export function lastSyncText(lastSyncedAt: number | null, now: number): string {
  if (lastSyncedAt === null) return 'هنوز همگام نشده';
  const minutes = Math.floor((now - lastSyncedAt) / 60_000);
  if (minutes < 1) return 'همین حالا همگام شد';
  const fa = (n: number) => n.toLocaleString('fa-IR');
  if (minutes < 60) return `${fa(minutes)} دقیقه پیش همگام شد`;
  if (minutes < 1440) return `${fa(Math.floor(minutes / 60))} ساعت پیش همگام شد`;
  return `${fa(Math.floor(minutes / 1440))} روز پیش همگام شد`;
}
