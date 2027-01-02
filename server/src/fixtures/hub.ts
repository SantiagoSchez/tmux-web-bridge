// A whole hub for the tests of its routes: src/index.ts run as it is, on a loopback port, over a
// config and a dataDir of its own. Its one machine is the hub itself, with a `tmux` that answers
// as one with no server, so no tmux of this machine is ever reached.

import { spawn } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { BoardTask, HubSettings } from '../../../shared/types.js';
import { AccessTokenStore } from '../access-tokens.js';
import { AgentTokenStore } from '../agent-tokens.js';

const SERVER_DIR = fileURLToPath(new URL('../..', import.meta.url));
const START_MS = 30_000;
/** The token of the kit's notices (POST /api/notify). */
export const NOTIFY_TOKEN = 'avisos';

export interface TestHub {
  url: string;
  /** Its dataDir. */
  data: string;
  /** A read and write access token, as the browser extension and a mail client send it. */
  token: string;
  /** The machine's agent token, as its kit's twb-agent.sh sends it. */
  agentToken: string;
  stop(): Promise<void>;
}

const freePort = () =>
  new Promise<number>((resolve, reject) => {
    const probe = createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address() as { port: number };
      probe.close(() => resolve(port));
    });
  });

/** What else the hub starts with: its machine's `tmux`, the board's tasks and the wait between polls. */
export interface HubOptions {
  /** A program in place of the tmux with no server: one of a test's own server. */
  tmux?: string;
  tasks?: BoardTask[];
  /** Other files of its dataDir, by name, as JSON. */
  files?: Record<string, unknown>;
  pollIntervalMs?: number;
  /** Its dictation hears with no model (ready-voice.ts). */
  voice?: boolean;
}

/** Starts a hub with these settings saved; its machine is `linux-box`. */
export async function startHub(settings: Partial<HubSettings> = {}, options: HubOptions = {}): Promise<TestHub> {
  const dir = mkdtempSync(join(tmpdir(), 'twb-hub-'));
  const [data, home, bin, tmp] = ['data', 'home', 'bin', 'tmp'].map((name) => {
    const path = join(dir, name);
    mkdirSync(path);
    return path;
  });
  const tmux = join(bin, 'tmux');
  writeFileSync(tmux, '#!/bin/sh\necho "no server running" >&2\nexit 1\n');
  chmodSync(tmux, 0o755);
  writeFileSync(join(data, 'hosts.json'), JSON.stringify([{ id: 'linux-box', name: 'linux-box', local: true, tmux: options.tmux ?? tmux }]));
  if (options.tasks) writeFileSync(join(data, 'tasks.json'), JSON.stringify({ tasks: options.tasks }));
  writeFileSync(join(data, 'settings.json'), JSON.stringify(settings));
  for (const [name, content] of Object.entries(options.files ?? {})) writeFileSync(join(data, name), JSON.stringify(content));
  writeFileSync(join(data, 'updates.json'), JSON.stringify({ enabled: false })); // never asks GitHub
  const { token } = new AccessTokenStore(data).make('tests', 'write');
  const agentToken = AgentTokenStore.make();
  new AgentTokenStore(data).set('linux-box', agentToken);
  const port = await freePort();
  // JSON is YAML too.
  const config = join(dir, 'config.yaml');
  writeFileSync(config, JSON.stringify({ listen: { host: '127.0.0.1', port }, auth: { method: 'tailscale', allowWithoutTailscale: true }, dataDir: data, notifyToken: NOTIFY_TOKEN, ssh: { controlDir: join(dir, 'ssh') }, pollIntervalMs: options.pollIntervalMs }));
  // Nothing of this process's environment: no TMUX, no SSH agent, no setting of a real hub.
  const env = { HOME: home, TMPDIR: tmp, TMUX_TMPDIR: tmp, PATH: `${bin}:/usr/bin:/bin`, TMUX_WEB_CONFIG: config };
  const voice = options.voice ? ['--import', './src/fixtures/ready-voice.ts'] : [];
  const child = spawn(process.execPath, ['--import', 'tsx', ...voice, 'src/index.ts'], { cwd: SERVER_DIR, env, stdio: ['ignore', 'pipe', 'pipe'] });
  const exited = new Promise<void>((resolve) => child.once('exit', () => resolve()));
  const stop = async () => {
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
    await exited;
    rmSync(dir, { recursive: true, force: true });
  };
  let output = '';
  try {
    await new Promise<void>((resolve, reject) => {
      const late = setTimeout(() => reject(new Error(`the hub did not start: ${output}`)), START_MS);
      const read = (chunk: Buffer) => {
        output += chunk.toString();
        if (output.includes('tmux-web-bridge escuchando')) {
          clearTimeout(late);
          resolve();
        }
      };
      child.stdout.on('data', read);
      child.stderr.on('data', read);
      void exited.then(() => {
        clearTimeout(late);
        reject(new Error(`the hub stopped: ${output}`));
      });
    });
  } catch (err) {
    await stop();
    throw err;
  }
  return { url: `http://127.0.0.1:${port}`, data, token, agentToken, stop };
}
