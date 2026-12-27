import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { spawn, type IPty } from 'node-pty';
import type { Config, HostConfig } from './config.js';
import { TmuxExec } from './exec.js';
import { TallWindows } from './tall-window.js';

/** The tmux of this machine, if it has one: without it, these tests are skipped. */
function findTmux(): string | null {
  try {
    return execFileSync('/bin/sh', ['-c', 'command -v tmux'], { encoding: 'utf8' }).trim() || null;
  } catch {
    return null;
  }
}

const realTmux = findTmux();
const real = { skip: !realTmux && 'no tmux on this machine' };
// In /tmp and not in $TMPDIR: a tmux socket path holds about 100 characters.
const dir = realTmux ? mkdtempSync('/tmp/twb-tall-') : '';
let exec: TmuxExec;
let wrapper: string;
/** A program that draws itself again a moment after its pane changes size, saying how many rows it has. */
let program: string;
const clients: IPty[] = [];

before(() => {
  if (!realTmux) return;
  // A server of its own: never the developer's (TMUX unset, its own TMUX_TMPDIR and socket), and never their ~/.tmux.conf.
  wrapper = join(dir, 'tmux');
  writeFileSync(wrapper, `#!/bin/sh\nunset TMUX TMUX_PANE\nexport TMUX_TMPDIR=${dir}\nexec ${realTmux} -S ${join(dir, 's')} -f /dev/null "$@"\n`, { mode: 0o755 });
  const machine: HostConfig = { id: 'dev-box', name: 'dev-box', local: true, sshOptions: [], tmux: wrapper, socketArgs: [] };
  exec = new TmuxExec(machine, {} as Config);
  program = join(dir, 'program.sh');
  writeFileSync(program, 'draw() { sleep 0.15; printf "\\033[H\\033[2Jrows %s" "$(stty size | cut -d" " -f1)"; }\ntrap draw WINCH\ndraw\nwhile :; do sleep 0.05; done\n');
});

after(async () => {
  if (!realTmux) return;
  for (const client of clients) client.kill();
  await exec.run(['kill-server']).catch(() => {});
  rmSync(dir, { recursive: true, force: true });
});

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const show = async (target: string, format: string) => (await exec.run(['display-message', '-p', '-t', target, format])).trim();
const size = (target: string) => show(target, '#{window_width}x#{window_height}');
const ownSize = async (target: string) => (await exec.run(['show-options', '-wqv', '-t', target, 'window-size'])).trim();
/** The rows the program of a pane says it has drawn itself for. */
const drawn = async (pane: string) => Number(/rows (\d+)/.exec(await exec.run(['capture-pane', '-p', '-t', pane]))?.[1]);

/** A window of 48 × `rows` that no client shows, running a program: its first pane, once it has drawn. */
async function window(name: string, rows = 15, runs = program): Promise<string> {
  const pane = (await exec.run(['new-session', '-d', '-P', '-F', '#{pane_id}', '-s', name, '-x', '48', '-y', String(rows), 'sh', runs])).trim();
  await exec.run(['set-option', '-wu', '-t', pane, 'window-size']);
  for (let i = 0; i < 50 && !(await drawn(pane)); i++) await sleep(100);
  await sleep(100);
  return pane;
}

/** A program like `program` that takes `seconds` to draw itself, or that never draws again. */
function slow(name: string, seconds: number | 'never'): string {
  const path = join(dir, name);
  const redraw = seconds === 'never' ? '' : `trap 'sleep ${seconds}; draw' WINCH\n`;
  writeFileSync(path, `draw() { printf "\\033[H\\033[2Jrows %s" "$(stty size | cut -d" " -f1)"; }\n${redraw}draw\nwhile :; do sleep 0.05; done\n`);
  return path;
}

/** Another pane under `pane`, in its window. */
async function split(pane: string): Promise<string> {
  const other = (await exec.run(['split-window', '-d', '-P', '-F', '#{pane_id}', '-t', pane, 'sh', program])).trim();
  await sleep(300);
  return other;
}

