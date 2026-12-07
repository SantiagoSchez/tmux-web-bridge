// The composer: the panel's own text field laid over Claude Code's input box. What is written
// there stays in the browser until it is sent in one paste (POST /api/paste). This module holds
// what the panel decides and the hub agrees on: where the box is on screen, when the composer
// shows, what each key does in it, and its limits. Plain functions: imported by web and server.

import { type ChoiceMenu, choiceMenu, type MenuOption } from './choices.js';
import { dictationSubmits } from './dictation.js';
import { type FileType, fileType } from './file-types.js';
import { applyMods, keySeq } from './keybar.js';
import { runsClaudeCode } from './panes.js';
import type { PaneInfo } from './types.js';

/** Where the panel uploads files for Claude (POST /api/upload): a path under it in the box is an attachment. */
export const UPLOAD_DIR = '/tmp/twb-uploads';

/**
 * The name of a file uploaded at `at` with the random `tag` (4 hex digits): "20261017-190512-3fa2-captura.png".
 * Unique, and a plain name nobody has to quote in a shell or a prompt. `uploadedName` reads it back.
 */
export function uploadName(raw: string | undefined, at: Date, tag: string): string {
  const base =
    (raw ?? '')
      .split(/[\\/]/)
      .pop()!
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^\w.-]+/g, '_')
      .replace(/^\.+/, '')
      .slice(-80) || 'fichero';
  const stamp = at.toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
  return `${stamp}-${tag}-${base}`;
}

/** The prefix `uploadName` puts before the file's own name, when something follows it. */
const UPLOAD_PREFIX = /^\d{8}-\d{6}-[0-9a-f]{4}-(?=.)/;

/**
 * The file's own name in a path the panel uploaded, without the folder and the prefix of its upload;
 * null for any other text. A path Claude Code partly deleted gives what is left, never an empty name.
 */
export function uploadedName(path: string): string | null {
  if (!path.startsWith(`${UPLOAD_DIR}/`) || path.length === UPLOAD_DIR.length + 1) return null;
  return path.slice(UPLOAD_DIR.length + 1).replace(UPLOAD_PREFIX, '');
}

/** How the composer draws an attachment marker: the icon of its type, its text, and an upload's whole path for the hover. */
export interface MarkerView {
  type: FileType;
  label: string;
  path?: string;
}

/** `[Image #N]` as an image and `[Pasted text #N …]` as a file, with their text; an uploaded path by its file's name. */
export function markerView(marker: string): MarkerView {
  const name = uploadedName(marker);
  if (name !== null) return { type: fileType(name), label: name, path: marker };
  return { type: marker.startsWith('[Image #') ? 'image' : 'file', label: marker };
}

/**
 * Where the composer's text starts after the markers (as `findInputBox` gives them), in a text area
 * `textCols` columns wide: each marker takes its icon's two columns, its label and a space. Taking the
 * whole row or more, they get a row of their own, and the text starts on the next one.
 */
export function markerLayout(markers: string[], textCols: number): { cols: number; ownRow: boolean } {
  const cols = markers.reduce((n, m) => n + 2 + [...markerView(m).label].length + 1, 0);
  return { cols, ownRow: cols > 0 && cols >= textCols };
}

/** The longest text the composer sends at once; the hub refuses a longer one. */
export const COMPOSER_MAX_CHARS = 20_000;

/** Claude Code's input box as drawn on a pane's screen, relative to the pane. */
export interface InputBox {
  /** First row of the text area. */
  top: number;
  /** Rows of the text area. */
  height: number;
  /** First column of the text area (after `❯ `, or `│ > ` in the older form). */
  left: number;
  /** Columns the box keeps at its right (the older form's ` │`). */
  right: number;
  /** The attachment markers at its start: `[Image #N]`, `[Pasted text #N +M lines]`, an uploaded path. */
  markers: string[];
  /** What follows the markers: a row as long as the wrap width runs on into the next one, any other row ends a line. */
  text: string;
  /**
   * Set when this is not the input box but a question's free-text option, the one the cursor is on:
   * what is sent there answers the question. `multi`: a multiple-choice question. `question`: the
   * question's own words, the nearest row with text above its first option, which tells one
   * question, or one part of a question, from another.
   */
  answer?: { multi: boolean; question: string };
}

const RULE = /^─{10,}$/;
const MARKER = new RegExp(`^(\\[Image #\\d+\\]|\\[Pasted text #\\d+(?: \\+\\d+ lines?)?\\]|${UPLOAD_DIR.replace(/[/.]/g, '\\$&')}/\\S+)\\s*`);

