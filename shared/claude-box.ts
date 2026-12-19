// Where Claude Code's input box is on a pane's screen. On a touch device, a tap while typing on the
// terminal that falls outside the box does what it does with the keyboard hidden (the panel's tapAction).
// Plain functions: imported by web and server.

/** The rows of Claude Code's input box on a pane's screen, relative to the pane. */
export interface InputBox {
  /** First row of the text area. */
  top: number;
  /** Rows of the text area. */
  height: number;
}

const RULE = /^─{10,}$/;

/**
 * The box whose closing rule is at `end`, in the current form: a rule, a row starting with `❯` and
 * a space (a no-break one in Claude Code 2.1), rows starting with two spaces (or empty), and the rule.
 */
function currentForm(rows: string[], end: number): InputBox | null {
  for (let first = end - 1; first > 0; first--) {
    const row = rows[first];
    // \s takes the no-break space too.
    if (/^❯(?:\s|$)/.test(row)) return RULE.test(rows[first - 1].trimEnd()) ? { top: first, height: end - first } : null;
    if (row.trimEnd() !== '' && !row.startsWith('  ')) return null;
  }
  return null;
}

/** The box whose bottom border is at `end`, in the older form: `╭─╮`, `│ > … │` and `│   … │` rows, `╰─╯`. */
function olderForm(rows: string[], end: number): InputBox | null {
  for (let first = end - 1; first > 0; first--) {
    const row = rows[first].trimEnd();
    if (!row.startsWith('│') || !row.endsWith('│')) return null;
    if (row.startsWith('│ > ')) return /^╭─+╮$/.test(rows[first - 1].trimEnd()) ? { top: first, height: end - first } : null;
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

const ESCAPE = /\x1b(?:\[([0-9;:?]*)([A-Za-z])|\][^\x07\x1b]*(?:\x07|\x1b\\)|.)/g;

/** Whether an SGR's parameters leave the text faint, from `faint` before it. Colour arguments (38;5;n, 38;2;r;g;b) are skipped, so their numbers are never read as codes. */
function faintAfter(params: string, faint: boolean): boolean {
  const codes = params.split(';').map((p) => Number(p.split(':')[0]) || 0);
  for (let i = 0; i < codes.length; i++) {
    const c = codes[i];
    if (c === 38 || c === 48 || c === 58) i += codes[i + 1] === 5 ? 2 : codes[i + 1] === 2 ? 4 : 0;
    else if (c === 2) faint = true;
    else if (c === 0 || c === 22) faint = false;
  }
  return faint;
}

/** A row of `capture-pane -e` as plain text, its faint cells blank. Faintness carries over from row to row, as on the terminal. */
function plainRows(screen: string): string[] {
  let faint = false;
  return screen.split('\n').map((line) => {
    let out = '';
    let last = 0;
    for (const m of line.matchAll(ESCAPE)) {
      const text = line.slice(last, m.index);
      out += faint ? ' '.repeat([...text].length) : text;
      last = m.index + m[0].length;
      if (m[2] === 'm') faint = faintAfter(m[1] ?? '', faint);
    }
    const rest = line.slice(last);
    return out + (faint ? ' '.repeat([...rest].length) : rest);
  });
}

/**
 * Whether Claude Code's input box on a screen read with `capture-pane -p -e -J` holds nothing: no
 * typed text, no attachment, only its faint placeholder at most. No box found (a shell, a
 * permission, a box drawn some other way) is not empty: the hub types nothing it cannot see room for.
 */
export function boxIsEmpty(screen: string): boolean {
  const rows = plainRows(screen);
  const box = findInputBox(rows);
  if (!box) return false;
  // Only the box's first row can start with ❯ (or │ >): findInputBox takes no other.
  return rows.slice(box.top, box.top + box.height).every((row) => {
    const text = row.trimEnd().startsWith('│') ? row.trimEnd().replace(/^│( >)?/, '').replace(/│$/, '') : row.replace(/^❯/, '');
    return text.trim() === '';
  });
}
