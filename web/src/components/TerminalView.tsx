import { ClipboardAddon, type ClipboardSelectionType, type IClipboardProvider } from '@xterm/addon-clipboard';
import { FitAddon } from '@xterm/addon-fit';
import { Unicode11Addon } from '@xterm/addon-unicode11';
import { WebLinksAddon } from '@xterm/addon-web-links';
import { WebglAddon } from '@xterm/addon-webgl';
import { api } from '../api';
import { fileLinkProvider, screenCell, type ScreenCell } from '../fileLinks';
import { imageLinkProvider, prefetchRefContext, refLinkProvider } from '../refLinks';
import { columnDrag } from '../columns';
import { canHover, hidePeek, PEEK_DELAY, peekFile } from './FilePeek';
import { openExplorer, openFile } from './Files';
import { type IBufferRange, type ILink, type ILinkProvider, Terminal } from '@xterm/xterm';
import '@xterm/xterm/css/xterm.css';
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { ClaudeImageResult, HostInfo, PaneInfo, SessionInfo, TrelloCardUrl, WindowInfo } from '../../../shared/types';
import { cleanCopy } from '../../../shared/copy';
import { arrowsTo, questionTabs } from '../../../shared/choices';
import { CEDE_HOLD_MS, type InputBox, RESIZE_HOLD_MS, composerHides, composerRecheckMs, composerShows, composerYields, ctrlSeq, endsPrefixHold, findInputBox, markerSpans, markerView, type Removal, type RemovalScreen, removalStep, startRemoval, tappableMenu } from '../../../shared/composer';
import { paneAt, runsClaudeCode, terminalActions, windowFits, windowSize } from '../../../shared/panes';
import { hyperlinkTarget } from '../../../shared/paths';
import { AT_END, scrollBack } from '../../../shared/scroll-back';
import { clickReport, tapAction } from '../../../shared/tap';
import { applyMods, DEFAULT_KEYBAR, defaultLabel, describe, KEYBAR_SCALE_DEFAULT, keySeq, type KeybarButton } from '../../../shared/keybar';
import { SENTINEL, typedDiff } from '../../../shared/typing';
import { INITIAL_RENDERER, nextRenderer, type RendererEvent, WEBGL_STEADY_MS } from '../../../shared/renderer';
import { isTouch, prefs } from '../prefs';
import { isMac } from '../shortcuts';
import { dictating, dictationEnded } from '../dictation';
import { composerOf } from '../composer';
import { clientId, findWindow, hubSettings, terminalFocus, toast } from '../state';
import type { FileOrigin } from '../windowTabs';
import { appearance, TERM_THEMES } from '../theme';
import { CONNECT_TIMEOUT_MS, hub, PROBE_MS } from '../ws';
import { AttachButton } from './Attach';
import { type AreaBox, ChoiceAreas, type ChoiceAreasState } from './ChoiceAreas';
import { Composer, type ComposerPlace } from './Composer';
import { MicButton } from './Mic';
import { IconClose, IconEnd, IconPageDown, IconPageUp } from './icons';

interface Props {
  above?: ComponentChildren;
  host: HostInfo;
  session: SessionInfo;
  window: WindowInfo;
  pane: PaneInfo;
}

const FONT_FAMILY = '"TWB Mono", "TWB Symbols", ui-monospace, Menlo, "Roboto Mono", monospace';

/**
 * xterm measures its cells when it opens: with the web font still loading it would
 * size them for the fallback font. Wait for both weights (at most 3 s).
 */
const fontsReady: Promise<unknown> = Promise.race([
  Promise.all([document.fonts.load('16px "TWB Mono"'), document.fonts.load('bold 16px "TWB Mono"')]),
  new Promise((r) => setTimeout(r, 3000)),
]).catch(() => {});

/**
 * A terminal shown or a window opened takes the keyboard on a computer, unless a sheet or a
 * dialog has it: every one is a `Sheet` (aria-modal), and the page below it is not inert.
 */
function takeFocus(term: Terminal | null): void {
  if (isTouch || !term || document.querySelector('[aria-modal="true"]')) return;
  term.focus();
}

/** Bytes of the tmux prefix key (C-a → 0x01). */
function prefixBytes(prefix: string | undefined): string {
  const m = /^C-(.)$/.exec(prefix ?? '');
  if (m) return String.fromCharCode(m[1].toLowerCase().charCodeAt(0) & 0x1f);
  if (prefix === 'C-Space') return '\x00';
  return '\x02';
}

type Mod = 'ctrl' | 'alt';
/** Text and its Enter in one write would read as a paste in Claude Code: the Enter goes a moment later. */
const ENTER_DELAY_MS = 80;
/** A new line without sending (Ctrl+J), what Ghostty's shift+enter sends: Claude Code breaks the line. */
const NEWLINE = '\n';
/** The longest the composer covers Claude Code's box while its send waits for the hub. */
const SEND_COVER_MS = 5000;
/** After the hub pressed Enter, the longest the composer covers the box while Claude Code empties it. */
const SENT_COVER_MS = 1000;

/** The path of the image Claude Code saved for `[Image #N]` in a pane, asked to the hub. */
function imagePath(at: FileOrigin, n: number): Promise<string> {
  return api<ClaudeImageResult>(`/api/claude-image?${new URLSearchParams({ host: at.host, pane: at.pane ?? '', n: String(n) })}`).then((r) => r.path);
}

/** What a hover found, for a minute: crossing the same placeholder again does not ask the machine again. */
const hoverPaths = new Map<string, { at: number; path: Promise<string> }>();
function hoverPath(at: FileOrigin, n: number): Promise<string> {
  const key = `${at.host}\n${at.pane}\n${n}`;
  const hit = hoverPaths.get(key);
  if (hit && Date.now() - hit.at < 60_000) return hit.path;
  const path = imagePath(at, n);
  hoverPaths.set(key, { at: Date.now(), path });
  path.catch(() => hoverPaths.delete(key));
  return path;
}

/**
 * Desktop shortcuts, as Ghostty sends them on the Mac. Cmd+← is Home and not Ctrl+A,
 * which is the tmux prefix; Option keeps typing macOS characters ({ } [ ] \ | @ #
 * on a Spanish keyboard), so only its word motions are mapped.
 */
function macShortcut(e: KeyboardEvent): string | null {
  if (e.metaKey && !e.ctrlKey && !e.altKey) {
    if (e.key === 'ArrowLeft') return '\x1b[H';
    if (e.key === 'ArrowRight') return '\x05';
    if (e.key === 'Backspace') return '\x15';
  }
  if (e.altKey && !e.metaKey && !e.ctrlKey) {
    if (e.key === 'ArrowLeft') return '\x1bb';
    if (e.key === 'ArrowRight') return '\x1bf';
    if (e.key === 'Backspace') return '\x1b\x7f';
  }
  if (e.key === 'Enter' && e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) return NEWLINE;
  return null;
}

/**
 * Ctrl+V or Ctrl+Shift+V, without Alt or Cmd: the paste key of Linux and Windows. Also by
 * keyCode, as xterm.js reads it: with a Cyrillic or Greek layout `key` is that layout's letter.
 */
function isPasteKey(e: KeyboardEvent): boolean {
  return e.ctrlKey && !e.altKey && !e.metaKey && (e.key.toLowerCase() === 'v' || e.keyCode === 86);
}

async function copyText(text: string, asIs?: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    // Cleaned up: the notice offers what was on screen.
    const action = asIs === undefined || asIs === text ? undefined : { label: 'Copiar tal cual', run: () => void copyText(asIs) };
    toast(`Copiado al portapapeles (${text.length} caracteres)`, 'info', action);
  } catch {
    toast('El navegador no ha dejado copiar al portapapeles', 'error');
  }
}

/**
 * Copies what was selected in the terminal, without the line breaks Claude Code puts at its
 * width nor its quote bars and indent (cleanCopy).
 * @param firstCol the column where the selection starts, when it is known.
 */
function copyFromTerminal(term: Terminal, text: string, firstCol?: number): Promise<void> {
  return copyText(cleanCopy(text, term.cols, firstCol), text);
}

/**
 * OSC 52: tmux (set-clipboard on) sends what you copy in it to the terminal; this
 * puts it on the browser's clipboard. Reading the clipboard from the pane is denied.
 */
let lastCopy = { text: '', at: 0 };
function clipboardProvider(term: Terminal): IClipboardProvider {
  return {
    readText: () => '',
    writeText: async (_sel: ClipboardSelectionType, text: string) => {
      if (!text) return;
      // One copy in tmux can emit OSC 52 more than once (set-clipboard + tmux-yank): act once.
      if (text === lastCopy.text && Date.now() - lastCopy.at < 1500) return;
      lastCopy = { text, at: Date.now() };
      await copyFromTerminal(term, text);
    },
  };
}

/**
 * Paints the terminal with WebGL when the browser allows it, and with the DOM otherwise or
 * after its context is lost: when to try WebGL again is nextRenderer's (shared/renderer.ts).
 * Call once the terminal is open in `el`. Returns what releases the WebGL context, to run
 * before the terminal is disposed: the addon leaves it to the garbage collector, and Chrome
 * drops the oldest context past 16 live ones.
 */
function paintWithWebgl(term: Terminal, el: HTMLElement): () => void {
  let state = INITIAL_RENDERER;
  let addon: WebglAddon | null = null;
  let disposed = false;
  /** Feeds `steady` once WebGL has painted for a while without a loss. */
  let steady: ReturnType<typeof setTimeout> | undefined;
  const step = (e: RendererEvent) => {
    const was = state.mode;
    state = nextRenderer(state, e);
    if (state.mode === 'try' && was !== 'try') load();
  };
  function load() {
    let next: WebglAddon | undefined;
    try {
      // Both throw without WebGL2 (the constructor on Safari before 16, loading elsewhere).
      next = new WebglAddon();
      term.loadAddon(next);
    } catch {
      // The DOM renderer stays: a supported case, with nothing to report.
      next?.dispose();
      return step('failed');
    }
    addon = next;
    // Fired when the browser has not given the context back after 3 s: back to the DOM, and
    // WebGL again once the page is in front (now, if it already is: on a phone the addon's
    // timer may only run after the page came back).
    next.onContextLoss(() => {
      if (disposed || addon !== next) return;
      clearTimeout(steady);
      addon = null;
      next.dispose();
      step('lost');
      if (document.visibilityState === 'visible') step('front');
    });
    step('loaded');
    steady = setTimeout(() => !disposed && step('steady'), WEBGL_STEADY_MS);
  }
  const onVisible = () => {
    if (!disposed && document.visibilityState === 'visible') step('front');
  };
  // The atlas keeps each glyph as first drawn: a font that arrives later (a «TWB Symbols»
  // face loads when one of its characters is first drawn) would leave the fallback glyph.
  const onFontLoaded = () => addon?.clearTextureAtlas();
  document.addEventListener('visibilitychange', onVisible);
  document.fonts.addEventListener('loadingdone', onFontLoaded);
  load();
  return () => {
    disposed = true;
    clearTimeout(steady);
    document.removeEventListener('visibilitychange', onVisible);
    document.fonts.removeEventListener('loadingdone', onFontLoaded);
    if (!addon) return;
    for (const canvas of el.querySelectorAll<HTMLCanvasElement>('.xterm-screen canvas')) {
      canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
    }
    addon.dispose();
    addon = null;
  };
}