/** A terminal of that size attached to the session of `pane`, once tmux counts it. */
async function attach(pane: string, cols: number, rows: number): Promise<void> {
  clients.push(spawn(wrapper, ['attach-session', '-t', await show(pane, '#{session_name}')], { cols, rows, env: { ...process.env, TERM: 'xterm-256color' } }));
  for (let i = 0; i < 50 && (await show(pane, '#{window_active_clients}')) === '0'; i++) await sleep(100);
  assert.notEqual(await show(pane, '#{window_active_clients}'), '0', 'the terminal is attached');
  await sleep(300);
}

/** The tmux of the tests, keeping the resizes asked of it, and refusing them when `refuse`. */
function watched(refuse = false) {
  const resizes: string[] = [];
  const run = (args: string[]) => {
    if (args[0] === 'resize-window') {
      if (refuse) return Promise.reject(new Error('unknown command: resize-window'));
      resizes.push(args[args.indexOf('-y') + 1]!);
    }
    return exec.run(args);
  };
  return { resizes, exec: { run } as TmuxExec };
}

test('a window no client shows is tall while the hold lasts, redrawn, and then as it was, split and all', real, async () => {
  const pane = await window('split');
  const other = await split(pane);
  const layout = await show(pane, '#{window_layout}');
  const tall = new TallWindows();
  const seen = await tall.hold('h', exec, pane, async (room) => ({ room, size: await size(pane), rows: await drawn(pane), held: [tall.holds('h', pane), tall.holds('h', other)] }));
  assert.equal(seen.room, 'tall');
  assert.equal(seen.size, '48x200');
  assert.ok(seen.rows >= 80, `the pane drew itself for ${seen.rows} rows`);
  assert.deepEqual(seen.held, [true, true]);
  assert.equal(await size(pane), '48x15');
  assert.equal(await show(pane, '#{window_layout}'), layout);
  assert.equal(await ownSize(pane), '');
  await sleep(700);
  assert.deepEqual([tall.holds('h', pane), tall.holds('h', other)], [false, false]);
});

test('a program slow to draw itself in its new size is waited for, and said to have drawn', real, async () => {
  const pane = await window('slow', 15, slow('slow.sh', 0.7));
  const seen = await new TallWindows().hold('h', exec, pane, async (room, tall) => [room, await drawn(pane), tall?.drawn]);
  assert.deepEqual(seen, ['tall', 200, true]);
});

test('a program that does not draw again is waited for up to the limit, and said not to have drawn', real, async () => {
  const pane = await window('still', 15, slow('still.sh', 'never'));
  const start = Date.now();
  const seen = await new TallWindows().hold('h', exec, pane, async (_, tall) => [await drawn(pane), tall?.drawn, Date.now() - start >= 2000]);
  assert.deepEqual(seen, [15, false, true]);
  assert.equal(await size(pane), '48x15');
});

test('a hold gives the screen of the pane it was made for as it was right before, and none of another pane', real, async () => {
  const pane = await window('low');
  const other = await split(pane);
  const tall = new TallWindows();
  const rows = (screen: string | undefined) => screen && Number(/rows (\d+)/.exec(screen)?.[1]);
  const own = await drawn(pane);
  const seen = await Promise.all(
    [pane, pane, other].map((of) => tall.hold('h', exec, of, async (_, given) => rows(given?.low))),
  );
  assert.deepEqual(seen, [own, own, undefined]);
});

test('the window is put back when what ran in the hold fails', real, async () => {
  const pane = await window('fails');
  await assert.rejects(new TallWindows().hold('h', exec, pane, async () => Promise.reject(new Error('no capture'))), /no capture/);
  assert.equal(await size(pane), '48x15');
});

test('a window a terminal shows keeps its size', real, async () => {
  const pane = await window('shown');
  await attach(pane, 48, 20);
  const before = await size(pane);
  const tmux = watched();
  assert.equal(await new TallWindows().hold('h', tmux.exec, pane, async (room) => room), 'shown');
  assert.deepEqual([tmux.resizes, await size(pane)], [[], before]);
});

