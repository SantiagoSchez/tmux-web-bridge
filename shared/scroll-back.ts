// How far the owner scrolled a full-screen program back in the panel's terminal.

/** One thing the owner did that scrolls the pane. */
export type ScrollStep =
  /** The finger dragged the text one line: 1 towards the end, -1 back. */
  | { kind: 'line'; dir: 1 | -1 }
  /** «Página anterior» or «Página siguiente», on a terminal this many rows high. */
  | { kind: 'page'; dir: 'up' | 'down'; rows: number }
  /** «Ir al final». */
  | { kind: 'end' };

export interface ScrollState {
  /** How far back the panel believes the program is; the page buttons show while it is above zero. */
  count: number;
  /** The rows that «Página anterior» added and no «Página siguiente» has taken back yet. */
  paged: number;
}

/** At the end of the pane. */
export const AT_END: ScrollState = { count: 0, paged: 0 };

/**
 * The state after one step. A full-screen program does not report whether it is scrolled,
 * and a wheel step and a page key move it by amounts the panel does not know, so the count
 * may overestimate but must not reach zero while the program is still scrolled back.
 * «Página siguiente» takes back only what an earlier «Página anterior» added (the same key
 * moves the program by the same amount both ways), never the lines the finger added. That
 * holds while a page key scrolls the program no further than `rows` wheel steps, as it does
 * in Claude Code and common editors.
 */
export function scrollBack(state: ScrollState, step: ScrollStep): ScrollState {
  if (step.kind === 'end') return AT_END;
  if (step.kind === 'line') return settle(state.count - step.dir, state.paged);
  if (step.dir === 'up') return settle(state.count + step.rows, state.paged + step.rows);
  const undo = Math.min(step.rows, state.paged);
  return settle(state.count - undo, state.paged - undo);
}

/**
 * Neither goes below zero, and `paged` never exceeds `count`: a drag down past the program's
 * end stops the program there, and the page it held is lost, so a later «Página siguiente»
 * may take back no more than the count left.
 */
function settle(count: number, paged: number): ScrollState {
  return count <= 0 ? AT_END : { count, paged: Math.min(count, Math.max(0, paged)) };
}