/** The markers at the start of the box's text, and what follows them. */
function splitMarkers(all: string): { markers: string[]; text: string } {
  const markers: string[] = [];
  let rest = all;
  for (let m = MARKER.exec(rest); m; m = MARKER.exec(rest)) {
    markers.push(m[1]);
    rest = rest.slice(m[0].length);
  }
  return { markers, text: rest.trimEnd() };
}

/**
 * The box's text from its rows: a row as long as `wrap` (where Claude Code wraps) continues on
 * the next one without a line break, so a long uploaded path wrapped in a narrow box stays one marker.
 */
function box(top: number, lines: string[], left: number, right: number, wrap = Infinity): InputBox {
  let all = '';
  lines.forEach((l, i) => {
    const line = l.trimEnd();
    all += i === 0 || [...lines[i - 1].trimEnd()].length >= wrap ? line : `\n${line}`;
  });
  return { top, height: lines.length, left, right, ...splitMarkers(all.trim()) };
}

/**
 * The box whose closing rule is at `end`, in the current form: a rule, a row starting with `❯` and
 * a space (a no-break one in Claude Code 2.1), rows starting with two spaces (or empty), and the rule.
 */
function currentForm(rows: string[], end: number): InputBox | null {
  for (let first = end - 1; first > 0; first--) {
    const row = rows[first];
    // \s takes the no-break space too.
    if (/^❯(?:\s|$)/.test(row)) {
      if (!RULE.test(rows[first - 1].trimEnd())) return null;
      const lines = rows.slice(first, end).map((r) => r.slice(2));
      // Claude Code wraps the text four columns short of its rule: the `❯ ` gutter and two free at the right.
      return box(first, lines, 2, 0, [...rows[end].trimEnd()].length - 4);
    }
    if (row.trimEnd() !== '' && !row.startsWith('  ')) return null;
  }
  return null;
}

/** The box whose bottom border is at `end`, in the older form: `╭─╮`, `│ > … │` and `│   … │` rows, `╰─╯`. */
function olderForm(rows: string[], end: number): InputBox | null {
  for (let first = end - 1; first > 0; first--) {
    const row = rows[first].trimEnd();
    if (!row.startsWith('│') || !row.endsWith('│')) return null;
    if (row.startsWith('│ > ')) {
      if (!/^╭─+╮$/.test(rows[first - 1].trimEnd())) return null;
      const lines = rows.slice(first, end).map((r) => r.trimEnd().slice(4, -1));
      return box(first, lines, 4, 2);
    }
  }
  return null;
}

/**
 * Claude Code's input box on the rows of a pane (the cells written faint, its placeholder,
 * already blank), or null: the lowest one, in either form, or nothing when it is drawn some
 * other way. A permission's rule is followed by no `❯` row, and a past prompt in the
 * conversation has no rules around it, so neither is a box.
 */
export function findInputBox(rows: string[]): InputBox | null {
  for (let end = rows.length - 1; end > 1; end--) {
    const row = rows[end].trimEnd();
    const found = RULE.test(row) ? currentForm(rows, end) : /^╰─+╯$/.test(row) ? olderForm(rows, end) : null;
    if (found) return found;
  }
  return null;
}

/** What decides whether the composer shows over a pane. */
export interface ComposerState {
  /** The device's preference «Campo de texto propio». */
  enabled: boolean;
  pane: Pick<PaneInfo, 'command' | 'inMode'>;
  /** The panel scrolled the pane back (a full-screen program does not report it). */
  scrolledBack: boolean;
  /** The tmux window fits the terminal (see `windowFits`): otherwise tmux shows part of it, at an offset the panel does not know. */
  fits: boolean;
  /** The pane's rows, as `findInputBox` takes them. */
  rows: string[];
  /** The composer's own send is on its way: the box may hold the text being sent, which the composer keeps covering. */
  sending: boolean;
}

/**
 * A question's free-text option as the composer covers it: from its label on, its text being its rows
 * joined, without the ` ✔` Claude Code writes after a chosen answer (at the end of its first row).
 */
function answerBox(rows: string[], menu: ChoiceMenu, option: MenuOption): InputBox {
  const text = rows
    .slice(option.top, option.top + option.height)
    .map((r, i) => (i === 0 ? r.slice(option.left) : r).replace(/\s+✔\s*$/, '').trim())
    .filter(Boolean)
    .join(' ');
  const question = rows.slice(0, menu.options[0].top).findLast((r) => r.trim())?.trim() ?? '';
  return { top: option.top, height: option.height, left: option.left, right: 0, markers: [], text, answer: { multi: option.checked !== undefined, question } };
}

/**
 * The choice menu whose options take taps, or null: `choiceMenu` with no input box under its last
 * option. Claude Code draws a menu in the box's place, while a numbered message the owner sent
 * (`❯ 1. …`, `  2. …`) reads as a menu with its cursor, above the empty box.
 */