/** Applies sticky Ctrl/Alt to what the soft keyboard typed. */
function withMods(data: string, mods: Set<Mod>): string {
  return applyMods(data, mods.has('ctrl'), mods.has('alt'));
}

/** Keys of a hardware keyboard (tablet, Bluetooth) that the input proxy forwards as escape sequences. */
const SPECIAL_KEYS: Record<string, string> = {
  Enter: '\r',
  Tab: '\t',
  Escape: '\x1b',
  ArrowUp: '\x1b[A',
  ArrowDown: '\x1b[B',
  ArrowRight: '\x1b[C',
  ArrowLeft: '\x1b[D',
  Home: '\x1b[H',
  End: '\x1b[F',
  PageUp: '\x1b[5~',
  PageDown: '\x1b[6~',
  Delete: '\x1b[3~',
};

/** How long a deletion waits for the keyboard's replacement word (see bindInputProxy). */
const REPLACE_WAIT_MS = 60;

/**
 * Typing on a phone. Android keyboards (Gboard...) compose each word and xterm.js
 * only receives it when the word is committed: letters show up late and some get
 * lost when the keyboard corrects or predicts. Instead, a plain textarea takes the
 * keyboard and every change is sent at once as a diff (typedDiff) against what was
 * sent before. The zero-width sentinel keeps the field non-empty, so the keyboard's
 * backspace always produces an event.
 */
function bindInputProxy(el: HTMLTextAreaElement, send: (d: string) => void, mods: () => Set<Mod>, clearMods: () => void): () => void {
  /** The field as the terminal has it (typedDiff may keep a letter's case). */
  let sent = SENTINEL;
  /** The field's last value seen. */
  let field = SENTINEL;
  let composing = false;
  /** A deletion held back in case the keyboard is replacing the word (see onInput). */
  let pending: ReturnType<typeof setTimeout> | undefined;
  const reset = () => {
    clearTimeout(pending);
    pending = undefined;
    el.value = SENTINEL;
    sent = field = SENTINEL;
    el.setSelectionRange(1, 1);
  };
  reset();

  /** Sends what changed from `sent` to the field's current value. */
  const flush = () => {
    clearTimeout(pending);
    pending = undefined;
    const v = el.value;
    const diff = typedDiff(sent, v);
    let added = diff.added;
    const m = mods();
    if (m.size && added.length === 1) {
      added = withMods(added, m);
      clearMods();
    }
    const out = '\x7f'.repeat(diff.removed) + added;
    if (out) send(out);
    sent = diff.sent;
    field = v;
    // Start over between words (never mid-composition): keeps the field short and the sentinel in place.
    if (!composing && (!v.startsWith(SENTINEL) || v.length > 40 || /[\s\r\n]$/.test(v))) reset();
  };

  const onInput = () => {
    const v = el.value;
    field = v;
    // When Gboard autocorrects a word ("claude" into "Claude") it may delete it first
    // and then insert the new one, as two inputs. Held back a moment, the deletion and
    // the insertion become a single diff, and typedDiff keeps the lowercase typed.
    // Erasing the sentinel (backspace on an empty field) is never a replacement.
    const diff = typedDiff(sent, v);
    if (!diff.added && diff.removed && v.startsWith(SENTINEL)) {
      clearTimeout(pending);
      pending = setTimeout(flush, REPLACE_WAIT_MS);
      return;
    }
    flush();
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (composing || e.isComposing) return;
    if (e.ctrlKey && !e.altKey && !e.metaKey && e.key.length === 1) {
      e.preventDefault();
      if (pending) flush();
      send(withMods(e.key, new Set<Mod>(['ctrl'])));
      return;
    }
    const seq = SPECIAL_KEYS[e.key];
    if (!seq) return;
    e.preventDefault();
    if (pending) flush();
    send(e.key === 'Enter' && e.shiftKey ? NEWLINE : e.altKey ? `\x1b${seq}` : seq);
    reset();
  };
  const onStart = () => (composing = true);
  const onEnd = () => {
    composing = false;
    // Some keyboards fire the final input before compositionend: re-check now.
    setTimeout(() => {
      if (!composing && !pending && el.value === field && (field.length > 40 || /[\s\r\n]$/.test(field))) reset();
    }, 0);
  };
  el.addEventListener('input', onInput);
  el.addEventListener('keydown', onKeyDown);
  el.addEventListener('compositionstart', onStart);
  el.addEventListener('compositionend', onEnd);
  return () => {
    clearTimeout(pending);
    el.removeEventListener('input', onInput);
    el.removeEventListener('keydown', onKeyDown);
    el.removeEventListener('compositionstart', onStart);
    el.removeEventListener('compositionend', onEnd);
  };
}

const viewportHeight = () => window.visualViewport?.height ?? window.innerHeight;

/**
 * The tallest the visible viewport has been since the page loaded or the screen rotated,
 * kept up to date by the viewport's resize listener below: measured only when typing was
 * checked, the first measure after a load could already have the keyboard up.
 */
let fullHeight = viewportHeight();

/** Whether the phone keyboard is up: the visible viewport is clearly shorter than its tallest. */
function keyboardShown(): boolean {
  return viewportHeight() < fullHeight - 120;
}

/**
 * When the app last came to the front: a socket that dropped in the background only
 * keeps you waiting from then on (performance.now() time, as the socket timings).
 */
let shownAt = performance.now();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') shownAt = performance.now();
});

/** "4,8 s". */
function secs(ms: number): string {
  return `${(ms / 1000).toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} s`;
}

/** Seconds since `from` (performance.now() time), counting while on screen. */
function Elapsed({ from }: { from: number }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 200);
    return () => clearInterval(t);
  }, []);
  return <>{secs(Math.max(0, performance.now() - from))}</>;
}

/**
 * The keyboard was put away while the input proxy kept the focus (Android's back
 * gesture): seen as the visible viewport growing back at the same width (a rotation
 * changes the width). Only then do the key buttons let go of the focus. Guessing it
 * from the height alone (keyboardShown) went wrong at times, and every key closed the
 * keyboard.
 */
let keyboardDismissed = false;
{
  const vv = window.visualViewport;
  let base = { w: vv?.width ?? 0, low: vv?.height ?? 0 };
  vv?.addEventListener('resize', () => {
    const { width: w, height: h } = vv;
    // A rotation (another width) starts the tallest height over.
    fullHeight = w !== base.w ? h : Math.max(fullHeight, h);
    if (w !== base.w) {
      base = { w, low: h };
      keyboardDismissed = false;
    } else if (h < base.low) {
      base.low = h;
      keyboardDismissed = false;
    } else if (h > base.low + 120) {
      base.low = h;
      if (document.activeElement?.classList.contains('term-input')) keyboardDismissed = true;
    }
  });
}

const LONG_PRESS_MS = 450;
/** What ends a word for a long press: xterm's own separators plus the tmux pane border. */
const WORD_SEPARATORS = ' ()[]{}\'"`,│';

/** A touch selection, as linear buffer offsets (row * cols + col), both ends included. */
type Range = [number, number];

function screenRect(el: HTMLElement): DOMRect {
  return ((el.querySelector('.xterm-screen') as HTMLElement | null) ?? el).getBoundingClientRect();
}

/** Buffer cell under a point of the screen, clamped to the visible rows. */
function cellAt(el: HTMLElement, term: Terminal, x: number, y: number): { col: number; row: number } {
  const r = screenRect(el);
  const col = Math.min(term.cols - 1, Math.max(0, Math.floor(((x - r.left) * term.cols) / r.width)));
  const row = Math.min(term.rows - 1, Math.max(0, Math.floor(((y - r.top) * term.rows) / r.height)));
  return { col, row: term.buffer.active.viewportY + row };
}

function offsetAt(el: HTMLElement, term: Terminal, x: number, y: number): number {
  const { col, row } = cellAt(el, term, x, y);
  return row * term.cols + col;
}

/** Where a buffer offset sits on the screen, in client coordinates. */
function cellBox(el: HTMLElement, term: Terminal, p: number): { left: number; top: number; width: number; height: number } {
  const r = screenRect(el);
  const width = r.width / term.cols;
  const height = r.height / term.rows;
  const row = Math.floor(p / term.cols) - term.buffer.active.viewportY;
  return { left: r.left + (p % term.cols) * width, top: r.top + row * height, width, height };
}

function selectRange(term: Terminal, [from, to]: Range): void {
  term.select(from % term.cols, Math.floor(from / term.cols), to - from + 1);
}

/** How far from the cursor's row a tap still moves it (the line being typed, wrapped). */
const CURSOR_ROWS = 8;

/** Resolves once the cursor stops moving (true) or if it never moved (false). */
function cursorSettled(term: Terminal): Promise<boolean> {
  return new Promise((resolve) => {
    let moved = false;
    const done = () => {
      sub.dispose();
      clearTimeout(quiet);
      clearTimeout(cap);
      resolve(moved);
    };
    const sub = term.onCursorMove(() => {
      moved = true;
      clearTimeout(quiet);
      quiet = setTimeout(done, 120);
    });
    let quiet = setTimeout(done, 400);
    const cap = setTimeout(done, 1500);
  });
}

/**
 * Moves the cursor of the line being typed to the cell at a point, with ← and →. Never
 * ↑ ↓: on the first line of Claude Code's prompt they browse its history instead. Across
 * wrapped lines the distance is a guess (indents, wide characters), so it looks where
 * the cursor landed and corrects, while that gets it closer.
 */
async function moveCursorTo(el: HTMLElement, term: Terminal, x: number, y: number, send: (d: string) => void): Promise<void> {
  const b = term.buffer.active;
  const { col, row } = cellAt(el, term, x, y);
  const goal = (row - b.viewportY) * term.cols + col;
  const at = () => b.cursorY * term.cols + b.cursorX;
  if (Math.abs(row - b.viewportY - b.cursorY) > CURSOR_ROWS) return;
  let best = Math.abs(goal - at());
  for (let i = 0; i < 4 && best > 0; i++) {
    const d = goal - at();
    send((d > 0 ? '\x1b[C' : '\x1b[D').repeat(Math.min(Math.abs(d), 300)));
    // Not moving at all: the cursor is already at the start or end of what can be edited.
    if (!(await cursorSettled(term))) return;
    const now = Math.abs(goal - at());
    if (now >= best) return;
    best = now;
  }
}

/** First and last column of the word at a cell (just the cell when it is a space or a separator). */
function wordAt(term: Terminal, col: number, row: number): [number, number] {
  const line = term.buffer.active.getLine(row);
  const inWord = (c: number) => {
    const cell = line?.getCell(c);
    if (!cell) return false;
    // The second half of a wide character goes with the first.
    if (cell.getWidth() === 0) return true;
    const ch = cell.getChars();
    return ch !== '' && !WORD_SEPARATORS.includes(ch);
  };
  if (!inWord(col)) return [col, col];
  let a = col;
  let b = col;
  while (a > 0 && inWord(a - 1)) a--;
  while (b < term.cols - 1 && inWord(b + 1)) b++;
  return [a, b];
}

/** A link of the terminal (a URL in the text or an OSC 8 one) opens in a new tab. */
function openLink(uri: string): void {
  window.open(uri, '_blank', 'noopener,noreferrer');
}

/**
 * The link at a cell, for a tap: xterm only looks for links under the mouse. Asks its
 * providers directly (the web links addon and its own OSC 8 one, not in the public
 * API); both answer at once, so the link still opens inside the tap's gesture.
 */
