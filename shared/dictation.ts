import { runsClaudeCode } from './panes.js';
import { parseShortcut, type Shortcut } from './shortcuts.js';
import type { PaneInfo, PaneState } from './types.js';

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

/** The pane states (from the kit) of Claude Code with nothing to answer: waiting, or finished. */
const SUBMIT_STATES: ReadonlySet<PaneState> = new Set(['claude', 'done']);

/**
 * Whether a dictation is typed with Enter («Enviar al terminar»): only with the setting on, something
 * understood, and a pane running Claude Code that the kit marks waiting or finished. Not while it
 * works: a permission shows a few seconds before the kit marks it, and Enter would accept it. Not to
 * a permission or a question (Enter accepts the selected option), a terminal (Enter runs a command)
 * or a pane the kit does not mark, nor to a shell left with the mark of a Claude Code that died, nor
 * to a pane in tmux's copy mode, which would take the Enter as its own key.
 */
export function dictationSubmits(send: boolean, pane: Pick<PaneInfo, 'state' | 'command' | 'inMode'> | null, text: string): boolean {
  if (!send || !pane?.state || pane.inMode || text.trim() === '') return false;
  return runsClaudeCode(pane) && SUBMIT_STATES.has(pane.state);
}

/** The pane states (from the kit) of Claude Code with its input box free: working, waiting, or finished. */
const CLEAN_STATES: ReadonlySet<PaneState> = new Set(['busy', 'claude', 'done']);

/**
 * Whether the hub may replace what a dictation typed with its cleaned text: only on a pane, polled
 * right before, that runs Claude Code with its input box free (working, waiting or finished) and is
 * not in tmux's copy mode. The keys that empty the box (clearKeys) would answer a permission or a
 * question, join a shell's or an editor's lines, or move copy mode's cursor.
 */
export function takesCleanText(pane: Pick<PaneInfo, 'state' | 'command' | 'inMode'> | null): boolean {
  if (!pane?.state || pane.inMode) return false;
  return runsClaudeCode(pane) && CLEAN_STATES.has(pane.state);
}

/** Ctrl+U and Backspace pairs for what the box held before the dictation, and the most ever sent. */
const CLEAR_MARGIN = 50;
const CLEAR_MAX = 400;

/**
 * The `send-keys` arguments that empty Claude Code's input box before the cursor: Ctrl+U deletes one
 * line as the box shows it, wrapped at the pane's width, and Backspace joins the line above, so one
 * pair per line the dictated text can take, plus a margin for what was typed before. Neither key
 * interrupts Claude Code while it works, as Ctrl+C and Escape do, and an extra pair on an empty box
 * does nothing.
 */
export function clearKeys(typed: string, width: number): string[] {
  const cols = Math.max(width - 4, 10);
  const lines = Math.ceil(typed.length / cols) + (typed.match(/\n/g)?.length ?? 0);
  const n = Math.min(CLEAR_MAX, lines + CLEAR_MARGIN);
  return Array.from({ length: n }, () => ['C-u', 'BSpace']).flat();
}

/** The dictation shortcut until the owner changes it (Ajustes › Atajos), in the form of `serializeShortcut` (shared/shortcuts.ts). */
export const DEFAULT_DICTATION_SHORTCUT = 'ctrl+shift+Space';

/** Claude Code's marker of an attachment in its input box: an image, or a long paste. */
const ATTACHMENT = /\[(?:Image #\d+\]|Pasted text #\d+)/;
/** A line of the rules Claude Code draws above and below its input box. */
const RULE_LINE = /^\s*─{10,}\s*$/;

/**
 * Whether Claude Code's input box, on a screen of its pane, holds an attachment, which emptying the
 * box would delete. The box is what lies between the last two rules of the screen; a screen with
 * fewer counts whole, so a box that cannot be found is never emptied over a marker in sight.
 */
export function boxHoldsAttachment(screen: string): boolean {
  const lines = screen.split('\n');
  const rules = lines.flatMap((line, i) => (RULE_LINE.test(line) ? [i] : []));
  const box = rules.length >= 2 ? lines.slice(rules[rules.length - 2] + 1, rules[rules.length - 1]) : lines;
  return box.some((line) => ATTACHMENT.test(line));
}

/** The dictation shortcut the hub keeps, or the default when it is missing or not a valid one. */
export function dictationShortcutOf(raw: string | undefined): Shortcut {
  return parseShortcut(raw ?? '') ?? parseShortcut(DEFAULT_DICTATION_SHORTCUT)!;
}

/** The rate the hub's speech models take, in samples per second. */
export const DICTATION_RATE = 16_000;

/**
 * The microphone's samples, at the browser's own rate, as the 16 kHz 16-bit samples the hub takes.
 * Each output sample is the average of the input samples it spans, which also drops what 16 kHz
 * cannot hold; what a block leaves over is kept for the next one, so the cut between blocks does
 * not show in the output.
 */
export class Downsampler {
  private readonly ratio: number;
  private rest = new Float32Array(0);
  /** Output samples produced so far, and input samples dropped from `rest`: each start is computed from both, never summed. */
  private produced = 0;
  private dropped = 0;

  constructor(fromRate: number) {
    this.ratio = fromRate / DICTATION_RATE;
  }

  push(block: Float32Array): Int16Array {
    const input = new Float32Array(this.rest.length + block.length);
    input.set(this.rest);
    input.set(block, this.rest.length);
    const out: number[] = [];
    for (;;) {
      const start = this.produced * this.ratio - this.dropped;
      const end = (this.produced + 1) * this.ratio - this.dropped;
      if (end > input.length) break;
      const from = Math.floor(start);
      const to = Math.max(from + 1, Math.floor(end));
      let sum = 0;
      for (let i = from; i < to; i++) sum += input[i];
      out.push(Math.round(Math.max(-1, Math.min(1, sum / (to - from))) * 0x7fff));
      this.produced++;
    }
    const kept = Math.floor(this.produced * this.ratio - this.dropped);
    this.rest = input.slice(kept);
    this.dropped += kept;
    return Int16Array.from(out);
  }
}
