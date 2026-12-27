// A tmux with one pane, too low for what its agent draws: what TallWindows asks of it, and the screen
// of its size. It stands for the machine in the tests of what reads and answers such a question.

import type { TmuxExec } from '../exec.js';

/** The pane `%1` of window `@1`, 15 rows high: it shows `low`, and `tall` while its window is tall. */
export function lowPane(low: string, tall: string) {
  const pane = {
    low,
    tall,
    /** The terminals that show its window. */
    clients: 0,
    rows: 15,
    /** When its window last wrote, as tmux gives it: another value each time it does. */
    written: 100 as number | '',
    /** How long after a resize its program draws itself, in ms: at once unless a test says otherwise. */
    drawsAfter: 0,
    /** The heights its window was asked to have. */
    resizes: [] as string[],
    /** What was typed into it, and the height it had then. */
    typed: [] as string[],
    screen: () => (pane.rows > 15 ? pane.tall : pane.low),
  };
  const run = async (args: string[]): Promise<string> => {
    if (args[0] === 'resize-window') {
      // As tmux does, what is captured in the same command is still the screen from before: the program draws later.
      const before = pane.screen();
      const rows = args[args.indexOf('-y') + 1]!;
      pane.resizes.push(rows);
      pane.rows = Number(rows);
      // Its program draws itself in the new size.
      const draws = () => pane.written !== '' && pane.written++;
      if (pane.drawsAfter) setTimeout(draws, pane.drawsAfter);
      else draws();
      return args.includes('capture-pane') ? before : args.includes('display-message') ? 'layout\n' : '';
    }
    if (args[0] === 'display-message') {
      if (args.at(-1) === '#{window_activity}') return `${pane.written}\n`;
      if (args.includes('capture-pane')) return `${pane.written}\n${await run(args.slice(args.indexOf('capture-pane')))}`;
      return args.includes('list-panes') ? `%1 @1 ${pane.clients} ${pane.rows} 1 0 ${pane.rows} layout\n%1\nlatest\n` : `${pane.clients} ${pane.rows}\n`;
    }
    // As tmux does: the styles of a screen come only with `-e`.
    if (args[0] === 'capture-pane') return args.includes('-e') ? pane.screen() : pane.screen().replace(/\x1b\[[0-9;:]*m/g, '');
    pane.typed.push(`${args.slice(3).join(' ')} at ${pane.rows}`);
    return '';
  };
  return { pane, exec: { run } as unknown as TmuxExec };
}
