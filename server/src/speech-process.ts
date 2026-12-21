// The voice process seen from the hub: it forks speech-worker.ts, speaks its protocol and starts it
// again when it dies. The model lives in a process of its own because every command the hub starts
// forks it, and a fork copies the page tables of all the memory it holds. Nothing here loads the
// voice library.

import { fork, type ChildProcess } from 'node:child_process';
import { extname } from 'node:path';

/** What the voice process loads: the files of the recognizer and of the pause detector. */
export interface SpeechLoad {
  encoder: string;
  decoder: string;
  joiner: string;
  tokens: string;
  vad: string;
  threads: number;
}

/** From the hub to the voice process; `id` names a dictation. */
export type ToSpeech =
  | ({ t: 'load' } & SpeechLoad)
  | { t: 'open'; id: number }
  /** 16 kHz 16-bit mono samples. */
  | { t: 'audio'; id: number; pcm: Int16Array }
  /** Ends the phrase in progress and finishes. */
  | { t: 'stop'; id: number }
  /** Discards the dictation. */
  | { t: 'close'; id: number };

/** From the voice process to the hub. After `ended` or `error`, nothing more is sent for a dictation. */
export type FromSpeech =
  | { t: 'ready' }
  /** The model cannot be loaded. */
  | { t: 'failed'; error: string }
  | { t: 'phrase'; id: number; text: string }
  /** Every phrase of a stopped dictation was sent. */
  | { t: 'ended'; id: number }
  | { t: 'error'; id: number; error: string };

export type SpeechState = 'loading' | 'ready' | 'error';

export interface SpeechHandlers {
  /** A phrase's text, in the order said. */
  phrase: (text: string) => void;
  /** The dictation ended on an error: nothing more comes. */
  error: (err: Error) => void;
}

/** One dictation in the voice process. */
export interface SpeechSession {
  audio(pcm: Int16Array): void;
  /** Resolves once the last phrase has been handed over, or the dictation failed or was closed. */
  stop(): Promise<void>;
  /** Discards the dictation: nothing more is handed over. */
  close(): void;
}

export interface SpeechProcessOptions {
  /** The script of the voice process, and the Node that runs it: others only in tests. */
  worker?: URL;
  execPath?: string;
  /** The wait before starting it again, doubled with each consecutive failure up to the longest one. */
  firstWaitMs?: number;
  maxWaitMs?: number;
  /** How long it has to stay ready for the wait to go back to the first one. */
  stableMs?: number;
}

/** The sibling of this module with its own extension: .ts under tsx, .js in the bundle. */
const WORKER = new URL(`./speech-worker${extname(import.meta.url)}`, import.meta.url);

const NOT_READY = 'El dictado no está listo';

/** A message of the voice process, or null: under `tsx watch`, tsx's loader sends its own through the same channel. */
function reply(raw: unknown): FromSpeech | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const { t, id, text, error } = raw as Partial<Record<'t' | 'id' | 'text' | 'error', unknown>>;
  if (t === 'ready') return { t };
  if (t === 'failed') return typeof error === 'string' ? { t, error } : null;
  if (typeof id !== 'number') return null;
  if (t === 'ended') return { t, id };
  if (t === 'phrase') return typeof text === 'string' ? { t, id, text } : null;
  if (t === 'error') return typeof error === 'string' ? { t, id, error } : null;
  return null;
}

interface Dictating extends SpeechHandlers {
  /** Resolves the dictation's `stop()`. */
  done: () => void;
}

export class SpeechProcess {
  private child: ChildProcess | null = null;
  private retry: NodeJS.Timeout | null = null;
  /** When the current process got ready, or null while it is not. */
  private readyAt: number | null = null;
  private wait: number;
  private lastId = 0;
  private readonly sessions = new Map<number, Dictating>();
  private readonly worker: URL;
  private readonly firstWaitMs: number;
  private readonly maxWaitMs: number;
  private readonly stableMs: number;
  private readonly execPath: string | undefined;

  constructor(
    private readonly load: SpeechLoad,
    /** `error` comes with why, and with when it starts again if it will. */
    private readonly onState: (state: SpeechState, error?: string) => void,
    options: SpeechProcessOptions = {},
  ) {
    this.worker = options.worker ?? WORKER;
    this.execPath = options.execPath;
    this.firstWaitMs = options.firstWaitMs ?? 1000;
    this.maxWaitMs = options.maxWaitMs ?? 60_000;
    this.stableMs = options.stableMs ?? 60_000;
    this.wait = this.firstWaitMs;
  }

