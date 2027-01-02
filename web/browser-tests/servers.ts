// The two servers of the browser tests: the hub's static files, and a client of another site.

import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Duplex } from 'node:stream';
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

/** A websocket the server accepted, as the browser opened it. */
export interface Upgrade {
  path: string;
  /** The subprotocols offered. */
  protocols: string[];
  origin: string | undefined;
  /** Sends the page a text message. */
  say(message: unknown): void;
}

export interface TestServer {
  origin: string;
  /** What it was asked for over HTTP and the websockets it accepted, since the last `forget`. */
  asked: string[];
  upgrades: Upgrade[];
  forget(): void;
  close(): Promise<void>;
}

/** A text frame of a server, short of 64 KiB. */
function textFrame(text: string): Buffer {
  const body = Buffer.from(text);
  const head = body.length < 126 ? [0x81, body.length] : [0x81, 126, body.length >> 8, body.length & 0xff];
  return Buffer.concat([Buffer.from(head), body]);
}

/** Accepts a websocket as the hub does, answering the first subprotocol offered, and reads nothing of it. */
function accept(req: IncomingMessage, socket: Duplex): Upgrade {
  const key = createHash('sha1').update(`${req.headers['sec-websocket-key']}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64');
  const protocols = req.headers['sec-websocket-protocol']?.split(',').map((p) => p.trim()) ?? [];
  const chosen = protocols[0] ? `Sec-WebSocket-Protocol: ${protocols[0]}\r\n` : '';
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${key}\r\n${chosen}\r\n`);
  // A close frame of the browser: the connection goes.
  socket.on('data', (data: Buffer) => (data[0]! & 0x0f) === 8 && socket.end());
  socket.on('error', () => {});
  return { path: req.url!, protocols, origin: req.headers.origin, say: (message) => socket.write(textFrame(JSON.stringify(message))) };
}

/** A server on a loopback port of its own; `host` is the name the browser reaches it by. */
async function listen(host: string, answer: (path: string, res: ServerResponse) => Promise<void>): Promise<TestServer> {
  const asked: string[] = [];
  const upgrades: Upgrade[] = [];
  const sockets = new Set<Duplex>();
  const server = createServer((req, res) => {
    const path = new URL(req.url!, 'http://localhost').pathname;
    asked.push(path);
    answer(path, res).catch(() => {
      res.writeHead(404);
      res.end();
    });
  });
  server.on('upgrade', (req, socket) => {
    sockets.add(socket);
    upgrades.push(accept(req, socket));
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  return {
    origin: `http://${host}:${(server.address() as AddressInfo).port}`,
    asked,
    upgrades,
    forget: () => {
      asked.length = 0;
      upgrades.length = 0;
    },
    close: () => {
      for (const socket of sockets) socket.destroy();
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
