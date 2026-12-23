// Reads a pane captured with `tmux capture-pane -p -e` (fixtures/claude-code/*.ansi, fixtures/agy/*.ansi
// for Antigravity and fixtures/copilot/*.ansi for Copilot CLI) the way the panel reads xterm's cells, or
// the way the hub reads `capture-pane -p`.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** The folder of the captures of an agent. */
type Agent = 'claude-code' | 'agy' | 'copilot';

/** A capture as `capture-pane -p -e` wrote it, escapes included. */
export const capture = (name: string, agent: Agent = 'claude-code') => readFileSync(join(import.meta.dirname, agent, `${name}.ansi`), 'utf8');

/** The rows of a captured pane, as the panel reads them: the cells written faint (a placeholder) blank. */
export function screen(name: string, agent: Agent = 'claude-code'): string[] {
  const ansi = capture(name, agent);
  const rows: string[] = [];
  let row = '';
  let faint = false;
  for (let i = 0; i < ansi.length; i++) {
    const c = ansi[i];
    if (c === '\x1b') {
      const m = /^\x1b\[([0-9;:]*)([A-Za-z])/.exec(ansi.slice(i));
      if (!m) continue;
      i += m[0].length - 1;
      if (m[2] !== 'm') continue;
      const ps = (m[1] || '0').split(';');
      for (let j = 0; j < ps.length; j++) {
        const p = ps[j];
        if (p === '2') faint = true;
        else if (p === '22' || p === '0') faint = false;
        // 38;5;N or 38;2;R;G;B, 48;… alike: their numbers are no attributes.
        else if (p === '38' || p === '48') j += ps[j + 1] === '5' ? 2 : 4;
      }
    } else if (c === '\n') {
      rows.push(row);
      row = '';
    } else row += faint ? ' ' : c;
  }
  if (row) rows.push(row);
  return rows;
}

/** The rows of a captured pane as the hub reads them with `capture-pane -p`: plain text, faint cells kept. */
export function plainScreen(name: string, agent: Agent = 'claude-code'): string[] {
  return capture(name, agent)
    .replace(/\x1b\[[0-9;:]*[A-Za-z]/g, '')
    .split('\n');
}
