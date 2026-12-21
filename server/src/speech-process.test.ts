import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { fileURLToPath } from 'node:url';
import { SpeechProcess, type SpeechProcessOptions, type SpeechSession, type SpeechState } from './speech-process.js';

const FAKE = new URL('./fixtures/speech-fake.ts', import.meta.url);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function until(done: () => boolean, what: string): Promise<void> {
  for (const end = Date.now() + 10_000; !done(); await sleep(10)) assert.ok(Date.now() < end, `still waiting for ${what}`);
}
function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}
function kill(pid: number): void {
  if (alive(pid)) process.kill(pid, 'SIGKILL');
}
/** The pid of every fake voice process that was loaded from `dir`. */
function pids(dir: string): number[] {
  const log = join(dir, 'speech-fake.log');
  return existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n').map(Number) : [];
}

interface Seen {
  state: SpeechState;
  error?: string;
  at: number;
}

/** A SpeechProcess over the fake voice process, with the states it reported. */
function voice(t: TestContext, o: SpeechProcessOptions & { mode?: string; model?: string } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'twb-speech-'));
  const mode = (m: string) => writeFileSync(join(dir, 'speech-fake.mode'), m);
  if (o.mode) mode(o.mode);
  const model = join(o.model ?? dir, 'model');
  const states: Seen[] = [];
  const speech = new SpeechProcess(
    { encoder: model, decoder: model, joiner: model, tokens: join(dir, 'tokens'), vad: model, threads: 1 },
    (state, error) => states.push({ state, ...(error ? { error } : {}), at: performance.now() }),
    { worker: FAKE, ...o },
  );
  // Nothing is left running, whatever failed: without its folder, a fake started later dies as it loads.
  t.after(() => {
    speech.stop();
    for (const pid of pids(dir)) kill(pid);
    rmSync(dir, { recursive: true, force: true });
  });
  const count = (state: SpeechState) => states.filter((s) => s.state === state).length;
  return {
    speech,
    states,
    mode,
    errors: () => states.flatMap((s) => (s.state === 'error' ? [s.error!] : [])),
    loaded: () => pids(dir),
    /** Waits for the n-th time `state` is reported. */
    reach: (state: SpeechState, n = 1) => until(() => count(state) >= n, `${state} number ${n}`),
  };
}

/** A dictation, with what it was told. */
function session(speech: SpeechProcess) {
  const heard: string[] = [];
  const errors: string[] = [];
  const s: SpeechSession = speech.open({ phrase: (text) => heard.push(text), error: (err) => errors.push(err.message) });
  /** Its `stop()`, failing the test instead of hanging it when it never resolves. */
  const stop = async () => {
    let resolved = false;
    void s.stop().then(() => (resolved = true));
    await until(() => resolved, 'stop() to resolve');
  };
  return { s, heard, errors, stop };
}

const block = (n: number) => Int16Array.of(n, 0, 0);

test('it is loading until the voice process answers ready, and no dictation opens before', async (t) => {
  const v = voice(t);
  v.speech.start();
  assert.deepEqual(v.states.map((s) => s.state), ['loading']);
  assert.throws(() => session(v.speech), { message: 'El dictado no está listo' });
  await v.reach('ready');
  assert.deepEqual(v.states.map((s) => s.state), ['loading', 'ready']);
  v.speech.start();
  assert.equal(v.states.length, 2, 'starting it again while it runs starts nothing');
});

test('each text reaches its own dictation, and stop resolves after the last one', async (t) => {
  const v = voice(t);
  v.speech.start();
  await v.reach('ready');
  const one = session(v.speech);
  const two = session(v.speech);
  one.s.audio(block(1));
  two.s.audio(block(2));
  await one.stop();
  assert.deepEqual(one.heard, ['oído 1', 'lo último']);
  assert.deepEqual(two.heard, ['oído 2']);
  assert.deepEqual([...one.errors, ...two.errors], []);
  await one.stop();
});

