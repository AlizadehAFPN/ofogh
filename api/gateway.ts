/**
 * The site's way to the sync server. The browser talks only to its own address; this function
 * passes the calls on and adds the sync code, which lives in a cookie no script can read.
 *
 *   POST   /api/session        connect: checks the code, then keeps it in the cookie
 *   POST   /api/session/new    makes a new code and connects with it
 *   POST   /api/session/code   the code itself, for showing it when its owner asks to
 *   DELETE /api/session        disconnect: forgets the code
 *   *      /api/v1/push|pull   the server's own API for the connected account
 *
 * On Cloudflare it is part of the site's Worker (server/site), on Vercel a function; `yarn web` and
 * `yarn preview` run the same code locally.
 * SYNC_URL (an environment variable) points it at another server, e.g. a local Worker.
 */
const upstream = () => ((typeof process === 'undefined' ? '' : process.env.SYNC_URL) || 'https://ofogh-sync.morur-app.workers.dev').replace(/\/+$/, '');

/** Browsers keep a cookie 400 days at most; every sync starts that over. */
const COOKIE_AGE = 400 * 24 * 60 * 60;
const CODE_PATTERN = /^[0-9A-HJKMNP-TV-Z]{24}$/;
const MAX_BODY = 2_000_000;
const TIMEOUT = 20_000;

const ROUTES: readonly [method: string, path: string][] = [
  ['GET', '/v1/pull'],
  ['POST', '/v1/push'],
];

type Send = (url: string, init: RequestInit) => Promise<Response>;

/** `send` is how the sync server is reached. */
export async function handleApi(request: Request, send: Send = fetch): Promise<Response> {
  try {
    return await handle(request, send);
  } catch {
    return problem(502, 'unreachable');
  }
}

export default { fetch: (request: Request) => handleApi(request) };

async function handle(request: Request, send: Send): Promise<Response> {
  const url = new URL(request.url);
  // On Vercel every /api address is rewritten to this function, with the rest of the path in `route`.
  const route = url.searchParams.get('route');
  url.searchParams.delete('route');
  const path = route === null ? url.pathname.replace(/^\/api/, '') : `/${route}`;

  if (request.method !== 'GET' && !sameOrigin(request)) return problem(403, 'cross_origin');

  if (path === '/session' && request.method === 'POST') return connect(request, send);
  if (path === '/session' && request.method === 'DELETE') return json({ ok: true }, 200, { 'Set-Cookie': cookie(request, '', 0) });
  if (path === '/session/new' && request.method === 'POST') return create(request, send);

  const code = codeOf(request);
  if (!code) return problem(401, 'invalid_code');
  if (path === '/session/code' && request.method === 'POST') return json({ code });
  if (!ROUTES.some(([method, known]) => method === request.method && known === path)) return problem(404, 'not_found');
  return forward(request, path + url.search, code, send);
}

const call = (send: Send, path: string, init: RequestInit = {}) => send(upstream() + path, { ...init, signal: AbortSignal.timeout(TIMEOUT) });

async function connect(request: Request, send: Send): Promise<Response> {
  const body = (await request.json().catch(() => null)) as { code?: unknown } | null;
  const code = typeof body?.code === 'string' ? body.code : '';
  if (!CODE_PATTERN.test(code)) return problem(401, 'invalid_code');
  const answer = await call(send, '/v1/account', { headers: { Authorization: `Bearer ${code}` } });
  if (answer.status === 401) return problem(401, 'invalid_code');
  if (!answer.ok) return problem(502, 'unreachable');
  return json({ ok: true }, 200, { 'Set-Cookie': cookie(request, code, COOKIE_AGE) });
}

async function create(request: Request, send: Send): Promise<Response> {
  const answer = await call(send, '/v1/account', { method: 'POST' });
  if (answer.status === 403) return problem(403, 'accounts_full');
  const body = (await answer.json().catch(() => null)) as { code?: unknown } | null;
  if (!answer.ok || typeof body?.code !== 'string' || !CODE_PATTERN.test(body.code)) return problem(502, 'unreachable');
  return json({ code: body.code }, 201, { 'Set-Cookie': cookie(request, body.code, COOKIE_AGE) });
}

async function forward(request: Request, pathAndQuery: string, code: string, send: Send): Promise<Response> {
  const headers = new Headers({ Authorization: `Bearer ${code}` });
  let body: ArrayBuffer | undefined;
  if (request.method === 'POST') {
    body = await request.arrayBuffer();
    if (body.byteLength > MAX_BODY) return problem(413, 'too_large');
    headers.set('Content-Type', 'application/json');
  }
  const answer = await call(send, pathAndQuery, { method: request.method, headers, body });
  return new Response(await answer.arrayBuffer(), {
    status: answer.status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...(answer.ok ? { 'Set-Cookie': cookie(request, code, COOKIE_AGE) } : {}),
    },
  });
}

/** Calls that change something, or show the code, must come from the site's own pages. */
function sameOrigin(request: Request): boolean {
  const site = request.headers.get('Sec-Fetch-Site');
  if (site) return site === 'same-origin';
  const origin = request.headers.get('Origin');
  return !!origin && new URL(origin).host === (request.headers.get('X-Forwarded-Host') ?? request.headers.get('Host'));
}

/** Plain http is only ever a computer talking to itself: there the cookie cannot ask for https. */
function isSecure(request: Request): boolean {
  return (request.headers.get('X-Forwarded-Proto') ?? new URL(request.url).protocol).startsWith('https');
}

const cookieName = (secure: boolean) => (secure ? '__Host-ofogh' : 'ofogh');

function cookie(request: Request, value: string, maxAge: number): string {
  const secure = isSecure(request);
  return `${cookieName(secure)}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Strict${secure ? '; Secure' : ''}`;
}

function codeOf(request: Request): string | null {
  const name = `${cookieName(isSecure(request))}=`;
  const found = (request.headers.get('Cookie') ?? '').split(/;\s*/).find((part) => part.startsWith(name));
  const code = found?.slice(name.length) ?? '';
  return CODE_PATTERN.test(code) ? code : null;
}

function json(value: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
  });
}

const problem = (status: number, error: string) => json({ error }, status);
