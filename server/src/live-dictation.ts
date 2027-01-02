// Live dictation: the panel streams the microphone over /ws/dictate while the owner talks, the hub
// passes it to the voice process, which cuts it into phrases at each pause and transcribes each one,
// and types it into the pane as soon as it is heard. When the owner stops, the hub cleans the whole
// transcript once and, on a pane that takes it (Claude Code with its input box free), replaces what
// was typed with the cleaned text. A dictation into a text (a prompt field of a launch form) has no
// pane: its browser puts each phrase in the field, and gets the cleaned text back at the end.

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
/** The most of a field's text that the cleanup of a dictation into it reads: its last characters. */
const CONTEXT_MAX = 4_000;

type DictationSettings = Pick<HubSettings, 'dictationCleanup' | 'dictationTimeout' | 'dictationSend'>;

/** Where the phrases of a dictation go. */
interface DictationTarget {
  /** What the log line calls it. */
  readonly name: string;
  /** Takes a phrase, in the order said. Throws with a message for the owner. */
  phrase(text: string): Promise<void>;
  /** What the cleanup reads to spell names as they are written there; `stated` is what `stop` brought. */
  context(stated: string): Promise<string>;
  /** Puts the end in place, `clean` being null when the transcript was not cleaned. Throws as `phrase` does. */
  finish(phrases: string[], clean: string | null): Promise<DictationEnd>;
}

interface DictationEnd {
  /** What `done` carries. */
  text: string;
  cleaned: boolean;
  /** Why the cleaned text was not taken. */
  refused?: DictateFallback;
}

/** A dictation typed into a pane as it is heard, and replaced there by the cleaned text. */
function paneTarget(host: HostMonitor, pane: string, settings: DictationSettings): DictationTarget {
  const failed = (err: Error): never => {
    throw new Error(`No se pudo escribir en ${host.name}: ${err.message}`);
  };
  return {
    name: `${host.id} ${pane}`,
    phrase: (text) => pasteIntoPane(host.exec, pane, `${text} `, { submit: false }).then(() => {}, failed),
    context: () => host.exec.run(['capture-pane', '-p', '-J', '-t', pane]).catch(() => ''),
    async finish(phrases, clean) {
      const typed = phrases.map((p) => `${p} `).join('');
      const { replaced, attachment } = await finishDictation(host, pane, { typed, clean, send: settings.dictationSend }).catch(failed);
      if (replaced) return { text: clean!, cleaned: true };
      return { text: typed, cleaned: false, ...(clean === null ? {} : { refused: attachment ? 'attachment' : 'pane' }) };
    },
  };
}

/** A dictation into a text its browser keeps: the hub only hands it the words. */
function textTarget(): DictationTarget {
  return {
    name: 'texto',
    phrase: async () => {},
    context: async (stated) => stated.slice(-CONTEXT_MAX),
    finish: async (phrases, clean) => ({ text: clean ?? phrases.join(' '), cleaned: clean !== null }),
  };
}

export interface LiveDictationDeps {
  /** The pane the dictation is typed into, with its machine. Neither: it returns its text. */
  host?: HostMonitor;
  pane?: string;
  /** A dictation in the voice process. Throws while its model is not ready. */
  openSpeech: (handlers: SpeechHandlers) => SpeechSession;
  dictation: Pick<Dictation, 'clean' | 'hasCleanup'>;
  settings: DictationSettings;
  send: (msg: DictateServerMessage) => void;
}

/**
 * One dictation, into a pane or into a text. Its phrases come from the voice process in the order
 * said and go through one promise chain, so each is taken after the one before it. Discarding
 * (cancel) stops at once: what is typed stays, and neither the cleanup nor Enter follows. A phrase
 * that cannot be typed, or a failure of the voice process, ends the dictation the same way, with an
 * error to the browser: the chain never stays rejected, since a rejection nobody awaits ends the
 * hub's process.
 */
