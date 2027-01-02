import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { inputBoxFree } from '../../shared/agents.js';
import { Downsampler, dictationKeyStep, dictationSubmits, notReady } from '../../shared/dictation.js';
import type { DictationInfo, PaneState } from '../../shared/types.js';
import { Dictation, modelLabel, screenWords } from './dictation.js';
import { alive, FAKE, kill, pids, sleep, until } from './fixtures/speech-test.js';
import type { SpeechProcessOptions } from './speech-process.js';

test('screenWords keeps names, files and commands, newest line first, once each', () => {
  const screen = ['$ pnpm test', '● Read(web/src/components/TerminalView.tsx)', '  ⎿  keepFocus usa keyboardShown() y pnpm', '╰──────╯'].join('\n');
  assert.deepEqual(screenWords(screen), ['keepFocus', 'usa', 'keyboardShown', 'pnpm', 'Read', 'web/src/components/TerminalView.tsx', 'test']);
});

test('screenWords skips short words and box drawing, and stops at the limit', () => {
  assert.deepEqual(screenWords('│ a de la │ ── ✻ ok'), []);
  assert.deepEqual(screenWords('uno dos tres cuatro', 2), ['uno', 'dos']);
  assert.deepEqual(screenWords('Docker docker DOCKER'), ['Docker']);
});

test('modelLabel names the model whether llama-server got it with -hf or -m', () => {
  assert.equal(modelLabel('unsloth/Qwen3.5-4B-GGUF:Q4_K_M'), 'Qwen3.5-4B Q4_K_M');
  assert.equal(modelLabel('/models/Qwen3.5-4B-Q4_K_M.gguf'), 'Qwen3.5-4B Q4_K_M');
  assert.equal(modelLabel('mi-modelo'), 'mi-modelo');
});

test('in hold mode the shortcut records while held: release sends, a release within 300 ms discards', () => {
  assert.equal(dictationKeyStep('hold', { type: 'down', state: 'idle' }), 'start');
  assert.equal(dictationKeyStep('hold', { type: 'up', heldMs: 300 }), 'stop');
  assert.equal(dictationKeyStep('hold', { type: 'up', heldMs: 2000 }), 'stop');
  assert.equal(dictationKeyStep('hold', { type: 'up', heldMs: 299 }), 'discard-short');
});

test('in tap mode a press starts and the next one sends; releasing does nothing, however long it was held', () => {
  assert.equal(dictationKeyStep('toggle', { type: 'down', state: 'idle' }), 'start');
  assert.equal(dictationKeyStep('toggle', { type: 'up', heldMs: 100 }), 'ignore');
  assert.equal(dictationKeyStep('toggle', { type: 'up', heldMs: 2000 }), 'ignore');
  assert.equal(dictationKeyStep('toggle', { type: 'down', state: 'recording' }), 'stop');
});

test('a press of the shortcut sends a recording already going, and does nothing while the hub transcribes', () => {
  for (const mode of ['hold', 'toggle'] as const) {
    assert.equal(dictationKeyStep(mode, { type: 'down', state: 'recording' }), 'stop', mode);
    assert.equal(dictationKeyStep(mode, { type: 'down', state: 'sending' }), 'ignore', mode);
  }
});

/** A pane as the hub sees it: its kit state, the agent its process is (`zsh` runs none), and whether it is in copy mode. */
const pane = (state: PaneState | null, command: 'claude' | 'agy' | 'zsh' = 'claude', inMode = false) => ({ state, agent: command === 'zsh' ? null : command, inMode });

test('with «Enviar al terminar» on, a dictation is sent with Enter to an agent waiting or finished', () => {
  for (const state of ['idle', 'done'] as const) assert.equal(dictationSubmits(true, pane(state), 'revisa los tests'), true, state);
});

test('a dictation is not sent while Claude Code works: a permission may be open before the kit marks it', () => {
  assert.equal(dictationSubmits(true, pane('busy'), 'revisa los tests'), false);
});

