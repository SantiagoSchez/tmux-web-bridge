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

/**
 * How the composer draws an attachment: the icon of its type and its text, with what its preview and
 * the viewer open: an upload's whole path, or the N of `[Image #N]` (the image Claude Code saved).
 */
export interface MarkerView {
  type: FileType;
  label: string;
  path?: string;
  image?: number;
}

/** `[Image #N]` as an image and `[Pasted text #N …]` as a file, with their text; an uploaded path by its file's name. */
export function markerView(marker: string): MarkerView {
  const name = uploadedName(marker);
  if (name !== null) return { type: fileType(name), label: name, path: marker };
  const image = /^\[Image #(\d+)\]$/.exec(marker);
  if (image) return { type: 'image', label: marker, image: Number(image[1]) };
  return { type: 'file', label: marker };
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
  /** The columns of a row of its text, where Claude Code wraps (Infinity in the older form, which does not say). */
  wrap: number;
  /**
   * Set when this is not the input box but a question's free-text option, the one the cursor is on:
   * what is sent there answers the question. `multi`: a multiple-choice question. `question`: the
   * question's own words, the nearest row with text above its first option, which tells one
   * question, or one part of a question, from another.
   */
  answer?: { multi: boolean; question: string };
}

const RULE = /^─{10,}$/;
// An uploaded name holds only [\w.-] (uploadName), so a path ends where a placeholder starts on the next row.
// Claude Code may wrap a placeholder at its own spaces (one glued to a path has no other place to): a shorter row
// leaves the space as a line break, a full row drops it. \s? takes all three.
const MARKER_BODY = `\\[Image\\s?#\\d+\\]|\\[Pasted\\s?text\\s?#\\d+(?:\\s?\\+\\d+\\s?lines?)?\\]|${UPLOAD_DIR.replace(/[/.]/g, '\\$&')}/[\\w.-]+`;

/** A marker as Claude Code writes it: a placeholder wrapped at its spaces has them back. */
function markerText(m: string): string {
  const p = /^\[(Image|Pasted\s?text)\s?#(\d+)(?:\s?\+(\d+)\s?(lines?))?\]$/.exec(m);
  if (!p) return m;
  return p[1] === 'Image' ? `[Image #${p[2]}]` : `[Pasted text #${p[2]}${p[3] ? ` +${p[3]} ${p[4]}` : ''}]`;
}
const MARKER = new RegExp(`^(${MARKER_BODY})\\s*`);

/** The markers at the start of the box's text, and what follows them. */
function splitMarkers(all: string): { markers: string[]; text: string } {
  const markers: string[] = [];
  let rest = all;
  for (let m = MARKER.exec(rest); m; m = MARKER.exec(rest)) {
    markers.push(markerText(m[1]));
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
  return { top, height: lines.length, left, right, wrap, ...splitMarkers(all.trim()) };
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

/** A cell of a pane's screen, relative to the pane. */
export interface Cell {
  row: number;
  col: number;
}

/** An attachment marker of the box: where it starts and ends in the box's joined text, and the cells of its first and last character. */
export interface MarkerSpan {
  marker: string;
  start: number;
  end: number;
  first: Cell;
  last: Cell;
}

/**
 * The attachments of a box (`findInputBox`) on the pane's rows, for removing one (`seekKeys`,
 * `afterMarker`). `text` is the box's text as Claude Code's cursor walks it: a row as long as the wrap
 * width runs on into the next, a shorter one is followed by a space (the one a path keeps, or the blank
 * cells a placeholder too wide for the row leaves; the screen cannot tell them apart). `rowStart` gives
 * where each row of the box starts in it.
 */
export interface MarkerSpans {
  box: InputBox;
  spans: MarkerSpan[];
  text: string;
  rowStart: Map<number, number>;
}

/** The markers are ASCII and `❯` is one cell wide, so in the box's rows a character is a cell. */
export function markerSpans(box: InputBox, rows: string[]): MarkerSpans | null {
  let text = '';
  const cells: (Cell | null)[] = [];
  const rowStart = new Map<number, number>();
  let previous = -1;
  for (let i = 0; i < box.height; i++) {
    const row = box.top + i;
    const raw = rows[row] ?? '';
    const line = (box.right ? raw.trimEnd().slice(box.left, -1) : raw.slice(box.left)).trimEnd();
    if (i > 0 && previous < box.wrap) {
      text += ' ';
      cells.push(null);
    }
    rowStart.set(row, text.length);
    for (let j = 0; j < line.length; j++) cells.push({ row, col: box.left + j });
    text += line;
    previous = line.length;
  }
  const spans: MarkerSpan[] = [];
  const marker = new RegExp(`(${MARKER_BODY})\\s*`, 'y');
  marker.lastIndex = text.length - text.trimStart().length;
  for (let m = marker.exec(text); m; m = marker.exec(text)) {
    const start = m.index;
    const end = start + m[1].length;
    const first = cells[start];
    const last = cells[end - 1];
    if (!first || !last) return null;
    spans.push({ marker: markerText(m[1]), start, end, first, last });
  }
  return spans.map((s) => s.marker).join('\n') === box.markers.join('\n') ? { box, spans, text, rowStart } : null;
}

/** Where Claude Code's cursor is in the box's text: before the character of its cell, past the last one by the blank cells it is beyond it. */
function cursorIndex(a: MarkerSpans, cursor: Cell): number | null {
  const start = a.rowStart.get(cursor.row);
  if (start === undefined || cursor.col < a.box.left) return null;
  return start + cursor.col - a.box.left;
}

/** The steps of the cursor from `from` to `to` (from ≤ to): a placeholder is one, any other character or blank one each. */
function steps(a: MarkerSpans, from: number, to: number): number {
  let n = 0;
  for (let i = from; i < to; i++) {
    const placeholder = a.spans.find((s) => s.start === i && s.marker.startsWith('['));
    if (placeholder) i = placeholder.end - 1;
    n++;
  }
  return n;
}

/**
 * The arrow keys that take Claude Code's cursor right after the attachment at `index`, as the box's
 * text counts them (one step may be off where a row ends early: `afterMarker` checks it before anything
 * is deleted); null for a cursor outside the box.
 */
export function seekKeys(a: MarkerSpans, cursor: Cell | null, index: number): string | null {
  const span = a.spans[index];
  const at = cursor && cursorIndex(a, cursor);
  if (!span || at === null || at === undefined) return null;
  return at >= span.end ? keySeq('left').repeat(steps(a, span.end, at)) : keySeq('right').repeat(steps(a, at, span.end));
}

/** Claude Code's cursor is right after the attachment at `index`: on the next cell of its last character's row, or the next row's first when it ends its row. */
export function afterMarker(a: MarkerSpans, index: number, cursor: Cell | null): boolean {
  const last = a.spans[index]?.last;
  if (!last || !cursor) return false;
  const endsRow = last.col === a.box.left + a.box.wrap - 1;
  return endsRow ? cursor.row === last.row + 1 && cursor.col === a.box.left : cursor.row === last.row && cursor.col === last.col + 1;
}

/** With the cursor right after it, the keys that delete an attachment (a Backspace for a placeholder, one per character of a path) and take the cursor back to the end of the box. */
export function eraseKeys(marker: string): string {
  return keySeq('backspace').repeat(marker.startsWith('[') ? 1 : [...marker].length) + keySeq('end');
}

/** The longest a seek lasts from its first key, and an erase from its Backspaces (D2 and D3 of the composer's attachments). */
export const REMOVAL_MS = 2000;
/** The longest an erase holds while the box still shows the markers it had before its Backspaces: a screen that has not caught up with them (D3). */
export const ERASE_WAIT_MS = 10_000;
/** A cursor that has moved is looked at once it has stayed this long on a cell. */
export const SEEK_QUIET_MS = 80;
/** The seeks a removal sends before it gives up. */
export const SEEK_TRIES = 4;

/** What a removal sees on each redraw: the pane on screen, its box's markers, their cells (null when unreadable) and Claude Code's cursor. */
export interface RemovalScreen {
  pane: string;
  markers: string[];
  spans: MarkerSpans | null;
  cursor: Cell | null;
}

/**
 * A removal of an attachment on its way: its pane, the marker and its place, the box's markers when it
 * started, when it started, when its Backspaces went (or it gave up: `gaveUp`), the seeks sent, where the
 * cursor was at the last one, and where and since when it was last seen.
 */
export interface Removal {
  pane: string;
  marker: string;
  index: number;
  before: string[];
  started: number;
  erasedAt: number | null;
  gaveUp: boolean;
  tries: number;
  from: Cell | null;
  seen: Cell | null;
  seenAt: number;
}

/**
 * What a step of a removal leaves: its next state (null once it is over), the keys to send now, in how many
 * ms to look again without a redraw, and, on the step that ends it, whether the box showed the attachment gone.
 */
export interface RemovalStep {
  removal: Removal | null;
  send: string;
  wait: number | null;
  gone: boolean;
}

const sameCell = (a: Cell | null, b: Cell | null) => a?.row === b?.row && a?.col === b?.col;

/** A removal of the attachment at `index`, asked by the composer that showed `marker` there; null when the screen holds another one. */
export function startRemoval(s: RemovalScreen | null, index: number, marker: string, now: number): Removal | null {
  if (!s || s.markers[index] !== marker) return null;
  return { pane: s.pane, marker, index, before: s.markers, started: now, erasedAt: null, gaveUp: false, tries: 0, from: null, seen: s.cursor, seenAt: now };
}

/**
 * A step of a removal, on each redraw and when its wait runs out. No seek is sent while the last one may
 * be on its way: it went in one write, so the step waits until the cursor has moved and stayed
 * SEEK_QUIET_MS on a cell. Then it deletes when the cursor is right after the marker, or seeks again, up to
 * SEEK_TRIES. It gives up with End, having deleted nothing, when the cursor has not moved REMOVAL_MS after
 * the start, a seek would send nothing, or the marker is no longer at its place; it then still holds its
 * place for REMOVAL_MS, as End may be on its way. After the Backspaces it ends once the box shows its
 * markers less that one, or REMOVAL_MS after them; while the box still shows the markers it had before
 * them, up to ERASE_WAIT_MS after them. Another pane on screen ends it with nothing sent. Only an end on
 * a box that was read (its spans not null) showing its markers less that one is `gone`: what waits for
 * the removal goes only then.
 */
export function removalStep(r: Removal, s: RemovalScreen | null, now: number): RemovalStep {
  if (s && s.pane !== r.pane) return { removal: null, send: '', wait: null, gone: false };
  if (r.erasedAt !== null) {
    const shown = s?.markers.join('\n');
    // Only a box that was read shows it gone: a redraw without one has no markers either.
    const done = !r.gaveUp && !!s?.spans && shown === r.before.filter((_, i) => i !== r.index).join('\n');
    // The box as it was before the Backspaces: the screen has not caught up with them yet.
    const stale = !r.gaveUp && shown === r.before.join('\n');
    const left = r.erasedAt + (stale ? ERASE_WAIT_MS : REMOVAL_MS) - now;
    if (done || left <= 0) return { removal: null, send: '', wait: null, gone: done };
    return { removal: r, send: '', wait: left, gone: false };
  }
  const giveUp: RemovalStep = { removal: { ...r, erasedAt: now, gaveUp: true }, send: keySeq('end'), wait: REMOVAL_MS, gone: false };
  const left = r.started + REMOVAL_MS - now;
  if (left <= 0) return giveUp;
  const next = { ...r };
  const cursor = s?.cursor ?? null;
  if (!sameCell(cursor, r.seen)) {
    next.seen = cursor;
    next.seenAt = now;
  }
  if (r.tries > 0) {
    if (!next.seen || sameCell(next.seen, r.from)) return { removal: next, send: '', wait: left, gone: false };
    const quiet = now - next.seenAt;
    if (quiet < SEEK_QUIET_MS) return { removal: next, send: '', wait: Math.min(SEEK_QUIET_MS - quiet, left), gone: false };
  }
  const spans = s?.spans;
  if (!s || !spans || spans.spans[r.index]?.marker !== r.marker) return giveUp;
  if (afterMarker(spans, r.index, s.cursor)) return { removal: { ...next, erasedAt: now }, send: eraseKeys(r.marker), wait: REMOVAL_MS, gone: false };
  const keys = next.tries < SEEK_TRIES ? seekKeys(spans, s.cursor, r.index) : null;
  if (!keys) return giveUp;
  return { removal: { ...next, tries: next.tries + 1, from: s.cursor, seen: s.cursor, seenAt: now }, send: keys, wait: left, gone: false };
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
  /**
   * The composer ceded the box to a menu (menuCede) and Claude Code has not been read drawing the key yet:
   * the box still reads empty, and the composer stays off it (CEDE_HOLD_MS at most).
   */
  ceding: boolean;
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
  return { top: option.top, height: option.height, left: option.left, right: 0, wrap: Infinity, markers: [], text, answer: { multi: option.checked !== undefined, question } };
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
 * Once it ceded the box to a menu, not over the box, empty as it may still read, while `ceding`.
 */
export function composerShows(o: ComposerState): InputBox | null {
  if (!o.enabled || !runsClaudeCode(o.pane) || o.pane.inMode || o.scrolledBack || !o.fits) return null;
  const menu = choiceMenu(o.rows);
  if (menu) {
    const at = menu.options.find((option) => option.cursor);
    return at?.free ? answerBox(o.rows, menu, at) : null;
  }
  if (o.ceding) return null;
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

/**
 * How long a composer that ceded the box to a menu stays off it while the box still reads empty: the key
 * goes to the machine and Claude Code's redraw comes back. Ended earlier once the box is read holding text.
 */
export const CEDE_HOLD_MS = 3000;

/** A character that opens one of Claude Code's menus: its commands and skills, or its files. */
export type MenuKey = '/' | '@';

/** The composer cedes Claude Code's box: the text written before the character, and the character, typed after it. */
export interface MenuCede {
  key: MenuKey;
  text: string;
}

/**
 * Whether one input into the composer (its value before, its value and caret after) cedes Claude Code's
 * box to a menu: `/` typed into the empty composer with no attachment in the box (Claude Code opens its
 * commands only at the start of its input, and an attachment's marker comes first), or `@` typed at its
 * end, the composer empty or ending in whitespace. Only one character added at the end, with the caret after it: a selection
 * replaced, text after the caret, a paste of more than one character or a deletion never cede. A `/`
 * after text is a path, an `@` glued to a word an address. Read from the value, not the keydown: an
 * Android keyboard reports no key, and a layout may type `@` with AltGr.
 */
export function menuCede(prev: string, next: string, caret: number, attachments: boolean): MenuCede | null {
  if (caret !== next.length || next.length !== prev.length + 1 || !next.startsWith(prev)) return null;
  const key = next[caret - 1];
  if (key === '/' && prev === '' && !attachments) return { key, text: prev };
  if (key === '@' && (prev === '' || /\s$/.test(prev))) return { key, text: prev };
  return null;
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
  /** The bytes of the tmux prefix of the pane's machine (Ctrl+B: `\x02`), which always goes to tmux. */
  prefix: string;
  /** Claude Code's box holds attachment markers: Backspace from the empty composer removes the last one. */
  attachments: boolean;
  /** It covers a question's free-text option, not Claude Code's box. */
  answer: boolean;
  /** The caret is on its first line, and on its last: no line break before it, and none after it. */
  firstLine: boolean;
  lastLine: boolean;
}

/**
 * Send with Enter (when Claude Code takes it), paste without Enter, send the bytes to the terminal, remove
 * the box's last attachment (`TerminalView` seeks and deletes it), or let the textarea have the key.
 */
export type ComposerKey = { kind: 'send' } | { kind: 'paste' } | { kind: 'terminal'; seq: string } | { kind: 'remove' } | { kind: 'keep' };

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

/** The composer while it cedes the box (`Composer.cede`): its own textarea, which holds the letters typed since. */
export interface CedeKeyContext {
  /** No letter typed since the key. */
  empty: boolean;
  /** Text is selected in it. */
  selection: boolean;
  mac: boolean;
  /** The bytes of the tmux prefix of the pane's machine, which always goes to tmux. */
  prefix: string;
}

/** Hold the bytes for after the key, send them to the terminal now (the tmux prefix), or let the textarea have the key. */
export type CedeKey = { kind: 'hold'; seq: string } | { kind: 'terminal'; seq: string } | { kind: 'keep' };

/**
 * What a key does while the composer cedes the box: the keys `composerKey` sends to Claude Code (Esc,
 * Tab, Ctrl with a letter, and Backspace and the arrows with no letter typed) are held, to reach it after
 * the key in the order they were typed, and Enter is held as a return on a computer and a phone alike:
 * past the cede the owner types on the terminal. The tmux prefix goes at once (it is tmux's, not Claude
 * Code's); letters, Shift+Enter and the editing keys stay the textarea's.
 */
export function cedeKey(e: ComposerKeyEvent, c: CedeKeyContext): CedeKey {
  const keep: CedeKey = { kind: 'keep' };
  if (e.isComposing || e.metaKey) return keep;
  if (e.key === 'Enter') return e.shiftKey || e.ctrlKey || e.altKey ? keep : { kind: 'hold', seq: '\r' };
  // A cede is the box's: no free-text option.
  const k = composerKey(e, { ...c, attachments: false, answer: false, firstLine: true, lastLine: true });
  if (k.kind !== 'terminal') return keep;
  return k.seq === c.prefix ? k : { kind: 'hold', seq: k.seq };
}

/** A key held while ceding, with the length of the letters typed when it was pressed. */
export interface HeldKey {
  at: number;
  seq: string;
}

/**
 * The bytes typed while the composer ceded: its letters with the held keys between them, each at the
 * length the letters had when it was pressed. Letters deleted since can leave a length past their end, or
 * before an earlier key's: the key then goes at the end, or right after that earlier key, never before it.
 */
export function cededKeys(text: string, keys: HeldKey[]): string {
  let out = '';
  let pos = 0;
  for (const k of keys) {
    const at = Math.min(Math.max(k.at, pos), text.length);
    out += text.slice(pos, at) + k.seq;
    pos = at;
  }
  return out + text.slice(pos);
}

/**
 * After the tmux prefix the terminal keeps the keyboard, for a binding that asks for text (a
 * `command-prompt`, a `confirm-before`, a popup), until the bytes it sends are Enter or Esc on
 * their own, which end each of them. An arrow or an Alt+letter starts with Esc and ends nothing.
 */
export function endsPrefixHold(data: string): boolean {
  return data === '\r' || data === '\x1b';
}

/** What a `keydown` said of the line break that may follow it: asked for, dropped, or nothing (`null`). */
export type LineBreakMark = 'asked' | 'dropped' | null;

/**
 * The mark a `keydown` leaves for the line break the textarea may insert after it. `kept`: the
 * composer let the key through (`composerKey` or `cedeKey` kept it); a key it handled is cancelled, and
 * no line break follows. A kept Enter with Shift or Ctrl asks for its line break, also while the
 * keyboard composes; another kept Enter, not composing (held down, with Cmd), drops it. A plain Enter
 * while composing leaves none: the line break that follows is the phone keyboard's Enter.
 */
export function lineBreakMark(e: ComposerKeyEvent, kept: boolean): LineBreakMark {
  if (!kept || e.key !== 'Enter') return null;
  if (e.shiftKey || e.ctrlKey) return 'asked';
  return e.isComposing ? null : 'dropped';
}

/**
 * What the composer does with an input about to happen (`beforeinput`): a line break asked for is the
 * textarea's, a dropped one is cancelled, and one no key accounted for is Enter (cancelled, and Enter's
 * action runs). Any other input, a paste included, is inserted.
 */
export function lineBreakAction(mark: LineBreakMark, inputType: string): 'insert' | 'cancel' | 'enter' {
  if (inputType !== 'insertLineBreak' && inputType !== 'insertParagraph') return 'insert';
  if (mark === 'asked') return 'insert';
  return mark === 'dropped' ? 'cancel' : 'enter';
}

/**
 * What a key does in the composer. Enter sends, on a phone as on a computer; from an empty composer
 * it is Enter for the terminal, which sends the box's attachments alone. During a keyboard's
 * composition it is kept, and the composer catches the line break it then inserts (`Composer`'s
 * `beforeinput`). Shift+Enter is a new line, Ctrl+Enter stays in the composer (the browser adds no
 * line), Alt+Enter pastes without Enter. Esc, Tab, Shift+Tab and Ctrl with a letter go to the
 * terminal, so Claude Code still gets its keys; off a Mac, Ctrl keeps the editing keys (`keepsCtrl`), on a Mac Cmd has them and every Ctrl+letter goes,
 * Ctrl+V included (Claude Code reads the Mac's clipboard). ↑, ↓ and Backspace go only from an empty
 * composer: ↑ and ↓ never when repeating, the history one press at a time; Backspace, held too, removes
 * the box's last attachment whole (one at a time: `TerminalView` drops a removal asked while one runs),
 * and is a Backspace for the terminal when the box holds none. Over a question's free-text option, ↑ on
 * the first line and ↓ on the last go also with text, with nothing selected and not repeating: they move
 * to the next option (the composer writes its text into the option first), and Tab and Shift+Tab go
 * with ↑ before them, since Claude Code's Tab does nothing on a free-text option holding text. The machine's tmux prefix
 * always goes, before the Ctrl keys the composer keeps (`ctrlSeq`).
 */
export function composerKey(e: ComposerKeyEvent, c: ComposerKeyContext): ComposerKey {
  if (e.isComposing || e.metaKey) return KEEP;
  if (e.key === 'Enter') {
    if (e.shiftKey || e.ctrlKey) return KEEP;
    if (e.altKey) return { kind: 'paste' };
    if (!c.empty) return { kind: 'send' };
    // Nothing to paste: Enter for Claude Code, which sends the attachments in its box alone, once.
    return e.repeat ? KEEP : terminal('\r');
  }
  if (e.key === 'Escape') return terminal(keySeq('esc'));
  if (e.key === 'Tab' && !e.ctrlKey && !e.altKey) {
    const tab = keySeq(e.shiftKey ? 'shiftTab' : 'tab');
    // Over a free-text option, which the composer fills before the key goes, ↑ first: Tab does nothing on one holding text.
    return terminal(c.answer ? keySeq('up') + tab : tab);
  }
  if (c.answer && !c.selection && !e.repeat && !e.ctrlKey && !e.altKey && !e.shiftKey) {
    if (e.key === 'ArrowUp' && c.firstLine) return terminal(keySeq('up'));
    if (e.key === 'ArrowDown' && c.lastLine) return terminal(keySeq('down'));
  }
  if (c.empty && !e.ctrlKey && !e.altKey && !e.shiftKey) {
    if (e.key === 'Backspace') return c.attachments ? { kind: 'remove' } : terminal(keySeq('backspace'));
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
