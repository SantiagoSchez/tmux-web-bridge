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
  /** Identifies this exact prompt, so a stale answer is never typed into something else. */
  fingerprint: string;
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

function hash(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return h.toString(16);
}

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
 * The choice menu at the bottom of a pane's screen, or null if there is none. `omit` drops the
 * options whose text it says so for (a row that no number answers, as Antigravity's «Write-in...»);
 * a menu left with none is no menu.
 */
export function parseChoices(screen: string, bottomLines = 24, omit?: (text: string) => boolean): ChoicePrompt | null {
  const rows = screen.replace(ANSI, '').split('\n');
  const found = findMenu(rows, bottomLines);
  const best = found && (omit ? found.filter((o) => !omit(o.text)) : found);
  if (!best?.length) return null;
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
  return { question, choices, fingerprint: hash(`${question ?? ''}\n${choices.map((c) => `${c.key}.${c.label}`).join('\n')}`) };
}
