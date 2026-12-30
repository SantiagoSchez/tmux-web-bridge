// Which window the shortcut of a space (by default Ctrl+Shift+N) opens. Plain functions: imported by web, and tested from server.

import { markedAgentOf } from './agents.js';
import type { WindowInfo } from './types.js';

/**
 * The id of the window the shortcut of a space opens, given the space's `windows` and the id of the
 * `open` one when it is on the same machine, else null. With one of them open, the next by its number,
 * and the first after the last; from outside, the first with an agent in any of its panes, else the
 * active one, else the first. Null when the space has no window. Nothing is remembered between calls:
 * the open window is the whole state of the rotation, so coming back to a space starts at its agent.
 */
export function spaceStop(windows: readonly WindowInfo[], open: string | null): string | null {
  const byNumber = [...windows].sort((a, b) => a.index - b.index);
  const at = byNumber.findIndex((w) => w.id === open);
  const stop =
    at >= 0
      ? byNumber[(at + 1) % byNumber.length]
      : (byNumber.find((w) => w.panes.some(markedAgentOf)) ?? byNumber.find((w) => w.active) ?? byNumber[0]);
  return stop?.id ?? null;
}
