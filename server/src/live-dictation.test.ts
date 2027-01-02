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
import { alive, FAKE, kill, pids, until } from './fixtures/speech-test.js';
import { LiveDictation, openDictation, type LiveDictationDeps } from './live-dictation.js';
import { SpeechProcess, type SpeechHandlers, type SpeechSession } from './speech-process.js';
import { SpeechSessions, type Segmenter } from './speech-sessions.js';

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
/** The phrases the recognizer was given, by number. */
const asked: number[] = [];
const phraseAudio = (n: number) => Int16Array.from({ length: 160 }, () => n * 100);
const pause = () => new Int16Array(160);
async function transcribe(samples: Float32Array): Promise<string> {
  const n = Math.round((samples[0] * 32768) / 100);
  asked.push(n);
  const said = SAID[n];
  await new Promise((r) => setTimeout(r, said.ms ?? 0));
  if (said.fails) throw new Error('no se pudo transcribir');
  return said.text;
}

/**
 * The voice process without the process: the real SpeechSessions over the fake engine, one dictation
 * each time.
 */
function voice(createSegmenter: () => Segmenter = () => new FakeVad()): LiveDictationDeps['openSpeech'] {
  return (handlers) => {
    let done = () => {};
    const finished = new Promise<void>((resolve) => (done = resolve));
    const sessions = new SpeechSessions({ createSegmenter, transcribe }, (msg) => {
      if (msg.t === 'phrase') handlers.phrase(msg.text);
      else {
        if (msg.t === 'error') handlers.error(new Error(msg.error));
        done();
      }
    });
    sessions.open(1);
    return {
      audio: (pcm) => sessions.audio(1, pcm),
      stop: () => {
        sessions.stop(1);
        return finished;
      },
      close: () => {
        sessions.close(1);
        done();
      },
    };
  };
}

