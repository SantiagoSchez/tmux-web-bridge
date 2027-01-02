import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import type { BoardTask } from '../../shared/types.js';
import { startHub, type TestHub } from './fixtures/hub.js';

// «Marcar como leída»: the route that counts as seen the finished turns a task's card waits for,
// against a listening hub over a tmux server of the test's own with the kit of this clone, whose
// `focus` turns the marks.

/** The tmux of this machine, if it has one: without it, these tests are skipped. */
function findTmux(): string | null {
  try {
    return execFileSync('/bin/sh', ['-c', 'command -v tmux'], { encoding: 'utf8' }).trim() || null;
  } catch {
    return null;
  }
}

const realTmux = findTmux();
const skip = !realTmux && 'no tmux';
const REPO = fileURLToPath(new URL('../..', import.meta.url)).replace(/\/$/, '');
const DONE = '✅';
const IDLE = '🤖';
const WORKING = '🔨';
// Longer than any pause the hub could make instead of waiting for the kit.
const SLOW_SECONDS = 1.5;

// In /tmp and not in $TMPDIR: a tmux socket path holds about 100 characters.
const dir = realTmux ? mkdtempSync('/tmp/twb-seen-') : '';
const socket = join(dir, 's');
/** While it is there, the hub's machine does not answer. */
const offline = join(dir, 'offline');
/** Every call the hub makes to tmux. */
const calls = join(dir, 'calls');
/** The kit's state folder for this server. */
let states = '';
let hub: TestHub;
/** The panes of each task's window, in order. */
const panes: Record<string, string[]> = {};

/** The test's own server: never the developer's, and never their ~/.tmux.conf. */
const tmux = (...args: string[]) =>
  execFileSync(realTmux!, ['-u', '-S', socket, '-f', '/dev/null', ...args], { encoding: 'utf8', env: { PATH: process.env.PATH, HOME: dir, LANG: 'C.UTF-8' } });

/** Marks a pane as the kit does: its state file and the icon the hub reads. */
function mark(pane: string, state: 'done' | 'busy' | 'idle'): void {
  writeFileSync(join(states, pane), `${state}\tshop\t\n`);
  writeFileSync(join(states, `${pane}.agent`), 'claude\n');
  tmux('set-option', '-p', '-t', pane, '@pane_icon', { done: DONE, busy: WORKING, idle: IDLE }[state]);
  tmux('set-option', '-p', '-t', pane, '@agent', 'claude');
}
const icons = (task: string) => panes[task].map((pane) => tmux('show-options', '-p', '-v', '-t', pane, '@pane_icon').trim());
/** Runs `fn` with, as the server's kit, one whose title script does `before` and then is this clone's. */
async function withKit(name: string, before: string, fn: () => Promise<void>): Promise<void> {
  const kit = join(dir, name);
  mkdirSync(join(kit, 'host-kit'), { recursive: true });
  writeFileSync(join(kit, 'host-kit', 'tmux-window-title.sh'), `#!/bin/sh\n${before}\nexec '${REPO}/host-kit/tmux-window-title.sh' "$@"\n`, { mode: 0o755 });
  tmux('set-option', '-g', '@twb_kit_dir', kit);
  try {
    await fn();
  } finally {
    tmux('set-option', '-g', '@twb_kit_dir', REPO);
  }
}
/** The times the hub asked the kit to turn a mark. */
const focused = () => (readFileSync(calls, 'utf8').match(/ focus %\d+/g) ?? []).map((m) => m.trim().split(' ')[1]);

async function until(what: () => boolean | Promise<boolean>, message: string): Promise<void> {
  for (let i = 0; i < 100; i++) {
    if (await what()) return;
    await new Promise((r) => setTimeout(r, 50));
  }
  assert.fail(message);
}

async function post(id: string, headers: Record<string, string> = {}): Promise<{ status: number; body: unknown }> {
  const res = await fetch(`${hub.url}/api/tasks/${id}/seen`, { method: 'POST', headers: { 'content-type': 'application/json', origin: hub.url, ...headers }, body: '{}' });
  return { status: res.status, body: await res.json() };
}
/** The column the hub has the task's card in, which only a new reading of the machine changes. */
const column = async (id: string) => ((await (await fetch(`${hub.url}/api/tasks`)).json()) as BoardTask[]).find((t) => t.id === id)?.moved?.column;

/** The agents of each window: the first is the pane its task was launched in. */
const WINDOWS = {
  one: ['done', 'done'],
  team: ['done', 'busy', 'done'],
  busy: ['busy'],
  gone: ['done'],
  slow: ['done'],
} as const;

