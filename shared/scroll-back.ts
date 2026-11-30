// How far the owner scrolled a full-screen program back in the panel's terminal.

/** One thing the owner did that scrolls the pane. */
export type ScrollStep =
  /** The finger dragged the text one line: 1 towards the end, -1 back. */
  | { kind: 'line'; dir: 1 | -1 }
  /** «Página anterior» or «Página siguiente», on a terminal this many rows high. */
  | { kind: 'page'; dir: 'up' | 'down'; rows: number }
  /** «Ir al final». */
  | { kind: 'end' };

/**
 * The count after one step; the page buttons show while it is above zero. A full-screen
 * program does not report whether it is scrolled, and a wheel step and a page key move it
 * by amounts the panel does not know, so the count may overestimate but never reach zero
 * early: «Página siguiente» takes nothing away (it stays until «Ir al final» or a drag down).
 */
export function scrollBack(count: number, step: ScrollStep): number {
  if (step.kind === 'end') return 0;
  if (step.kind === 'line') return Math.max(0, count - step.dir);
  return step.dir === 'up' ? count + step.rows : count;
}
