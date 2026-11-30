import { parseShortcut, type Shortcut } from './shortcuts.js';
import type { PaneState } from './types.js';

/** The choices for HubSettings.dictationTimeout, in seconds. */
export const DICTATION_TIMEOUTS = [5, 10, 15, 20, 30] as const;

/** The recording mode of the 🎤 button and of the shortcut: record while held (release sends), or tap to start and tap to send. */
export type DictationButton = 'hold' | 'toggle';

/** Where the dictation is when the shortcut is pressed: none in progress, recording (or opening the microphone), or being transcribed. */
export type DictationKeyState = 'idle' | 'recording' | 'sending';

/** A key event of the dictation shortcut: pressed, or released after being held heldMs. */
export type DictationKeyEvent = { type: 'down'; state: DictationKeyState } | { type: 'up'; heldMs: number };

/** What the panel does with it: start or stop and send a recording, throw away one too short to say anything, or nothing. */
export type DictationKeyAction = 'start' | 'stop' | 'discard-short' | 'ignore';

/** Held for less than this, a press of the hold button or shortcut was a tap: nothing is sent. */
export const MIN_HOLD_MS = 300;

/**
 * What a key event of the dictation shortcut does in the recording mode of the 🎤 button.
 * Hold: pressing starts, releasing sends (or discards a press too short to say anything).
 * Toggle: a press starts, the next one sends, and releasing does nothing. In both, a press
 * sends a recording already going (one started from the button), and none counts while the
 * hub transcribes.
 */
export function dictationKeyStep(mode: DictationButton, e: DictationKeyEvent): DictationKeyAction {
  if (e.type === 'up') {
    if (mode === 'toggle') return 'ignore';
    return e.heldMs < MIN_HOLD_MS ? 'discard-short' : 'stop';
  }
  if (e.state === 'recording') return 'stop';
  return e.state === 'idle' ? 'start' : 'ignore';
}

/** The pane states (from the kit) of Claude Code with nothing to answer: waiting, finished, or working (a message sent then is queued). */
const SUBMIT_STATES: ReadonlySet<PaneState> = new Set(['claude', 'done', 'busy']);

/**
 * Whether a dictation is typed with Enter («Enviar al terminar»): only with the setting on, something
 * understood, and Claude Code with nothing to answer in the pane. A permission or a question (Enter
 * accepts the selected option), a terminal (Enter runs a command) or a pane the kit does not mark
 * gets the text without Enter.
 */
export function dictationSubmits(send: boolean, state: PaneState | null, text: string): boolean {
  return send && text.trim() !== '' && state !== null && SUBMIT_STATES.has(state);
}

/** The dictation shortcut until the owner changes it (Ajustes › Atajos), in the form of `serializeShortcut` (shared/shortcuts.ts). */
export const DEFAULT_DICTATION_SHORTCUT = 'ctrl+shift+Space';

/** The dictation shortcut the hub keeps, or the default when it is missing or not a valid one. */
export function dictationShortcutOf(raw: string | undefined): Shortcut {
  return parseShortcut(raw ?? '') ?? parseShortcut(DEFAULT_DICTATION_SHORTCUT)!;
}
