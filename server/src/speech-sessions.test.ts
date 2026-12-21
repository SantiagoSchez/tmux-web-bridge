import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { FromSpeech } from './speech-process.js';
import { SpeechSessions, windowedSegmenter, type Segmenter } from './speech-sessions.js';

/**
 * The voice activity detector, faked (the real one is a native model): a block of samples that is
 * not silent is a phrase in progress, a silent one is the pause that ends it, and flush ends the one
 * in progress.
 */
class FakeVad implements Segmenter {
  private pending: Float32Array | null = null;
  private ready: Float32Array[] = [];
  accept(samples: Float32Array): void {
    if (samples.every((v) => v === 0)) this.flush();
    else this.pending = samples;
  }
  flush(): void {
    if (this.pending) this.ready.push(this.pending);
    this.pending = null;
  }
  next(): Float32Array | null {
    return this.ready.shift() ?? null;
  }
}

/** What each fake phrase says (its samples carry its number), and how long the fake recognizer takes on it. */
const SAID: Record<number, { text: string; ms?: number; fails?: boolean }> = {
  1: { text: 'eh pues revisa los tests', ms: 30 },
  2: { text: 'no espera el lint' },
  3: { text: '  ' },
  4: { text: ' la tercera ' },
  5: { text: '', fails: true },
};
const phrase = (n: number) => Int16Array.from({ length: 160 }, () => n * 100);
const pause = () => new Int16Array(160);

/** The sessions over the fake engine, with what they sent and which phrases they asked to transcribe. */
function sessions(createSegmenter: () => Segmenter = () => new FakeVad()) {
  const sent: FromSpeech[] = [];
  const asked: number[] = [];
  const speech = new SpeechSessions(
    {
      createSegmenter,
      async transcribe(samples) {
        const n = Math.round((samples[0] * 32768) / 100);
        asked.push(n);
        const said = SAID[n];
        await sleep(said.ms ?? 0);
        if (said.fails) throw new Error('no se pudo transcribir');
        return said.text;
      },
    },
    (msg) => sent.push(msg),
  );
  /** Feeds phrase `n` followed by its pause. */
  const say = (id: number, n: number) => {
    speech.audio(id, phrase(n));
    speech.audio(id, pause());
  };
  return { speech, sent, asked, say };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Longer than any fake transcription of a test: what was going to be sent has been. */
const settled = () => sleep(100);

test('phrases come out in the order said, even when an earlier one transcribes slower', async () => {
  const { speech, sent, say } = sessions();
  speech.open(1);
  say(1, 1);
  say(1, 2);
  await settled();
  assert.deepEqual(sent, [
    { t: 'phrase', id: 1, text: 'eh pues revisa los tests' },
    { t: 'phrase', id: 1, text: 'no espera el lint' },
  ]);
});

test('a phrase heard as nothing sends nothing', async () => {
  const { speech, sent, say } = sessions();
  speech.open(1);
  say(1, 3);
  say(1, 4);
  await settled();
  assert.deepEqual(sent, [{ t: 'phrase', id: 1, text: 'la tercera' }]);
});

test('stop ends the phrase in progress and sends ended after its text', async () => {
  const { speech, sent } = sessions();
  speech.open(1);
  speech.audio(1, phrase(1));
  speech.stop(1);
  await settled();
  assert.deepEqual(sent, [
    { t: 'phrase', id: 1, text: 'eh pues revisa los tests' },
    { t: 'ended', id: 1 },
  ]);
});

test('close drops the phrase being transcribed and those queued after it', async () => {
  const { speech, sent, asked, say } = sessions();
  speech.open(1);
  say(1, 1);
  say(1, 2);
  await sleep(5);
  speech.close(1);
  speech.stop(1);
  await settled();
  assert.deepEqual(sent, []);
  assert.deepEqual(asked, [1]);
});

test('a transcription that fails sends one error and nothing more', async () => {
  const { speech, sent, asked, say } = sessions();
  speech.open(1);
  say(1, 5);
  say(1, 2);
  await settled();
  say(1, 4);
  speech.stop(1);
  await settled();
  assert.deepEqual(sent, [{ t: 'error', id: 1, error: 'no se pudo transcribir' }]);
  assert.deepEqual(asked, [5]);
});

test('two sessions do not mix their phrases', async () => {
  const { speech, sent, say } = sessions();
  speech.open(1);
  speech.open(2);
  speech.audio(1, phrase(1));
  say(2, 4);
  speech.stop(1);
  speech.stop(2);
  await settled();
  const of = (id: number) => sent.filter((m) => 'id' in m && m.id === id);
  assert.deepEqual(of(1), [
    { t: 'phrase', id: 1, text: 'eh pues revisa los tests' },
    { t: 'ended', id: 1 },
  ]);
  assert.deepEqual(of(2), [
    { t: 'phrase', id: 2, text: 'la tercera' },
    { t: 'ended', id: 2 },
  ]);
});

test('16-bit samples reach the pause detector as -1 to 1', () => {
  const seen: number[] = [];
  const { speech } = sessions(() => ({ accept: (s) => seen.push(...s), flush: () => {}, next: () => null }));
  speech.open(1);
  speech.audio(1, Int16Array.of(16384, -32768, 100));
  assert.deepEqual(seen, [0.5, -1, 100 / 32768]);
});

test('a pause detector that cannot be created gives its session an error', async () => {
  const { speech, sent } = sessions(() => {
    throw new Error('no se pudo crear el detector');
  });
  speech.open(7);
  speech.audio(7, phrase(1));
  speech.stop(7);
  await settled();
  assert.deepEqual(sent, [{ t: 'error', id: 7, error: 'no se pudo crear el detector' }]);
});

test('the pause detector reads whole windows, and the last one is filled with silence on flush', () => {
  const read: number[][] = [];
  let flushes = 0;
  const segmenter = windowedSegmenter(
    { acceptWaveform: (s) => read.push([...s]), isEmpty: () => true, front: () => ({ samples: new Float32Array(0) }), pop: () => {}, flush: () => flushes++ },
    4,
  );
  segmenter.accept(Float32Array.of(1, 2, 3));
  assert.deepEqual(read, []);
  segmenter.accept(Float32Array.of(4, 5, 6, 7, 8, 9));
  assert.deepEqual(read, [[1, 2, 3, 4], [5, 6, 7, 8]]);
  segmenter.flush();
  assert.deepEqual(read.slice(2), [[9, 0, 0, 0]]);
  assert.equal(flushes, 1);
});

test('the pause detector hands out each phrase once', () => {
  const queued = [Float32Array.of(1), Float32Array.of(2)];
  const segmenter = windowedSegmenter(
    { acceptWaveform: () => {}, isEmpty: () => !queued.length, front: () => ({ samples: queued[0] }), pop: () => queued.shift(), flush: () => {} },
    4,
  );
  assert.deepEqual([segmenter.next(), segmenter.next(), segmenter.next()], [Float32Array.of(1), Float32Array.of(2), null]);
});