export function tappableMenu(rows: string[]): ChoiceMenu | null {
  const menu = choiceMenu(rows);
  if (!menu) return null;
  const last = menu.options[menu.options.length - 1];
  const box = findInputBox(rows);
  return box && box.top >= last.top + last.height ? null : menu;
}

/**
 * What the composer covers, or null when it does not show: only over Claude Code at its live end.
 * With a choice menu on screen, only over a question's free-text option under the cursor, with the
 * text it holds. Otherwise over the input box, only while it holds nothing after its markers: it
 * never takes the box's text, and while the box holds some the keys go to the terminal. While its
 * own send is on its way, the box holding the sent text is still its box, so the text never shows.
 */
export function composerShows(o: ComposerState): InputBox | null {
  if (!o.enabled || !runsClaudeCode(o.pane) || o.pane.inMode || o.scrolledBack || !o.fits) return null;
  const menu = choiceMenu(o.rows);
  if (menu) {
    const at = menu.options.find((option) => option.cursor);
    return at?.free ? answerBox(o.rows, menu, at) : null;
  }
  const box = findInputBox(o.rows);
  return box && (box.text === '' || o.sending) ? box : null;
}

/**
 * Whether the screen shows Claude Code's input box holding text the composer is not sending
 * (pasted without Enter, typed from another device), read at the terminal's size: the composer
 * steps aside at once, during the hold after a resize too (composerHides).
 */
export function composerYields(o: ComposerState): boolean {
  if (!runsClaudeCode(o.pane) || o.pane.inMode || o.scrolledBack || !o.fits || o.sending) return false;
  const box = findInputBox(o.rows);
  return box !== null && box.text !== '';
}

/**
 * Whether the composer's text gets Enter (POST /api/paste): what a dictation would get (dictationSubmits),
 * and also Claude Code working, which queues it, when `rows`, the pane's screen read right before,
 * show its input box. A permission shows a few seconds before the kit marks it, and an Enter would
 * accept it: Claude Code draws it, as a question, in the box's place. A numbered message of the
 * owner's above the box reads as a menu (choiceMenu) and is none, so a menu alone decides nothing.
 */
export function composerSubmits(send: boolean, pane: Pick<PaneInfo, 'state' | 'command' | 'inMode'> | null, text: string, rows: string[]): boolean {
  if (dictationSubmits(send, pane, text)) return true;
  if (!send || !pane || pane.state !== 'busy' || pane.inMode || !runsClaudeCode(pane) || text.trim() === '') return false;
  return findInputBox(rows) !== null;
}

/** How long a shown composer waits for its missing box: a redraw Claude Code writes in two parts does not hide it. */
export const MISSING_HIDE_MS = 100;

/** How long after the terminal's last resize a shown composer waits for its box: tmux taking the new size, then Claude Code redrawing. */
export const RESIZE_HOLD_MS = 3000;

/** A shown composer whose empty box is missing, and the terminal around it. */
export interface ComposerMiss {
  /** How long no empty box has been found. */
  missingMs: number;
  /** How long since the terminal last changed size (Infinity if it never did). */
  resizedMs: number;
  /** The screen shows Claude Code's box holding text (composerYields), not a screen still being drawn. */
  boxText: boolean;
}

/**
 * Whether a shown composer whose box is missing hides now. After a resize (the phone keyboard
 * coming up or going away) the pane's geometry the panel has is the old one until the hub polls
 * again, and once tmux has the new size Claude Code clears its screen and draws it again: the box
 * cannot be found meanwhile, so the composer holds, with its text and the keyboard, until
 * RESIZE_HOLD_MS have passed since the resize. A box read holding text is no redraw: the composer
 * never covers the box's text, so it hides whatever the hold.
 */
export function composerHides(m: ComposerMiss): boolean {
  if (m.missingMs < MISSING_HIDE_MS) return false;
  return m.boxText || m.resizedMs >= RESIZE_HOLD_MS;
}

/**
 * How long until a shown composer whose box is missing reads the screen again (composerHides then
 * decides): at the hold's end after a resize, when the redraw that would call it again is the one
 * awaited; otherwise once MISSING_HIDE_MS have passed since the box went missing, a box holding text
 * included, since no redraw may come.
 */
export function composerRecheckMs(m: ComposerMiss): number {
  if (m.resizedMs < RESIZE_HOLD_MS && !m.boxText) return RESIZE_HOLD_MS - m.resizedMs;
  return Math.max(0, MISSING_HIDE_MS - m.missingMs);
}

/** The parts of a keydown the composer reads (a DOM KeyboardEvent has them all). */
export interface ComposerKeyEvent {
  key: string;
  code: string;
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  metaKey: boolean;
  isComposing: boolean;
  /** The key is held down and repeating. */
  repeat: boolean;
}

