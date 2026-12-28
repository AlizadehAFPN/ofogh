/**
 * How a phone reaches the sync server: directly, with the code kept in the system's keychain.
 * The site goes through its own address instead (link.web.ts).
 */
import * as SecureStore from 'expo-secure-store';

import { callJson, type PullPage, type SyncApi } from './engine';

/** A public address, not a secret. EXPO_PUBLIC_SYNC_URL points a test build at another server. */
const SERVER = (process.env.EXPO_PUBLIC_SYNC_URL || 'https://ofogh-sync.morur-app.workers.dev').replace(/\/+$/, '');
const KEY = 'ofogh.sync-code';

const auth = (code: string) => ({ Authorization: `Bearer ${code}` });

export async function createCode(): Promise<string> {
  const { code } = await callJson<{ code: string }>(`${SERVER}/v1/account`, { method: 'POST' });
  SecureStore.setItem(KEY, code);
  return code;
}

export async function connectCode(code: string): Promise<void> {
  await callJson(`${SERVER}/v1/account`, { headers: auth(code) });
  SecureStore.setItem(KEY, code);
}

export const readCode = async (): Promise<string | null> => SecureStore.getItem(KEY);

export const forgetCode = (): Promise<void> => SecureStore.deleteItemAsync(KEY);

export function api(): SyncApi {
  const code = SecureStore.getItem(KEY) ?? '';
  return {
    push: async (changes) => {
      await callJson(`${SERVER}/v1/push`, {
        method: 'POST',
        headers: { ...auth(code), 'Content-Type': 'application/json' },
        body: JSON.stringify({ changes }),
      });
    },
    pull: (after) => callJson<PullPage>(`${SERVER}/v1/pull?after=${after}`, { headers: auth(code) }),
  };
}