function linkAt(term: Terminal, col: number, row: number): ILink | undefined {
  const providers = (term as unknown as { _core?: { _linkProviderService?: { linkProviders?: ILinkProvider[] } } })._core?._linkProviderService?.linkProviders ?? [];
  const p = row * term.cols + col;
  let found: ILink | undefined;
  for (const provider of providers) {
    provider.provideLinks(row + 1, (links) => {
      found ??= links?.find((link) => {
        const [from, to] = linkRange(term, link);
        return from <= p && p <= to;
      });
    });
    if (found) return found;
  }
  return undefined;
}

/** The cells of a link, as a touch selection (its range is 1-based and includes both ends). */
function linkRange(term: Terminal, { range: { start, end } }: ILink): Range {
  return [(start.y - 1) * term.cols + start.x - 1, (end.y - 1) * term.cols + end.x - 1];
}

interface TouchHandlers {
  /** A tap (no drag), where the finger touched. */
  tap: (x: number, y: number) => void;
  /** A scroll drag starts. */
  scroll: () => void;
  /** The drag scrolled one line (1 down, -1 up). */
  line: (dir: 1 | -1) => void;
  /** A long press selected, or its drag changed the selection. */
  select: (range: Range) => void;
  /** The finger while it selects (for the loupe); null once it lifts. */
  finger: (at: { x: number; y: number; p: number } | null) => void;
}

/**
 * Touch scrolling. xterm.js ignores finger drags, and with tmux (mouse on) or a
 * full-screen TUI the terminal has no scrollback of its own: the drag becomes
 * wheel events, which tmux or the app (Claude Code) turn into scrolling.
 *
 * A long press selects instead: it takes the word (or the whole link) under the
 * finger and dragging extends the selection from it. A tap or a scroll drops the
 * selection.
 */
function bindTouch(el: HTMLElement, term: Terminal, h: TouchHandlers): () => void {
  let lastY = 0;
  let acc = 0;
  let dragging = false;
  let selecting = false;
  let startAt = { x: 0, y: 0 };
  let press: ReturnType<typeof setTimeout> | undefined;
  /** The long-pressed word. */
  let anchor: Range = [0, 0];
  const lineHeight = () => Math.max(8, (el.querySelector('.xterm-screen') as HTMLElement | null)?.clientHeight ?? 0) / term.rows || 16;
  const selectTo = (x: number, y: number) => {
    const p = offsetAt(el, term, x, y);
    h.select([Math.min(anchor[0], p), Math.max(anchor[1], p)]);
    h.finger({ x, y, p });
  };
  const cancelPress = () => {
    clearTimeout(press);
    press = undefined;
  };
  const stopSelecting = () => {
    if (selecting) h.finger(null);
    selecting = false;
    el.classList.remove('selecting');
  };
  const start = (e: TouchEvent) => {
    cancelPress();
    stopSelecting();
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    lastY = t.clientY;
    acc = 0;
    dragging = false;
    const { clientX: x, clientY: y } = t;
    startAt = { x, y };
    press = setTimeout(() => {
      press = undefined;
      selecting = true;
      el.classList.add('selecting');
      const { col, row } = cellAt(el, term, x, y);
      const link = linkAt(term, col, row);
      const [a, b] = wordAt(term, col, row);
      anchor = link ? linkRange(term, link) : [row * term.cols + a, row * term.cols + b];
      selectTo(x, y);
      navigator.vibrate?.(10);
    }, LONG_PRESS_MS);
  };
  const move = (e: TouchEvent) => {
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    if (selecting) {
      e.preventDefault();
      selectTo(t.clientX, t.clientY);
      return;
    }
    acc += lastY - t.clientY;
    lastY = t.clientY;
    if (!dragging && Math.abs(acc) < 10) return;
    if (!dragging) {
      cancelPress();
      // What was selected scrolls away under tmux: the selection would point at other text.
      term.clearSelection();
      h.scroll();
    }
    dragging = true;
    e.preventDefault();
    const step = lineHeight();
    const target = el.querySelector('.xterm-screen') ?? el;
    while (Math.abs(acc) >= step) {
      const dir = acc > 0 ? 1 : -1;
      acc -= dir * step;
      h.line(dir);
      target.dispatchEvent(
        new WheelEvent('wheel', { deltaY: dir, deltaMode: WheelEvent.DOM_DELTA_LINE, clientX: t.clientX, clientY: t.clientY, bubbles: true, cancelable: true }),
      );
    }
  };
  const end = (e: TouchEvent) => {
    e.preventDefault(); // no synthetic mouse events: xterm must not grab the focus
    cancelPress();
    if (selecting) {
      stopSelecting();
      return;
    }
    if (dragging) return;
    // A tap with something selected just drops the selection.
    if (term.hasSelection()) term.clearSelection();
    else h.tap(startAt.x, startAt.y);
  };
  const cancel = () => {
    cancelPress();
    stopSelecting();
  };
  // Android opens the context menu on a long press. Caught on the way down: xterm takes
  // it as a right click and focuses its textarea, the phone keyboard goes away and the
  // terminal resizes, which drops the selection just made.
  const noMenu = (e: Event) => {
    e.preventDefault();
    e.stopPropagation();
  };
  // Moving, even sideways, is not a long press. Watched from the window, ahead of the
  // drawer's edge swipe, which keeps its touches from ever reaching the terminal.
  const watch = (e: TouchEvent) => {
    const t = e.touches[0];
    if (press && t && Math.hypot(t.clientX - startAt.x, t.clientY - startAt.y) > 10) cancelPress();
  };
  // Chrome on Android takes a long press released without moving as a tap, even with
  // its touchend cancelled, and sends mouse events: xterm would send tmux a click,
  // which counts as input and drops the selection. Right after a touch they are dropped.
  let touchedAt = 0;
  const touched = () => (touchedAt = performance.now());
  const noMouse = (e: Event) => {
    if (performance.now() - touchedAt > 800) return;
    e.preventDefault();
    e.stopPropagation();
  };
  const MOUSE = ['mousemove', 'mousedown', 'mouseup', 'click', 'dblclick'] as const;
  for (const t of MOUSE) el.addEventListener(t, noMouse, true);
  el.addEventListener('touchstart', touched, { capture: true, passive: true });
  el.addEventListener('touchend', touched, { capture: true, passive: true });
  const opts = { capture: true, passive: true } as const;
  addEventListener('touchmove', watch, opts);
  addEventListener('touchend', cancelPress, opts);
  addEventListener('touchcancel', cancelPress, opts);
  el.addEventListener('touchstart', start, { passive: true });
  el.addEventListener('touchmove', move, { passive: false });
  el.addEventListener('touchend', end, { passive: false });
  el.addEventListener('touchcancel', cancel);
  el.addEventListener('contextmenu', noMenu, true);
  return () => {
    cancelPress();
    el.removeEventListener('touchstart', start);
    el.removeEventListener('touchmove', move);
    el.removeEventListener('touchend', end);
    el.removeEventListener('touchcancel', cancel);
    el.removeEventListener('contextmenu', noMenu, true);
    for (const t of MOUSE) el.removeEventListener(t, noMouse, true);
    el.removeEventListener('touchstart', touched, true);
    el.removeEventListener('touchend', touched, true);
    removeEventListener('touchmove', watch, opts);
    removeEventListener('touchend', cancelPress, opts);
    removeEventListener('touchcancel', cancelPress, opts);
  };
}

/** Cells the loupe shows around the finger. */
const LOUPE_CELLS = 21;

/**
 * The line under the finger, enlarged above it (the finger hides what it selects):
 * the selected cells shaded and the one under the finger outlined.
 */
function Loupe({ term, el, main, range, at }: { term: Terminal; el: HTMLElement; main: HTMLElement; range: Range; at: { x: number; y: number; p: number } }) {
  const row = Math.floor(at.p / term.cols);
  const col = at.p % term.cols;
  const first = Math.max(0, Math.min(col - (LOUPE_CELLS >> 1), term.cols - LOUPE_CELLS));
  const line = term.buffer.active.getLine(row);
  const cells: ComponentChildren[] = [];
  for (let c = first; c < Math.min(term.cols, first + LOUPE_CELLS); c++) {
    const cell = line?.getCell(c);
    const w = cell?.getWidth() ?? 1;
    if (w === 0) continue;
    const p = row * term.cols + c;
    const cls = `${p >= range[0] && p <= range[1] ? 'sel' : ''} ${c === col || (w === 2 && c + 1 === col) ? 'cur' : ''}`;
    cells.push(
      <span key={c} class={cls} style={w === 2 ? { width: '2ch' } : undefined}>
        {cell?.getChars() || ' '}
      </span>,
    );
  }
  const m = main.getBoundingClientRect();
  const { height } = cellBox(el, term, at.p);
  const fontSize = Math.round(term.options.fontSize! * 1.6);
  const width = (LOUPE_CELLS + 1) * fontSize * 0.6;
  const left = Math.max(4, Math.min(at.x - m.left - width / 2, m.width - width - 4));
  const above = at.y - m.top - height * 2 - fontSize * 2.4;
  const top = above >= 4 ? above : at.y - m.top + height * 2;
  return (
    <div class="loupe" style={{ left: `${left}px`, top: `${top}px`, fontSize: `${fontSize}px`, fontFamily: FONT_FAMILY }} aria-hidden="true">
      {cells}
    </div>
  );
}

/**
 * Full terminal: xterm.js on a pty running a tmux client of a session grouped
 * with this one (see server/src/terminal.ts). Changing window or pane inside
 * the same space just retargets that client.
 */
