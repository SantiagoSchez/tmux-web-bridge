// The two servers of the browser tests: the hub's static files, and a client of another site.

import { readFile } from 'node:fs/promises';
import { createServer, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join, normalize, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { webCacheControl } from '../../server/src/web-cache';

const DIST = fileURLToPath(new URL('../dist', import.meta.url));
const CLIENT = fileURLToPath(new URL('client.html', import.meta.url));

const TYPES: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};

export interface TestServer {
  origin: string;
  close(): Promise<void>;
}

/** A server on a loopback port of its own; `host` is the name the browser reaches it by. */
async function listen(host: string, answer: (path: string, res: ServerResponse) => Promise<void>): Promise<TestServer> {
  const server = createServer((req, res) => {
    answer(new URL(req.url!, 'http://localhost').pathname, res).catch(() => {
      res.writeHead(404);
      res.end();
    });
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  return {
    origin: `http://${host}:${(server.address() as AddressInfo).port}`,
    close: () => {
      server.closeAllConnections();
      return new Promise((done) => server.close(() => done()));
    },
  };
}

/** The built files of the panel, each with the `Cache-Control` the hub sends with it. */
export function hubServer(): Promise<TestServer> {
  return listen('127.0.0.1', async (path, res) => {
    const file = join(DIST, normalize(path));
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'Cache-Control': webCacheControl(relative(DIST, file)) });
    res.end(body);
  });
}

/** The client of client.html, showing the dialog of `hub`. Its name makes it another site than the hub. */
export function clientServer(hub: string): Promise<TestServer> {
  return listen('localhost', async (_path, res) => {
    const page = (await readFile(CLIENT, 'utf8')).replace('%HUB%', hub);
    res.writeHead(200, { 'Content-Type': TYPES['.html'] });
    res.end(page);
  });
}
