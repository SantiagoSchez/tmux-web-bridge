// Dictating from a page: the microphone, the socket to the hub, the phases and the shortcut's keys.
// What is dictated into is a target, and how the page records its configuration: nothing here knows
// of panes or forms, and nothing it imports reaches the panel's session, API or storage.

import { signal } from '@preact/signals';
import { DICTATION_RATE, Downsampler, dictationKeyStep, type DictationButton } from '../../shared/dictation';
import { matchesShortcut, type Shortcut } from '../../shared/shortcuts';
import type { DictateClientMessage, DictateFallback, DictateServerMessage } from '../../shared/types';
import { isTouch } from './prefs';

/** The hub takes five minutes of audio; the recording stops by itself a bit before. */
const MAX_MS = 4.5 * 60 * 1000;
/** Samples sent to the hub at a time: a tenth of a second. */
const FRAME = DICTATION_RATE / 10;

/** How a page records, and where it says what it has to. */
export interface RecorderConfig {
  /** The recording mode of the 🎤, which the shortcut follows; null when there is no dictation. */
  button: () => DictationButton | null;
  shortcut: () => Shortcut;
  /** No key acts while it says so. */
  keysOff?: () => boolean;
  /** Why the hub cannot transcribe yet, when the page knows before it opens the socket. */
  unready?: () => string | null;
  notice: (text: string, kind?: 'error') => void;
  /** A dictation is starting: what was said of the last one is old. */
  clearNotice?: () => void;
  /** The notice for a blocked microphone, which says where to allow it. */
  blocked: string;
}

/** What a dictation is into. */
export interface DictationTarget {
  config: RecorderConfig;
  /** The pane the hub types into, and sends with Enter if asked to; none for a text field. */
  pane?: { host: string; pane: string };
  /** The socket of a dictation: its path on this origin, with the query, and its subprotocols. */
  socket: () => { path: string; protocols?: string[] };
  /** A dictation is starting: where its phrases will go is taken now. */
  begin?: () => void;
  /** A phrase the hub heard; a pane gets it typed by the hub itself. */
  phrase?: (text: string) => void;
  /** Goes with the stop: what surrounds the dictation, for the cleanup to spell names as it does. */
  context?: () => string;
  /** The end the hub gives a dictation in which something was heard. */
  done: (text: string, fallback?: DictateFallback) => void;
  /** Every dictation ends with it: after `done`, discarded, refused or cut. */
  ended?: () => void;
}

/** The dictation in progress (one per page): recording, or being ended by the hub (last phrase, cleanup). */
export const dictating = signal<{ phase: 'recording' | 'sending'; target: DictationTarget; since: number } | null>(null);

/** The target from the press that starts a dictation until it ends: set already while the microphone opens. */
export const dictationInto = signal<DictationTarget | null>(null);

/** Opening the microphone: stopping before it is open discards (nothing was said yet). */
let starting = false;
let stopWanted = false;

/** The dictation's socket and capture: the microphone, and the audio graph that reads it. */
let socket: WebSocket | null = null;
let stream: MediaStream | null = null;
let audio: AudioContext | null = null;
let downsampler: Downsampler | null = null;
/** Samples not sent yet (less than a frame), and what waits for the socket to open. */
let unsent: number[] = [];
let queue: (ArrayBuffer | string)[] = [];
let maxTimer: ReturnType<typeof setTimeout> | undefined;

/** Why a dictation went as heard instead of cleaned, for the reasons any target can have. */
export function heardText(fallback: Exclude<DictateFallback, 'pane' | 'attachment'>): string {
  switch (fallback) {
    case 'timeout':
      return 'La limpieza tardaba demasiado: va tal y como se oyó';
    case 'error':
      return 'No se pudo limpiar: va tal y como se oyó';
    case 'unavailable':
      return 'No hay modelo de limpieza: va tal y como se oyó';
  }
}

/** To the hub now, or as soon as the socket opens. */
function send(data: ArrayBuffer | string): void {
  if (socket?.readyState === WebSocket.OPEN) socket.send(data);
  else queue.push(data);
}

function sendMessage(msg: DictateClientMessage): void {
  send(JSON.stringify(msg));
}

