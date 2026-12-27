import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { agy } from '../../shared/agent-agy.js';
import { claude } from '../../shared/agent-claude.js';
import type { AgentProvider } from '../../shared/agents.js';
import type { Config, HostConfig } from './config.js';
import { shq, TmuxExec } from './exec.js';
import { HostMonitor } from './host.js';
import { capture } from './fixtures/screen.js';
import { finishDictation, pasteIntoBox, pasteIntoPane } from './paste.js';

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

// ---------------------------------------------------------------- over a box that holds something

/** What a fake input box (fixtures/fake-box.mjs) was told to submit, and each Escape it got. */
interface Submitted {
  text?: string;
  shell?: boolean;
  attachment?: boolean;
  escape?: boolean;
  answered?: boolean;
}

/** A pane running a fake input box, once it has drawn itself. */
async function boxPane(name: string, agent: AgentProvider, box: Record<string, unknown> = {}) {
  const out = join(dir, `${name}.jsonl`);
  const options = JSON.stringify({ agent: agent.id, out, ...box });
  const script = join(import.meta.dirname, 'fixtures', 'fake-box.mjs');
  const pane = (await exec.run(['new-session', '-d', '-P', '-F', '#{pane_id}', '-s', name, '-x', '80', '-y', String(box.rows ?? 20), `exec ${shq(process.execPath)} ${shq(script)} ${shq(options)}`])).trim();
  const capture = () => exec.run(['capture-pane', '-p', '-e', '-J', '-t', pane]);
  const read = async () => agent.readBox(await capture());
  const drawn = async () => (await capture()).includes('for shortcuts');
  for (let i = 0; i < 100 && !(await drawn()); i++) await new Promise((r) => setTimeout(r, 50));
  assert.ok(await drawn(), 'the fake box is drawn');
  /** What reached the app, after giving it time to get the last keys. */
  const got = async (): Promise<Submitted[]> => {
    await new Promise((r) => setTimeout(r, 300));
    return existsSync(out) ? readFileSync(out, 'utf8').trim().split('\n').map((l) => JSON.parse(l) as Submitted) : [];
  };
  return { pane, read, got };
}

const MESSAGE = '[twb] Message 1.\n\nrevisa los tests\ny el lint';
const ALONE = { text: MESSAGE, shell: false, attachment: false };

/** Delivers MESSAGE, or `text`, over the box of `pane`, as the messenger does, saying whether the paste started. */
async function deliver(pane: string, agent: AgentProvider, o: { empty?: boolean; waits?: boolean; text?: string } = {}) {
  let pasting = false;
  const sent = await pasteIntoBox(exec, pane, agent, o.text ?? MESSAGE, { empty: o.empty ?? true, waits: o.waits ?? false, pasting: () => (pasting = true) });
  return { sent, pasting };
}

const skip = !realTmux && 'no tmux here';
const OWNERS = 'línea uno\nlínea dos\nlínea tres';

test('a draft of several lines is emptied, what follows the cursor included, and the message is submitted alone', { skip }, async () => {
  const { pane, got } = await boxPane('caja-borrador', claude, { draft: OWNERS, cursor: 14 });
  assert.deepEqual(await deliver(pane, claude), { sent: true, pasting: true });
  assert.deepEqual(await got(), [ALONE]);
});

test('a draft longer than one run of keys, with the cursor in its middle, is emptied whole before the paste', { skip }, async () => {
  const draft = Array.from({ length: 140 }, (_, i) => `línea ${i}`).join('\n');
  const { pane, got } = await boxPane('caja-larga', claude, { draft, cursor: draft.indexOf('línea 70') + 3 });
  assert.deepEqual(await deliver(pane, claude), { sent: true, pasting: true });
  assert.deepEqual(await got(), [ALONE]);
});

test('a box in shell mode, with a command or with nothing after the !, is taken out of it: the message never runs as a command', { skip }, async () => {
  for (const [name, draft] of [['caja-shell', 'rm -rf build'], ['caja-shell-vacia', '']] as const) {
    const { pane, got } = await boxPane(name, claude, { draft, shell: true });
    assert.deepEqual(await deliver(pane, claude), { sent: true, pasting: true }, name);
    assert.deepEqual(await got(), [ALONE], name);
  }
});

