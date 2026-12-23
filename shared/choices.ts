// Detects the numbered choice menus Claude Code draws (permission prompts,
// AskUserQuestion, plan approval) at the bottom of a pane:
//
//    Do you want to proceed?
//    ❯ 1. Yes
//      2. Yes, and don't ask again for this command
//      3. No, and tell Claude what to do differently (esc)
//
// Read by the hub for the notifications' answer buttons (POST /api/respond). Plain functions.

export interface Choice {
  key: string; // the digit that selects it
  label: string;
  selected: boolean;
}

export interface ChoicePrompt {
  question?: string;
  choices: Choice[];
  /** Its options take no number: the arrows move the cursor to one and Enter picks it (Copilot CLI's questions). */
  arrows?: boolean;
  /**
   * What tells this prompt from another: the rows of its box down to its last option, as on screen but
   * for the blanks at their end and the cursor. The hub compares its hash, so a stale answer is never
   * typed into something else.
   */
  identity: string;
}

const ANSI = /\x1b\[[0-9;:?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b[()][A-Z0-9]|\x1b[=>]/g;
const BOX = /^[\s│┃|╭╮╰╯─━]+|[\s│┃|╭╮╰╯─━]+$/g;
/** A row that starts an option: `❯ 1. Rojo`, `  2. [✔] Fresa`, `│ ❯ 1. Yes`; the label may be empty (a blank placeholder). */
const OPTION = /^([\s│┃|]*?)(❯|›|>)?\s*(\d{1,2})[.)](?= |$) ?(\[[ ✔✓x×]\](?= |$) ?)?(.*)$/;
/** The rule between a question's own options and «Chat about this». */
const RULE = /^\s*[─━]{10,}\s*$/;
/** The row of a multiple-choice question that moves on: `Submit` alone, `Next` in a question of several parts; `❯    Submit` under the cursor. */
const SUBMIT = /^(?:\s{3,}|\s*(?:❯|›|>)\s+)(?:Submit|Next)\s*$/;
/** A row that goes on with the option above: its description, or its wrapped text. */
const CONTINUES = /^[│┃|]?\s{3,}\S/;
/** The cursor on an option's first row. */
const CURSOR = /^([\s│┃|]*?)(❯|›|>)/;
/** The top of a box whose rows start with `│`, and of any other. Agents indent the commands and files they show, so neither is found in one. */
const CORNER_TOP = /^╭/;
const RULE_TOP = /^[─━]{10}/;
/** Under the options of a box that does not fit in the pane: how many of its rows are out of sight. */
const HIDDEN_ROWS = /^\s*↑ \d+ more lines?\s*$/;

/** An option's first row as it reads with the cursor elsewhere. */
export const withoutCursor = (row: string): string => row.replace(CURSOR, '$1 ');

/** One option of a choice menu on a pane's rows. */
interface Found {
  /** The number that picks it, and its digits. */
  n: number;
  key: string;
  /** Its first row. */
  top: number;
  /** Its rows: its first one, and its description or its wrapped text. */
  height: number;
  /** What follows the number, checkbox included. */
  text: string;
  /** The cursor (`❯`) is on it. */
  cursor: boolean;
}

/**
 * The options of the menu among the last `bottomLines` rows that are not blank, or null. A menu has
 * a cursor, on an option or on the row `Submit` (or `Next`) of a multiple-choice question.
 */
function findMenu(rows: string[], bottomLines: number): Found[] | null {
  const lines = rows.map((l) => l.replace(/\s*[│┃|]\s*$/, ''));
  let end = lines.length;
  while (end && !lines[end - 1].trim()) end--;
  const start = Math.max(0, end - bottomLines);

  const found: Found[] = [];
  for (let i = start; i < end; i++) {
    const m = OPTION.exec(lines[i]);
    if (!m) continue;
    let height = 1;
    while (i + height < end) {
      const next = lines[i + height];
      if (OPTION.test(next) || RULE.test(next) || SUBMIT.test(next) || !CONTINUES.test(next)) break;
      height++;
    }
    found.push({ n: Number(m[3]), key: m[3], top: i, height, text: `${m[4] ?? ''}${m[5]}`.trim(), cursor: !!m[2] });
  }

  // The last run 1, 2, 3... with at most 3 rows between an option's last row and the next option.
  let best: Found[] = [];
  for (let i = 0; i < found.length; i++) {
    if (found[i].n !== 1) continue;
    const run = [found[i]];
    for (let j = i + 1; j < found.length; j++) {
      const prev = run[run.length - 1];
      const gap = found[j].top - (prev.top + prev.height);
      if (found[j].n === prev.n + 1 && gap <= 3) run.push(found[j]);
      else if (gap > 3) break;
    }
    if (run.length >= 2) best = run;
  }
  if (best.length < 2) return null;

  // The row that moves on sits between the options, or right under the last one.
  let submit: number | null = null;
  best.forEach((o, k) => {
    const until = k + 1 < best.length ? best[k + 1].top : Math.min(end, o.top + o.height + 2);
    for (let r = o.top + o.height; r < until; r++) if (SUBMIT.test(lines[r])) submit = r;
  });
  const submitCursor = submit !== null && /^\s*(?:❯|›|>)/.test(lines[submit]);
  // A numbered list in Claude's prose has no cursor.
  if (!submitCursor && !best.some((o) => o.cursor)) return null;
  return best;
}

/**
 * The identity of a menu (`ChoicePrompt.identity`): every row from under its box's top (from the top of
 * the screen, when the box's is above it) to the last option it offers, then the count of hidden rows.
 * The options it does not offer and the row that moves on are left out: one may be typed in, the other
 * only carries the cursor.
 */
function identityOf(rows: string[], found: Found[], offered: Found[]): string {
  const first = found[0]!;
  const top = rows[first.top]!.startsWith('│') ? CORNER_TOP : RULE_TOP;
  let start = first.top;
  while (start > 0 && !top.test(rows[start - 1]!)) start--;
  const last = offered[offered.length - 1]!;
  const box: string[] = [];
  for (let i = start; i < last.top + last.height; i++) {
    const option = found.find((o) => i >= o.top && i < o.top + o.height);
    if (option ? !offered.includes(option) : i > first.top && SUBMIT.test(rows[i]!)) continue;
    box.push(option?.top === i ? withoutCursor(rows[i]!) : rows[i]!);
  }
  const after = found[found.length - 1]!;
  const hidden = rows[after.top + after.height];
  if (hidden !== undefined && HIDDEN_ROWS.test(hidden)) box.push(hidden);
  return box.map((row) => row.trimEnd()).join('\n');
}

/**
 * The choice menu at the bottom of a pane's screen, or null if there is none. `omit` drops the
 * options whose text it says so for (a row that no number answers, as Antigravity's «Write-in...»);
 * a menu left with none is no menu.
 */
export function parseChoices(screen: string, bottomLines = 24, omit?: (text: string) => boolean): ChoicePrompt | null {
  const rows = screen.replace(ANSI, '').split('\n');
  const found = findMenu(rows, bottomLines);
  const best = found && (omit ? found.filter((o) => !omit(o.text)) : found);
  if (!found || !best?.length) return null;
  const lines = rows.map((l) => l.replace(BOX, ''));

  let question: string | undefined;
  for (let i = best[0].top - 1; i >= Math.max(0, best[0].top - 5); i--) {
    const l = lines[i].trim();
    if (l && !OPTION.test(l)) {
      question = l;
      break;
    }
  }
  const choices = best.map((o) => ({ key: o.key, label: o.text.replace(/\s{2,}/g, ' ').slice(0, 90), selected: o.cursor }));
  return { question, choices, identity: identityOf(rows, found, best) };
}