test('a dictation is not sent to a permission or a question of Claude Code, a terminal or a pane without the kit', () => {
  for (const state of ['question', 'attention', 'ssh', null] as const) assert.equal(dictationSubmits(true, pane(state), 'revisa los tests'), false, String(state));
  assert.equal(dictationSubmits(true, null, 'revisa los tests'), false);
});

test('a dictation is not sent to a shell the kit still marks as Claude Code waiting', () => {
  assert.equal(dictationSubmits(true, pane('idle', 'zsh'), 'borra la carpeta build'), false);
});

test('a dictation is not sent to a pane in copy mode, which would take the Enter as its own key', () => {
  assert.equal(dictationSubmits(true, pane('idle', 'claude', true), 'revisa los tests'), false);
});

test('a dictation is not sent with the setting off, or when nothing was understood', () => {
  assert.equal(dictationSubmits(false, pane('idle'), 'revisa los tests'), false);
  assert.equal(dictationSubmits(true, pane('idle'), ''), false);
  assert.equal(dictationSubmits(true, pane('idle'), '  '), false);
});

test('the microphone at 48 kHz or 44.1 kHz reaches the hub as 16 kHz samples, a steady signal kept', () => {
  for (const [rate, n] of [[48_000, 4800], [44_100, 4410]] as const) {
    const out = new Downsampler(rate).push(new Float32Array(n).fill(0.5));
    assert.equal(out.length, 1600, String(rate));
    assert.ok(out.every((v) => v === Math.round(0.5 * 0x7fff)), String(rate));
  }
});

test('a block cut anywhere downsamples as the whole of it: what a block leaves over goes into the next', () => {
  const signal = Float32Array.from({ length: 44_100 / 10 }, (_, i) => Math.sin(i / 7));
  const whole = new Downsampler(44_100).push(signal);
  const split = new Downsampler(44_100);
  const parts = [...split.push(signal.subarray(0, 1001)), ...split.push(signal.subarray(1001, 2999)), ...split.push(signal.subarray(2999))];
  assert.deepEqual(parts, [...whole]);
});

test('a sample beyond full scale is clamped to 16 bits instead of wrapping around', () => {
  const out = new Downsampler(16_000).push(Float32Array.from([2, -2, 1, -1]));
  assert.deepEqual([...out], [0x7fff, -0x7fff, 0x7fff, -0x7fff]);
});

test('the cleaned text replaces the typed one on Claude Code working, waiting or finished', () => {
  for (const state of ['busy', 'idle', 'done'] as const) assert.equal(inputBoxFree(pane(state)), true, state);
});

test('the cleaned text replaces nothing in a question, a permission, copy mode, a shell, or a pane not known now', () => {
  for (const state of ['question', 'attention', 'ssh', null] as const) assert.equal(inputBoxFree(pane(state)), false, String(state));
  assert.equal(inputBoxFree(pane('idle', 'claude', true)), false);
  assert.equal(inputBoxFree(pane('idle', 'zsh')), false);
  assert.equal(inputBoxFree(null), false);
});

test('an agy pane takes dictation as a Claude Code one: sent when waiting or finished, its text replaced when working too', () => {
  for (const state of ['idle', 'done'] as const) assert.equal(dictationSubmits(true, pane(state, 'agy'), 'revisa los tests'), true, state);
  assert.equal(dictationSubmits(true, pane('busy', 'agy'), 'revisa los tests'), false);
  assert.equal(dictationSubmits(true, pane('attention', 'agy'), 'revisa los tests'), false);
  for (const state of ['busy', 'idle', 'done'] as const) assert.equal(inputBoxFree(pane(state, 'agy')), true, state);
  assert.equal(inputBoxFree(pane('question', 'agy')), false);
});

const PARAKEET = 'parakeet-tdt-0.6b-v3-int8';
const MODEL_FILES = [
  ...['encoder.int8.onnx', 'decoder.int8.onnx', 'joiner.int8.onnx', 'tokens.txt'].map((f) => `${PARAKEET}/${f}`),
  'silero-vad/silero_vad.onnx',
];

