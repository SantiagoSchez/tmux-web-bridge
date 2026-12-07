// Reads a pane captured with `tmux capture-pane -p -e` (fixtures/composer/*.ansi) the way the panel reads
// xterm's cells: the text of each row, the cells written faint (a placeholder) blank, and the columns
// drawn with a background colour.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

interface Capture {
  rows: string[];
  /** Per row, the columns written with a background colour. */
  backgrounds: Set<number>[];
}

function read(name: string): Capture {
  const ansi = readFileSync(join(import.meta.dirname, 'composer', `${name}.ansi`), 'utf8');
  const rows: string[] = [];
  const backgrounds: Set<number>[] = [];
  let row = '';
  let bg = new Set<number>();
  let faint = false;
  let coloured = false;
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
        else if (p === '22') faint = false;
        else if (p === '0') faint = coloured = false;
        else if (p === '49') coloured = false;
        else if (p === '48') {
          coloured = true;
          // 48;5;N or 48;2;R;G;B
          j += ps[j + 1] === '5' ? 2 : 4;
        } else if (p === '38') j += ps[j + 1] === '5' ? 2 : 4;
        else if (/^4[0-7]$|^10[0-7]$/.test(p)) coloured = true;
      }
    } else if (c === '\n') {
      rows.push(row);
      backgrounds.push(bg);
      row = '';
      bg = new Set();
    } else {
      if (coloured) bg.add(row.length);
      row += faint ? ' ' : c;
    }
  }
  if (row) {
    rows.push(row);
    backgrounds.push(bg);
  }
  return { rows, backgrounds };
}

/** The rows of a captured pane, as the panel reads them. */
export function screen(name: string): string[] {
  return read(name).rows;
}

/** The rows of a captured pane as the hub reads them with `capture-pane -p`: plain text, faint cells kept. */
export function plainScreen(name: string): string[] {
  return readFileSync(join(import.meta.dirname, 'composer', `${name}.ansi`), 'utf8')
    .replace(/\x1b\[[0-9;:]*[A-Za-z]/g, '')
    .split('\n');
}

/** The columns of each row of a captured pane that are drawn with a background colour. */
export function backgrounds(name: string): Set<number>[] {
  return read(name).backgrounds;
}