test('a window whose size the owner fixed, and a pane with room, are left as they are', real, async () => {
  const fixed = await window('fixed');
  await exec.run(['resize-window', '-t', fixed, '-y', '15']);
  const high = await window('high', 100);
  const tmux = watched();
  for (const pane of [fixed, high]) assert.equal(await new TallWindows().hold('h', tmux.exec, pane, async (room) => room), 'own');
  assert.deepEqual([tmux.resizes, await size(fixed), await ownSize(fixed), await size(high)], [[], '48x15', 'manual', '48x100']);
});

test('a zoomed window stays zoomed, and a pane the zoom hides is left as it is', real, async () => {
  const pane = await window('zoomed');
  const other = await split(pane);
  await exec.run(['resize-pane', '-Z', '-t', pane]);
  const layout = await show(pane, '#{window_layout}');
  const tmux = watched();
  assert.equal(await new TallWindows().hold('h', tmux.exec, other, async (room) => room), 'later');
  assert.deepEqual(tmux.resizes, []);
  assert.ok((await new TallWindows().hold('h', exec, pane, () => drawn(pane))) >= 80);
  assert.deepEqual([await show(pane, '#{window_zoomed_flag}'), await size(pane), await show(pane, '#{window_layout}')], ['1', '48x15', layout]);
});

test('a terminal that opens the window during the hold gives it its size, which stays', real, async () => {
  const pane = await window('arrives');
  const tmux = watched();
  await new TallWindows().hold('h', tmux.exec, pane, async () => attach(pane, 60, 30));
  assert.equal(await size(pane), '60x29');
  assert.deepEqual(tmux.resizes, ['200']);
});

test('a terminal that comes and goes during the hold is told of when the window is looked at again', real, async () => {
  const pane = await window('visit');
  const tmux = watched();
  const rooms = await new TallWindows().hold('h', tmux.exec, pane, async (_, tall) => {
    const before = await tall?.room();
    // Of the size the window had: it leaves it as low as it was.
    await attach(pane, 48, 16);
    const during = await tall?.room();
    clients.at(-1)!.kill();
    for (let i = 0; i < 50 && (await show(pane, '#{window_active_clients}')) !== '0'; i++) await sleep(100);
    return [before, during, await tall?.room(), await size(pane)];
  });
  assert.deepEqual(rooms, ['tall', 'shown', 'later', '48x15']);
  assert.deepEqual(tmux.resizes, ['200']);
});

test('a size someone else gives the window during the hold is left', real, async () => {
  const pane = await window('resized');
  await new TallWindows().hold('h', exec, pane, async () => exec.run(['resize-window', '-t', pane, '-y', '40']));
  assert.equal(await size(pane), '48x40');
});

test('two holds of one window at once make it tall once, and put it back when the last is done', real, async () => {
  const pane = await window('two');
  const other = await split(pane);
  const tmux = watched();
  const tall = new TallWindows();
  let first: () => void = () => {};
  const firstDone = new Promise<void>((resolve) => (first = resolve));
  const [a, b] = await Promise.all([
    tall.hold('h', tmux.exec, pane, async (room) => room).finally(() => first()),
    tall.hold('h', tmux.exec, other, async (room) => {
      await firstDone;
      return `${room} ${await size(other)}`;
    }),
  ]);
  assert.deepEqual([a, b], ['tall', 'tall 48x200']);
  assert.deepEqual(tmux.resizes, ['200', '15']);
  assert.equal(await size(pane), '48x15');
});

test('when tmux refuses to resize, what was given runs on the window as it is', real, async () => {
  const pane = await window('refused');
  assert.equal(await new TallWindows().hold('h', watched(true).exec, pane, async (room) => `${room} ${await size(pane)}`), 'later 48x15');
});

test('a pane that is not there is asked for no resize', real, async () => {
  await window('gone');
  const tmux = watched();
  assert.equal(await new TallWindows().hold('h', tmux.exec, '%999', async (room) => room), 'later');
  assert.deepEqual(tmux.resizes, []);
});
