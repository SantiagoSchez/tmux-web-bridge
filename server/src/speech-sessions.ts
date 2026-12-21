// The dictations of the voice process: each one with its pause detector and its queue of phrases.
// Audio goes in, texts come out in the order said. The engine is injected, so this runs without the
// native library (speech-worker.ts brings the real one).

import type { FromSpeech } from './speech-process.js';

/** What cuts the audio into phrases: fed samples, it hands out each phrase once its pause comes. */
export interface Segmenter {
  accept(samples: Float32Array): void;
  /** Ends the phrase in progress, at the end of the dictation. */
  flush(): void;
  /** The next whole phrase, or null. */
  next(): Float32Array | null;
}

export interface SpeechEngine {
  /** A pause detector of its own for one dictation. */
  createSegmenter(): Segmenter;
  /** Mono 16 kHz samples (-1 to 1) to text ("" when nothing was said). */
  transcribe(samples: Float32Array): Promise<string>;
}

/** The bits of the voice activity detector of sherpa-onnx-node used here. */
export interface Vad {
  acceptWaveform(samples: Float32Array): void;
  isEmpty(): boolean;
  front(enableExternalBuffer?: boolean): { samples: Float32Array };
  pop(): void;
  flush(): void;
}

/** A segmenter over a detector that reads whole windows: what does not fill one waits for the next block. */
export function windowedSegmenter(vad: Vad, windowSize: number): Segmenter {
  let rest = new Float32Array(0);
  return {
    accept(samples) {
      const all = new Float32Array(rest.length + samples.length);
      all.set(rest);
      all.set(samples, rest.length);
      let i = 0;
      for (; i + windowSize <= all.length; i += windowSize) vad.acceptWaveform(all.slice(i, i + windowSize));
      rest = all.slice(i);
    },
    flush() {
      // The last part of a window, filled with silence.
      if (rest.length) {
        const last = new Float32Array(windowSize);
        last.set(rest);
        vad.acceptWaveform(last);
      }
      rest = new Float32Array(0);
      vad.flush();
    },
    next() {
      if (vad.isEmpty()) return null;
      // A copy, not a view of the detector's own memory.
      const phrase = vad.front(false);
      vad.pop();
      return phrase.samples;
    },
  };
}

interface Session {
  segmenter: Segmenter;
  /** Every phrase is transcribed after the one before it. */
  chain: Promise<void>;
}

/**
 * A session is gone after its `ended`, an `error` or a `close`: nothing more is transcribed or sent for
 * it. The chain never stays rejected, since a rejection nobody awaits ends the process.
 */
export class SpeechSessions {
  private readonly sessions = new Map<number, Session>();

  constructor(
    private readonly engine: SpeechEngine,
    private readonly send: (msg: FromSpeech) => void,
  ) {}

  open(id: number): void {
    try {
      this.sessions.set(id, { segmenter: this.engine.createSegmenter(), chain: Promise.resolve() });
    } catch (err) {
      this.send({ t: 'error', id, error: (err as Error).message });
    }
  }

  /** 16 kHz 16-bit mono samples. */
  audio(id: number, pcm: Int16Array): void {
    this.feed(id, (segmenter) => {
      const samples = new Float32Array(pcm.length);
      for (let i = 0; i < pcm.length; i++) samples[i] = pcm[i] / 32768;
      segmenter.accept(samples);
    });
  }

  /** Ends the phrase in progress; `ended` follows the text of the last one. */
  stop(id: number): void {
    this.feed(id, (segmenter) => segmenter.flush());
    const session = this.sessions.get(id);
    if (!session) return;
    session.chain = session.chain.then(() => {
      if (this.sessions.get(id) !== session) return;
      this.sessions.delete(id);
      this.send({ t: 'ended', id });
    });
  }

  close(id: number): void {
    this.sessions.delete(id);
  }

  /** Feeds a session's segmenter and queues every phrase it has ready. */
  private feed(id: number, step: (segmenter: Segmenter) => void): void {
    const session = this.sessions.get(id);
    if (!session) return;
    try {
      step(session.segmenter);
      for (let phrase = session.segmenter.next(); phrase; phrase = session.segmenter.next()) this.queue(id, session, phrase);
    } catch (err) {
      this.fail(id, session, err);
    }
  }

  private queue(id: number, session: Session, samples: Float32Array): void {
    session.chain = session.chain.then(async () => {
      if (this.sessions.get(id) !== session) return;
      try {
        const text = (await this.engine.transcribe(samples)).trim();
        if (text && this.sessions.get(id) === session) this.send({ t: 'phrase', id, text });
      } catch (err) {
        this.fail(id, session, err);
      }
    });
  }

  private fail(id: number, session: Session, err: unknown): void {
    if (this.sessions.get(id) !== session) return;
    this.sessions.delete(id);
    this.send({ t: 'error', id, error: (err as Error).message });
  }
}
