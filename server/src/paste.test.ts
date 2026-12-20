import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import type { Config, HostConfig } from './config.js';
import { TmuxExec } from './exec.js';
import { HostMonitor } from './host.js';
import { capture } from './fixtures/screen.js';
import { finishDictation, pasteIntoPane } from './paste.js';

/** The tmux of this machine, if it has one: without it, these tests are skipped. */
function findTmux(): string | null {
  try {
    return execFileSync('/bin/sh', ['-c', 'command -v tmux'], { encoding: 'utf8' }).trim() || null;
  } catch {
    return null;
  }
}

const realTmux = findTmux();
// In /tmp and not in $TMPDIR: a tmux socket path holds about 100 characters.
const dir = realTmux ? mkdtempSync('/tmp/twb-paste-') : '';
let exec: TmuxExec;
/** The hub's view of that tmux server, as a local machine: it reads each pane's command and kit state. */
let host: HostMonitor;
/** A copy of cat named like a Claude Code version: the hub takes a pane running it for Claude Code. */
let fakeClaude: string;
/** A copy of cat named `agy`: tmux reports it as the command of its pane, and the hub takes the pane for Antigravity. */
let fakeAgy: string;
/** The same machine through a tmux that refuses list-panes (the hub's poll) once `pollFails` exists. */
let flakyHost: HostMonitor;
let pollFails: string;

before(() => {
  if (!realTmux) return;
  // A server of its own: never the developer's (TMUX unset, its own TMUX_TMPDIR and socket), and never their ~/.tmux.conf.
  const wrapper = join(dir, 'tmux');
  writeFileSync(wrapper, `#!/bin/sh\nunset TMUX TMUX_PANE\nexport TMUX_TMPDIR=${dir}\nexec ${realTmux} -f /dev/null "$@"\n`, { mode: 0o755 });
  const machine: HostConfig = { id: 'prueba', name: 'Prueba', local: true, sshOptions: [], tmux: wrapper, socketArgs: ['-S', join(dir, 's')] };
  exec = new TmuxExec(machine, {} as Config);
  host = new HostMonitor(machine, { pollIntervalMs: 60_000 } as Config);
  host.stop(); // polled only by finishDictation and the tests, never on a timer
  pollFails = join(dir, 'poll-fails');
  const flaky = join(dir, 'tmux-flaky');
  writeFileSync(flaky, `#!/bin/sh\ncase "$*" in *list-panes*) [ -f ${pollFails} ] && exit 1 ;; esac\nexec ${wrapper} "$@"\n`, { mode: 0o755 });
  flakyHost = new HostMonitor({ ...machine, tmux: flaky }, { pollIntervalMs: 60_000 } as Config);
  flakyHost.stop();
  fakeClaude = join(dir, '2.1.999');
  const cat = execFileSync('/bin/sh', ['-c', 'command -v cat'], { encoding: 'utf8' }).trim();
  copyFileSync(cat, fakeClaude);
  fakeAgy = join(dir, 'agy');
  copyFileSync(cat, fakeAgy);
});

after(async () => {
  if (!realTmux) return;
  await exec.run(['kill-server']).catch(() => {});
  rmSync(dir, { recursive: true, force: true });
});

/** A new pane running `cat`: what is typed shows once (the terminal's echo), and a submitted line shows again (cat's copy). */
async function catPane(name: string, command = 'cat'): Promise<string> {
  return (await exec.run(['new-session', '-d', '-P', '-F', '#{pane_id}', '-s', name, '-x', '80', '-y', '10', command])).trim();
}

/** Marks a pane with the kit's state icon, as its Claude Code hooks do. */
async function mark(pane: string, icon: string): Promise<void> {
  await exec.run(['set-option', '-p', '-t', pane, '@pane_icon', icon]);
}

/** The pane's screen once it shows `text` `times` times, or as it is after two seconds. */
async function screenWith(pane: string, text: string, times: number): Promise<string> {
  let screen = '';
  for (let i = 0; i < 40; i++) {
    screen = await exec.run(['capture-pane', '-p', '-t', pane]);
    if (screen.split(text).length - 1 >= times) return screen;
    await new Promise((r) => setTimeout(r, 50));
  }
  return screen;
}

const count = (screen: string, text: string) => screen.split(text).length - 1;

test('a pasted text with submit is sent with Enter: the app gets the line', { skip: !realTmux && 'no tmux here' }, async () => {
  const pane = await catPane('enviar');
  await pasteIntoPane(exec, pane, 'revisa los tests', { submit: true });
  assert.equal(count(await screenWith(pane, 'revisa los tests', 2), 'revisa los tests'), 2);
});

test('a pasted text without submit is only typed: the app gets no line', { skip: !realTmux && 'no tmux here' }, async () => {
  const pane = await catPane('escribir');
  await pasteIntoPane(exec, pane, 'revisa los tests ', { submit: false });
  const screen = await screenWith(pane, 'revisa los tests', 2);
  assert.equal(count(screen, 'revisa los tests'), 1, screen);
});

