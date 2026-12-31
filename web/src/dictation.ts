import { signal } from '@preact/signals';
import { DICTATION_RATE, Downsampler, dictationKeyStep, dictationShortcutOf, type DictationButton } from '../../shared/dictation';
import { matchesShortcut, type Shortcut } from '../../shared/shortcuts';
import { recordingShortcut } from './shortcuts';
import { agentOf } from '../../shared/agents';
import type { DictateClientMessage, DictateFallback, DictateServerMessage, DictationInfo } from '../../shared/types';
import { isTouch } from './prefs';
import { dictationInfo, hosts, hubSettings, toast } from './state';

/** The hub takes five minutes of audio; the recording stops by itself a bit before. */
const MAX_MS = 4.5 * 60 * 1000;
/** Samples sent to the hub at a time: a tenth of a second. */
const FRAME = DICTATION_RATE / 10;

/** The dictation in progress (one at a time): recording, or being ended by the hub (last phrase, cleanup). */
export const dictating = signal<{ phase: 'recording' | 'sending'; host: string; pane: string; since: number } | null>(null);
/** The pane a dictation just ended on (typed, discarded or failed): the terminal takes the focus back. */
export const dictationEnded = signal<{ pane: string; at: number } | null>(null);

/** Opening the microphone: stopping before it is open discards (nothing was said yet). */
let starting = false;
let stopWanted = false;

/** The dictation's socket and capture: /ws/dictate, the microphone, and the audio graph that reads it. */
let socket: WebSocket | null = null;
let stream: MediaStream | null = null;
let audio: AudioContext | null = null;
let downsampler: Downsampler | null = null;
/** Samples not sent yet (less than a frame), and what waits for the socket to open. */
let unsent: number[] = [];
let queue: (ArrayBuffer | string)[] = [];
let maxTimer: ReturnType<typeof setTimeout> | undefined;

/** The name of the agent a pane of `host` runs («Claude Code», «Antigravity», «GitHub Copilot CLI»), or null when the panel does not know the pane or it runs none. */
function agentNameOf(host: string, pane: string): string | null {
  for (const h of hosts.value) {
    if (h.id !== host) continue;
    for (const session of h.sessions)
      for (const window of session.windows) {
        const found = window.panes.find((p) => p.id === pane);
        if (found) return agentOf(found)?.name ?? null;
      }
  }
  return null;
}

/** Why a dictation went as heard instead of cleaned; the agent of `pane` is named where the text speaks of it. */
function fallbackText(fallback: DictateFallback, host: string, pane: string): string {
  switch (fallback) {
    case 'timeout':
      return 'La limpieza tardaba demasiado: va tal y como se oyó';
    case 'error':
      return 'No se pudo limpiar: va tal y como se oyó';
    case 'unavailable':
      return 'No hay modelo de limpieza: va tal y como se oyó';
    case 'pane':
      return 'El panel no es un agente listo para recibirlo: va tal y como se oyó';
    case 'attachment': {
      const agent = agentNameOf(host, pane);
      return `La caja ${agent ? `de ${agent}` : 'del agente'} tiene un adjunto: va tal y como se oyó`;
    }
  }
}