/**
 * A hub's dictation over the fake voice process, with its models on disk unless `downloaded` is false:
 * what the panels were told, and what was logged.
 */
function hubDictation(t: TestContext, o: SpeechProcessOptions & { mode?: string; downloaded?: boolean } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'twb-dictation-'));
  // The fake voice process keeps its log and reads its mode beside the tokens file.
  const beside = join(dir, 'models', PARAKEET);
  // Also without models, so a voice process started by mistake leaves its trace.
  mkdirSync(beside, { recursive: true });
  if (o.downloaded !== false) {
    for (const file of MODEL_FILES) {
      mkdirSync(dirname(join(dir, 'models', file)), { recursive: true });
      writeFileSync(join(dir, 'models', file), '');
    }
  }
  const mode = (m: string) => writeFileSync(join(beside, 'speech-fake.mode'), m);
  if (o.mode) mode(o.mode);
  const logged: string[] = [];
  for (const level of ['log', 'warn'] as const) t.mock.method(console, level, (line: string) => logged.push(line));
  const dictation = new Dictation({ llmUrl: null, threads: 1 }, dir, { worker: FAKE, ...o });
  const told: DictationInfo[] = [];
  dictation.on('change', (info: DictationInfo) => told.push(info));
  t.after(() => {
    dictation.close();
    for (const pid of pids(beside)) kill(pid);
    rmSync(dir, { recursive: true, force: true });
  });
  return {
    dir,
    dictation,
    told,
    logged,
    mode,
    states: () => told.map((i) => i.state).filter((state, n, all) => state !== all[n - 1]),
    loaded: () => pids(beside),
    reach: (state: DictationInfo['state']) => until(() => dictation.info.state === state, state),
  };
}

/** The model host, faked at `fetch`: each file is answered with `status`, and its body in `bodies` if it has one, once `release` is called. */
function modelHost(t: TestContext, status = 200) {
  let release = () => {};
  const released = new Promise<void>((resolve) => (release = resolve));
  const asked: string[] = [];
  const bodies: Record<string, ReadableStream<Uint8Array>> = {};
  const host = { asked, release, status, bodies };
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    const file = url.split('/').at(-1)!;
    asked.push(file);
    await released;
    return new Response(bodies[file] ?? 'x', { status: host.status });
  });
  return host;
}

test('with its models on disk, dictation turned on goes from loading to ready, takes dictations and logs how long it took', async (t) => {
  const h = hubDictation(t);
  h.dictation.setEnabled(true);
  assert.equal(h.dictation.info.state, 'loading');
  assert.throws(() => h.dictation.openSpeech({ phrase: () => {}, error: () => {} }), { message: 'El dictado no está listo' });
  await h.reach('ready');
  assert.deepEqual(h.states(), ['loading', 'ready']);
  assert.equal(h.logged.length, 1);
  assert.match(h.logged[0], /^\[dictado\] parakeet-tdt-0\.6b-v3-int8 cargado en \d+ ms$/);
  const heard: string[] = [];
  const speech = h.dictation.openSpeech({ phrase: (text) => heard.push(text), error: () => {} });
  speech.audio(Int16Array.of(7));
  await speech.stop();
  assert.deepEqual(heard, ['oído 7', 'lo último']);
});

test('a settings change while the voice process runs starts nothing and downloads nothing', async (t) => {
  const host = modelHost(t);
  const h = hubDictation(t);
  h.dictation.setEnabled(true);
  await h.reach('ready');
  rmSync(join(h.dir, 'models', 'silero-vad'), { recursive: true });
  h.dictation.setEnabled(true);
  await sleep(100);
  assert.equal(h.dictation.info.state, 'ready');
  assert.equal(h.loaded().length, 1);
  assert.deepEqual(host.asked, []);
});

test('turned off while the model loads, the voice process ends and dictation stays off', async (t) => {
  const h = hubDictation(t, { mode: 'silent', firstWaitMs: 20 });
  h.dictation.setEnabled(true);
  await until(() => h.loaded().length === 1, 'the load');
  h.dictation.setEnabled(false);
  await until(() => !alive(h.loaded()[0]), 'the voice process to end');
  await sleep(100);
  assert.deepEqual(h.states(), ['loading', 'off']);
  assert.equal(h.loaded().length, 1);
});