before(async () => {
  if (!realTmux) return;
  const tasks: BoardTask[] = [];
  tmux('new-session', '-d', '-s', 'keep', 'sleep 1000');
  const serverPid = Number(tmux('display-message', '-p', '#{pid}'));
  states = `/tmp/tmux-window-state-${process.getuid!()}-${serverPid}`;
  mkdirSync(states, { recursive: true });
  tmux('set-option', '-g', '@twb_kit_dir', REPO);
  for (const [name, agents] of Object.entries(WINDOWS)) {
    const [first, window] = tmux('new-session', '-d', '-P', '-F', '#{pane_id} #{window_id}', '-s', name, '-x', '200', '-y', '30', 'sleep 1000').trim().split(' ') as [string, string];
    panes[name] = [first, ...agents.slice(1).map(() => tmux('split-window', '-d', '-h', '-l', '50', '-P', '-F', '#{pane_id}', '-t', first, 'sleep 1000').trim())];
    tasks.push({
      id: name,
      origin: { kind: name === 'team' ? 'session' : 'own', title: name },
      host: 'linux-box',
      target: { folder: '~/shop' },
      prompt: name,
      skipPermissions: false,
      agent: 'claude',
      column: 'doing',
      addedAt: 1,
      doingAt: 2,
      window: { session: name, space: name, window, windowName: name, pane: first, serverPid },
      windowSeen: true,
      warnings: [],
    });
  }
  for (const [name, agents] of Object.entries(WINDOWS)) agents.forEach((state, i) => mark(panes[name][i], state));
  const wrapper = join(dir, 'tmux');
  writeFileSync(
    wrapper,
    `#!/bin/sh\nunset TMUX TMUX_PANE\n[ -e ${offline} ] && { echo "ssh: connect to host linux-box port 22: Connection refused" >&2; exit 255; }\necho "$*" >> ${calls}\nexec ${realTmux} -S ${socket} -f /dev/null "$@"\n`,
    { mode: 0o755 },
  );
  writeFileSync(calls, '');
  // One poll, at the start: what the hub reads afterwards is the route's own.
  hub = await startHub({ tasks: { limits: {}, paused: true } }, { tmux: wrapper, tasks, pollIntervalMs: 600_000 });
  await until(async () => (await column('one')) === 'needsOwner', 'the hub never saw the finished turns');
});

beforeEach(() => {
  if (!realTmux) return;
  rmSync(offline, { force: true });
  writeFileSync(calls, '');
});

after(async () => {
  await hub?.stop();
  if (!realTmux) return;
  try {
    tmux('kill-server');
  } catch {
    // Already gone.
  }
  rmSync(states, { recursive: true, force: true });
  rmSync(dir, { recursive: true, force: true });
});

test('the finished turn of a launched task counts as seen, and only its own: the card goes to «En reposo»', { skip }, async () => {
  assert.deepEqual(await post('one'), { status: 200, body: { ok: true } });
  assert.deepEqual(icons('one'), [IDLE, DONE]);
  await until(async () => (await column('one')) === 'resting', 'the hub did not read the machine again');
});

test('a second press changes nothing and is no error', { skip }, async () => {
  assert.deepEqual(await post('one'), { status: 200, body: { ok: true } });
  assert.deepEqual(focused(), []);
  assert.deepEqual(icons('one'), [IDLE, DONE]);
});

test("every finished turn of a session's window counts as seen, and the agent at work is left alone", { skip }, async () => {
  assert.deepEqual(await post('team'), { status: 200, body: { ok: true } });
  assert.deepEqual(icons('team'), [IDLE, WORKING, IDLE]);
  assert.deepEqual(focused().sort(), [panes.team[0], panes.team[2]].sort());
  await until(async () => (await column('team')) === 'working', 'the hub did not read the machine again');
});

test('a task with nothing finished is left as it is', { skip }, async () => {
  assert.deepEqual(await post('busy'), { status: 200, body: { ok: true } });
  assert.deepEqual(focused(), []);
  assert.deepEqual(icons('busy'), [WORKING]);
});

test('a machine that does not answer: 409 that says the turn was not marked', { skip }, async () => {
  writeFileSync(offline, '');
  assert.deepEqual(await post('gone'), { status: 409, body: { error: 'No se ha podido marcar como leída: la máquina de la tarea no responde ahora' } });
  rmSync(offline);
  assert.deepEqual(icons('gone'), [DONE]);
});

test('a kit that fails to turn the mark: 502 that says the turn was not marked', { skip }, async () => {
  await withKit('broken', 'exit 1', async () => {
    assert.deepEqual(await post('slow'), { status: 502, body: { error: 'No se ha podido marcar como leída: revisa el agente' } });
  });
  assert.deepEqual(icons('slow'), [DONE]);
});

test('a kit that takes long to turn the mark: the hub reads the machine once it is turned', { skip }, async () => {
  await withKit('slow-kit', `sleep ${SLOW_SECONDS}`, async () => {
    assert.deepEqual(await post('slow'), { status: 200, body: { ok: true } });
    assert.deepEqual(icons('slow'), [IDLE]);
    await until(async () => (await column('slow')) === 'resting', 'the hub did not read the machine again');
  });
});

test('only the panel marks a turn as read: 401 with a token, and the mark stays', { skip }, async () => {
  assert.equal((await post('gone', { authorization: `Bearer ${hub.token}` })).status, 401);
  assert.deepEqual(focused(), []);
  assert.deepEqual(icons('gone'), [DONE]);
});

test('a task that is not on the board: 404', { skip }, async () => {
  assert.deepEqual(await post('other'), { status: 404, body: { error: 'Esa tarea ya no está en el tablero' } });
});