/**
 * A pane the hub takes for Claude Code (the fake one) that writes every line it gets to a file:
 * the file shows exactly what reached the app, trailing space included.
 */
async function claudePane(name: string): Promise<{ pane: string; got: () => Promise<string> }> {
  const out = join(dir, `${name}.txt`);
  const pane = (await exec.run(['new-session', '-d', '-P', '-F', '#{pane_id}', '-s', name, '-x', '80', '-y', '10', `exec '${fakeClaude}' > '${out}'`])).trim();
  /** The lines the app got, once there are some, or "" after two seconds. */
  const got = async () => {
    for (let i = 0; i < 40; i++) {
      const text = existsSync(out) ? readFileSync(out, 'utf8') : '';
      if (text) return text;
      await new Promise((r) => setTimeout(r, 50));
    }
    return '';
  };
  return { pane, got };
}

/** Ends what an unsent dictation left typed with "X" and Enter, so the app gets the line and its trailing space shows. */
async function finishLine(pane: string): Promise<void> {
  await exec.run(['send-keys', '-t', pane, 'X', 'Enter']);
}

/** The phrases of a dictation as the hub types them while the owner talks: each one followed by a space. */
async function talk(pane: string, ...phrases: string[]): Promise<string> {
  for (const p of phrases) await pasteIntoPane(exec, pane, `${p} `, { submit: false });
  return phrases.map((p) => `${p} `).join('');
}

const SAID = ['eh pues revisa los tests', 'no espera el lint'];
const CLEAN = 'Revisa el lint.';

test('a cleaned dictation to Claude Code waiting replaces the typed phrases and is sent with Enter', { skip: !realTmux && 'no tmux here' }, async () => {
  const { pane, got } = await claudePane('limpio-esperando');
  await mark(pane, '🤖');
  const typed = await talk(pane, ...SAID);
  assert.deepEqual(await finishDictation(host, pane, { typed, clean: CLEAN, send: true }), { replaced: true, submitted: true });
  assert.equal(await got(), `${CLEAN}\n`);
});

test('a cleaned dictation to Claude Code working replaces the typed phrases without Enter', { skip: !realTmux && 'no tmux here' }, async () => {
  const { pane, got } = await claudePane('limpio-trabajando');
  await mark(pane, '🔨');
  const typed = await talk(pane, ...SAID);
  assert.deepEqual(await finishDictation(host, pane, { typed, clean: CLEAN, send: true }), { replaced: true, submitted: false });
  await new Promise((r) => setTimeout(r, 300));
  await finishLine(pane);
  assert.equal(await got(), `${CLEAN}X\n`);
});

test('a cleaned dictation replaces a line the owner had typed before it too', { skip: !realTmux && 'no tmux here' }, async () => {
  const { pane, got } = await claudePane('limpio-con-previo');
  await mark(pane, '🤖');
  await exec.run(['send-keys', '-t', pane, '-l', 'hola ']);
  const typed = await talk(pane, ...SAID);
  await finishDictation(host, pane, { typed, clean: CLEAN, send: true });
  assert.equal(await got(), `${CLEAN}\n`);
});

test('a cleaned dictation leaves the phrases as typed when a permission opened since the last poll', { skip: !realTmux && 'no tmux here' }, async () => {
  const { pane, got } = await claudePane('limpio-permiso');
  await mark(pane, '🤖');
  await host.refresh();
  await mark(pane, '💬');
  const typed = await talk(pane, ...SAID);
  assert.deepEqual(await finishDictation(host, pane, { typed, clean: CLEAN, send: true }), { replaced: false, submitted: false });
  await new Promise((r) => setTimeout(r, 300));
  await finishLine(pane);
  assert.equal(await got(), `${typed}X\n`);
});

test('a cleaned dictation to Claude Code in copy mode leaves the phrases as typed: copy mode would take the keys', { skip: !realTmux && 'no tmux here' }, async () => {
  const { pane, got } = await claudePane('limpio-copia');
  await mark(pane, '🤖');
  const typed = await talk(pane, ...SAID);
  await exec.run(['copy-mode', '-t', pane]);
  assert.deepEqual(await finishDictation(host, pane, { typed, clean: CLEAN, send: true }), { replaced: false, submitted: false });
  await exec.run(['send-keys', '-t', pane, '-X', 'cancel']);
  await finishLine(pane);
  assert.equal(await got(), `${typed}X\n`);
});

test('a cleaned dictation leaves the phrases as typed when the poll fails: the pane is not known as it is now', { skip: !realTmux && 'no tmux here' }, async () => {
  const { pane, got } = await claudePane('limpio-sin-sondeo');
  await mark(pane, '🤖');
  await flakyHost.refresh();
  writeFileSync(pollFails, '');
  const typed = await talk(pane, ...SAID);
  assert.deepEqual(await finishDictation(flakyHost, pane, { typed, clean: CLEAN, send: true }), { replaced: false, submitted: false });
  await new Promise((r) => setTimeout(r, 300));
  await finishLine(pane);
  rmSync(pollFails);
  assert.equal(await got(), `${typed}X\n`);
});