/** The composer when the key is pressed. */
export interface ComposerKeyContext {
  /** It holds no text (the fixed markers do not count). */
  empty: boolean;
  /** Text is selected in it. */
  selection: boolean;
  mac: boolean;
  /** A touch device: Enter is a new line, and the send button sends. */
  touch: boolean;
  /** The bytes of the tmux prefix of the pane's machine (Ctrl+B: `\x02`), which always goes to tmux. */
  prefix: string;
}

/** Send with Enter (when Claude Code takes it), paste without Enter, send the bytes to the terminal, or let the textarea have the key. */
export type ComposerKey = { kind: 'send' } | { kind: 'paste' } | { kind: 'terminal'; seq: string } | { kind: 'keep' };

const KEEP: ComposerKey = { kind: 'keep' };
const terminal = (seq: string): ComposerKey => ({ kind: 'terminal', seq });

/** Off a Mac, the Ctrl+letters the composer keeps: select all, paste, undo and redo, and copy and cut while text is selected. */
function keepsCtrl(letter: string, selection: boolean): boolean {
  return 'avzy'.includes(letter) || (selection && 'cx'.includes(letter));
}

/**
 * The bytes of a Ctrl combination with a letter or Space, or null for any other key. The letter is
 * read by its key position (`code`), so other keyboard layouts behave as a Latin one.
 */
export function ctrlSeq(e: ComposerKeyEvent): string | null {
  if (!e.ctrlKey || e.altKey || e.metaKey) return null;
  if (e.code === 'Space') return '\x00';
  const letter = /^Key([A-Z])$/.exec(e.code)?.[1].toLowerCase() ?? (/^[a-z]$/i.test(e.key) ? e.key.toLowerCase() : null);
  return letter ? applyMods(letter, true, false) : null;
}

/**
 * After the tmux prefix the terminal keeps the keyboard, for a binding that asks for text (a
 * `command-prompt`, a `confirm-before`, a popup), until the bytes it sends are Enter or Esc on
 * their own, which end each of them. An arrow or an Alt+letter starts with Esc and ends nothing.
 */
export function endsPrefixHold(data: string): boolean {
  return data === '\r' || data === '\x1b';
}

/**
 * What a key does in the composer. Enter sends (a new line on a touch device, and during a
 * keyboard's composition); from an empty composer it is Enter for the terminal, which sends the
 * box's attachments alone. Shift+Enter is a new line, Alt+Enter pastes without Enter. Esc, Tab,
 * Shift+Tab and Ctrl with a letter go to the terminal, so Claude Code still gets its keys; off a
 * Mac, Ctrl keeps the editing keys (`keepsCtrl`), on a Mac Cmd has them and every Ctrl+letter goes,
 * Ctrl+V included (Claude Code reads the Mac's clipboard). ↑, ↓ and Backspace go only from an empty
 * composer: ↑ and ↓ never when repeating, the history one press at a time; a held Backspace goes on
 * after the composer's text, deleting the attachment markers one by one. The machine's tmux prefix always goes, before the Ctrl keys the composer keeps (`ctrlSeq`).
 */
export function composerKey(e: ComposerKeyEvent, c: ComposerKeyContext): ComposerKey {
  if (e.isComposing || e.metaKey) return KEEP;
  if (e.key === 'Enter') {
    if (c.touch || e.shiftKey || e.ctrlKey) return KEEP;
    if (e.altKey) return { kind: 'paste' };
    if (!c.empty) return { kind: 'send' };
    // Nothing to paste: Enter for Claude Code, which sends the attachments in its box alone, once.
    return e.repeat ? KEEP : terminal('\r');
  }
  if (e.key === 'Escape') return terminal(keySeq('esc'));
  if (e.key === 'Tab' && !e.ctrlKey && !e.altKey) return terminal(keySeq(e.shiftKey ? 'shiftTab' : 'tab'));
  if (c.empty && !e.ctrlKey && !e.altKey && !e.shiftKey) {
    if (e.key === 'Backspace') return terminal(keySeq('backspace'));
    if (e.repeat) return KEEP;
    if (e.key === 'ArrowUp') return terminal(keySeq('up'));
    if (e.key === 'ArrowDown') return terminal(keySeq('down'));
  }
  const seq = ctrlSeq(e);
  if (!seq) return KEEP;
  if (seq === c.prefix) return terminal(seq);
  // Ctrl+Space is the input method's switch when it is not the prefix.
  if (seq === '\x00') return KEEP;
  // The letter back from its control byte (0x01 is a): what keepsCtrl checks.
  const letter = String.fromCharCode(seq.charCodeAt(0) + 96);
  if (!c.mac && keepsCtrl(letter, c.selection)) return KEEP;
  return terminal(seq);
}