/** Samples from the microphone, at its rate, to the hub as 16 kHz frames. */
function capture(block: Float32Array): void {
  if (!downsampler) return;
  for (const v of downsampler.push(block)) unsent.push(v);
  while (unsent.length >= FRAME) send(Int16Array.from(unsent.splice(0, FRAME)).buffer);
}

/** Closes the microphone and the audio graph; what was captured but not sent yet goes now. */
function stopCapture(): void {
  clearTimeout(maxTimer);
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  void audio?.close();
  audio = null;
  downsampler = null;
  if (unsent.length) send(Int16Array.from(unsent).buffer);
  unsent = [];
}

/** The dictation is over (ended, discarded or failed): the 🎤 shows its label again. */
function end(): void {
  stopCapture();
  const s = socket;
  socket = null;
  queue = [];
  if (s && s.readyState <= WebSocket.OPEN) s.close();
  dictating.value = null;
  const target = dictationInto.peek();
  dictationInto.value = null;
  target?.ended?.();
}

/** The dictation ended (refused, or its connection lost) while the microphone was opening: what opened since is closed. */
function abandon(): void {
  starting = false;
  stopCapture();
  queue = [];
}

function openSocket(target: DictationTarget): WebSocket {
  const { path, protocols } = target.socket();
  const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}${path}`, protocols);
  ws.binaryType = 'arraybuffer';
  ws.onopen = () => {
    for (const data of queue) ws.send(data);
    queue = [];
  };
  ws.onmessage = (e) => {
    if (ws !== socket || typeof e.data !== 'string') return;
    const msg = JSON.parse(e.data) as DictateServerMessage;
    if (msg.t === 'phrase') target.phrase?.(msg.text);
    else if (msg.t === 'done') {
      if (!msg.text) target.config.notice('No se ha entendido nada');
      else target.done(msg.text, msg.fallback);
      end();
    } else if (msg.t === 'error') {
      target.config.notice(`Dictado: ${msg.error}`, 'error');
      end();
    }
  };
  ws.onclose = () => {
    // Closed by the network or the hub before the dictation ended: what is in already stays.
    if (ws !== socket) return;
    target.config.notice('Se ha cortado el dictado', 'error');
    end();
  };
  return ws;
}

/** Starts recording for a target; the hub hears each phrase as it ends. */
export async function startDictation(target: DictationTarget): Promise<void> {
  if (dictating.value || starting) return;
  const { config } = target;
  config.clearNotice?.();
  const why = config.unready?.();
  if (why) return config.notice(why, 'error');
  if (!navigator.mediaDevices?.getUserMedia || typeof AudioWorkletNode === 'undefined') {
    return config.notice('Este navegador no puede grabar audio aquí (hace falta HTTPS)', 'error');
  }
  starting = true;
  stopWanted = false;
  queue = [];
  unsent = [];
  dictationInto.value = target;
  target.begin?.();
  const ws = openSocket(target);
  socket = ws;
  /** The hub refused or the connection dropped while waiting: the dictation already ended, with its notice. */
  const gone = () => socket !== ws;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
    if (gone()) return abandon();
    if (!stopWanted) {
      audio = new AudioContext();
      // Created out of a tap (after the microphone's prompt), a browser may leave it suspended: no audio would flow.
      void audio.resume().catch(() => {});
      await audio.audioWorklet.addModule('/dictation-worklet.js');
      if (gone()) return abandon();
      downsampler = new Downsampler(audio.sampleRate);
      // No outputs: a node that only listens, which the browser still runs.
      const node = new AudioWorkletNode(audio, 'dictation-capture', { numberOfInputs: 1, numberOfOutputs: 0 });
      node.port.onmessage = (e: MessageEvent<Float32Array>) => capture(e.data);
      audio.createMediaStreamSource(stream).connect(node);
    }
  } catch (err) {
    if (gone()) return abandon();
    starting = false;
    const denied = (err as Error).name === 'NotAllowedError';
    config.notice(denied ? config.blocked : `No se pudo abrir el micrófono: ${(err as Error).message}`, 'error');
    sendMessage({ t: 'cancel' });
    return end();
  }
  starting = false;
  if (stopWanted) {
    sendMessage({ t: 'cancel' });
    return end();
  }
  dictating.value = { phase: 'recording', target, since: Date.now() };
  // On a phone, a tick under the finger: it is listening, start talking.
  if (isTouch) navigator.vibrate?.(15);
  maxTimer = setTimeout(stopDictation, MAX_MS);
}

/** Stops recording: the hub hears the last phrase, cleans up and ends the dictation. */
export function stopDictation(): void {
  if (starting) stopWanted = true;
  else if (dictating.value?.phase === 'recording') {
    stopCapture();
    sendMessage({ t: 'stop', context: dictating.value.target.context?.() });
    dictating.value = { ...dictating.value, phase: 'sending' };
  }
}

/** Stops recording and drops the phrase not heard yet; what is in already stays. */
export function cancelDictation(): void {
  if (starting) stopWanted = true;
  if (dictating.value?.phase !== 'recording') return;
  sendMessage({ t: 'cancel' });
  end();
}

/** Discards the dictation of a target that goes away, whatever it is doing: nothing of it arrives afterwards. */
export function dropDictation(target: DictationTarget): void {
  if (dictationInto.peek() !== target) return;
  sendMessage({ t: 'cancel' });
  end();
}

/** The microphone's button: start, or stop and send. */
export function toggleDictation(target: DictationTarget): void {
  const d = dictating.value;
  if (!d) void startDictation(target);
  else if (d.phase === 'recording') stopDictation();
}

/** The press of the shortcut that started the recording: its release is the dictation's too. */
let keyHold: { code: string; at: number; config: RecorderConfig } | null = null;

/** An Escape press the dictation took: its repeats and its release are the dictation's too. */
let escapeTaken = false;

/**
 * The shortcut for a target, in the button's recording mode (dictationKeyStep): held, it
 * records until released; in tap mode, a press starts and the next one sends. Escape
 * discards a recording, even with the shortcut's modifiers still held, and does nothing
 * while the hub finishes a field's dictation. True when the key was the dictation's (the
 * caller keeps it from what is under it).
 */
export function dictationKeyDown(e: KeyboardEvent, target: DictationTarget): boolean {
  const { config } = target;
  if (config.keysOff?.()) return false;
  if (e.key === 'Escape') {
    if (e.repeat && escapeTaken) return true;
    const d = dictating.value;
    const recording = d?.phase === 'recording' || (starting && !!dictationInto.peek());
    // Closing a form now would lose the cleaned text; a pane's Escape is its program's.
    escapeTaken = recording || (d?.phase === 'sending' && !d.target.pane);
    if (!escapeTaken) return false;
    keyHold = null;
    if (recording) cancelDictation();
    return true;
  }
  // The held shortcut's key repeats, and once a modifier is let go the repeat no longer matches it.
  if (keyHold && e.repeat && e.code === keyHold.code) return true;
  const mode = config.button();
  // A combination already taken is left alone: the hub's can be another shortcut's on this device,
  // and `bindShortcuts`, listening first, does not stop a second listener on window.
  if (!mode || e.defaultPrevented || !matchesShortcut(e, config.shortcut())) return false;
  if (e.repeat) return true;
  const state = dictating.value?.phase === 'recording' || starting ? 'recording' : dictating.value ? 'sending' : 'idle';
  const action = dictationKeyStep(mode, { type: 'down', state });
  keyHold = null;
  if (action === 'start') {
    keyHold = { code: e.code, at: Date.now(), config };
    void startDictation(target);
  } else if (action === 'stop') stopDictation();
  return true;
}

export function dictationKeyUp(e: KeyboardEvent): boolean {
  if (e.key === 'Escape' && escapeTaken) {
    escapeTaken = false;
    return true;
  }
  if (!keyHold || e.code !== keyHold.code) return false;
  const { at, config } = keyHold;
  keyHold = null;
  const action = dictationKeyStep(config.button() ?? 'hold', { type: 'up', heldMs: Date.now() - at });
  if (action === 'stop') stopDictation();
  else if (action === 'discard-short') {
    // No recording when the dictation was not ready: startDictation already said why.
    const recording = dictating.value?.phase === 'recording' || starting;
    cancelDictation();
    if (recording) config.notice('Mantén pulsado el atajo mientras hablas');
  }
  return true;
}

/** The window lost the keyboard while the shortcut was held: its release will not arrive, so it counts as one. */
export function dictationBlur(): void {
  escapeTaken = false;
  if (keyHold) dictationKeyUp(new KeyboardEvent('keyup', { code: keyHold.code }));
}