test('a closed dictation is told nothing more, and its stop resolves', async (t) => {
  const v = voice(t);
  v.speech.start();
  await v.reach('ready');
  const one = session(v.speech);
  one.s.audio(block(1));
  const stopping = one.stop();
  one.s.close();
  await stopping;
  await one.stop();
  await sleep(100);
  assert.deepEqual(one.heard, []);
});

test('an error of one dictation reaches it once, and its stop resolves', async (t) => {
  const v = voice(t);
  v.speech.start();
  await v.reach('ready');
  const one = session(v.speech);
  one.s.audio(block(-1));
  await one.stop();
  one.s.audio(block(3));
  await sleep(100);
  assert.deepEqual(one.errors, ['no se pudo transcribir']);
  assert.deepEqual(one.heard, []);
});

test('a killed voice process gives each dictation an error, says why and when it starts again, and is replaced', async (t) => {
  const v = voice(t, { firstWaitMs: 40 });
  v.speech.start();
  await v.reach('ready');
  const one = session(v.speech);
  const two = session(v.speech);
  const stopping = one.stop();
  const [first] = v.loaded();
  process.kill(first, 'SIGKILL');
  await v.reach('error');
  await stopping;
  await two.stop();
  assert.deepEqual(one.errors, ['El proceso de voz se ha cerrado (SIGKILL)']);
  assert.deepEqual(two.errors, ['El proceso de voz se ha cerrado (SIGKILL)']);
  assert.deepEqual(v.errors(), ['su proceso se ha cerrado (SIGKILL); se vuelve a cargar en 0,04 s']);
  assert.throws(() => session(v.speech), { message: 'El dictado no está listo' });
  await v.reach('ready', 2);
  assert.notEqual(v.loaded()[1], first);
  const again = session(v.speech);
  again.s.audio(block(5));
  await again.stop();
  assert.deepEqual(again.heard, ['oído 5', 'lo último']);
});

test('the wait doubles with each consecutive failure up to its limit, and goes back once a voice process stayed ready', async (t) => {
  const v = voice(t, { mode: 'die', firstWaitMs: 40, maxWaitMs: 160, stableMs: 1500 });
  v.speech.start();
  await v.reach('error', 4);
  v.mode('');
  const waits = () => v.errors().map((e) => e.split(' en ')[1]);
  assert.deepEqual(waits(), ['0,04 s', '0,08 s', '0,16 s', '0,16 s']);
  // It waits what it says: the next one is not started before.
  const gaps = v.states.flatMap((s, i) => (s.state === 'error' && v.states[i + 1] ? [v.states[i + 1].at - s.at] : []));
  for (const [i, wait] of [40, 80, 160].entries()) assert.ok(gaps[i] >= wait - 5, `waited ${gaps[i]} ms of ${wait}`);
  // Ready, but killed before it stayed long enough: it still counts as a consecutive failure.
  await v.reach('ready');
  process.kill(v.loaded().at(-1)!, 'SIGKILL');
  await v.reach('error', 5);
  assert.equal(waits()[4], '0,16 s');
  await v.reach('ready', 2);
  await sleep(1600);
  process.kill(v.loaded().at(-1)!, 'SIGKILL');
  await v.reach('error', 6);
  assert.equal(waits()[5], '0,04 s');
});

test('stopping it while it waits to start again starts nothing', async (t) => {
  const v = voice(t, { mode: 'die', firstWaitMs: 100 });
  v.speech.start();
  await v.reach('error');
  const reported = v.states.length;
  v.speech.start();
  assert.equal(v.states.length, reported, 'starting it while it waits does not cut the wait short');
  v.speech.stop();
  await sleep(300);
  assert.equal(v.loaded().length, 1);
  assert.equal(v.states.length, reported);
});

test('stopping it while the model loads kills the voice process and reports nothing more', async (t) => {
  const v = voice(t, { mode: 'silent', firstWaitMs: 20 });
  v.speech.start();
  await until(() => v.loaded().length === 1, 'the load');
  const [pid] = v.loaded();
  v.speech.stop();
  await until(() => !alive(pid), 'the voice process to end');
  await sleep(100);
  assert.deepEqual(v.states.map((s) => s.state), ['loading']);
  assert.equal(v.loaded().length, 1);
});

