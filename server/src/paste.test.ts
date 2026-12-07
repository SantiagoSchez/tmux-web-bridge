import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import type { Config, HostConfig } from './config.js';
import { TmuxExec } from './exec.js';
import { HostMonitor } from './host.js';
import { COMPOSER_MAX_CHARS } from '../../shared/composer.js';
import { deliverDictation, pasteIntoPane, pasteRequestOf, sendComposer, typeDictation } from './paste.js';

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
/** The same machine through a tmux that refuses list-panes (the hub's poll) once `pollFails` exists. */
let flakyHost: HostMonitor;
let pollFails: string;
/**
 * The same machine through a tmux that, once `drawOn` holds a pane's tty, draws a captured permission on
 * that pane right after each paste: what Claude Code does when one shows between the paste and the Enter.
 */
let drawingHost: HostMonitor;
let drawOn: string;

before(() => {
  if (!realTmux) return;
  // A server of its own: never the developer's (TMUX unset, its own TMUX_TMPDIR and socket), and never their ~/.tmux.conf.
  const wrapper = join(dir, 'tmux');
  writeFileSync(wrapper, `#!/bin/sh\nunset TMUX TMUX_PANE\nexport TMUX_TMPDIR=${dir}\nexec ${realTmux} -f /dev/null "$@"\n`, { mode: 0o755 });
  const machine: HostConfig = { id: 'prueba', name: 'Prueba', local: true, sshOptions: [], tmux: wrapper, socketArgs: ['-S', join(dir, 's')] };
  exec = new TmuxExec(machine, {} as Config);
  host = new HostMonitor(machine, { pollIntervalMs: 60_000 } as Config);
  host.stop(); // polled only by typeDictation and the tests, never on a timer
  pollFails = join(dir, 'poll-fails');
  const flaky = join(dir, 'tmux-flaky');
  writeFileSync(flaky, `#!/bin/sh\ncase "$*" in *list-panes*) [ -f ${pollFails} ] && exit 1 ;; esac\nexec ${wrapper} "$@"\n`, { mode: 0o755 });
  flakyHost = new HostMonitor({ ...machine, tmux: flaky }, { pollIntervalMs: 60_000 } as Config);
  flakyHost.stop();
  drawOn = join(dir, 'draw-on');
  const permission = join(import.meta.dirname, 'fixtures', 'composer', '2.1.337-permission.ansi');
  const drawing = join(dir, 'tmux-drawing');
  writeFileSync(
    drawing,
    `#!/bin/sh\n${wrapper} "$@" || exit $?\ncase "$*" in *paste-buffer*) [ -f ${drawOn} ] && { printf '\\033[H\\033[2J'; cat '${permission}'; } > "$(cat ${drawOn})" ;; esac\nexit 0\n`,
    { mode: 0o755 },
  );
  drawingHost = new HostMonitor({ ...machine, tmux: drawing }, { pollIntervalMs: 60_000 } as Config);
  drawingHost.stop();
  fakeClaude = join(dir, '2.1.999');
  copyFileSync(execFileSync('/bin/sh', ['-c', 'command -v cat'], { encoding: 'utf8' }).trim(), fakeClaude);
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

/**
 * claudePane, with a captured Claude Code screen (server/src/fixtures/composer/<fixture>.ansi) on the pane
 * before the fake takes it: what the hub reads when it captures the pane.
 */
async function claudePaneShowing(name: string, fixture: string): Promise<{ pane: string; got: () => Promise<string> }> {
  const out = join(dir, `${name}.txt`);
  const shown = join(import.meta.dirname, 'fixtures', 'composer', `${fixture}.ansi`);
  const pane = (await exec.run(['new-session', '-d', '-P', '-F', '#{pane_id}', '-s', name, '-x', '80', '-y', '40', `cat '${shown}'; exec '${fakeClaude}' > '${out}'`])).trim();
  // The screen is drawn once the fake runs: the hub takes the pane for Claude Code from then on.
  for (let i = 0; i < 40 && !(await exec.run(['display-message', '-p', '-t', pane, '#{pane_current_command}'])).startsWith('2.1.999'); i++) await new Promise((r) => setTimeout(r, 50));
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

test('a dictation to Claude Code waiting is sent with Enter, without the trailing space', { skip: !realTmux && 'no tmux here' }, async () => {
  const { pane, got } = await claudePane('esperando');
  await mark(pane, '🤖');
  assert.equal(await typeDictation(host, pane, 'revisa los tests', true), true);
  assert.equal(await got(), 'revisa los tests\n');
});

test('a dictation to Claude Code working is typed without Enter, followed by a space', { skip: !realTmux && 'no tmux here' }, async () => {
  const { pane, got } = await claudePane('trabajando');
  await mark(pane, '🔨');
  assert.equal(await typeDictation(host, pane, 'revisa los tests', true), false);
  await new Promise((r) => setTimeout(r, 300));
  await finishLine(pane);
  assert.equal(await got(), 'revisa los tests X\n');
});

test('a dictation reads the pane as it is now: a permission opened since the last poll gets no Enter', { skip: !realTmux && 'no tmux here' }, async () => {
  const { pane, got } = await claudePane('permiso');
  await mark(pane, '🤖');
  await host.refresh();
  await mark(pane, '💬');
  assert.equal(await typeDictation(host, pane, 'revisa los tests', true), false);
  await new Promise((r) => setTimeout(r, 300));
  await finishLine(pane);
  assert.equal(await got(), 'revisa los tests X\n');
});

test('a dictation to Claude Code in copy mode is typed without Enter: copy mode would take it', { skip: !realTmux && 'no tmux here' }, async () => {
  const { pane, got } = await claudePane('copia');
  await mark(pane, '🤖');
  await exec.run(['copy-mode', '-t', pane]);
  assert.equal(await typeDictation(host, pane, 'revisa los tests', true), false);
  await exec.run(['send-keys', '-t', pane, '-X', 'cancel']);
  await finishLine(pane);
  assert.equal(await got(), 'revisa los tests X\n');
});

test('a dictation gets no Enter when the poll fails: the pane is not known as it is now', { skip: !realTmux && 'no tmux here' }, async () => {
  const { pane, got } = await claudePane('sin-sondeo');
  await mark(pane, '🤖');
  await flakyHost.refresh();
  writeFileSync(pollFails, '');
  assert.equal(await typeDictation(flakyHost, pane, 'revisa los tests', true), false);
  await new Promise((r) => setTimeout(r, 300));
  await finishLine(pane);
  assert.equal(await got(), 'revisa los tests X\n');
});

test('a dictation to a shell the kit still marks as Claude Code is typed without Enter', { skip: !realTmux && 'no tmux here' }, async () => {
  const pane = await catPane('marca-vieja');
  await mark(pane, '🤖');
  assert.equal(await typeDictation(host, pane, 'borra la carpeta build', true), false);
  const screen = await screenWith(pane, 'borra la carpeta build', 2);
  assert.equal(count(screen, 'borra la carpeta build'), 1, screen);
});

test('a dictation for the composer types nothing into the pane, even with «Enviar al terminar» on', { skip: !realTmux && 'no tmux here' }, async () => {
  const pane = await catPane('dictado-campo');
  await mark(pane, '🤖');
  assert.equal(await deliverDictation(host, pane, 'revisa los tests', true, 'composer'), false);
  await new Promise((r) => setTimeout(r, 400));
  assert.equal(count(await exec.run(['capture-pane', '-p', '-t', pane]), 'revisa'), 0);
});

test('a dictation for the pane is typed as before', { skip: !realTmux && 'no tmux here' }, async () => {
  const pane = await catPane('dictado-panel');
  assert.equal(await deliverDictation(host, pane, 'revisa los tests', false, 'pane'), false);
  assert.equal(count(await screenWith(pane, 'revisa los tests', 1), 'revisa los tests'), 1);
});

test('a composer text to Claude Code waiting arrives whole, several lines in one go, and is sent with Enter', { skip: !realTmux && 'no tmux here' }, async () => {
  const { pane, got } = await claudePane('campo-esperando');
  await mark(pane, '🤖');
  assert.equal(await sendComposer(host, pane, 'primera línea\nsegunda línea', true), true);
  assert.equal(await got(), 'primera línea\nsegunda línea\n');
});

test('a composer text to Claude Code working, its box on screen, is sent with Enter: Claude Code queues it', { skip: !realTmux && 'no tmux here' }, async () => {
  const { pane, got } = await claudePaneShowing('campo-trabajando', '2.1.337-empty');
  await mark(pane, '🔨');
  assert.equal(await sendComposer(host, pane, 'y añade un test', true), true);
  assert.equal(await got(), 'y añade un test\n');
});

test('a composer text to Claude Code working with a permission on screen is pasted without Enter', { skip: !realTmux && 'no tmux here' }, async () => {
  const { pane, got } = await claudePaneShowing('campo-permiso-sin-marcar', '2.1.337-permission');
  await mark(pane, '🔨');
  assert.equal(await sendComposer(host, pane, 'y añade un test', true), false);
  await new Promise((r) => setTimeout(r, 300));
  await finishLine(pane);
  assert.equal(await got(), 'y añade un testX\n');
});

test('a composer text to Claude Code working gets no Enter when a permission takes the box\'s place during the paste', { skip: !realTmux && 'no tmux here' }, async () => {
  const { pane, got } = await claudePaneShowing('campo-permiso-al-pegar', '2.1.337-empty');
  await mark(pane, '🔨');
  writeFileSync(drawOn, (await exec.run(['display-message', '-p', '-t', pane, '#{pane_tty}'])).trim());
  try {
    assert.equal(await sendComposer(drawingHost, pane, 'y añade un test', true), false);
  } finally {
    rmSync(drawOn, { force: true });
  }
  await new Promise((r) => setTimeout(r, 300));
  await finishLine(pane);
  assert.equal(await got(), 'y añade un testX\n');
});

test('a composer text to Claude Code working with no box on screen is pasted as is, without Enter and without a trailing space', { skip: !realTmux && 'no tmux here' }, async () => {
  const { pane, got } = await claudePane('campo-trabajando-sin-caja');
  await mark(pane, '🔨');
  assert.equal(await sendComposer(host, pane, 'revisa los tests', true), false);
  await new Promise((r) => setTimeout(r, 300));
  await finishLine(pane);
  assert.equal(await got(), 'revisa los testsX\n');
});

test('a composer text pasted on purpose gets no Enter, even with Claude Code waiting', { skip: !realTmux && 'no tmux here' }, async () => {
  const { pane, got } = await claudePane('campo-pegar');
  await mark(pane, '🤖');
  assert.equal(await sendComposer(host, pane, 'revisa los tests', false), false);
  await new Promise((r) => setTimeout(r, 300));
  await finishLine(pane);
  assert.equal(await got(), 'revisa los testsX\n');
});

test('a composer text to Claude Code in copy mode, or after a failed poll, gets no Enter', { skip: !realTmux && 'no tmux here' }, async () => {
  const copy = await claudePane('campo-copia');
  await mark(copy.pane, '🤖');
  await exec.run(['copy-mode', '-t', copy.pane]);
  assert.equal(await sendComposer(host, copy.pane, 'revisa los tests', true), false);
  await exec.run(['send-keys', '-t', copy.pane, '-X', 'cancel']);
  await finishLine(copy.pane);
  assert.equal(await copy.got(), 'revisa los testsX\n');

  const flaky = await claudePane('campo-sin-sondeo');
  await mark(flaky.pane, '🤖');
  writeFileSync(pollFails, '');
  try {
    assert.equal(await sendComposer(flakyHost, flaky.pane, 'revisa los tests', true), false);
  } finally {
    rmSync(pollFails, { force: true });
  }
  await new Promise((r) => setTimeout(r, 300));
  await finishLine(flaky.pane);
  assert.equal(await flaky.got(), 'revisa los testsX\n');
});

test('a menu key after a composer text is typed after the paste, outside its brackets, with no Enter', { skip: !realTmux && 'no tmux here' }, async () => {
  // A program that asks for bracketed paste and keeps every byte it reads, unchanged by the terminal.
  const out = join(dir, 'menu-key.txt');
  const pane = (await exec.run(['new-session', '-d', '-P', '-F', '#{pane_id}', '-s', 'campo-menu', '-x', '80', '-y', '10', `printf '\\033[?2004h'; stty raw -echo; exec cat > '${out}'`])).trim();
  for (let i = 0; i < 40 && (await exec.run(['display-message', '-p', '-t', pane, '#{pane_current_command}'])).trim() !== 'cat'; i++) await new Promise((r) => setTimeout(r, 50));
  assert.equal(await sendComposer(host, pane, 'mira ', false, '@'), false);
  let got = '';
  for (let i = 0; i < 40 && !got.endsWith('@'); i++) {
    await new Promise((r) => setTimeout(r, 50));
    got = existsSync(out) ? readFileSync(out, 'utf8') : '';
  }
  await new Promise((r) => setTimeout(r, 200));
  assert.equal(readFileSync(out, 'utf8'), '\x1b[200~mira \x1b[201~@');
});

const valid = { host: 'prueba', pane: '%3', text: 'revisa ', send: false };

test('a composer request is taken as sent, with or without a menu key', () => {
  assert.deepEqual(pasteRequestOf({ ...valid, send: true }), { ...valid, send: true });
  assert.deepEqual(pasteRequestOf({ ...valid, key: '@' }), { ...valid, key: '@' });
  assert.deepEqual(pasteRequestOf({ ...valid, key: '/' }), { ...valid, key: '/' });
});

test('a menu key comes only without Enter, and only / or @', () => {
  assert.equal(pasteRequestOf({ ...valid, send: true, key: '@' }), 'Petición inválida');
  for (const key of ['!', '#', '', '@@', 1, null]) assert.equal(pasteRequestOf({ ...valid, key }), 'Petición inválida', String(key));
});

test('a composer request without its host, pane, send or text is refused, as is a text over the limit', () => {
  assert.equal(pasteRequestOf(null), 'Petición inválida');
  assert.equal(pasteRequestOf({ ...valid, host: undefined }), 'Petición inválida');
  assert.equal(pasteRequestOf({ ...valid, pane: '3' }), 'Petición inválida');
  assert.equal(pasteRequestOf({ ...valid, send: 'no' }), 'Petición inválida');
  assert.equal(pasteRequestOf({ ...valid, text: '' }), 'Petición inválida');
  assert.equal(pasteRequestOf({ ...valid, text: '  \n' }), 'Petición inválida');
  assert.equal(pasteRequestOf({ ...valid, text: 'x'.repeat(COMPOSER_MAX_CHARS + 1) }), `El mensaje pasa de ${COMPOSER_MAX_CHARS} caracteres`);
});
