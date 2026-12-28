/**
 * Sync server for Ofogh, on Cloudflare Workers with a D1 database.
 *
 *   POST /v1/account        a new sync code, shown only once (at most MAX_ACCOUNTS exist)
 *   GET  /v1/account        200 when the code is known
 *   POST /v1/push           { changes } → { ok }
 *   GET  /v1/pull?after=N   { changes, cursor, more }
 *
 * All but the first need `Authorization: Bearer <sync code>`.
 */
import { authenticate, hashCode, randomCode } from './auth';
import { pull, push, readChanges } from './changes';
import { CORS_HEADERS, HttpError, json, readJson } from './http';

const MAX_BODY = 2_000_000;

async function handle(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const route = `${request.method} ${url.pathname}`;
  if (request.method === 'OPTIONS') return new Response(null, { status: 204 });
  switch (route) {
    case 'POST /v1/account': {
      const code = randomCode();
      const max = Number(env.MAX_ACCOUNTS) || 0;
      const made = await env.DB.prepare(
        'INSERT INTO account (id, created_at) SELECT ?1, ?2 WHERE (SELECT COUNT(*) FROM account) < ?3',
      )
        .bind(await hashCode(code), Date.now(), max)
        .run();
      if (made.meta.changes !== 1) throw new HttpError(403, 'accounts_full');
      return json({ code }, 201);
    }
    case 'GET /v1/account':
      await authenticate(request, env);
      return json({ ok: true });
    case 'POST /v1/push': {
      const account = await authenticate(request, env);
      await push(env.DB, account, readChanges(await readJson(request, MAX_BODY)));
      return json({ ok: true });
    }
    case 'GET /v1/pull': {
      const account = await authenticate(request, env);
      const after = Number(url.searchParams.get('after') ?? '0');
      if (!Number.isSafeInteger(after) || after < 0) throw new HttpError(400, 'bad_cursor');
      return json(await pull(env.DB, account, after));
    }
    default:
      throw new HttpError(404, 'not_found');
  }
}

export default {
  async fetch(request, env): Promise<Response> {
    let response: Response;
    try {
      response = await handle(request, env);
    } catch (e) {
      if (!(e instanceof HttpError)) console.error('request failed', request.method, new URL(request.url).pathname, e instanceof Error ? e.message : e);
      response = e instanceof HttpError ? json({ error: e.code }, e.status) : json({ error: 'server_error' }, 500);
    }
    for (const [name, value] of Object.entries(CORS_HEADERS)) response.headers.set(name, value);
    return response;
  },
} satisfies ExportedHandler<Env>;