test('a text that starts with «!» reaches Claude Code as written, though pasted like that it would open its shell', { skip }, async () => {
  for (const [name, text] of [['una', '!echo uno'], ['varias', '!echo uno\nlínea dos'], ['sola', '!']] as const) {
    const { pane, got } = await boxPane(`caja-bang-${name}`, claude);
    assert.deepEqual(await deliver(pane, claude, { empty: false, waits: true, text }), { sent: true, pasting: true }, name);
    assert.deepEqual(await got(), [{ text, shell: false, attachment: false }], name);
  }
});

test('a screen slow to show what was typed is read again until it does', { skip }, async () => {
  const { pane, got } = await boxPane('caja-lenta', claude, { draft: OWNERS, drawMs: 700 });
  assert.deepEqual(await deliver(pane, claude), { sent: true, pasting: true });
  assert.deepEqual(await got(), [ALONE]);
});

test('a box that still holds text after the keys gets nothing pasted', { skip }, async () => {
  const { pane, read, got } = await boxPane('caja-atascada', claude, { draft: OWNERS, stuck: true });
  assert.deepEqual(await deliver(pane, claude), { sent: false, pasting: false });
  assert.deepEqual(await got(), []);
  assert.equal(await read(), 'text');
});

test('a permission that takes the place of the box during the paste gets no Enter', { skip }, async () => {
  const { pane, got } = await boxPane('caja-permiso', claude, { permission: true });
  assert.deepEqual(await deliver(pane, claude), { sent: false, pasting: true });
  assert.deepEqual(await got(), []);
});

test('a pane with no input box gets no key at all', { skip }, async () => {
  const pane = await catPane('caja-sin-caja');
  assert.deepEqual(await deliver(pane, claude), { sent: false, pasting: false });
  assert.equal((await exec.run(['capture-pane', '-p', '-t', pane])).trim(), '');
});

test('a waiting Antigravity gets its pending file taken out with Escape, and the message alone', { skip }, async () => {
  const { pane, got } = await boxPane('caja-agy-adjunto', agy, { draft: 'mira esto', attachment: true });
  assert.deepEqual(await deliver(pane, agy, { waits: true }), { sent: true, pasting: true });
  assert.deepEqual(await got(), [{ escape: true }, ALONE]);
});

test('a working Antigravity gets no Escape: the pending file goes with the message', { skip }, async () => {
  const { pane, got } = await boxPane('caja-agy-trabajando', agy, { draft: 'mira esto', attachment: true });
  assert.deepEqual(await deliver(pane, agy, { waits: false }), { sent: true, pasting: true });
  assert.deepEqual(await got(), [{ ...ALONE, attachment: true }]);
});

test('with only an empty box wanted, one that holds text or a file gets no key, and an empty one gets the paste', { skip }, async () => {
  for (const [name, agent, box] of [['caja-aviso-texto', claude, { draft: OWNERS }], ['caja-aviso-shell', claude, { shell: true }], ['caja-aviso-adjunto', agy, { attachment: true }]] as const) {
    const { pane, got } = await boxPane(name, agent, box);
    assert.deepEqual(await deliver(pane, agent, { empty: false, waits: true }), { sent: false, pasting: false }, name);
    assert.deepEqual(await got(), [], name);
  }
  const { pane, got } = await boxPane('caja-aviso-vacia', claude);
  assert.deepEqual(await deliver(pane, claude, { empty: false }), { sent: true, pasting: true });
  assert.deepEqual(await got(), [ALONE]);
});

/** A message of more rows than a low pane shows, and the two ways Claude Code draws it there. */
const TALL = Array.from({ length: 30 }, (_, i) => `fila ${i} del mensaje`).join('\n');
const LOW = [['normal', true], ['pantalla-completa', false]] as const;

test('a message taller than the pane is pasted once and submitted once', { skip }, async () => {
  for (const [mode, scrolls] of LOW) {
    const { pane, got } = await boxPane(`caja-baja-${mode}`, claude, { rows: 8, scrolls });
    assert.deepEqual(await deliver(pane, claude, { text: TALL }), { sent: true, pasting: true }, mode);
    assert.deepEqual(await got(), [{ ...ALONE, text: TALL }], mode);
  }
});

test('a draft taller than the pane is emptied, and the message is submitted alone', { skip }, async () => {
  for (const [mode, scrolls] of LOW) {
    const { pane, got } = await boxPane(`caja-baja-borrador-${mode}`, claude, { rows: 8, scrolls, draft: TALL, cursor: TALL.indexOf('fila 15') });
    assert.deepEqual(await deliver(pane, claude), { sent: true, pasting: true }, mode);
    assert.deepEqual(await got(), [ALONE], mode);
  }
});