  /** Whether it runs, or is about to be started again. */
  get active(): boolean {
    return !!this.child || !!this.retry;
  }

  /** Starts the voice process, unless it runs or is about to be started again. */
  start(): void {
    if (this.active) return;
    this.wait = this.firstWaitMs;
    this.spawn();
  }

  /** A dictation. Throws while the model is not ready. */
  open(handlers: SpeechHandlers): SpeechSession {
    if (this.readyAt === null) throw new Error(NOT_READY);
    const id = ++this.lastId;
    let done = () => {};
    const finished = new Promise<void>((resolve) => (done = resolve));
    this.sessions.set(id, { ...handlers, done });
    this.send({ t: 'open', id });
    return {
      audio: (pcm) => {
        if (this.sessions.has(id)) this.send({ t: 'audio', id, pcm });
      },
      stop: () => {
        if (this.sessions.has(id)) this.send({ t: 'stop', id });
        return finished;
      },
      close: () => {
        if (!this.sessions.delete(id)) return;
        this.send({ t: 'close', id });
        done();
      },
    };
  }

  /** Kills the voice process and starts no other: no state is reported after this. */
  stop(): void {
    if (this.retry) clearTimeout(this.retry);
    this.retry = null;
    this.kill();
    this.failSessions(NOT_READY);
  }

  private spawn(): void {
    this.retry = null;
    let child: ChildProcess;
    try {
      child = fork(this.worker, [], { serialization: 'advanced', execPath: this.execPath });
    } catch (err) {
      this.lost(`no se ha podido arrancar (${(err as Error).message})`);
      return;
    }
    this.child = child;
    child.on('message', (raw) => {
      if (child === this.child) this.receive(raw);
    });
    child.on('exit', (code, signal) => {
      if (child === this.child) this.lost(`se ha cerrado (${signal ?? `código ${code}`})`);
    });
    // Always listened to: an `error` nobody handles ends the hub. With no pid it never started, and no `exit` comes.
    child.on('error', (err) => {
      if (child === this.child && child.pid === undefined) this.lost(`no se ha podido arrancar (${err.message})`);
    });
    this.send({ t: 'load', ...this.load });
    this.onState('loading');
  }

  /** A write to a process that died fails: its `exit` says so, and the callback keeps the failure from being thrown. */
  private send(msg: ToSpeech): void {
    if (this.child?.connected) this.child.send(msg, () => {});
  }

  private receive(raw: unknown): void {
    const msg = reply(raw);
    if (!msg) return;
    switch (msg.t) {
      case 'ready':
        this.readyAt = performance.now();
        this.onState('ready');
        break;
      case 'failed':
        this.kill();
        this.onState('error', msg.error);
        break;
      case 'phrase':
        this.sessions.get(msg.id)?.phrase(msg.text);
        break;
      case 'ended':
        this.take(msg.id)?.done();
        break;
      case 'error': {
        const session = this.take(msg.id);
        session?.error(new Error(msg.error));
        session?.done();
        break;
      }
    }
  }

  /** The process ended without being asked: every dictation fails, and another one starts after a wait. */
  private lost(how: string): void {
    const stable = this.readyAt !== null && performance.now() - this.readyAt >= this.stableMs;
    this.child = null;
    this.readyAt = null;
    const wait = stable ? this.firstWaitMs : this.wait;
    this.wait = Math.min(wait * 2, this.maxWaitMs);
    this.retry = setTimeout(() => this.spawn(), wait);
    this.retry.unref();
    this.failSessions(`El proceso de voz ${how}`);
    this.onState('error', `su proceso ${how}; se vuelve a cargar en ${String(wait / 1000).replace('.', ',')} s`);
  }

  private kill(): void {
    const child = this.child;
    this.child = null;
    this.readyAt = null;
    // It holds nothing to save, and a process waiting for a native thread takes over a second to exit.
    child?.kill('SIGKILL');
  }

  private take(id: number): Dictating | undefined {
    const session = this.sessions.get(id);
    this.sessions.delete(id);
    return session;
  }

  private failSessions(reason: string): void {
    const open = [...this.sessions.values()];
    this.sessions.clear();
    for (const session of open) {
      session.error(new Error(reason));
      session.done();
    }
  }
}