test('a cleaned dictation to a shell the kit still marks as Claude Code leaves the phrases as typed and runs nothing', { skip: !realTmux && 'no tmux here' }, async () => {
  const pane = await catPane('limpio-marca-vieja');
  await mark(pane, '🤖');
  await talk(pane, 'borra la carpeta build');
  assert.deepEqual(await finishDictation(host, pane, { typed: 'borra la carpeta build ', clean: 'Borra la carpeta build.', send: true }), { replaced: false, submitted: false });
  const screen = await screenWith(pane, 'borra la carpeta build', 2);
  assert.equal(count(screen, 'borra la carpeta build'), 1, screen);
  assert.equal(count(screen, 'Borra la carpeta build.'), 0, screen);
});

test('a cleaned dictation leaves the phrases and the attachment as typed when the box holds one, and says so', { skip: !realTmux && 'no tmux here' }, async () => {
  const { pane, got } = await claudePane('limpio-adjunto');
  await mark(pane, '🤖');
  await exec.run(['send-keys', '-t', pane, '-l', '[Pasted text #1 +30 lines] ']);
  const typed = await talk(pane, ...SAID);
  assert.deepEqual(await finishDictation(host, pane, { typed, clean: CLEAN, send: true }), { replaced: false, submitted: true, attachment: true });
  assert.equal(await got(), `[Pasted text #1 +30 lines] ${typed}\n`);
});

test('a dictation left as heard is sent with Enter to Claude Code waiting, its last space kept', { skip: !realTmux && 'no tmux here' }, async () => {
  const { pane, got } = await claudePane('crudo-esperando');
  await mark(pane, '🤖');
  const typed = await talk(pane, 'revisa los tests');
  assert.deepEqual(await finishDictation(host, pane, { typed, clean: null, send: true }), { replaced: false, submitted: true });
  assert.equal(await got(), 'revisa los tests \n');
});

test('a dictation left as heard gets no Enter with «Enviar al terminar» off', { skip: !realTmux && 'no tmux here' }, async () => {
  const { pane, got } = await claudePane('crudo-sin-enviar');
  await mark(pane, '🤖');
  const typed = await talk(pane, 'revisa los tests');
  assert.deepEqual(await finishDictation(host, pane, { typed, clean: null, send: false }), { replaced: false, submitted: false });
  await new Promise((r) => setTimeout(r, 300));
  await finishLine(pane);
  assert.equal(await got(), 'revisa los tests X\n');
});

/**
 * A pane the hub takes for Antigravity (the fake `agy`) that first draws one of the captured screens
 * (fixtures/agy) and then writes every line it gets to a file, as claudePane does.
 */
async function agyPane(name: string, screenName: string): Promise<{ pane: string; got: () => Promise<string> }> {
  const out = join(dir, `${name}.txt`);
  const drawn = join(dir, `${name}.ansi`);
  writeFileSync(drawn, capture(screenName, 'agy'));
  const pane = (await exec.run(['new-session', '-d', '-P', '-F', '#{pane_id}', '-s', name, '-x', '160', '-y', '10', `cat '${drawn}'; exec '${fakeAgy}' > '${out}'`])).trim();
  const got = async () => {
    for (let i = 0; i < 40; i++) {
      const text = existsSync(out) ? readFileSync(out, 'utf8') : '';
      if (text) return text;
      await new Promise((r) => setTimeout(r, 50));
    }
    return '';
  };
  return { pane, got };
}

test('a cleaned dictation to Antigravity with an empty box replaces the typed phrases and is sent with Enter', { skip: !realTmux && 'no tmux here' }, async () => {
  const { pane, got } = await agyPane('agy-limpio', 'empty');
  await mark(pane, '🤖');
  const typed = await talk(pane, ...SAID);
  assert.deepEqual(await finishDictation(host, pane, { typed, clean: CLEAN, send: true }), { replaced: true, submitted: true });
  assert.equal(await got(), `${CLEAN}\n`);
});

test('a cleaned dictation leaves the phrases as typed when the box of Antigravity holds a pending attachment, and says so', { skip: !realTmux && 'no tmux here' }, async () => {
  const { pane, got } = await agyPane('agy-adjunto', 'attached');
  await mark(pane, '🤖');
  const typed = await talk(pane, ...SAID);
  assert.deepEqual(await finishDictation(host, pane, { typed, clean: CLEAN, send: true }), { replaced: false, submitted: true, attachment: true });
  assert.equal(await got(), `${typed}\n`);
});

test('an image sent earlier in an Antigravity conversation does not keep a cleaned dictation from replacing the phrases', { skip: !realTmux && 'no tmux here' }, async () => {
  const { pane, got } = await agyPane('agy-historial', 'done');
  await mark(pane, '🤖');
  const typed = await talk(pane, ...SAID);
  assert.deepEqual(await finishDictation(host, pane, { typed, clean: CLEAN, send: true }), { replaced: true, submitted: true });
  assert.equal(await got(), `${CLEAN}\n`);
});