export function TerminalView({ host, session, window, pane, above }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const termRef = useRef<Terminal | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const fitRef = useRef<FitAddon | null>(null);
  const target = useRef({ window: window.id, pane: pane.id });
  const hostId = useRef(host.id);
  hostId.current = host.id;
  const [mods, setMods] = useState<Set<Mod>>(new Set());
  const modsRef = useRef(mods);
  modsRef.current = mods;
  /** lost: the socket dropped on its own (the phone suspends the app in the background), it reconnects by itself. */
  const [state, setState] = useState<'connecting' | 'open' | 'lost' | 'closed'>('connecting');
  const [attempt, setAttempt] = useState(0);
  /** Automatic reconnections in a row without the socket opening. */
  const retries = useRef(0);
  /** The xterm exists (it waits for the fonts): sockets can be opened. */
  const [ready, setReady] = useState(false);
  /** When the socket was found gone (performance.now() time): reconnecting counts from then, or from coming to the front. */
  const lostAt = useRef(0);
  /**
   * How far the finger and the page buttons scrolled back (see scrollBack). tmux reports its
   * copy mode (pane.inMode), but a full-screen program (Claude Code) scrolls inside itself:
   * only this count knows.
   */
  const [scroll, setScroll] = useState(AT_END);
  const scrolledUp = scroll.count;
  /** For the touch handlers, bound once per terminal: whether the pane shows its live end. */
  const atEnd = useRef(true);
  atEnd.current = !pane.inMode && scrolledUp === 0;
  const movingCursor = useRef(false);
  const main = useRef<HTMLDivElement>(null);
  /** What a long press selected (touch only): shows the handles and the copy button. */
  const [range, setRange] = useState<Range | null>(null);
  /** The finger while it selects or drags a handle: shows the loupe. */
  const [finger, setFinger] = useState<{ x: number; y: number; p: number } | null>(null);
  /** A handle being dragged: the other end of the selection, and from the finger to the dragged end. */
  const handleDrag = useRef<{ fixed: number; dx: number; dy: number } | null>(null);
  const fontSize = prefs.value.termFontSize;
  const theme = appearance.value;

  const sendRaw = (d: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) wsRef.current.send(JSON.stringify({ t: 'i', d }));
  };
  /**
   * A key typed for the pane: after the write of the composer's answer into its free-text option when one
   * is due or on its way (design D5), so tmux or Claude Code never take it in the middle; at once otherwise,
   * still in order with the keys before it.
   */
  const sendTyped = (d: string) => void answerWritten().then((ok) => ok && sendRaw(d));
  /** The composer's textarea while it shows over Claude Code's box (null otherwise). */
  const composerInput = useRef<HTMLTextAreaElement>(null);
  /** The machine and pane the terminal shows (`host\tpane`), "" once this view is gone: where a cede's keys may go. */
  const openPane = useRef('');
  openPane.current = `${host.id}\t${pane.id}`;
  /** The bytes of this machine's tmux prefix, for the terminal's key handler, bound once. */
  const prefixSeq = useRef('');
  prefixSeq.current = prefixBytes(host.prefix);
  /**
   * The keys go to the terminal while the composer shows: after the tmux prefix until Enter or Esc
   * (`hold`, see endsPrefixHold), after a sticky Ctrl or Alt of the key bar for one key. `back`: the
   * composer had the keyboard and gets it back after.
   */
  const nextKey = useRef<{ back: boolean; hold: boolean } | null>(null);
  /** A hold lasts: the composer shows dimmed. */
  const [holding, setHolding] = useState(false);
  /** Hands the keys to the terminal; from the composer, the terminal (the input proxy on touch) takes the keyboard to translate them. */
  const armNextKey = (hold: boolean) => {
    const back = !!composerInput.current && document.activeElement === composerInput.current;
    const prev = nextKey.current;
    nextKey.current = { back: back || !!prev?.back, hold: hold || !!prev?.hold };
    setHolding(nextKey.current.hold);
    if (back) (isTouch ? input.current : termRef.current)?.focus({ preventScroll: true });
  };
  /** The keys are the composer's again; with `refocus`, it takes the keyboard back if it had it. */
  const releaseKeys = (refocus: boolean) => {
    const n = nextKey.current;
    if (!n) return;
    nextKey.current = null;
    setHolding(false);
    if (refocus && n.back) composerInput.current?.focus({ preventScroll: true });
  };
  /** Bytes reached the terminal: they use up a single key, and end a hold when they are Enter or Esc. */
  const keySent = (d: string) => {
    if (nextKey.current && (!nextKey.current.hold || endsPrefixHold(d))) releaseKeys(true);
  };
  /**
   * Bytes from the composer (composerKey): the prefix starts a hold, the terminal taking the keyboard at
   * once. Over a free-text option they go after the write of the composer's text into it (`sendTyped`,
   * design D5), Esc, which drops the question, at once.
   */
  const composerTerminal = (seq: string) => {
    // After the removal of an attachment on its way (D3): a key now would move Claude Code's cursor under its check, or send what it removes.
    // It goes only once the attachment is gone, and to the pane it was typed for, which the removal's is: otherwise it is dropped.
    const from = removal.current?.pane;
    if (from !== undefined) {
      return void removed().then((gone) => {
        if (gone && screenSeen.current?.pane === from) composerTerminal(seq);
      });
    }
    // Armed first: the composer losing the keyboard starts the write the prefix then waits for.
    if (seq === prefixSeq.current) armNextKey(true);
    if (seq === keySeq('esc')) sendRaw(seq);
    else sendTyped(seq);
  };
  /**
   * Opens the phone keyboard on the composer when it shows, else on our input proxy (never on
   * xterm's own textarea). Still focused after the keyboard was put away, focus() alone would not
   * bring it back.
   */
  const focusInput = () => {
    const el = (nextKey.current?.hold ? null : composerInput.current) ?? input.current;
    if (!el) return;
    if (document.activeElement === el) {
      if (keyboardShown() && !keyboardDismissed) return;
      el.blur();
    }
    keyboardDismissed = false;
    el.focus({ preventScroll: true });
  };
  /** Scrolling to read: the keyboard goes away (what was typed is already sent, or kept in the composer). */
  const hideKeyboard = () => {
    keyboardDismissed = false;
    input.current?.blur();
    composerInput.current?.blur();
  };
  /**
   * On a computer, the keyboard for the window: the composer when it shows, else the terminal,
   * unless a sheet or a dialog has it (see takeFocus).
   */
  const giveKeyboard = () => {
    if (composerInput.current && !isTouch && !document.querySelector('[aria-modal="true"]')) composerInput.current.focus({ preventScroll: true });
    else takeFocus(termRef.current);
  };

  // Terminal lifetime: one per space (the component is keyed by session). It outlives its
  // sockets: while one reconnects, the screen keeps what it showed, dimmed.
  useEffect(() => {
    let disposed = false;
    let cleanup = () => {};
    void fontsReady.then(() => {
      if (disposed) return;
      cleanup = createTerminal();
      setReady(true);
    });
    return () => {
      disposed = true;
      cleanup();
    };
  }, []);

  // Socket lifetime: a new one for each attempt.
  useEffect(() => {
    if (!ready) return;
    return connect();
  }, [ready, attempt]);

  // A dropped socket comes back by itself: with backoff while the app is in front, and
  // right away when it comes back from the background (the timer does not run there)
  // or the phone has network again.
  useEffect(() => {
    if (state !== 'lost') return;
    const retry = () => {
      if (document.visibilityState !== 'visible') return;
      retries.current++;
      setAttempt((a) => a + 1);
    };
    const now = () => {
      retries.current = 0;
      retry();
    };
    const t = setTimeout(retry, Math.min(5000, 400 * 2 ** retries.current));
    document.addEventListener('visibilitychange', now);
    globalThis.addEventListener('online', now);
    return () => {
      clearTimeout(t);
      document.removeEventListener('visibilitychange', now);
      globalThis.removeEventListener('online', now);
    };
  }, [state]);

  function createTerminal(): () => void {
    // xterm opens a link when the mouse goes down and up on it, even after a drag: a
    // drag selects it instead (tmux copies what is dragged over).
    let downAt = { x: 0, y: 0 };
    const onMouseDown = (e: MouseEvent) => (downAt = { x: e.clientX, y: e.clientY });
    box.current!.addEventListener('mousedown', onMouseDown, true);
    const dragged = (e: MouseEvent) => e.type === 'mouseup' && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 3;
    const activate = (e: MouseEvent, uri: string) => !dragged(e) && openLink(uri);
    // A hyperlink (OSC 8): what it opens is decided by hyperlinkTarget (tested in shared/),
    // never here; a file or a folder opens from the pane it is written in.
    const activateHyperlink = (e: MouseEvent, uri: string, range: IBufferRange) => {
      if (dragged(e)) return;
      const t = hyperlinkTarget(uri);
      if (!t) return;
      if (t.kind === 'web') return openLink(t.url);
      hidePeek();
      const at = origin(screenCell(term, range.start.y - 1, range.start.x - 1));
      if (t.kind === 'dir') openExplorer(at, t.path);
      else openFile(at, t.path, t.line);
    };
    const term = new Terminal({
      fontFamily: FONT_FAMILY,
      fontSize,
      theme: TERM_THEMES[theme].xterm,
      minimumContrastRatio: TERM_THEMES[theme].minContrast,
      cursorBlink: true,
      allowProposedApi: true,
      scrollback: 2000,
      // Like Ghostty here (macos-option-as-alt = false): Option types characters.
      macOptionIsMeta: false,
      // Option+drag selects text even while tmux has the mouse; Cmd+C copies it.
      macOptionClickForcesSelection: true,
      // OSC 8 links open like the others, without xterm's confirm(); xterm drops the
      // non-web ones (a file's path) unless allowNonHttpProtocols.
      linkHandler: { activate: activateHyperlink, allowNonHttpProtocols: true },
    });
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.loadAddon(new WebLinksAddon(activate));
    // File paths (Update(src/x.ts), /tmp/shot.png…) open in the panel's viewer.
    // With a mouse, resting on one shows a preview first.
    // The pane a link belongs to: the one under its first cell in a split window, else the selected one.
    const origin = (cell?: ScreenCell): FileOrigin => {
      const selected = { host: hostId.current, window: target.current.window, pane: target.current.pane };
      const win = cell && findWindow(selected.host, selected.window)?.window;
      const under = win && paneAt(win, cell.col, cell.row, term.cols, term.rows);
      return under ? { ...selected, pane: under.id } : selected;
    };
    term.registerLinkProvider(
      fileLinkProvider(term, {
        open: (e, path, line, cell, dir) => {
          hidePeek();
          if (dragged(e)) return;
          if (dir) openExplorer(origin(cell), path);
          else openFile(origin(cell), path, line);
        },
        hover: (e, path, line, cell) => peekFile(origin(cell), path, line, e),
        leave: hidePeek,
      }),
    );
    // PR #12, Issue #3, pipeline #9: their page; Trello #470: the card, looked up on the hub
    // (the tab opens at once, inside the tap, and gets the card's address after).
    term.registerLinkProvider(
      refLinkProvider(term, origin, {
        open: (e, url) => !dragged(e) && openLink(url),
        trello: (e, board, n) => {
          if (dragged(e)) return;
          const tab = globalThis.open('about:blank', '_blank');
          // Opening it after the lookup would be blocked too: said now instead.
          if (!tab) return toast('El navegador ha bloqueado la pestaña de la tarjeta de Trello', 'error');
          tab.opener = null;
          api<TrelloCardUrl>(`/api/trello/card-url?${new URLSearchParams({ board, n: String(n) })}`)
            .then(({ url }) => (tab.location.href = url))
            .catch((err: Error) => {
              tab.close();
              toast(err.message, 'error');
            });
        },
      }),
    );
    // [Image #N]: the image Claude Code saved, asked to the hub, in the viewer; a preview on hover.
    let hovering = 0;
    term.registerLinkProvider(
      imageLinkProvider(term, {
        open: (e, n, cell) => {
          hidePeek();
          hovering++;
          if (dragged(e)) return;
          const at = origin(cell);
          imagePath(at, n)
            .then((path) => openFile(at, path))
            .catch((err: Error) => toast(err.message, 'error'));
        },
        hover: (e, n, cell) => {
          // Only a real mouse rests on it (Android's compatibility mouse events land here too),
          // and only after the previews' wait, so crossing the terminal asks the machine nothing.
          if (!canHover.matches) return;
          const mine = ++hovering;
          const at = origin(cell);
          setTimeout(() => {
            if (mine !== hovering) return;
            hoverPath(at, n)
              .then((path) => mine === hovering && peekFile(at, path, undefined, e, 0))
              .catch(() => {});
          }, PEEK_DELAY);
        },
        leave: () => {
          hovering++;
          hidePeek();
        },
      }),
    );
    term.loadAddon(new ClipboardAddon(undefined, clipboardProvider(term)));
    const unicode = new Unicode11Addon();
    term.loadAddon(unicode);
    term.unicode.activeVersion = '11';
    term.open(box.current!);
    const releaseWebgl = paintWithWebgl(term, box.current!);
    // On touch devices the keyboard goes to the input proxy, never to xterm's textarea
    // (xterm keeps emitting mouse wheel reports and pastes through onData).
    if (isTouch && term.textarea) {
      term.textarea.readOnly = true;
      term.textarea.tabIndex = -1;
    }
    fit.fit();
    termRef.current = term;
    fitRef.current = fit;

    term.attachCustomKeyEventHandler((e) => {
      if (e.type !== 'keydown') return true;
      // Cmd+C with text selected in the terminal (Option+drag): copied cleaned up.
      if (e.metaKey && e.key === 'c' && term.hasSelection()) {
        e.preventDefault();
        void copyFromTerminal(term, term.getSelection(), term.getSelectionPosition()?.start.x);
        return false;
      }
      // Off the Mac, Ctrl+V (and Ctrl+Shift+V) is the computer's paste: left to the browser,
      // whose paste event uploads an image (WindowView) or types text (xterm), instead of
      // xterm sending ^V, which would read the clipboard of the pane's machine, not this one's.
      if (!isMac && isPasteKey(e)) return false;
      // A letter typed on the terminal while the composer shows goes into the composer, which takes the keyboard.
      const composer = composerInput.current;
      // The prefix typed here while the composer shows: sent, and the keys after it stay with tmux until Enter or Esc.
      if (composer && ctrlSeq(e) === prefixSeq.current) {
        e.preventDefault();
        armNextKey(true);
        sendTyped(prefixSeq.current);
        return false;
      }
      if (composer && !nextKey.current && e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
        e.preventDefault();
        composer.focus({ preventScroll: true });
        composer.setRangeText(e.key, composer.selectionStart, composer.selectionEnd, 'end');
        composer.dispatchEvent(new Event('input', { bubbles: true }));
        return false;
      }
      const seq = macShortcut(e);
      if (seq === null) return true;
      e.preventDefault();
      sendTyped(seq);
      keySent(seq);
      return false;
    });
    const dataSub = term.onData((d) => {
      const m = modsRef.current;
      if (m.size) {
        d = withMods(d, m);
        setMods(new Set());
      }
      sendTyped(d);
      keySent(d);
    });
    // Every redraw may move Claude Code's input box, or fill or empty it: the composer follows, once per frame.
    let frame = 0;
    const renderSub = term.onRender(() => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        detectBox.current();
      });
    });
    const selectionSub = term.onSelectionChange(() => {
      if (!term.hasSelection()) setRange(null);
    });
    const resizeSub = term.onResize(({ cols, rows }) => {
      resizedAt.current = performance.now();
      // The selection is kept as offsets for the old width.
      term.clearSelection();
      const ws = wsRef.current;
      if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ t: 'r', cols, rows }));
    });
    let t: ReturnType<typeof setTimeout>;
    const scheduleFit = () => {
      clearTimeout(t);
      t = setTimeout(() => fit.fit(), 60);
    };
    // While a side column is dragged by its edge the terminal keeps its size, and fits once when
    // the drag ends: one resize of the tmux window per drag, not one per pause of the pointer.
    const ro = new ResizeObserver(() => {
      if (columnDrag.peek()) return clearTimeout(t);
      scheduleFit();
    });
    ro.observe(box.current!);
    let dragging = false;
    const unsubDrag = columnDrag.subscribe((d) => {
      if (dragging && !d) scheduleFit();
      dragging = !!d;
    });
    /** When this terminal last sent a click (performance.now()): a tap right after sends none. */
    let clickedAt = -Infinity;
    const unbindTouch = isTouch
      ? bindTouch(box.current!, term, {
          tap: (x, y) => {
            const { col, row } = cellAt(box.current!, term, x, y);
            const link = linkAt(term, col, row);
            const seen = boxSeen.current;
            const at = row - term.buffer.active.viewportY;
            const action = tapAction({
              onLink: !!link,
              typing: document.activeElement === input.current && keyboardShown() && atEnd.current,
              atEnd: atEnd.current,
              mouse: term.modes.mouseTrackingMode !== 'none',
              sinceClick: performance.now() - clickedAt,
              outsideBox: !!seen && (at < seen.top || at > seen.bottom || col < seen.left || col > seen.right),
            });
            if (action.kind === 'link' && link) return link.activate(new MouseEvent('click'), link.text);
            if (action.kind === 'click') {
              // The click a computer would send there (tmux routes it), then the keyboard at the live end.
              if (action.click) {
                sendRaw(clickReport(col, row - term.buffer.active.viewportY));
                clickedAt = performance.now();
              }
              if (action.keyboard) focusInput();
              return;
            }
            // Typing: a tap moves the cursor of the line being typed there.
            if (movingCursor.current) return;
            movingCursor.current = true;
            void moveCursorTo(box.current!, term, x, y, sendRaw).finally(() => (movingCursor.current = false));
          },
          scroll: hideKeyboard,
          line: (dir) => setScroll((s) => scrollBack(s, { kind: 'line', dir })),
          select: (r) => {
            selectRange(term, r);
            setRange(r);
          },
          finger: setFinger,
        })
      : () => {};
    const unbindInput = isTouch
      ? bindInputProxy(
          input.current!,
          (d) => {
            sendTyped(d);
            keySent(d);
          },
          () => modsRef.current,
          () => setMods(new Set()),
        )
      : () => {};
    takeFocus(term);

    return () => {
      box.current?.removeEventListener('mousedown', onMouseDown, true);
      ro.disconnect();
      unsubDrag();
      unbindTouch();
      unbindInput();
      clearTimeout(t);
      dataSub.dispose();
      renderSub.dispose();
      cancelAnimationFrame(frame);
      selectionSub.dispose();
      resizeSub.dispose();
      releaseWebgl();
      term.dispose();
      termRef.current = null;
      fitRef.current = null;
    };
  }

  function connect(): () => void {
    const term = termRef.current!;
    const fit = fitRef.current!;
    const isRetry = attempt > 0;
    const createdAt = performance.now();
    const openedOn = { ...target.current };
    const q = new URLSearchParams({
      host: host.id,
      session: session.id,
      window: openedOn.window,
      pane: openedOn.pane,
      cols: String(term.cols),
      rows: String(term.rows),
      client: clientId.value ?? '',
    });
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws/term?${q}`);
    ws.binaryType = 'arraybuffer';
    wsRef.current = ws;
    setState('connecting');
    /** The pty ended (the space was closed, tmux could not start...): reconnecting would not bring it back. */
    let exited = false;
    let disposed = false;
    /** Nothing of this socket written yet: the screen still shows the previous one's. */
    let fresh = true;
    // Hung while opening (see CONNECT_TIMEOUT_MS): a fresh one right away, or when the app is back in front.
    const connectTimer = setTimeout(() => {
      if (disposed || ws.readyState !== WebSocket.CONNECTING) return;
      ws.onclose = null;
      ws.close();
      if (document.visibilityState === 'visible') setAttempt((a) => a + 1);
      else setState('lost');
    }, CONNECT_TIMEOUT_MS);
    ws.onopen = () => {
      clearTimeout(connectTimer);
      retries.current = 0;
      setState('open');
      if (isRetry) {
        const now = performance.now();
        // In the console only: where a slow reconnection spent its time.
        const timing = { total: now - Math.max(lostAt.current, shownAt), socket: now - createdAt };
        console.info(`[terminal] reconectado en ${secs(timing.total)} (abrir la conexión: ${secs(timing.socket)})`);
      }
      // The layout may have settled while connecting (the pending strip, the pane tabs, the key bar):
      // resizes then were not sent, and tmux would keep the size of the moment the socket was opened.
      fit.fit();
      ws.send(JSON.stringify({ t: 'r', cols: term.cols, rows: term.rows }));
      // Moved to another window or pane while connecting (a tapped notification lands right as the
      // app comes back and reconnects): the retarget effect could not send it then.
      const now = target.current;
      if (now.window !== openedOn.window || now.pane !== openedOn.pane) ws.send(JSON.stringify({ t: 'sel', window: now.window, pane: now.pane }));
    };
    /** A ping without answer yet (see probe). */
    let probeTimer: ReturnType<typeof setTimeout> | undefined;
    ws.onmessage = (ev) => {
      // Anything arriving proves the socket alive.
      clearTimeout(probeTimer);
      probeTimer = undefined;
      if (typeof ev.data === 'string') {
        // Control message: {t:'exit'} when the pty ended, {t:'pong'}.
        if ((JSON.parse(ev.data) as { t: string }).t === 'exit') exited = true;
        return;
      }
      // The new tmux client redraws everything: the old screen and its modes go first, in the same
      // frame, so it never shows blank.
      if (fresh && isRetry) term.reset();
      fresh = false;
      term.write(new Uint8Array(ev.data as ArrayBuffer));
    };
    ws.onclose = () => {
      clearTimeout(probeTimer);
      clearTimeout(connectTimer);
      if (disposed) return;
      lostAt.current = performance.now();
      setState(exited || retries.current >= 5 ? 'closed' : 'lost');
    };
    /**
     * Back to the front, or on another network: the socket may have died without closing
     * (the screen would stay as it was and what is typed would go nowhere). Without an
     * answer in time it is dropped, and the 'lost' state reconnects.
     */
    const probe = () => {
      if (document.visibilityState !== 'visible' || ws.readyState !== WebSocket.OPEN || probeTimer) return;
      const sentAt = performance.now();
      probeTimer = setTimeout(() => {
        if (disposed) return;
        ws.onclose = null; // a dead socket may take minutes to report its close
        ws.close();
        retries.current = 0;
        // The wait for the answer counts too: the screen was already stale.
        lostAt.current = sentAt;
        setState('lost');
      }, PROBE_MS);
      ws.send(JSON.stringify({ t: 'ping' }));
    };
    document.addEventListener('visibilitychange', probe);
    globalThis.addEventListener('online', probe);

    return () => {
      document.removeEventListener('visibilitychange', probe);
      globalThis.removeEventListener('online', probe);
      clearTimeout(probeTimer);
      clearTimeout(connectTimer);
      disposed = true;
      ws.close();
      if (wsRef.current === ws) wsRef.current = null;
    };
  }

  // Another window or pane of the same space: retarget the tmux client. The same window on
  // another index (moved in its space): tmux keeps a session on the index, so select it again.
  const shownIndex = useRef(window.index);
  useEffect(() => {
    const prev = target.current;
    const moved = shownIndex.current !== window.index;
    shownIndex.current = window.index;
    const same = prev.window === window.id && prev.pane === pane.id;
    if (same && !moved) return;
    if (!same) setScroll(AT_END);
    target.current = { window: window.id, pane: pane.id };
    if (wsRef.current?.readyState === WebSocket.OPEN) wsRef.current.send(JSON.stringify({ t: 'sel', window: window.id, pane: pane.id }));
  }, [window.id, pane.id, window.index]);

  // What the projects of the window's panes let link (PR #12, Trello #470…), read before
  // the first tap on one: in a split window a link belongs to the pane it is written in.
  const panePaths = window.panes.map((p) => `${p.id}\t${p.path}`).join('\n');
  useEffect(() => {
    for (const p of window.panes) prefetchRefContext({ host: host.id, window: window.id, pane: p.id });
  }, [host.id, window.id, panePaths]);

  // Out of copy mode (scrolled back to the end, q...): the count no longer means anything.
  useEffect(() => {
    if (!pane.inMode) setScroll(AT_END);
  }, [pane.inMode]);

  const scrollToEnd = () => {
    // Back to read the end, not to type: the keyboard stays away.
    hideKeyboard();
    setScroll((s) => scrollBack(s, { kind: 'end' }));
    void hub.action(host.id, { op: 'scrollToEnd', pane: pane.id }).catch(() => {});
  };
  const page = (dir: 'up' | 'down') => {
    hideKeyboard();
    // A full-screen program does not report it scrolled: the count keeps the buttons up.
    const rows = termRef.current?.rows ?? 1;
    setScroll((s) => scrollBack(s, { kind: 'page', dir, rows }));
    void hub.action(host.id, { op: 'page', pane: pane.id, dir }).catch(() => {});
  };

  /**
   * Selection handles: each one moves its end of the selection and the other end stays.
   * The end keeps its distance to the finger, so grabbing the handle does not jump it.
   */
  const handleEvents = (end: 0 | 1) => ({
    onTouchStart: (e: TouchEvent) => {
      const term = termRef.current;
      if (!term || !range || e.touches.length !== 1) return;
      const t = e.touches[0];
      const c = cellBox(box.current!, term, range[end]);
      handleDrag.current = { fixed: range[1 - end], dx: c.left + c.width / 2 - t.clientX, dy: c.top + c.height / 2 - t.clientY };
    },
    onTouchMove: (e: TouchEvent) => {
      const term = termRef.current;
      const d = handleDrag.current;
      if (!term || !d || e.touches.length !== 1) return;
      e.preventDefault();
      const t = e.touches[0];
      const p = offsetAt(box.current!, term, t.clientX + d.dx, t.clientY + d.dy);
      const r: Range = [Math.min(d.fixed, p), Math.max(d.fixed, p)];
      selectRange(term, r);
      setRange(r);
      setFinger({ x: t.clientX, y: t.clientY, p });
    },
    onTouchEnd: (e: TouchEvent) => {
      e.preventDefault();
      handleDrag.current = null;
      setFinger(null);
    },
    onTouchCancel: () => {
      handleDrag.current = null;
      setFinger(null);
    },
  });

  /** A handle hangs from the bottom-left corner of the first cell, or the bottom-right one of the last. */
  const handle = (end: 0 | 1) => {
    const term = termRef.current;
    if (!term || !range || !box.current || !main.current) return null;
    const c = cellBox(box.current, term, range[end]);
    const m = main.current.getBoundingClientRect();
    const left = c.left - m.left + (end ? c.width : 0);
    const top = c.top - m.top + c.height;
    if (top < 0 || top > m.height) return null;
    return <div class={`sel-handle ${end ? 'end' : 'start'}`} style={{ left: `${left}px`, top: `${top}px` }} aria-hidden="true" {...handleEvents(end)} />;
  };

  const copySelection = () => {
    const term = termRef.current;
    if (!term || !range) return;
    // Just a link selected: its URL (an OSC 8 link shows other text, a long URL wraps).
    const link = linkAt(term, range[0] % term.cols, Math.floor(range[0] / term.cols));
    const whole = link && linkRange(term, link);
    const text = term.getSelection();
    term.clearSelection();
    if (whole && whole[0] === range[0] && whole[1] === range[1]) void copyText(link.text);
    else if (text) void copyFromTerminal(term, text, range[0] % term.cols);
  };

  useEffect(() => {
    const term = termRef.current;
    if (!term) return;
    term.options.fontSize = fontSize;
    fitRef.current?.fit();
  }, [fontSize]);

  // A dictation on this pane ended: on a computer the terminal takes the keyboard back (the 🎤 had it),
  // ready for Enter. On a phone the keyboard stays as it was, like with the key buttons.
  const ended = dictationEnded.value;
  useEffect(() => {
    if (ended?.pane === pane.id && !isTouch) (composerInput.current ?? termRef.current)?.focus();
  }, [ended]);

  // The same after a scratchpad note is pasted here (Enter sends it instead of pressing the paste button
  // again), or the quick note closes over it. A window opened, this one again included, asks for
  // whichever terminal is shown (`pane: null`); one of another space is mounted anew and takes the
  // focus when it is created. The composer, when it shows, takes it instead of the terminal.
  const refocus = terminalFocus.value;
  useEffect(() => {
    if (!refocus || isTouch) return;
    if (refocus.pane === null) giveKeyboard();
    else if (refocus.pane === pane.id) (composerInput.current ?? termRef.current)?.focus();
  }, [refocus]);

  // The composer: over Claude Code's input box while it is empty (composerShows), found again on every
  // redraw. It shows once the box has stayed empty for 150 ms and hides once it has been missing for
  // 100 ms, so the frames of a redraw neither make it flicker nor hide it while the owner types.
  const [composer, setComposer] = useState<{ place: ComposerPlace; markers: string[]; prompt: string; answer?: { multi: boolean; question: string; text: string } } | null>(null);
  const composerShown = useRef(false);
  /** Since when the box has been found empty while the composer was hidden (0: not found). */
  const emptySince = useRef(0);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /** Since when no empty box has been found while the composer showed (0: found). */
  const missingSince = useRef(0);
  /** When the terminal last changed size (performance.now()): tmux's window, as polled, trails it (composerHides). */
  const resizedAt = useRef(-Infinity);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const scrolledBack = pane.inMode || scrolledUp > 0;
  /**
   * The composer's send on its way (composerSend): until when it covers Claude Code's box, which holds
   * the text being sent, and whether the hub already pressed Enter. Only for the pane it was sent from.
   */
  const sendCover = useRef({ pane: '', until: 0, sent: false });
  const coverTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /**
   * The composer ceded the box to a menu (composerCeded): until when it stays off the box of that pane
   * while the box still reads empty. Ended once the box is read holding text (composerYields).
   */
  const cedeHold = useRef({ pane: '', until: 0 });
  const cedeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const hideComposer = () => {
    emptySince.current = 0;
    missingSince.current = 0;
    clearTimeout(settleTimer.current);
    clearTimeout(hideTimer.current);
    if (!composerShown.current) return;
    composerShown.current = false;
    // The keyboard goes back to the terminal in the same task, so a phone keeps it up.
    if (document.activeElement === composerInput.current) {
      if (isTouch) input.current?.focus({ preventScroll: true });
      else termRef.current?.focus();
    }
    setComposer(null);
  };
  // The areas over a choice menu's options and a question's tabs (ChoiceAreas), found again on every redraw
  // under the composer's conditions, whatever the device and its preference «Campo de texto propio».
  const [areas, setAreas] = useState<ChoiceAreasState | null>(null);
  const showAreas = (next: ChoiceAreasState | null) => setAreas((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
  /** Where a choice menu on the pane's rows takes taps, or null; `found`: what the composer covers now. */
  const areasFor = (term: Terminal, el: HTMLElement, m: HTMLElement, rows: string[], found: InputBox | null): ChoiceAreasState | null => {
    if (!runsClaudeCode(pane) || pane.inMode || scrolledBack || !windowFits(window, term.cols, term.rows)) return null;
    const menu = tappableMenu(rows);
    if (!menu) return null;
    const r = screenRect(el);
    const mr = m.getBoundingClientRect();
    const cw = r.width / term.cols;
    const ch = r.height / term.rows;
    const at = (top: number, height: number, left = 0, right = pane.width): AreaBox => ({
      x: r.left - mr.left + (pane.left + left) * cw,
      y: r.top - mr.top + (pane.top + top) * ch,
      w: (right - left) * cw,
      h: height * ch,
    });
    const cursor = menu.options.findIndex((o) => o.cursor);
    const onFree = menu.options[cursor]?.free ?? false;
    // On the free-text option a digit or Tab would be typed into it (or, holding text, do nothing): ↑ leaves it first.
    const leave = onFree ? '\x1b[A' : '';
    // A Tab does nothing there while it holds text; covered by the composer, it may hold its text once written (design D5).
    const leaveText = onFree && (menu.options[cursor].label !== '' || !!found?.answer) ? '\x1b[A' : '';
    const options = menu.options
      // The option the composer covers takes the composer's taps.
      .filter((o) => !(found?.answer && o.cursor))
      .map((o) => {
        // The free-text option is reached with the arrows: its digit, with the cursor on it, would be typed in.
        const seq = o.free ? arrowsTo(menu, menu.options.indexOf(o)) : leave + o.key;
        return { ...at(o.top, o.height), label: o.label ? `${o.key}. ${o.label.replace(/\s+✔$/, '')}` : `${o.key}. Escribir una respuesta`, seq, free: o.free };
      });
    const submit = menu.submit === null ? null : { ...at(menu.submit, 1), label: rows[menu.submit].trim(), seq: `${leaveText}\t` };
    let tabs: ChoiceAreasState['tabs'] = [];
    let back: ChoiceAreasState['back'] = null;
    let forward: ChoiceAreasState['forward'] = null;
    const buf = term.buffer.active;
    const cell = buf.getNullCell();
    // The tabs row is above the question, which a review of the answers makes long; the rule over it ends the search.
    for (let t = menu.options[0].top - 1; t >= Math.max(0, menu.options[0].top - 16); t--) {
      if (/^─{10,}/.test(rows[t])) break;
      const line = buf.getLine(buf.baseY + pane.top + t);
      const read = questionTabs(rows[t], (col) => {
        const got = line?.getCell(pane.left + col, cell);
        return !!got && !got.isBgDefault();
      });
      if (!read) continue;
      const now = read.tabs.findIndex((x) => x.current);
      if (now >= 0)
        tabs = read.tabs.flatMap((x, i) =>
          x.current ? [] : [{ ...at(t, 1, x.left, x.right), label: `Pregunta «${x.label}»`, seq: leaveText + (i > now ? '\t'.repeat(i - now) : '\x1b[Z'.repeat(now - i)) }],
        );
      back = { ...at(t, 1, read.back, read.back + 2), label: 'Pregunta anterior', seq: `${leaveText}\x1b[Z` };
      forward = { ...at(t, 1, read.forward - 1, pane.width), label: 'Pregunta siguiente', seq: `${leaveText}\t` };
      break;
    }
    return { options, submit, tabs, back, forward };
  };
  /**
   * A tap on an area. On a computer the keyboard goes back to the terminal, as a click on it would give
   * it; on a phone only a tap on the free-text option brings the keyboard up, on the terminal's input,
   * within the tap. The composer appearing over the option takes it from there.
   */
  const pressArea = (seq: string, free: boolean) => {
    if (!isTouch) termRef.current?.focus();
    else if (free) input.current?.focus({ preventScroll: true });
    if (seq) void answerWritten().then((ok) => ok && sendRaw(seq));
  };
  /**
   * Before the keys of a tap on a menu or of the key bar: the composer over a free-text option writes its
   * text there first (design D5). True at once with no composer, or over the box.
   */
  const answerWritten = () => composerOf(host.id, pane.id)?.flush() ?? Promise.resolve(true);
  /** The composer waiting for its free-text option to read empty (clearAnswer). */
  const answerWait = useRef<((empty: boolean) => void) | null>(null);
  /**
   * Empties the free-text option holding `text` on `rows` rows: Ctrl+E and Ctrl+U empty the row the
   * cursor is on, and the Backspaces the rows above (they do nothing once it is empty). True once the
   * option reads empty, false after a second.
   */
  const clearAnswer = (text: string, rows: number) =>
    new Promise<boolean>((resolve) => {
      answerWait.current?.(false);
      const timer = setTimeout(() => {
        answerWait.current = null;
        resolve(false);
      }, 1000);
      answerWait.current = (empty) => {
        clearTimeout(timer);
        answerWait.current = null;
        resolve(empty);
      };
      sendRaw('\x05\x15' + '\x7f'.repeat([...text].length + rows));
    });
  const detect = () => {
    screenSeen.current = null;
    boxSeen.current = null;
    const term = termRef.current;
    const el = box.current;
    const m = main.current;
    if (!term || !el || !m) {
      showAreas(null);
      return hideComposer();
    }
    const buf = term.buffer.active;
    // xterm scrolled into its own scrollback: the screen is not where the panes are.
    if (buf.viewportY !== buf.baseY) {
      showAreas(null);
      return hideComposer();
    }
    // The pane's rows, cell by cell (a wide character's second cell holds nothing), with the faint cells
    // (the placeholder of an empty box) blank.
    const rows: string[] = [];
    const cell = buf.getNullCell();
    for (let r = pane.top; r < pane.top + pane.height; r++) {
      const line = buf.getLine(buf.baseY + r);
      let row = '';
      for (let c = pane.left; c < pane.left + pane.width; c++) {
        const got = line?.getCell(c, cell);
        if (!got || got.getWidth() === 0) continue;
        row += got.isDim() ? ' ' : got.getChars() || ' ';
      }
      rows.push(row);
    }
    // Claude Code's box, empty or holding text, with the rule above and the one below it.
    const anyBox = runsClaudeCode(pane) ? findInputBox(rows) : null;
    if (anyBox) boxSeen.current = { top: pane.top + anyBox.top - 1, bottom: pane.top + anyBox.top + anyBox.height, left: pane.left, right: pane.left + pane.width - 1 };
    // Claude Code's cursor, where tmux puts the terminal's: relative to the pane, null outside it.
    const cy = buf.cursorY - pane.top;
    const cx = buf.cursorX - pane.left;
    const cursor = cy >= 0 && cy < pane.height && cx >= 0 && cx < pane.width ? { row: cy, col: cx } : null;
    const cover = sendCover.current;
    const sending = cover.pane === pane.id && cover.until > performance.now();
    const read = { enabled: prefs.value.composer, pane, scrolledBack, fits: windowFits(window, term.cols, term.rows), rows, sending, ceding: false };
    // Ceded to a menu: off the box until Claude Code is read drawing the key in it, or the hold ends.
    const held = cedeHold.current;
    if (held.pane === pane.id && held.until > performance.now() && composerYields(read)) cedeHold.current = { pane: '', until: 0 };
    const state = { ...read, ceding: cedeHold.current.pane === pane.id && cedeHold.current.until > performance.now() };
    const found = composerShows(state);
    // Sent, and Claude Code has taken the text out of its box: the cover is no longer needed.
    if (sending && cover.sent && found?.text === '') sendCover.current = { pane: '', until: 0, sent: false };
    // A question's free-text option is not Claude Code's box: it holds no attachment to remove.
    const claudeBox = found && !found.answer ? found : null;
    screenSeen.current = { pane: pane.id, markers: claudeBox?.markers ?? [], spans: claudeBox ? markerSpans(claudeBox, rows) : null, cursor };
    stepRemoval.current();
    showAreas(areasFor(term, el, m, rows, found));
    if (found?.answer && found.text === '') answerWait.current?.(true);
    if (!found) {
      // Shown, it waits for the box to stay missing: keys typed meanwhile stay in the composer. Right
      // after a resize it waits for the hub to report the window's new size and for Claude Code to
      // draw its screen again at that size, where the box is found again; not for a box that holds text.
      if (!composerShown.current) return hideComposer();
      const now = performance.now();
      if (!missingSince.current) missingSince.current = now;
      const missingMs = now - missingSince.current;
      const resizedMs = now - resizedAt.current;
      const miss = { missingMs, resizedMs, boxText: composerYields(state) };
      if (composerHides(miss)) return hideComposer();
      // Waiting for Claude Code's redraw, not for a box that holds text.
      const holding = resizedMs < RESIZE_HOLD_MS && !miss.boxText;
      clearTimeout(hideTimer.current);
      hideTimer.current = setTimeout(() => detectBox.current(), composerRecheckMs(miss) + 10);
      if (holding) {
        // Unseen until the box is found again: its old row now holds other text. A shorter screen (the
        // phone keyboard came up): it still stays inside it, or the browser scrolls the page to show the
        // focused field.
        const r = screenRect(el);
        const mr = m.getBoundingClientRect();
        const top = r.top - mr.top;
        const bottom = top + r.height;
        const maxRows = Math.max(3, Math.floor(term.rows / 2));
        setComposer((prev) => {
          if (!prev) return prev;
          const p = prev.place;
          const y = Math.max(top, Math.min(p.y, bottom - p.boxRows * p.cellH));
          return y === p.y && maxRows === p.maxRows && p.waiting ? prev : { ...prev, place: { ...p, y, maxRows, waiting: true } };
        });
      }
      return;
    }
    missingSince.current = 0;
    clearTimeout(hideTimer.current);
    if (!composerShown.current) {
      const now = performance.now();
      if (!emptySince.current) emptySince.current = now;
      if (now - emptySince.current < 150) {
        clearTimeout(settleTimer.current);
        settleTimer.current = setTimeout(() => detectBox.current(), 160);
        return;
      }
    }
    const r = screenRect(el);
    const mr = m.getBoundingClientRect();
    const cw = r.width / term.cols;
    const ch = r.height / term.rows;
    const place: ComposerPlace = {
      x: r.left - mr.left + (pane.left + found.left) * cw,
      y: r.top - mr.top + (pane.top + found.top) * ch,
      width: (pane.width - found.left - found.right) * cw,
      gutter: found.left * cw,
      inset: 0,
      cellH: ch,
      boxRows: found.height,
      maxRows: Math.max(3, Math.floor(term.rows / 2)),
    };
    // The 📎 and 🎤 float over the terminal's bottom right corner: when the composer could reach them, its
    // text and send button end before them, so the button stays in sight.
    const fab = m.querySelector('.term-actions')?.getBoundingClientRect();
    if (fab?.width) {
      const bottom = place.y + place.boxRows * ch;
      const fabLeft = fab.left - mr.left - 8;
      const under = bottom > fab.top - mr.top && bottom - place.maxRows * ch < fab.bottom - mr.top;
      if (under && place.x + place.width > fabLeft) place.inset = Math.min(place.width - 10 * cw, place.x + place.width - fabLeft);
    }
    const next = { place, markers: found.markers, prompt: rows[found.top].slice(0, found.left), answer: found.answer && { ...found.answer, text: found.text } };
    // The terminal's own input had the keyboard: the composer takes it as it appears.
    const takeKeyboard = !composerShown.current && (document.activeElement === term.textarea || document.activeElement === input.current);
    if (!composerShown.current) releaseKeys(false);
    composerShown.current = true;
    setComposer((prev) => (prev && JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
    if (takeKeyboard) requestAnimationFrame(() => composerInput.current?.focus({ preventScroll: true }));
  };
  /** The latest `detect`, for the terminal's render listener, bound once. */
  const detectBox = useRef(detect);
  detectBox.current = detect;

  /** What the last `detect` saw for a removal: the pane, its box's markers and their cells, and Claude Code's cursor. */
  const screenSeen = useRef<RemovalScreen | null>(null);
  /**
   * Where the last `detect` found Claude Code's input box, empty or not, in rows and columns of the screen:
   * its rules included, across its pane. A tap outside it while typing on the terminal clicks (tapAction).
   */
  const boxSeen = useRef<{ top: number; bottom: number; left: number; right: number } | null>(null);
  /** The removal of an attachment on its way (D2, D3 of the composer's attachments), decided by `removalStep`. */
  const removal = useRef<Removal | null>(null);
  const removalTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /** A step of the removal, on every redraw and at its timer: sends the keys `removalStep` returns, only to the removal's own pane. */
  const stepRemovalNow = () => {
    const r = removal.current;
    if (!r) return;
    clearTimeout(removalTimer.current);
    const step = removalStep(r, screenSeen.current, performance.now());
    removal.current = step.removal;
    if (step.send && r.pane === pane.id) sendRaw(step.send);
    if (!step.removal) endRemovalWaits(step.gone);
    else if (step.wait !== null) removalTimer.current = setTimeout(() => stepRemoval.current(), step.wait);
  };
  /** What waits for the removal on its way to end: the composer's keys and its send, in the order they came (D3). */
  const removalWaits = useRef<((gone: boolean) => void)[]>([]);
  const endRemovalWaits = (gone: boolean) => {
    const waits = removalWaits.current;
    removalWaits.current = [];
    for (const done of waits) done(gone);
  };
  /**
   * Resolves once no removal is on its way: true at once when none is, else when `removalStep` ends it, true
   * only if the box showed the attachment gone (D3); false when the view goes first.
   */
  const removed = (): Promise<boolean> => (removal.current ? new Promise((done) => removalWaits.current.push(done)) : Promise.resolve(true));
  /** The latest step, for `detect` and the timer. */
  const stepRemoval = useRef(stepRemovalNow);
  stepRemoval.current = stepRemovalNow;
  /** Removes the attachment the composer showed as `marker` at `index` of Claude Code's box (its X, or Backspace from it empty); dropped while another removal is on its way. */
  const removeAttachment = (index: number, marker: string) => {
    if (removal.current) return;
    removal.current = startRemoval(screenSeen.current, index, marker, performance.now());
    stepRemoval.current();
  };

  /** The pane the composer covers, for its attachments' preview and viewer. */
  const composerOrigin = (): FileOrigin => ({ host: host.id, window: window.id, pane: pane.id });
  /** Counts the composer's hovers, so a preview asked before the mouse left never shows. */
  const attachmentHover = useRef(0);
  /** The preview showing is an attachment's: only that one goes when the mouse leaves or the attachments change. */
  const attachmentPeek = useRef(false);
  /** Resting the mouse on an attachment of the composer: the preview of the terminal's links (D4). */
  const hoverAttachment = (e: MouseEvent, marker: string) => {
    const v = markerView(marker);
    if (!canHover.matches || (v.path === undefined && v.image === undefined)) return;
    const mine = ++attachmentHover.current;
    const at = composerOrigin();
    setTimeout(() => {
      if (mine !== attachmentHover.current) return;
      const path = v.path !== undefined ? Promise.resolve(v.path) : v.image !== undefined ? hoverPath(at, v.image) : null;
      if (!path) return;
      void path
        .then((p) => {
          if (mine !== attachmentHover.current) return;
          attachmentPeek.current = true;
          peekFile(at, p, undefined, e, 0);
        })
        .catch(() => {});
    }, PEEK_DELAY);
  };
  const leaveAttachment = () => {
    attachmentHover.current++;
    if (!attachmentPeek.current) return;
    attachmentPeek.current = false;
    hidePeek();
  };
  /** A click or a tap on an attachment: its file in the viewer, as from the terminal. */
  const openAttachment = (marker: string) => {
    leaveAttachment();
    const v = markerView(marker);
    const at = composerOrigin();
    if (v.path !== undefined) openFile(at, v.path);
    else if (v.image !== undefined)
      void imagePath(at, v.image)
        .then((p) => openFile(at, p))
        .catch((err: Error) => toast(err.message, 'error'));
  };
  const paneGeometry = `${pane.left},${pane.top},${pane.width},${pane.height}`;
  const polledSize = windowSize(window);
  // The hub's poll reporting the window's new size reads the screen again: the box may be found at its new place.
  const polledSizeKey = `${polledSize.width}x${polledSize.height}`;
  useEffect(() => detectBox.current(), [prefs.value.composer, pane.id, pane.command, scrolledBack, paneGeometry, polledSizeKey, fontSize, ready]);
  useEffect(
    () => () => {
      clearTimeout(settleTimer.current);
      clearTimeout(hideTimer.current);
      clearTimeout(coverTimer.current);
      clearTimeout(removalTimer.current);
      clearTimeout(cedeTimer.current);
      openPane.current = '';
      // The removal ends unseen: what waits for it does not go.
      removal.current = null;
      endRemovalWaits(false);
    },
    [],
  );
  /**
   * The composer's send: it covers the box from the start for up to SEND_COVER_MS, and once the hub has
   * pressed Enter until the box is found empty, for up to SENT_COVER_MS. A paste without Enter or a
   * failure ends it at once. At each limit the box is looked at again, even with no redraw. A cede to a
   * menu (`cede`) covers it with no limit until it settles (composerCeded, or `over`): past a limit the
   * box holds the pasted text, the composer would hide and keys typed after would pass the held ones.
   */
  const composerSend = (phase: 'start' | 'cede' | 'sent' | 'over') => {
    clearTimeout(coverTimer.current);
    if (phase === 'over') sendCover.current = { pane: '', until: 0, sent: false };
    else if (phase === 'cede') sendCover.current = { pane: pane.id, until: Infinity, sent: false };
    else {
      const ms = phase === 'start' ? SEND_COVER_MS : SENT_COVER_MS;
      sendCover.current = { pane: pane.id, until: performance.now() + ms, sent: phase === 'sent' };
      coverTimer.current = setTimeout(() => detectBox.current(), ms + 10);
    }
    detectBox.current();
  };
  /** The composer's text went into Claude Code's box without Enter: the owner reviews it on the terminal. */
  const composerPasted = () => {
    if (isTouch) input.current?.focus({ preventScroll: true });
    else termRef.current?.focus();
  };
  /**
   * The composer of `hostId`/`paneId` ceded the box to a menu: its text and the key are in Claude Code's
   * box (or on their way), and `typed`, what the owner typed meanwhile or the key itself when there was
   * nothing to paste, goes after them. The send's cover ends, the composer hides at once with the keyboard
   * handed to the terminal, and stays off the box for CEDE_HOLD_MS while it still reads empty. Only while
   * the terminal shows that pane (openPane): `sendRaw` types into the session's active pane, so for another
   * one, or once this view is gone, it does nothing and answers false.
   */
  const composerCeded = (hostId: string, paneId: string, typed: string): boolean => {
    if (openPane.current !== `${hostId}\t${paneId}`) return false;
    clearTimeout(coverTimer.current);
    sendCover.current = { pane: '', until: 0, sent: false };
    cedeHold.current = { pane: paneId, until: performance.now() + CEDE_HOLD_MS };
    clearTimeout(cedeTimer.current);
    cedeTimer.current = setTimeout(() => detectBox.current(), CEDE_HOLD_MS + 10);
    hideComposer();
    if (typed) sendRaw(typed);
    return true;
  };

  useEffect(() => {
    const term = termRef.current;
    if (!term) return;
    term.options.theme = TERM_THEMES[theme].xterm;
    term.options.minimumContrastRatio = TERM_THEMES[theme].minContrast;
  }, [theme]);

  const toggle = (m: Mod) => {
    const next = new Set(mods);
    if (next.has(m)) next.delete(m);
    else next.add(m);
    setMods(next);
    // With the composer showing, the next key typed takes the sticky Ctrl or Alt to the terminal.
    if (next.size && composerInput.current) armNextKey(false);
    else if (!next.size && !nextKey.current?.hold) releaseKeys(true);
  };

  /** A key or text button of the bar, with the sticky Ctrl/Alt (used up by it), sent once the composer's answer is in its option. */
  const press = (b: KeybarButton) => {
    const ctrl = mods.has('ctrl');
    const alt = mods.has('alt');
    if (mods.size) setMods(new Set());
    if (b.kind === 'key') {
      const seq = keySeq(b.key, ctrl || !!b.ctrl, alt || !!b.alt);
      void answerWritten().then((ok) => ok && sendRaw(seq));
      return keySent(seq);
    }
    if (b.kind !== 'text') return;
    const text = b.text.length === 1 ? applyMods(b.text, ctrl, alt) : b.text;
    void answerWritten().then((ok) => {
      if (!ok) return;
      sendRaw(text);
      if (b.enter) setTimeout(() => sendRaw('\r'), ENTER_DELAY_MS);
    });
    keySent(b.enter ? '\r' : b.text);
  };

  /**
   * A button over the terminal keeps the keyboard as it is. Up, the input proxy keeps the
   * focus. Put away with Android's back gesture, the proxy is still focused and Chrome
   * would bring the keyboard back on the tap: it lets go of the focus instead.
   */
  const keepFocus = (e: Event) => {
    e.preventDefault();
    if (document.activeElement === input.current && keyboardDismissed) hideKeyboard();
  };
  const keybarButton = (b: KeybarButton, i: number) => {
    const label = b.label || defaultLabel(b);
    switch (b.kind) {
      case 'ctrl':
      case 'alt':
        return (
          <button key={i} class={`key mod ${mods.has(b.kind) ? 'on' : ''}`} onPointerDown={keepFocus} onClick={() => toggle(b.kind as Mod)} aria-pressed={mods.has(b.kind)}>
            {label}
          </button>
        );
      case 'prefix':
        return (
          <button key={i} class="key key-prefix" onPointerDown={keepFocus} onClick={() => {
              // The terminal takes the keyboard first: the composer losing it writes its answer, which the prefix waits for.
              if (composerInput.current) armNextKey(true);
              sendTyped(prefixBytes(host.prefix));
            }} title={`Prefijo de tmux (${host.prefix ?? 'C-b'})`}>
            {b.label || (host.prefix ?? 'C-b').replace('C-', '^')}
          </button>
        );
      default:
        return (
          <button key={i} class="key" title={describe(b)} onPointerDown={keepFocus} onClick={() => press(b)}>
            {label}
          </button>
        );
    }
  };
  const keybar = hubSettings.value?.keybar ?? DEFAULT_KEYBAR;
  const actions = terminalActions({ host: host.id, pane, scrolledBack, dictating: dictating.value });
  const keyScale = (hubSettings.value?.keybarScale ?? KEYBAR_SCALE_DEFAULT) / 100;
  // The 📎 and 🎤 came, went or changed width (the recording's clock): the composer measures them again.
  useEffect(() => detectBox.current(), [actions?.attach, actions?.beside, dictating.value?.phase]);
  /** A socket again after one that worked: the screen keeps the old one's, dimmed, under a small notice. */
  const reconnecting = attempt > 0 && (state === 'connecting' || state === 'lost');

  return (
    <div class="term">
      <div class="term-main" ref={main}>
        <div class={`term-box ${attempt > 0 && state !== 'open' ? 'stale' : ''}`} ref={box} />
        {areas && <ChoiceAreas areas={areas} onPress={pressArea} />}
        {composer && (
          <Composer
            key={`${host.id}:${pane.id}:${composer.answer ? `answer:${composer.answer.question}` : 'box'}`}
            host={host.id}
            pane={pane.id}
            place={composer.place}
            markers={composer.markers}
            prompt={composer.prompt}
            font={{ family: FONT_FAMILY, size: fontSize, background: TERM_THEMES[theme].xterm.background ?? 'var(--base)', foreground: TERM_THEMES[theme].xterm.foreground ?? 'var(--text)' }}
            inputRef={composerInput}
            tmuxPrefix={prefixSeq.current}
            onTerminal={composerTerminal}
            onPasted={composerPasted}
            onCeded={composerCeded}
            onSend={composerSend}
            onRemove={removeAttachment}
            removed={removed}
            hover={hoverAttachment}
            leave={leaveAttachment}
            open={openAttachment}
            aside={holding}
            onFocus={() => releaseKeys(false)}
            answer={composer.answer}
            onClearAnswer={clearAnswer}
          />
        )}
        {/*
          📎 and 🎤 (see terminalActions). The 📎 is a conditional child before the 🎤, so the 🎤 keeps its
          element when the group moves beside the page buttons: unmounted, a held press would never be released.
        */}
        {actions && (
          <div class={`term-actions ${actions.beside ? 'beside' : ''}`}>
            {actions.attach && <AttachButton hostId={host.id} paneId={pane.id} class="fab" onPointerDown={keepFocus} />}
            <div class="term-mic">
              <MicButton hostId={host.id} paneId={pane.id} class="fab" onPointerDown={keepFocus} />
            </div>
          </div>
        )}
        {scrolledBack && (
          <div class="fabs">
            <button class="fab" aria-label="Página anterior" title="Página anterior" onPointerDown={keepFocus} onClick={() => page('up')}>
              <IconPageUp />
            </button>
            <button class="fab" aria-label="Página siguiente" title="Página siguiente" onPointerDown={keepFocus} onClick={() => page('down')}>
              <IconPageDown />
            </button>
            <button class="fab" aria-label="Ir al final" title="Ir al final" onPointerDown={keepFocus} onClick={scrollToEnd}>
              <IconEnd />
            </button>
          </div>
        )}
        {range && handle(0)}
        {range && handle(1)}
        {range && finger && termRef.current && box.current && main.current && (
          <Loupe term={termRef.current} el={box.current} main={main.current} range={range} at={finger} />
        )}
        {range && (
          <div class="term-copy">
            <button class="btn btn-primary" onPointerDown={keepFocus} onClick={copySelection}>
              Copiar
            </button>
            <button class="btn" aria-label="Quitar la selección" title="Quitar la selección" onPointerDown={keepFocus} onClick={() => termRef.current?.clearSelection()}>
              <IconClose />
            </button>
          </div>
        )}
      </div>
      {isTouch && (
        <textarea
          ref={input}
          class="term-input"
          aria-label="Entrada de la terminal"
          autocapitalize="off"
          autocomplete="off"
          spellcheck={false}
          enterkeyhint="enter"
          rows={1}
        />
      )}
      {reconnecting && (
        <div class="term-status" role="status">
          Reconectando… <Elapsed from={Math.max(lostAt.current, shownAt)} />
        </div>
      )}
      {state !== 'open' && !reconnecting && (
        <div class="term-overlay">
          {state === 'connecting' || state === 'lost' ? (
            <span class="dim">Abriendo terminal…</span>
          ) : (
            <>
              <span>Terminal desconectada</span>
              <button
                class="btn"
                onClick={() => {
                  retries.current = 0;
                  lostAt.current = performance.now();
                  setAttempt(attempt + 1);
                }}
              >
                Reconectar
              </button>
            </>
          )}
        </div>
      )}
      {above && <div class="term-above">{above}</div>}
      {isTouch && keybar.length > 0 && <div class="keybar scroll-x" style={{ '--key-scale': keyScale }}>{keybar.map(keybarButton)}</div>}
    </div>
  );
}
