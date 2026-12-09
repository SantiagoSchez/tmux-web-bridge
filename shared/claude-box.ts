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
