// What a tap on the panel's terminal does on a touch device.

/** What the terminal knows when a finger taps it. */
export interface TapState {
  /** A link lies under the finger. */
  onLink: boolean;
  /** The owner is typing: the on-screen keyboard is up and the pane shows its live end. */
  typing: boolean;
  /** The pane shows its live end: not in copy mode and not scrolled up by the panel. */
  atEnd: boolean;
  /** tmux reports the mouse to the terminal (`mouse on`). */
  mouse: boolean;
}

/**
 * Open the link, move the cursor of the line being typed, or click the pane (when tmux
 * takes the mouse) and bring up the keyboard (only at the live end: scrolled back, the
 * owner is reading and the keyboard would cover what the click shows).
 */
export type TapAction = { kind: 'link' } | { kind: 'cursor' } | { kind: 'click'; click: boolean; keyboard: boolean };

export function tapAction(s: TapState): TapAction {
  if (s.onLink) return { kind: 'link' };
  if (s.typing) return { kind: 'cursor' };
  return { kind: 'click', click: s.mouse, keyboard: s.atEnd };
}

/**
 * A left-button press and release at a cell of the screen (0-based), as SGR mouse
 * reports (mode 1006), the encoding tmux asks its client terminal for.
 */
export function clickReport(col: number, row: number): string {
  const at = `0;${col + 1};${row + 1}`;
  return `\x1b[<${at}M\x1b[<${at}m`;
}