/** Why the hub cannot transcribe yet, for a tap on the microphone. */
export function notReady(info: DictationInfo | null): string | null {
  switch (info?.state) {
    case 'ready':
      return null;
    case 'downloading':
      return `Descargando el modelo de voz: ${Math.round((info.progress ?? 0) * 100)} %`;
    case 'loading':
      return 'Cargando el modelo de voz…';
    case 'error':
      return `El modelo de voz falló: ${info.error ?? 'error desconocido'}`;
    default:
      return 'El dictado está desactivado (Ajustes → Dictado)';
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

/** The dictation is over (ended, discarded or failed): the 🎤 shows its label and the terminal takes the focus back. */
function end(pane: string): void {
  stopCapture();
  const s = socket;
  socket = null;
  queue = [];
  if (s && s.readyState <= WebSocket.OPEN) s.close();
  dictating.value = null;
  dictationEnded.value = { pane, at: Date.now() };
}

/** The dictation ended (refused, or its connection lost) while the microphone was opening: what opened since is closed. */
function abandon(): void {
  starting = false;
  stopCapture();
  queue = [];
}

/** The hub's socket for a dictation into `pane`: phrases are typed there as they are heard. */
function openSocket(host: string, pane: string): WebSocket {
  const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws/dictate?${new URLSearchParams({ host, pane })}`);
  ws.binaryType = 'arraybuffer';
  ws.onopen = () => {
    for (const data of queue) ws.send(data);
    queue = [];
  };
  ws.onmessage = (e) => {
    if (ws !== socket || typeof e.data !== 'string') return;
    const msg = JSON.parse(e.data) as DictateServerMessage;
    if (msg.t === 'done') {
      if (!msg.text) toast('No se ha entendido nada');
      else if (msg.fallback) toast(fallbackText(msg.fallback, host, pane));
      end(pane);
    } else if (msg.t === 'error') {
      toast(`Dictado: ${msg.error}`, 'error');
      end(pane);
    }
  };
  ws.onclose = () => {
    // Closed by the network or the hub before the dictation ended: what was typed stays.
    if (ws !== socket) return;
    toast('Se ha cortado el dictado', 'error');
    end(pane);
  };
  return ws;
}

/** Starts recording for a pane; each phrase goes there as soon as it is heard. */
export async function startDictation(host: string, pane: string): Promise<void> {
  if (dictating.value || starting) return;
  const why = notReady(dictationInfo.value);
  if (why) return toast(why, 'error');
  if (!navigator.mediaDevices?.getUserMedia || typeof AudioWorkletNode === 'undefined') {
    return toast('Este navegador no puede grabar audio aquí (hace falta HTTPS)', 'error');
  }
  starting = true;
  stopWanted = false;
  queue = [];
  unsent = [];
  const ws = openSocket(host, pane);
  socket = ws;
  /** The hub refused or the connection dropped while waiting: the dictation already ended, with its toast. */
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
    toast(denied ? 'Has bloqueado el micrófono para este sitio. Actívalo en los ajustes del navegador.' : `No se pudo abrir el micrófono: ${(err as Error).message}`, 'error');
    sendMessage({ t: 'cancel' });
    return end(pane);
  }
  starting = false;
  if (stopWanted) {
    sendMessage({ t: 'cancel' });
    return end(pane);
  }
  dictating.value = { phase: 'recording', host, pane, since: Date.now() };
  // On a phone, a tick under the finger: it is listening, start talking.
  if (isTouch) navigator.vibrate?.(15);
  maxTimer = setTimeout(stopDictation, MAX_MS);
}

/** Stops recording: the hub types the last phrase, cleans up and ends the dictation. */
export function stopDictation(): void {
  if (starting) stopWanted = true;
  else if (dictating.value?.phase === 'recording') {
    stopCapture();
    sendMessage({ t: 'stop' });
    dictating.value = { ...dictating.value, phase: 'sending' };
  }
}

/** Stops recording and drops the phrase not typed yet; what was typed stays. */
export function cancelDictation(): void {
  if (starting) stopWanted = true;
  const d = dictating.value;
  if (d?.phase !== 'recording') return;
  sendMessage({ t: 'cancel' });
  end(d.pane);
}

/** The microphone's button and shortcut: start, or stop and send. */
export function toggleDictation(host: string, pane: string): void {
  const d = dictating.value;
  if (!d) void startDictation(host, pane);
  else if (d.phase === 'recording') stopDictation();
}

/** The hub's shortcut (Ajustes › Atajos), or the default one. */
export function dictationShortcut(): Shortcut {
  return dictationShortcutOf(hubSettings.value?.dictationShortcut);
}

/** The press of the shortcut that started the recording: its release is the dictation's too. */
let keyHold: { code: string; at: number } | null = null;

/** The recording mode of the 🎤 button, which the shortcut follows. */
function recordingMode(): DictationButton {
  return hubSettings.value?.dictationButton ?? 'hold';
}

/**
 * The shortcut for a pane, in the button's recording mode (dictationKeyStep): held, it
 * records until released; in tap mode, a press starts and the next one sends. Escape
 * discards a recording, even with the shortcut's modifiers still held. True when the key
 * was the dictation's (the caller keeps it from the terminal).
 */
export function dictationKeyDown(e: KeyboardEvent, host: string, pane: string): boolean {
  if (recordingShortcut.value) return false;
  if (e.key === 'Escape' && (dictating.value?.phase === 'recording' || starting)) {
    keyHold = null;
    cancelDictation();
    return true;
  }
  // The held shortcut's key repeats, and once a modifier is let go the repeat no longer matches it.
  if (keyHold && e.repeat && e.code === keyHold.code) return true;
  // A combination already taken is left alone: the hub's can be another shortcut's on this device,
  // and `bindShortcuts`, listening first, does not stop a second listener on window.
  if (e.defaultPrevented || !matchesShortcut(e, dictationShortcut())) return false;
  if (e.repeat) return true;
  const state = dictating.value?.phase === 'recording' || starting ? 'recording' : dictating.value ? 'sending' : 'idle';
  const action = dictationKeyStep(recordingMode(), { type: 'down', state });
  keyHold = null;
  if (action === 'start') {
    keyHold = { code: e.code, at: Date.now() };
    void startDictation(host, pane);
  } else if (action === 'stop') stopDictation();
  return true;
}

export function dictationKeyUp(e: KeyboardEvent): boolean {
  if (!keyHold || e.code !== keyHold.code) return false;
  const heldMs = Date.now() - keyHold.at;
  keyHold = null;
  const action = dictationKeyStep(recordingMode(), { type: 'up', heldMs });
  if (action === 'stop') stopDictation();
  else if (action === 'discard-short') {
    // No recording when the dictation was not ready: startDictation already said why.
    const recording = dictating.value?.phase === 'recording' || starting;
    cancelDictation();
    if (recording) toast('Mantén pulsado el atajo mientras hablas');
  }
  return true;
}

/** The window lost the keyboard while the shortcut was held: its release will not arrive, so it counts as one. */
export function dictationBlur(): void {
  if (keyHold) dictationKeyUp(new KeyboardEvent('keyup', { code: keyHold.code }));
}
