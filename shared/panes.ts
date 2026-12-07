// Which pane of a tmux window a cell of the panel's terminal belongs to. The terminal shows
// the whole window from its top left corner (the panel's tmux client has no status line),
// so a link in a split window belongs to the pane under it, not to the selected one.

import type { PaneInfo, WindowInfo } from './types.js';

/**
 * The pane at a cell (0-based column and row of the screen) of a terminal of cols × rows:
 * the active pane of a zoomed window, else the pane whose rectangle holds the cell.
 * Nothing on a border, or when the window does not fit (tmux then shows part of it, at an
 * offset the panel does not know).
 */
export function paneAt(window: WindowInfo, col: number, row: number, cols: number, rows: number): PaneInfo | undefined {
  if (!windowFits(window, cols, rows)) return undefined;
  return shownPanes(window).find((p) => col >= p.left && col < p.left + p.width && row >= p.top && row < p.top + p.height);
}

/** The panes the terminal shows: the active one alone in a zoomed window. */
function shownPanes(window: WindowInfo): PaneInfo[] {
  const zoomed = window.zoomed ? window.panes.find((p) => p.active) : undefined;
  return zoomed ? [zoomed] : window.panes;
}

/**
 * Whether the window fits a terminal of cols × rows. When it does not, tmux shows part of it at
 * an offset the panel does not know, so nothing on screen can be placed by the panes' geometry.
 */
export function windowFits(window: WindowInfo, cols: number, rows: number): boolean {
  const { width, height } = windowSize(window);
  return width <= cols && height <= rows;
}

/**
 * The window's size as tmux last reported it: the right and bottom edge of the panes the terminal
 * shows. Right after the terminal changes size it is still the old one, until the hub polls again.
 */
export function windowSize(window: WindowInfo): { width: number; height: number } {
  const shown = shownPanes(window);
  return { width: Math.max(0, ...shown.map((p) => p.left + p.width)), height: Math.max(0, ...shown.map((p) => p.top + p.height)) };
}

/**
 * Whether the pane runs Claude Code: the hub reports a Claude Code binary (named after its
 * version) as `claude`. Not the kit's mark, which a shell keeps after Claude Code exits.
 */
export function runsClaudeCode(pane: Pick<PaneInfo, 'command'>): boolean {
  return pane.command === 'claude';
}

/**
 * What floats over a pane's terminal, in its bottom right corner: nothing, or the 🎤 (when dictation
 * is on) with the 📎 only on Claude Code. Scrolled back, the page buttons take the corner; a dictation
 * of the pane in progress keeps its 🎤 beside them, alone, so it can still be stopped or discarded.
 */
export function terminalActions(o: {
  host: string;
  pane: Pick<PaneInfo, 'id' | 'command'>;
  scrolledBack: boolean;
  dictating: { phase: 'recording' | 'sending'; host: string; pane: string } | null;
}): { attach: boolean; beside: boolean } | null {
  if (!o.scrolledBack) return { attach: runsClaudeCode(o.pane), beside: false };
  const here = o.dictating?.host === o.host && o.dictating.pane === o.pane.id;
  return here ? { attach: false, beside: true } : null;
}