test('turned off while it waits to start the voice process again, it starts none and stays off', async (t) => {
  const h = hubDictation(t, { mode: 'die', firstWaitMs: 100 });
  h.dictation.setEnabled(true);
  await h.reach('error');
  assert.equal(h.dictation.info.error, 'su proceso se ha cerrado (SIGKILL); se vuelve a cargar en 0,1 s');
  h.dictation.setEnabled(false);
  await sleep(300);
  assert.equal(h.loaded().length, 1);
  assert.deepEqual(h.states(), ['loading', 'error', 'off']);
});

test('a voice process that is killed is said and logged with why, and dictation gets ready again on its own', async (t) => {
  const h = hubDictation(t, { firstWaitMs: 40 });
  h.dictation.setEnabled(true);
  await h.reach('ready');
  process.kill(h.loaded()[0], 'SIGKILL');
  await h.reach('error');
  await h.reach('ready');
  assert.deepEqual(h.states(), ['loading', 'ready', 'error', 'loading', 'ready']);
  assert.equal(h.told.find((i) => i.state === 'error')?.error, 'su proceso se ha cerrado (SIGKILL); se vuelve a cargar en 0,04 s');
  assert.equal(h.dictation.info.error, undefined);
  assert.ok(h.logged.includes('[dictado] el modelo de voz falló: su proceso se ha cerrado (SIGKILL); se vuelve a cargar en 0,04 s'));
  assert.equal(h.loaded().length, 2);
});

test('a model that cannot be loaded leaves dictation in error until a settings change tries again', async (t) => {
  const h = hubDictation(t, { mode: 'failed', firstWaitMs: 20 });
  h.dictation.setEnabled(true);
  await h.reach('error');
  await sleep(150);
  assert.equal(h.dictation.info.error, 'el modelo está dañado');
  assert.equal(h.loaded().length, 1);
  assert.deepEqual(h.logged, ['[dictado] el modelo de voz falló: el modelo está dañado']);
  h.mode('');
  h.dictation.setEnabled(true);
  await h.reach('ready');
  assert.equal(h.loaded().length, 2);
});

test('turned off and on again, the model is loaded in a new voice process', async (t) => {
  const h = hubDictation(t);
  h.dictation.setEnabled(true);
  await h.reach('ready');
  h.dictation.setEnabled(false);
  assert.equal(h.dictation.info.state, 'off');
  await until(() => !alive(h.loaded()[0]), 'the voice process to end');
  h.dictation.setEnabled(true);
  await h.reach('ready');
  assert.equal(h.loaded().length, 2);
});

test('a voice process lost as dictation is turned off does not leave it in error', async (t) => {
  const h = hubDictation(t, { firstWaitMs: 20 });
  h.dictation.setEnabled(true);
  await h.reach('ready');
  // Turned off while the hub is still telling the dictations of the loss.
  h.dictation.openSpeech({ phrase: () => {}, error: () => h.dictation.setEnabled(false) });
  process.kill(h.loaded()[0], 'SIGKILL');
  await h.reach('off');
  await sleep(100);
  assert.deepEqual(h.states(), ['loading', 'ready', 'off']);
  assert.equal(h.loaded().length, 1);
});

test('close ends the voice process and tells nobody', async (t) => {
  const h = hubDictation(t);
  h.dictation.setEnabled(true);
  await h.reach('ready');
  const told = h.told.length;
  h.dictation.close();
  await until(() => !alive(h.loaded()[0]), 'the voice process to end');
  await sleep(50);
  assert.equal(h.told.length, told);
});

test('close while it waits to start the voice process again starts none', async (t) => {
  const h = hubDictation(t, { mode: 'die', firstWaitMs: 100 });
  h.dictation.setEnabled(true);
  await h.reach('error');
  h.dictation.close();
  await sleep(300);
  assert.equal(h.loaded().length, 1);
});

