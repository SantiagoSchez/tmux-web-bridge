import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import type { DictateServerMessage, HubSettings } from '../../shared/types.js';
import type { Config, HostConfig } from './config.js';
import { Dictation } from './dictation.js';
import { TmuxExec } from './exec.js';
import { HostMonitor } from './host.js';
import type { WebSocket } from 'ws';
import { LiveDictation, openDictation, type LiveDictationDeps, type Segmenter } from './live-dictation.js';

/** The tmux of this machine, if it has one: without it, these tests are skipped. */
function findTmux(): string | null {
  try {
    return execFileSync('/bin/sh', ['-c', 'command -v tmux'], { encoding: 'utf8' }).trim() || null;
  } catch {
    return null;
  }
}

const realTmux = findTmux();
const skip = !realTmux && 'no tmux here';
// In /tmp and not in $TMPDIR: a tmux socket path holds about 100 characters.
const dir = realTmux ? mkdtempSync('/tmp/twb-live-') : '';
let exec: TmuxExec;
let host: HostMonitor;
/** A copy of cat named like a Claude Code version: the hub takes a pane running it for Claude Code. */
let fakeClaude: string;

/** A llama-server that answers each cleanup with `answer` after `delayMs`, and keeps what it was asked. */
let llm: Server;
let llmUrl = '';
const llmCalls: string[] = [];
let answer = '';
let delayMs = 0;

before(async () => {
  llm = createServer((req, res) => {
    let body = '';
    req.on('data', (c: Buffer) => (body += c));
    req.on('end', () => {
      const user = (JSON.parse(body) as { messages: { role: string; content: string }[] }).messages.find((m) => m.role === 'user')!.content;
      llmCalls.push(user);
      setTimeout(() => {
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ choices: [{ message: { content: answer }, finish_reason: 'stop' }] }));
      }, delayMs).unref();
    });
  });
  await new Promise<void>((r) => llm.listen(0, '127.0.0.1', r));
  llmUrl = `http://127.0.0.1:${(llm.address() as AddressInfo).port}`;
  if (!realTmux) return;
  // A server of its own: never the developer's (TMUX unset, its own TMUX_TMPDIR and socket), and never their ~/.tmux.conf.
  const wrapper = join(dir, 'tmux');
  writeFileSync(wrapper, `#!/bin/sh\nunset TMUX TMUX_PANE\nexport TMUX_TMPDIR=${dir}\nexec ${realTmux} -f /dev/null "$@"\n`, { mode: 0o755 });
  const machine: HostConfig = { id: 'prueba', name: 'Prueba', local: true, sshOptions: [], tmux: wrapper, socketArgs: ['-S', join(dir, 's')] };
  exec = new TmuxExec(machine, {} as Config);
  host = new HostMonitor(machine, { pollIntervalMs: 60_000 } as Config);
  host.stop();
  fakeClaude = join(dir, '2.1.999');
  copyFileSync(execFileSync('/bin/sh', ['-c', 'command -v cat'], { encoding: 'utf8' }).trim(), fakeClaude);
});

after(async () => {
  llm.closeAllConnections();
  await new Promise((r) => llm.close(r));
  if (!realTmux) return;
  await exec.run(['kill-server']).catch(() => {});
  rmSync(dir, { recursive: true, force: true });
});

/**
 * The voice activity detector, faked (the real one is a native model): a block of samples that is
 * not silent is a phrase in progress, a silent one is the pause that ends it, and flush ends the one
 * in progress.
 */
class FakeVad implements Segmenter {
  private pending: Float32Array | null = null;
  private ready: Float32Array[] = [];
  accept(samples: Float32Array): void {
    if (samples.every((v) => v === 0)) this.end();
    else this.pending = samples;
  }
  flush(): void {
    this.end();
  }
  next(): Float32Array | null {
    return this.ready.shift() ?? null;
  }
  private end(): void {
    if (this.pending) this.ready.push(this.pending);
    this.pending = null;
  }
}

