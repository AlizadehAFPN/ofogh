/** How the site reaches the sync server: through its own /api, which keeps the code in a cookie scripts cannot read. */
import { callJson, type PullPage, type SyncApi } from './engine';

const post = (body?: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body ?? {}),
});

export async function createCode(): Promise<string> {
  return (await callJson<{ code: string }>('/api/session/new', post())).code;
}

export async function connectCode(code: string): Promise<void> {
  await callJson('/api/session', post({ code }));
}

export async function readCode(): Promise<string | null> {
  return (await callJson<{ code: string }>('/api/session/code', post())).code;
}

export async function forgetCode(): Promise<void> {
  await callJson('/api/session', { method: 'DELETE' });
}

export function api(): SyncApi {
  return {
    push: async (changes) => {
      await callJson('/api/v1/push', post({ changes }));
    },
    pull: (after) => callJson<PullPage>(`/api/v1/pull?after=${after}`),
  };
}
