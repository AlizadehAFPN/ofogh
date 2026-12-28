/**
 * The site on Cloudflare. Files of the built app are served before this runs; what is left is /api,
 * the addresses of the app's own pages, and files that do not exist.
 */
import { handleApi } from '../../api/gateway.ts';

interface Fetcher {
  fetch: typeof fetch;
}

interface Env {
  ASSETS: Fetcher;
  /** The sync server, reached inside Cloudflare instead of over the internet. */
  SYNC: Fetcher;
}

/** A file, not a page: it must fail when it is missing, or a browser would keep the page in its place. */
const isFile = (path: string) => /^\/(_expo|assets)\//.test(path) || /\.[a-z0-9]+$/i.test(path);

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname, origin } = new URL(request.url);
    if (pathname.startsWith('/api/')) return handleApi(request, (url, init) => env.SYNC.fetch(url, init));
    if (isFile(pathname)) return new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } });
    // Every page of the app is the same file; the address decides what it shows.
    return env.ASSETS.fetch(`${origin}/`, { method: request.method === 'HEAD' ? 'HEAD' : 'GET', headers: request.headers });
  },
};