export class LiveDictation {
  private chain: Promise<void> = Promise.resolve();
  private phrases: string[] = [];
  private samples = 0;
  private cancelled = false;
  private ended = false;
  private readonly started = Date.now();
  private speech: SpeechSession | null = null;
  private readonly target: DictationTarget;

  constructor(private readonly d: LiveDictationDeps) {
    this.target = d.host && d.pane !== undefined ? paneTarget(d.host, d.pane, d.settings) : textTarget();
    try {
      this.speech = d.openSpeech({ phrase: (text) => this.type(text), error: (err) => this.interrupt(err) });
    } catch (err) {
      this.interrupt(err as Error);
    }
  }

  /** 16 kHz 16-bit mono samples from the browser. */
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

  /**
   * Ends the dictation: the last phrase, the cleanup, what its target does with it, and `done` (or
   * `error`) to the browser. `stated` is the text the field of a dictation into a text has around it.
   */
  async stop(stated = ''): Promise<void> {
    if (this.cancelled || this.ended) return;
    this.ended = true;
    await this.speech?.stop();
    await this.chain;
    if (this.cancelled) return;
    try {
      const done = await this.finish(stated);
      if (done) this.d.send(done);
    } catch (err) {
      this.fail((err as Error).message);
    }
  }

  /** Ends the dictation on an error: nothing more is typed, and the browser is told why. */
  fail(error: string): void {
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
        await this.target.phrase(text);
        this.phrases.push(text);
        this.d.send({ t: 'phrase', text });
      } catch (err) {
        if (!this.cancelled) this.fail((err as Error).message);
      }
    });
  }

  /** The end of the dictation, or null when it was discarded during the cleanup: then the box is left alone. */
  private async finish(stated: string): Promise<DictateServerMessage | null> {
    const transcript = this.phrases.join(' ');
    if (!transcript) return { t: 'done', text: '' };
    const s = this.d.settings;
    let clean: string | null = null;
    let fallback: DictateFallback | undefined;
    if (s.dictationCleanup === 'llm' && transcript.split(/\s+/).length >= CLEANUP_MIN_WORDS) {
      if (!this.d.dictation.hasCleanup) fallback = 'unavailable';
      else {
        try {
          clean = await this.d.dictation.clean(transcript, await this.target.context(stated), s.dictationTimeout * 1000);
        } catch (err) {
          fallback = (err as Error).name === 'TimeoutError' ? 'timeout' : 'error';
          console.warn(`[dictado] limpieza fallida (${fallback}): ${(err as Error).message}`);
        }
      }
    }
    // Discarded (the socket closed) while cleaning: the panel already said it was cut, so no replacement and no Enter.
    if (this.cancelled) return null;
    const end = await this.target.finish(this.phrases, clean);
    fallback = end.refused ?? fallback;
    const secs = (this.samples / DICTATION_RATE).toFixed(1);
    console.log(
      `[dictado] ${this.target.name}: ${this.phrases.length} frases, ${secs} s de audio, ${end.cleaned ? 'limpio' : `sin limpiar${fallback ? ` (${fallback})` : ''}`} en ${Date.now() - this.started} ms`,
    );
    return { t: 'done', text: end.text, ...(fallback ? { fallback } : {}) };
  }
}

/**
 * The socket of one dictation: binary frames are audio, text frames the browser's
 * DictateClientMessage. A socket closed before `stop` discards the dictation; the hub closes it
 * once the dictation has ended or failed. `refuse` ends it with an error while it is open.
 */
export function openDictation(ws: WebSocket, deps: Omit<LiveDictationDeps, 'send'>): { refuse: (error: string) => void } {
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
    } else if (msg.t === 'stop') void live.stop(typeof msg.context === 'string' ? msg.context : '').finally(() => ws.close());
  });
  ws.on('close', () => live.cancel());
  return { refuse: (error) => live.fail(error) };
}