/** A voice process the test drives by hand: what it was given, and what it says to the dictation. */
function handVoice() {
  let finish = () => {};
  const finished = new Promise<void>((resolve) => (finish = resolve));
  const seen = { samples: 0, stopped: false };
  let handlers!: SpeechHandlers;
  const open = (h: SpeechHandlers): SpeechSession => {
    handlers = h;
    return {
      audio: (pcm) => (seen.samples += pcm.length),
      stop: () => {
        seen.stopped = true;
        return finished;
      },
      close: () => finish(),
    };
  };
  return {
    open,
    seen,
    phrase: (text: string) => handlers.phrase(text),
    /** The dictation fails in the voice process: nothing more comes. */
    fail: (reason: string) => {
      handlers.error(new Error(reason));
      finish();
    },
  };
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
function dictate(pane: string, o: { settings?: Partial<typeof SETTINGS>; llmUrl?: string | null; openSpeech?: LiveDictationDeps['openSpeech'] } = {}) {
  const sent: DictateServerMessage[] = [];
  const dictation = new Dictation({ llmUrl: o.llmUrl === undefined ? llmUrl : o.llmUrl, threads: 1 }, dir);
  const live = new LiveDictation({
    host,
    pane,
    openSpeech: o.openSpeech ?? voice(),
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
  asked.length = 0;
  try {
    const { pane, got } = await claudePane('descartar', '🤖');
    const { live, sent, told } = dictate(pane);
    live.audio(phraseAudio(1));
    live.audio(pause());
    await told(1);
    live.audio(phraseAudio(2));
    live.audio(pause());
    live.audio(phraseAudio(4));
    live.audio(pause());
    // Discarded while Parakeet is on the second phrase.
    await new Promise((r) => setTimeout(r, 100));
    live.cancel();
    await new Promise((r) => setTimeout(r, 500));
    assert.deepEqual(sent, [{ t: 'phrase', text: 'eh pues revisa los tests' }]);
    assert.deepEqual(asked, [1, 2], 'what was queued behind is not transcribed');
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

test('a phrase that cannot be typed ends the dictation with an error, and nothing more is transcribed, typed, cleaned or sent', { skip }, async () => {
  answer = 'Revisa el lint.';
  llmCalls.length = 0;
  asked.length = 0;
  SAID[1].ms = 500;
  try {
    const { pane } = await claudePane('cerrado', '🤖');
    const { live, sent, told } = dictate(pane);
    const unhandled = await unhandledDuring(async () => {
      live.audio(phraseAudio(4));
      live.audio(pause());
      await told(1);
      await exec.run(['kill-pane', '-t', pane]);
      // The second one fails to be typed while the third is transcribed, with a fourth behind it.
      for (const n of [2, 1, 4]) {
        live.audio(phraseAudio(n));
        live.audio(pause());
      }
      await told(2);
      await new Promise((r) => setTimeout(r, 700));
      await live.stop();
    });
    assert.deepEqual(unhandled, []);
    assert.equal(sent.length, 2);
    assert.equal(sent[1].t, 'error');
    assert.match((sent[1] as { error: string }).error, /^No se pudo escribir en Prueba: /);
    assert.deepEqual(asked, [4, 2, 1]);
    assert.equal(llmCalls.length, 0);
  } finally {
    delete SAID[1].ms;
  }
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
  assert.deepEqual(sent, [{ t: 'error', error: 'El dictado se ha interrumpido: no se pudo transcribir' }]);
  await finishLine(pane);
  assert.equal(await got(), 'X\n');
});

test('a voice process that ends during a dictation ends it with one error, keeps the typed phrases, and neither cleans nor sends', { skip }, async (t) => {
  llmCalls.length = 0;
  const model = join(dir, 'model');
  const speech = new SpeechProcess(
    { encoder: model, decoder: model, joiner: model, tokens: join(dir, 'tokens'), vad: model, threads: 1 },
    () => {},
    { worker: FAKE },
  );
  t.after(() => {
    speech.stop();
    for (const pid of pids(dir)) kill(pid);
  });
  speech.start();
  await until(() => {
    try {
      speech.open({ phrase: () => {}, error: () => {} }).close();
      return true;
    } catch {
      return false;
    }
  }, 'the voice process to be ready');
  const { pane, got } = await claudePane('voz-cerrada', '🤖');
  const { live, sent, told } = dictate(pane, { openSpeech: (handlers) => speech.open(handlers) });
  // Four words, so a dictation that ended well would be cleaned.
  live.audio(phraseAudio(1));
  live.audio(phraseAudio(2));
  await told(2);
  const pid = pids(dir).at(-1)!;
  process.kill(pid, 'SIGKILL');
  await told(3);
  assert.ok(!alive(pid));
  live.audio(phraseAudio(4));
  await live.stop();
  assert.deepEqual(sent, [
    { t: 'phrase', text: 'oído 100' },
    { t: 'phrase', text: 'oído 200' },
    { t: 'error', error: 'El dictado se ha interrumpido: El proceso de voz se ha cerrado (SIGKILL)' },
  ]);
  assert.equal(llmCalls.length, 0);
  await finishLine(pane);
  assert.equal(await got(), 'oído 100 oído 200 X\n');
});

test('a voice failure that comes after stop, with the last phrase pending, ends the dictation once, with no cleanup and no Enter', { skip }, async () => {
  answer = 'Revisa el lint.';
  llmCalls.length = 0;
  const { pane, got } = await claudePane('falla-al-parar', '🤖');
  const speech = handVoice();
  const { live, sent } = dictate(pane, { openSpeech: speech.open });
  const stopped = live.stop();
  assert.ok(speech.seen.stopped);
  speech.phrase('eh pues revisa los tests');
  speech.fail('El proceso de voz se ha cerrado (SIGKILL)');
  await stopped;
  assert.deepEqual(sent, [
    { t: 'phrase', text: 'eh pues revisa los tests' },
    { t: 'error', error: 'El dictado se ha interrumpido: El proceso de voz se ha cerrado (SIGKILL)' },
  ]);
  assert.equal(llmCalls.length, 0);
  await finishLine(pane);
  assert.equal(await got(), 'eh pues revisa los tests X\n');
});

test('a voice failure behind a phrase that cannot be typed leaves a single error', { skip }, async () => {
  const { pane } = await claudePane('dos-fallos', '🤖');
  const speech = handVoice();
  const { live, sent } = dictate(pane, { openSpeech: speech.open });
  await exec.run(['kill-pane', '-t', pane]);
  speech.phrase('eh pues revisa los tests');
  speech.fail('El proceso de voz se ha cerrado (SIGKILL)');
  await live.stop();
  assert.equal(sent.length, 1);
  assert.match((sent[0] as { error: string }).error, /^No se pudo escribir en Prueba: /);
});

test('a dictation stops taking audio at five minutes', () => {
  const speech = handVoice();
  const { live } = dictate('%0', { openSpeech: speech.open });
  for (let i = 0; i < 7; i++) live.audio(new Int16Array(60 * 16_000));
  assert.equal(speech.seen.samples, 5 * 60 * 16_000);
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

function socketFor(pane: string, o: { settings?: Partial<typeof SETTINGS>; openSpeech?: LiveDictationDeps['openSpeech'] } = {}): FakeSocket {
  const ws = new FakeSocket();
  const deps: Omit<LiveDictationDeps, 'send'> = {
    host,
    pane,
    openSpeech: o.openSpeech ?? voice(),
    dictation: new Dictation({ llmUrl, threads: 1 }, dir),
    settings: { ...SETTINGS, ...o.settings },
  };
  openDictation(ws as unknown as WebSocket, deps);
  return ws;
}

test('a dictation socket closed before stop drops the phrase being transcribed, and neither cleans nor sends', { skip }, async () => {
  SAID[2].ms = 300;
  llmCalls.length = 0;
  asked.length = 0;
  try {
    const { pane, got } = await claudePane('socket-cortado', '🤖');
    const ws = socketFor(pane);
    ws.audio(phraseAudio(1));
    ws.audio(pause());
    for (let i = 0; i < 60 && !ws.sent.length; i++) await new Promise((r) => setTimeout(r, 50));
    ws.audio(phraseAudio(2));
    ws.audio(pause());
    ws.audio(phraseAudio(4));
    ws.audio(pause());
    await new Promise((r) => setTimeout(r, 100));
    ws.emit('close');
    await new Promise((r) => setTimeout(r, 500));
    assert.deepEqual(ws.sent, [{ t: 'phrase', text: 'eh pues revisa los tests' }]);
    assert.deepEqual(asked, [1, 2], 'what was queued behind is not transcribed');
    assert.equal(llmCalls.length, 0);
    await finishLine(pane);
    assert.equal(await got(), 'eh pues revisa los tests X\n');
  } finally {
    delete SAID[2].ms;
  }
});

test('an audio frame at an odd byte offset reaches the pause detector as its samples', () => {
  const seen: number[] = [];
  const segmenter: Segmenter = { accept: (s) => seen.push(...s), flush: () => {}, next: () => null };
  const ws = socketFor('%0', { openSpeech: voice(() => segmenter) });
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

test('the cancel message discards what the voice process had queued', { skip }, async () => {
  asked.length = 0;
  SAID[2].ms = 200;
  try {
    const ws = socketFor('%0');
    for (const n of [2, 4]) {
      ws.audio(phraseAudio(n));
      ws.audio(pause());
    }
    await new Promise((r) => setTimeout(r, 50));
    // Only the message: the socket's own `close` comes after.
    ws.text({ t: 'cancel' });
    await new Promise((r) => setTimeout(r, 400));
    assert.deepEqual(asked, [2]);
    assert.deepEqual(ws.sent, []);
  } finally {
    delete SAID[2].ms;
  }
});

test('a dictation the voice process cannot open ends with one error, and what the panel sends after does nothing', async () => {
  const ws = socketFor('%0', {
    openSpeech: () => {
      throw new Error('El dictado no está listo');
    },
  });
  const unhandled = await unhandledDuring(async () => {
    ws.audio(phraseAudio(1));
    ws.text({ t: 'stop' });
    await ws.closed();
  });
  assert.deepEqual(unhandled, []);
  assert.deepEqual(ws.sent, [{ t: 'error', error: 'El dictado se ha interrumpido: El dictado no está listo' }]);
});

// ---------------------------------------------------------------- into a text: a prompt field

/** A dictation with no pane, as the forms that launch an agent make it. */
function dictateText(o: { settings?: Partial<typeof SETTINGS>; llmUrl?: string | null; openSpeech?: LiveDictationDeps['openSpeech'] } = {}) {
  const sent: DictateServerMessage[] = [];
  const live = new LiveDictation({
    openSpeech: o.openSpeech ?? voice(),
    dictation: new Dictation({ llmUrl: o.llmUrl === undefined ? llmUrl : o.llmUrl, threads: 1 }, dir),
    settings: { ...SETTINGS, ...o.settings },
    send: (m) => sent.push(m),
  });
  return { live, sent };
}

/** Says the phrases of these numbers, each ended by its pause. */
function say(live: LiveDictation, ...numbers: number[]): void {
  for (const n of numbers) {
    live.audio(phraseAudio(n));
    live.audio(pause());
  }
}

/** The words the cleanup model was given as those around the dictation. */
const around = (call: string) => /<PANTALLA>\n(.*)\n<\/PANTALLA>/.exec(call)?.[1].split(' ') ?? [];

test('a dictation into a text sends its phrases in the order said, and ends with the transcript cleaned with the text of stop as context', async () => {
  answer = 'Revisa el lint.';
  llmCalls.length = 0;
  SAID[1].ms = 200;
  try {
    const { live, sent } = dictateText();
    say(live, 1, 2);
    await live.stop('Arregla el fichero docker-compose.yml de Kubernetes.');
    assert.deepEqual(sent, [
      { t: 'phrase', text: 'eh pues revisa los tests' },
      { t: 'phrase', text: 'no espera el lint' },
      { t: 'done', text: 'Revisa el lint.' },
    ]);
    assert.equal(llmCalls.length, 1);
    assert.match(llmCalls[0], /<DICTADO>\neh pues revisa los tests no espera el lint\n<\/DICTADO>/);
    assert.deepEqual(around(llmCalls[0]), ['Arregla', 'fichero', 'docker-compose.yml', 'Kubernetes']);
  } finally {
    delete SAID[1].ms;
  }
});

test('the cleanup of a dictation into a text reads only the last 4,000 characters of the context', async () => {
  answer = 'Revisa los tests.';
  llmCalls.length = 0;
  const { live } = dictateText();
  say(live, 1);
  // Words under three letters are no terms: they only fill.
  await live.stop(`principio ${'a '.repeat(2000)}final`);
  assert.deepEqual(around(llmCalls[0]), ['final']);
});

test('a dictation into a text of fewer than four words, or with «Sin limpieza», ends with its phrases as heard', async () => {
  llmCalls.length = 0;
  const short = dictateText();
  say(short.live, 4);
  await short.live.stop('');
  assert.deepEqual(short.sent.at(-1), { t: 'done', text: 'la tercera' });
  const off = dictateText({ settings: { dictationCleanup: 'none' } });
  say(off.live, 1, 2);
  await off.live.stop('');
  assert.deepEqual(off.sent.at(-1), { t: 'done', text: 'eh pues revisa los tests no espera el lint' });
  assert.equal(llmCalls.length, 0);
});

test('a dictation into a text with nothing said ends with no text', async () => {
  const { live, sent } = dictateText();
  live.audio(pause());
  await live.stop('algo');
  assert.deepEqual(sent, [{ t: 'done', text: '' }]);
});

test('a cleanup that fails, takes too long or has no model leaves the text as heard, with why', async () => {
  const last = async (o: Parameters<typeof dictateText>[0]) => {
    const { live, sent } = dictateText(o);
    say(live, 1);
    await live.stop('');
    return sent.at(-1);
  };
  answer = 'Claro, aquí tienes una explicación muy larga de cómo revisar los tests de tu proyecto paso a paso, con ejemplos y todo.';
  assert.deepEqual(await last({}), { t: 'done', text: 'eh pues revisa los tests', fallback: 'error' });
  answer = 'Revisa los tests.';
  delayMs = 2000;
  try {
    assert.deepEqual(await last({ settings: { dictationTimeout: 0.3 } }), { t: 'done', text: 'eh pues revisa los tests', fallback: 'timeout' });
  } finally {
    delayMs = 0;
  }
  assert.deepEqual(await last({ llmUrl: null }), { t: 'done', text: 'eh pues revisa los tests', fallback: 'unavailable' });
});

test('a dictation into a text discarded during the cleanup ends with no done', async () => {
  answer = 'Revisa los tests.';
  delayMs = 500;
  try {
    const { live, sent } = dictateText();
    say(live, 1);
    const stopped = live.stop('');
    await new Promise((r) => setTimeout(r, 200));
    live.cancel();
    await stopped;
    assert.deepEqual(sent, [{ t: 'phrase', text: 'eh pues revisa los tests' }]);
  } finally {
    delayMs = 0;
  }
});

test('with «Enviar al terminar» on, a dictation into a text types nothing into any pane', { skip }, async () => {
  answer = 'Revisa los tests.';
  const { pane, got } = await claudePane('al-lado', '🤖');
  const { live, sent } = dictateText({ settings: { dictationSend: true } });
  say(live, 1);
  await live.stop('');
  assert.deepEqual(sent.at(-1), { t: 'done', text: 'Revisa los tests.' });
  await finishLine(pane);
  assert.equal(await got(), 'X\n');
});

test('the stop message of a dictation into a text brings the context, and one that is not a string is ignored', async () => {
  answer = 'Revisa los tests.';
  for (const [context, words] of [['Mira el Makefile.', ['Mira', 'Makefile']], [{ a: 'Makefile' }, []]] as const) {
    llmCalls.length = 0;
    const ws = new FakeSocket();
    openDictation(ws as unknown as WebSocket, { openSpeech: voice(), dictation: new Dictation({ llmUrl, threads: 1 }, dir), settings: SETTINGS });
    ws.audio(phraseAudio(1));
    ws.text({ t: 'stop', context });
    await ws.closed();
    assert.deepEqual(ws.log, ['phrase', 'done', 'close']);
    assert.deepEqual(around(llmCalls[0]), words);
  }
});

test('a dictation refused while it records says why once, closes its socket and takes nothing more', async () => {
  const speech = handVoice();
  const ws = new FakeSocket();
  const opened = openDictation(ws as unknown as WebSocket, { openSpeech: speech.open, dictation: new Dictation({ llmUrl, threads: 1 }, dir), settings: SETTINGS });
  opened.refuse('Ya no vale');
  ws.audio(phraseAudio(1));
  ws.text({ t: 'stop' });
  await new Promise((r) => setTimeout(r, 50));
  assert.deepEqual(ws.sent, [{ t: 'error', error: 'Ya no vale' }]);
  assert.equal(speech.seen.samples, 0);
  assert.equal(speech.seen.stopped, false);
});