test('the first time, the models are downloaded and then loaded', async (t) => {
  const host = modelHost(t);
  const h = hubDictation(t, { downloaded: false });
  h.dictation.setEnabled(true);
  assert.equal(h.dictation.info.state, 'downloading');
  host.release();
  await h.reach('ready');
  assert.deepEqual(h.states(), ['downloading', 'loading', 'ready']);
  assert.deepEqual(host.asked, MODEL_FILES.map((f) => f.split('/')[1]));
});

for (const [how, end] of [
  ['turned off', (d: Dictation) => d.setEnabled(false)],
  ['closed', (d: Dictation) => d.close()],
] as const) {
  test(`${how} while the models download, it starts no voice process`, async (t) => {
    const host = modelHost(t);
    const h = hubDictation(t, { downloaded: false });
    h.dictation.setEnabled(true);
    end(h.dictation);
    host.release();
    await sleep(300);
    assert.equal(h.loaded().length, 0);
    assert.equal(h.dictation.info.state, how === 'closed' ? 'downloading' : 'off');
    assert.equal(host.asked.length, 1);
  });
}

test('turned off and on again in the middle of the download, it shows at once how much has arrived and goes on with that download', async (t) => {
  const host = modelHost(t);
  let encoder!: ReadableStreamDefaultController<Uint8Array>;
  host.bodies['encoder.int8.onnx'] = new ReadableStream({ start: (c) => void (encoder = c) });
  // More than 2 % of the size of the models, so each block is worth a message.
  const arrive = () => encoder.enqueue(new Uint8Array(16_000_000));
  const h = hubDictation(t, { downloaded: false });
  const progress = () => h.dictation.info.progress ?? 0;
  h.dictation.setEnabled(true);
  host.release();
  arrive();
  await until(() => progress() > 0, 'some progress');
  const shown = progress();
  h.dictation.setEnabled(false);
  assert.equal(h.dictation.info.state, 'off');
  assert.equal(h.dictation.info.progress, undefined);
  h.dictation.setEnabled(true);
  assert.equal(h.dictation.info.state, 'downloading');
  assert.equal(h.dictation.info.progress, shown);
  arrive();
  await until(() => progress() > shown, 'more progress');
  encoder.close();
  await h.reach('ready');
  assert.deepEqual(h.states(), ['downloading', 'off', 'downloading', 'loading', 'ready']);
  assert.equal(h.loaded().length, 1);
  assert.deepEqual(host.asked, MODEL_FILES.map((f) => f.split('/')[1]));
});

test('a download that fails leaves dictation in error, and the next settings change tries again', async (t) => {
  const host = modelHost(t, 404);
  const h = hubDictation(t, { downloaded: false });
  h.dictation.setEnabled(true);
  host.release();
  await h.reach('error');
  assert.equal(h.dictation.info.error, 'descarga de encoder.int8.onnx: HTTP 404');
  assert.equal(h.loaded().length, 0);
  host.status = 200;
  h.dictation.setEnabled(true);
  await h.reach('ready');
});

test('why the hub cannot transcribe yet is said as the panel says it, with how much of the download there is', () => {
  const why = (info: Partial<DictationInfo>) => notReady({ state: 'ready', llm: 'unset', ...info });
  assert.equal(why({}), null);
  assert.equal(why({ state: 'downloading', progress: 0.4 }), 'Descargando el modelo de voz: 40 %');
  assert.equal(why({ state: 'downloading' }), 'Descargando el modelo de voz: 0 %');
  assert.equal(why({ state: 'loading' }), 'Cargando el modelo de voz…');
  assert.equal(why({ state: 'error', error: 'el modelo está dañado' }), 'El modelo de voz falló: el modelo está dañado');
  assert.equal(why({ state: 'off' }), 'El dictado está desactivado (Ajustes → Dictado)');
  // The panel, before the hub has said.
  assert.equal(notReady(null), 'El dictado está desactivado (Ajustes → Dictado)');
});