/** What each fake phrase says (its samples carry its index), and how long Parakeet takes on it. */
const SAID: Record<number, { text: string; ms?: number; fails?: boolean }> = {
  1: { text: 'eh pues revisa los tests' },
  2: { text: 'no espera el lint' },
  3: { text: '' },
  4: { text: 'la tercera' },
  5: { text: '', fails: true },
};
const phraseAudio = (n: number) => Int16Array.from({ length: 160 }, () => n * 100);
const pause = () => new Int16Array(160);
async function transcribe(samples: Float32Array): Promise<string> {
  const said = SAID[Math.round((samples[0] * 32768) / 100)];
  await new Promise((r) => setTimeout(r, said.ms ?? 0));
  if (said.fails) throw new Error('El dictado no está listo');
  return said.text;
}

const SETTINGS: Pick<HubSettings, 'dictationCleanup' | 'dictationTimeout' | 'dictationSend'> = { dictationCleanup: 'llm', dictationTimeout: 5, dictationSend: true };

/** A pane the hub takes for Claude Code that writes every line it gets to a file, marked with the kit's icon. */
async function claudePane(name: string, icon: string): Promise<{ pane: string; got: () => Promise<string> }> {
  const out = join(dir, `${name}.txt`);
  const pane = (await exec.run(['new-session', '-d', '-P', '-F', '#{pane_id}', '-s', name, '-x', '80', '-y', '10', `exec '${fakeClaude}' > '${out}'`])).trim();
  await exec.run(['set-option', '-p', '-t', pane, '@pane_icon', icon]);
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

/** Ends what was left typed with "X" and Enter, so the app gets the line and its trailing space shows. */
async function finishLine(pane: string): Promise<void> {
  await new Promise((r) => setTimeout(r, 300));
  await exec.run(['send-keys', '-t', pane, 'X', 'Enter']);
}

/** A dictation into `pane`, with the messages it sends to the panel. */
function dictate(pane: string, o: { settings?: Partial<typeof SETTINGS>; llmUrl?: string | null } = {}) {
  const sent: DictateServerMessage[] = [];
  const dictation = new Dictation({ llmUrl: o.llmUrl === undefined ? llmUrl : o.llmUrl, threads: 1 }, dir);
  const live = new LiveDictation({
    host,
    pane,
    segmenter: new FakeVad(),
    transcribe,
    dictation,
    settings: { ...SETTINGS, ...o.settings },
    send: (m) => sent.push(m),
  });
  /** Waits until the panel was told of `n` messages. */
  const told = async (n: number) => {
    for (let i = 0; i < 60 && sent.length < n; i++) await new Promise((r) => setTimeout(r, 50));
    return sent;
  };
  return { live, sent, told };
}

test('each phrase is typed as soon as its pause comes, followed by a space, in the order said even when an earlier one transcribes slower', { skip }, async () => {
  SAID[1].ms = 300;
  try {
    const { pane, got } = await claudePane('orden', '🔨');
    const { live, told } = dictate(pane, { settings: { dictationCleanup: 'none' } });
    live.audio(phraseAudio(1));
    live.audio(pause());
    live.audio(phraseAudio(2));
    live.audio(pause());
    assert.deepEqual(await told(2), [
      { t: 'phrase', text: 'eh pues revisa los tests' },
      { t: 'phrase', text: 'no espera el lint' },
    ]);
    await finishLine(pane);
    assert.equal(await got(), 'eh pues revisa los tests no espera el lint X\n');
  } finally {
    delete SAID[1].ms;
  }
});

test('a phrase heard as nothing types nothing and tells the panel nothing', { skip }, async () => {
  const { pane, got } = await claudePane('vacia', '🔨');
  const { live, sent } = dictate(pane, { settings: { dictationCleanup: 'none', dictationSend: false } });
  live.audio(phraseAudio(3));
  live.audio(pause());
  live.audio(phraseAudio(4));
  await live.stop();
  assert.deepEqual(sent, [
    { t: 'phrase', text: 'la tercera' },
    { t: 'done', text: 'la tercera ' },
  ]);
  await finishLine(pane);
  assert.equal(await got(), 'la tercera X\n');
});

test('discarding keeps the phrases typed, drops the one being transcribed, and neither cleans nor sends', { skip }, async () => {
  SAID[2].ms = 300;
  llmCalls.length = 0;
  try {
    const { pane, got } = await claudePane('descartar', '🤖');
    const { live, sent, told } = dictate(pane);
    live.audio(phraseAudio(1));
    live.audio(pause());
    await told(1);
    live.audio(phraseAudio(2));
    live.audio(pause());
    // Discarded while Parakeet is on the second phrase.
    await new Promise((r) => setTimeout(r, 100));
    live.cancel();
    await new Promise((r) => setTimeout(r, 500));
    assert.deepEqual(sent, [{ t: 'phrase', text: 'eh pues revisa los tests' }]);
    assert.equal(llmCalls.length, 0);
    await finishLine(pane);
    assert.equal(await got(), 'eh pues revisa los tests X\n');
  } finally {
    delete SAID[2].ms;
  }
});

test('stopping types the last phrase, cleans the whole transcript once and replaces what was typed in Claude Code, sent with Enter', { skip }, async () => {
  answer = 'Revisa el lint.';
  llmCalls.length = 0;
  const { pane, got } = await claudePane('limpia', '🤖');
  const { live, sent } = dictate(pane);
  live.audio(phraseAudio(1));
  live.audio(pause());
  live.audio(phraseAudio(2));
  await live.stop();
  assert.deepEqual(sent, [
    { t: 'phrase', text: 'eh pues revisa los tests' },
    { t: 'phrase', text: 'no espera el lint' },
    { t: 'done', text: 'Revisa el lint.' },
  ]);
  assert.equal(llmCalls.length, 1);
  assert.match(llmCalls[0], /<DICTADO>\neh pues revisa los tests no espera el lint\n<\/DICTADO>/);
  assert.equal(await got(), 'Revisa el lint.\n');
});

/** A dictation of five words to a pane with `icon`, stopped; what the panel was told last and what the pane got. */
async function endedWith(name: string, icon: string, o: Parameters<typeof dictate>[1] = {}) {
  const { pane, got } = await claudePane(name, icon);
  const { live, sent } = dictate(pane, o);
  live.audio(phraseAudio(1));
  await live.stop();
  await finishLine(pane);
  return { last: sent.at(-1), got: await got() };
}

test('a cleanup that takes too long leaves the phrases as heard, and the panel says why', { skip }, async () => {
  answer = 'Revisa los tests.';
  delayMs = 2000;
  try {
    const { last, got } = await endedWith('lenta', '🔨', { settings: { dictationTimeout: 0.3 } });
    assert.deepEqual(last, { t: 'done', text: 'eh pues revisa los tests ', fallback: 'timeout' });
    assert.equal(got, 'eh pues revisa los tests X\n');
  } finally {
    delayMs = 0;
  }
});

test('a cleanup that answers instead of cleaning leaves the phrases as heard', { skip }, async () => {
  answer = 'Claro, aquí tienes una explicación muy larga de cómo revisar los tests de tu proyecto paso a paso, con ejemplos y todo.';
  const { last, got } = await endedWith('respuesta', '🔨');
  assert.deepEqual(last, { t: 'done', text: 'eh pues revisa los tests ', fallback: 'error' });
  assert.equal(got, 'eh pues revisa los tests X\n');
});

test('without a cleanup model the phrases stay as heard, and the panel says there is none', { skip }, async () => {
  const { last } = await endedWith('sin-modelo', '🔨', { llmUrl: null });
  assert.deepEqual(last, { t: 'done', text: 'eh pues revisa los tests ', fallback: 'unavailable' });
});

test('a pane asking a permission keeps the phrases as heard after a cleanup, and the panel says the pane did not take it', { skip }, async () => {
  answer = 'Revisa los tests.';
  const { last, got } = await endedWith('permiso', '💬');
  assert.deepEqual(last, { t: 'done', text: 'eh pues revisa los tests ', fallback: 'pane' });
  assert.equal(got, 'eh pues revisa los tests X\n');
});

test('a box with an attachment keeps the phrases as heard after a cleanup, and the panel says why', { skip }, async () => {
  answer = 'Revisa los tests.';
  const { pane } = await claudePane('adjunto', '🤖');
  await exec.run(['send-keys', '-t', pane, '-l', '[Image #1] ']);
  const { live, sent } = dictate(pane, { settings: { dictationSend: false } });
  live.audio(phraseAudio(1));
  await live.stop();
  assert.deepEqual(sent.at(-1), { t: 'done', text: 'eh pues revisa los tests ', fallback: 'attachment' });
});

test('a dictation of fewer than four words, or with «Sin limpieza», does not ask the cleanup model', { skip }, async () => {
  llmCalls.length = 0;
  const { pane } = await claudePane('corta', '🔨');
  const short = dictate(pane);
  short.live.audio(phraseAudio(4));
  await short.live.stop();
  assert.deepEqual(short.sent.at(-1), { t: 'done', text: 'la tercera ' });
  const { last } = await endedWith('sin-limpieza', '🔨', { settings: { dictationCleanup: 'none' } });
  assert.deepEqual(last, { t: 'done', text: 'eh pues revisa los tests ' });
  assert.equal(llmCalls.length, 0);
});

test('a dictation with nothing said types nothing and ends with no text', { skip }, async () => {
  const { pane, got } = await claudePane('silencio', '🤖');
  const { live, sent } = dictate(pane);
  live.audio(pause());
  await live.stop();
  assert.deepEqual(sent, [{ t: 'done', text: '' }]);
  await finishLine(pane);
  assert.equal(await got(), 'X\n');
});

test('a dictation discarded while the hub cleans it up leaves the phrases as typed, with no replacement and no Enter', { skip }, async () => {
  answer = 'Revisa los tests.';
  delayMs = 500;
  try {
    const { pane, got } = await claudePane('corte-limpiando', '🤖');
    const { live, sent } = dictate(pane);
    live.audio(phraseAudio(1));
    const stopped = live.stop();
    await new Promise((r) => setTimeout(r, 200));
    live.cancel();
    await stopped;
    assert.deepEqual(sent, [{ t: 'phrase', text: 'eh pues revisa los tests' }]);
    await finishLine(pane);
    assert.equal(await got(), 'eh pues revisa los tests X\n');
  } finally {
    delayMs = 0;
  }
});

/** Runs `body` and returns the promise rejections nobody handled meanwhile (each one would end the hub). */
async function unhandledDuring(body: () => Promise<void>): Promise<unknown[]> {
  const seen: unknown[] = [];
  const keep = (err: unknown) => seen.push(err);
  process.on('unhandledRejection', keep);
  try {
    await body();
    await new Promise((r) => setTimeout(r, 50));
  } finally {
    process.off('unhandledRejection', keep);
  }
  return seen;
}

test('a phrase that cannot be typed ends the dictation with an error, and nothing more is typed, cleaned or sent', { skip }, async () => {
  answer = 'Revisa el lint.';
  llmCalls.length = 0;
  const { pane } = await claudePane('cerrado', '🤖');
  const { live, sent, told } = dictate(pane);
  const unhandled = await unhandledDuring(async () => {
    live.audio(phraseAudio(1));
    live.audio(pause());
    await told(1);
    await exec.run(['kill-pane', '-t', pane]);
    live.audio(phraseAudio(2));
    live.audio(pause());
    await told(2);
    live.audio(phraseAudio(4));
    await live.stop();
  });
  assert.deepEqual(unhandled, []);
  assert.equal(sent.length, 2);
  assert.equal(sent[1].t, 'error');
  assert.match((sent[1] as { error: string }).error, /^No se pudo escribir en Prueba: /);
  assert.equal(llmCalls.length, 0);
});

test('a phrase that cannot be transcribed ends the dictation with an error', { skip }, async () => {
  const { pane, got } = await claudePane('sin-modelo-voz', '🤖');
  const { live, sent, told } = dictate(pane);
  const unhandled = await unhandledDuring(async () => {
    live.audio(phraseAudio(5));
    live.audio(pause());
    await told(1);
    live.audio(phraseAudio(1));
    await live.stop();
  });
  assert.deepEqual(unhandled, []);
  assert.deepEqual(sent, [{ t: 'error', error: 'No se pudo escribir en Prueba: El dictado no está listo' }]);
  await finishLine(pane);
  assert.equal(await got(), 'X\n');
});

/** The /ws/dictate socket, faked at its boundary: what the hub sends and when it closes, in order. */
class FakeSocket extends EventEmitter {
  readonly OPEN = 1;
  readyState = 1;
  readonly log: string[] = [];
  readonly sent: DictateServerMessage[] = [];
  send(data: string): void {
    const msg = JSON.parse(data) as DictateServerMessage;
    this.sent.push(msg);
    this.log.push(msg.t);
  }
  close(): void {
    this.log.push('close');
    if (this.readyState !== this.OPEN) return;
    this.readyState = 3;
    setImmediate(() => this.emit('close'));
  }
  audio(pcm: Int16Array): void {
    this.emit('message', Buffer.from(pcm.buffer, pcm.byteOffset, pcm.byteLength), true);
  }
  text(msg: object): void {
    this.emit('message', Buffer.from(JSON.stringify(msg)), false);
  }
  /** Waits until the hub closed the socket. */
  async closed(): Promise<void> {
    for (let i = 0; i < 60 && !this.log.includes('close'); i++) await new Promise((r) => setTimeout(r, 50));
  }
}

function socketFor(pane: string, o: { settings?: Partial<typeof SETTINGS>; segmenter?: Segmenter } = {}): FakeSocket {
  const ws = new FakeSocket();
  const deps: Omit<LiveDictationDeps, 'send'> = {
    host,
    pane,
    segmenter: o.segmenter ?? new FakeVad(),
    transcribe,
    dictation: new Dictation({ llmUrl, threads: 1 }, dir),
    settings: { ...SETTINGS, ...o.settings },
  };
  openDictation(ws as unknown as WebSocket, deps);
  return ws;
}

test('a dictation socket closed before stop drops the phrase being transcribed, and neither cleans nor sends', { skip }, async () => {
  SAID[2].ms = 300;
  llmCalls.length = 0;
  try {
    const { pane, got } = await claudePane('socket-cortado', '🤖');
    const ws = socketFor(pane);
    ws.audio(phraseAudio(1));
    ws.audio(pause());
    for (let i = 0; i < 60 && !ws.sent.length; i++) await new Promise((r) => setTimeout(r, 50));
    ws.audio(phraseAudio(2));
    ws.audio(pause());
    await new Promise((r) => setTimeout(r, 100));
    ws.emit('close');
    await new Promise((r) => setTimeout(r, 500));
    assert.deepEqual(ws.sent, [{ t: 'phrase', text: 'eh pues revisa los tests' }]);
    assert.equal(llmCalls.length, 0);
    await finishLine(pane);
    assert.equal(await got(), 'eh pues revisa los tests X\n');
  } finally {
    delete SAID[2].ms;
  }
});

test('an audio frame at an odd byte offset reaches the segmenter as its samples', () => {
  const seen: number[] = [];
  const segmenter: Segmenter = { accept: (s) => seen.push(...s), flush: () => {}, next: () => null };
  const ws = socketFor('%0', { segmenter });
  const frame = Buffer.alloc(7).subarray(1);
  frame.writeInt16LE(16384, 0);
  frame.writeInt16LE(-32768, 2);
  frame.writeInt16LE(100, 4);
  ws.emit('message', frame, true);
  assert.deepEqual(seen, [0.5, -1, 100 / 32768]);
});

test('stop ends the dictation with done and then closes the socket', { skip }, async () => {
  const { pane } = await claudePane('socket-fin', '🤖');
  const ws = socketFor(pane, { settings: { dictationCleanup: 'none', dictationSend: false } });
  ws.audio(phraseAudio(4));
  ws.text({ t: 'stop' });
  await ws.closed();
  assert.deepEqual(ws.log, ['phrase', 'done', 'close']);
});

test('cancel closes the dictation socket, and so does an error', { skip }, async () => {
  const cancelled = socketFor('%0');
  cancelled.text({ t: 'cancel' });
  assert.deepEqual(cancelled.log, ['close']);
  const { pane } = await claudePane('socket-error', '🤖');
  await exec.run(['kill-pane', '-t', pane]);
  const failed = socketFor(pane);
  failed.audio(phraseAudio(1));
  failed.audio(pause());
  await failed.closed();
  assert.deepEqual(failed.log, ['error', 'close']);
});
