// Live dictation: the panel streams the microphone over /ws/dictate while the owner talks, the hub
// passes it to the voice process, which cuts it into phrases at each pause and transcribes each one,
// and types it into the pane as soon as it is heard. When the owner stops, the hub cleans the whole
// transcript once and, on a pane that takes it (Claude Code with its input box free), replaces what
// was typed with the cleaned text.

import type { WebSocket } from 'ws';
import { DICTATION_RATE } from '../../shared/dictation.js';
import type { DictateClientMessage, DictateFallback, DictateServerMessage, HubSettings } from '../../shared/types.js';
import type { Dictation } from './dictation.js';
import type { HostMonitor } from './host.js';
import { finishDictation, pasteIntoPane } from './paste.js';
import type { SpeechHandlers, SpeechSession } from './speech-process.js';

/** Too short to have anything to clean up ("Sí.", "La tercera."): left as heard, without the wait. */
const CLEANUP_MIN_WORDS = 4;
/** The most audio a dictation takes: the cleanup of a longer transcript would not fit its token limit. */
const MAX_SAMPLES = 5 * 60 * DICTATION_RATE;

export interface LiveDictationDeps {
  host: HostMonitor;
  pane: string;
  /** A dictation in the voice process. Throws while its model is not ready. */
  openSpeech: (handlers: SpeechHandlers) => SpeechSession;
  dictation: Pick<Dictation, 'clean' | 'hasCleanup'>;
  settings: Pick<HubSettings, 'dictationCleanup' | 'dictationTimeout' | 'dictationSend'>;
  send: (msg: DictateServerMessage) => void;
}

/**
 * One dictation into one pane. Its phrases come from the voice process in the order said and go
 * through one promise chain, so each is typed after the one before it. Discarding (cancel) stops
 * typing at once: what is typed stays, and neither the cleanup nor Enter follows. A phrase that
 * cannot be typed, or a failure of the voice process, ends the dictation the same way, with an error
 * to the panel: the chain never stays rejected, since a rejection nobody awaits ends the hub's process.
 */
export class LiveDictation {
  private chain: Promise<void> = Promise.resolve();
  private phrases: string[] = [];
  private samples = 0;
  private cancelled = false;
  private ended = false;
  private readonly started = Date.now();
  private speech: SpeechSession | null = null;

  constructor(private readonly d: LiveDictationDeps) {
    try {
      this.speech = d.openSpeech({ phrase: (text) => this.type(text), error: (err) => this.interrupt(err) });
    } catch (err) {
      this.interrupt(err as Error);
    }
  }

  /** 16 kHz 16-bit mono samples from the panel. */
  audio(pcm: Int16Array): void {
    if (this.cancelled || this.ended || this.samples >= MAX_SAMPLES) return;
    this.samples += pcm.length;
    this.speech?.audio(pcm);
  }

  /** Discards the dictation: nothing more is typed, and the voice process drops what it had queued. */
  cancel(): void {
    this.cancelled = true;
    this.speech?.close();
  }

  /** Ends the dictation: the last phrase, the cleanup, Enter, and `done` (or `error`) to the panel. */
  async stop(): Promise<void> {
    if (this.cancelled || this.ended) return;
    this.ended = true;
    await this.speech?.stop();
    await this.chain;
    if (this.cancelled) return;
    try {
      const done = await this.finish();
      if (done) this.d.send(done);
    } catch (err) {
      this.fail(`No se pudo escribir en ${this.d.host.name}: ${(err as Error).message}`);
    }
  }

  /** Ends the dictation on an error: nothing more is typed, and the panel is told why. */
  private fail(error: string): void {
    this.cancel();
    this.d.send({ t: 'error', error });
  }

  /** The voice process failed the dictation: the phrases it had already handed over are typed first. */
  private interrupt(err: Error): void {
    this.chain = this.chain.then(() => {
      if (!this.cancelled) this.fail(`El dictado se ha interrumpido: ${err.message}`);
    });
  }

  /** Queues a phrase to be typed. */
  private type(text: string): void {
    this.chain = this.chain.then(async () => {
      if (this.cancelled) return;
      try {
        await pasteIntoPane(this.d.host.exec, this.d.pane, `${text} `, { submit: false });
        this.phrases.push(text);
        this.d.send({ t: 'phrase', text });
      } catch (err) {
        if (!this.cancelled) this.fail(`No se pudo escribir en ${this.d.host.name}: ${(err as Error).message}`);
      }
    });
  }

  /** The end of the dictation, or null when it was discarded during the cleanup: then the box is left alone. */
  private async finish(): Promise<DictateServerMessage | null> {
    const transcript = this.phrases.join(' ');
    if (!transcript) return { t: 'done', text: '' };
    const typed = this.phrases.map((p) => `${p} `).join('');
    const s = this.d.settings;
    let clean: string | null = null;
    let fallback: DictateFallback | undefined;
    if (s.dictationCleanup === 'llm' && transcript.split(/\s+/).length >= CLEANUP_MIN_WORDS) {
      if (!this.d.dictation.hasCleanup) fallback = 'unavailable';
      else {
        try {
          const screen = await this.d.host.exec.run(['capture-pane', '-p', '-J', '-t', this.d.pane]).catch(() => '');
          clean = await this.d.dictation.clean(transcript, screen, s.dictationTimeout * 1000);
        } catch (err) {
          fallback = (err as Error).name === 'TimeoutError' ? 'timeout' : 'error';
          console.warn(`[dictado] limpieza fallida (${fallback}): ${(err as Error).message}`);
        }
      }
    }
    // Discarded (the socket closed) while cleaning: the panel already said it was cut, so no replacement and no Enter.
    if (this.cancelled) return null;
    const { replaced, attachment } = await finishDictation(this.d.host, this.d.pane, { typed, clean, send: s.dictationSend });
    if (clean !== null && !replaced) fallback = attachment ? 'attachment' : 'pane';
    const secs = (this.samples / DICTATION_RATE).toFixed(1);
    console.log(
      `[dictado] ${this.d.host.id} ${this.d.pane}: ${this.phrases.length} frases, ${secs} s de audio, ${replaced ? 'limpio' : `sin limpiar${fallback ? ` (${fallback})` : ''}`} en ${Date.now() - this.started} ms`,
    );
    return replaced ? { t: 'done', text: clean! } : { t: 'done', text: typed, ...(fallback ? { fallback } : {}) };
  }
}

/**
 * The /ws/dictate socket of one dictation: binary frames are audio, text frames the panel's
 * DictateClientMessage. A socket closed before `stop` discards the dictation; the hub closes it
 * once the dictation has ended or failed.
 */
export function openDictation(ws: WebSocket, deps: Omit<LiveDictationDeps, 'send'>): void {
  const send = (msg: DictateServerMessage) => {
    if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(msg));
    if (msg.t === 'error') ws.close();
  };
  const live = new LiveDictation({ ...deps, send });
  ws.on('message', (data: Buffer, isBinary: boolean) => {
    if (isBinary) {
      // A Buffer may start at an odd offset of its pool: copied to read it as 16-bit samples.
      const bytes = new Uint8Array(data);
      live.audio(new Int16Array(bytes.buffer, 0, bytes.length >> 1));
      return;
    }
    let msg: Partial<DictateClientMessage>;
    try {
      msg = JSON.parse(data.toString()) as Partial<DictateClientMessage>;
    } catch {
      return;
    }
    if (msg.t === 'cancel') {
      live.cancel();
      ws.close();
    } else if (msg.t === 'stop') void live.stop().finally(() => ws.close());
  });
  ws.on('close', () => live.cancel());
}
