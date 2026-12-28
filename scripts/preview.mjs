/**
 * Serves the built site (`dist/`) on this computer the way Vercel will: the headers and rewrites of
 * vercel.json, and /api answered by the gateway. `yarn build` first, then `yarn preview`.
 */
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

import { answerApi } from './node-gateway.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const dist = join(root, 'dist');
const port = Number(process.env.PORT || 8090);
const { headers: rules } = JSON.parse(await readFile(join(root, 'vercel.json'), 'utf8'));

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
};

const send = (res, body, type) => {
  res.setHeader('Content-Type', type);
  res.end(body);
};

createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');
  if (pathname.startsWith('/api/')) {
    return answerApi(req, res).catch(() => {
      res.statusCode = 500;
      res.end();
    });
  }
  for (const { source, headers } of rules) {
    if (new RegExp(`^${source}$`).test(pathname)) for (const { key, value } of headers) res.setHeader(key, value);
  }
  const path = normalize(decodeURIComponent(pathname));
  try {
    send(res, await readFile(join(dist, path)), TYPES[extname(path)] ?? 'application/octet-stream');
  } catch {
    if (/^\/(_expo|assets)\//.test(path)) {
      res.statusCode = 404;
      return res.end();
    }
    send(res, await readFile(join(dist, 'index.html')), TYPES['.html']);
  }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