test('stopping it ends the dictations in progress with an error, so none is taken for finished', async (t) => {
  const v = voice(t);
  v.speech.start();
  await v.reach('ready');
  const one = session(v.speech);
  const stopping = one.stop();
  v.speech.stop();
  await stopping;
  assert.deepEqual(one.errors, ['El dictado no está listo']);
  assert.throws(() => session(v.speech), { message: 'El dictado no está listo' });
});

test('a model that cannot be loaded is not tried again until it is started again', async (t) => {
  const v = voice(t, { mode: 'failed', firstWaitMs: 20 });
  v.speech.start();
  await v.reach('error');
  const [pid] = v.loaded();
  await until(() => !alive(pid), 'the voice process to be killed');
  await sleep(150);
  assert.deepEqual(v.errors(), ['el modelo está dañado']);
  assert.equal(v.loaded().length, 1);
  v.mode('');
  v.speech.start();
  await v.reach('ready');
});

for (const [how, execPath] of [
  ['its spawn fails', '/nonexistent/node'],
  ['the spawn throws', '\0'],
] as const) {
  test(`a voice process that cannot start (${how}) counts as one failure, and is tried again`, async (t) => {
    const v = voice(t, { execPath, firstWaitMs: 40, maxWaitMs: 1000 });
    v.speech.start();
    await v.reach('error', 3);
    v.speech.stop();
    const errors = v.errors().slice(0, 3);
    for (const e of errors) assert.match(e, /^su proceso no se ha podido arrancar \(.+\); se vuelve a cargar en /);
    assert.deepEqual(errors.map((e) => e.split(' en ').at(-1)), ['0,04 s', '0,08 s', '0,16 s']);
  });
}

test('audio sent after the voice process died, before the hub knows, throws nothing and leaves no unhandled error', async (t) => {
  const v = voice(t, { firstWaitMs: 40 });
  const unhandled: unknown[] = [];
  const keep = (err: unknown) => unhandled.push(err);
  process.on('uncaughtException', keep);
  t.after(() => process.off('uncaughtException', keep));
  v.speech.start();
  await v.reach('ready');
  const one = session(v.speech);
  process.kill(v.loaded()[0], 'SIGKILL');
  // Blocks this process while the other one dies: its exit is not yet seen here.
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100);
  for (let i = 0; i < 20; i++) one.s.audio(new Int16Array(4096));
  const late = session(v.speech);
  late.s.audio(block(1));
  await v.reach('error');
  one.s.audio(block(1));
  await one.stop();
  await sleep(50);
  assert.deepEqual(unhandled, []);
  assert.equal(one.errors.length, 1);
  assert.equal(late.errors.length, 1);
});

/** The voice process itself, speech-worker.ts, which SpeechProcess starts when no other is named. */
test('the voice process answers that a model it cannot load failed', async (t) => {
  const v = voice(t, { worker: undefined, model: '/nonexistent' });
  v.speech.start();
  await v.reach('error');
  assert.deepEqual(v.errors(), ['Failed to create offline recognizer']);
});

test('a hub killed with SIGKILL leaves no voice process running', async (t) => {
  const parent = spawn(process.execPath, [...process.execArgv, fileURLToPath(new URL('./fixtures/speech-parent.ts', import.meta.url))], { stdio: ['ignore', 'pipe', 'ignore'] });
  t.after(() => void parent.kill('SIGKILL'));
  let out = '';
  parent.stdout.on('data', (c: Buffer) => (out += c.toString()));
  await until(() => out.includes('\n'), 'the voice process to answer');
  const { pid, answer } = JSON.parse(out) as { pid: number; answer: { t: string } };
  t.after(() => kill(pid));
  assert.equal(answer.t, 'failed');
  assert.ok(alive(pid));
  parent.kill('SIGKILL');
  await until(() => !alive(pid), 'the voice process to end');
});
