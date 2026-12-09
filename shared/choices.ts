// Detects the numbered choice menus Claude Code draws (permission prompts,
// AskUserQuestion, plan approval) at the bottom of a pane:
//
//    Do you want to proceed?
//    ❯ 1. Yes
//      2. Yes, and don't ask again for this command
//      3. No, and tell Claude what to do differently (esc)
//
// Shared by the web app (the areas over the options, the composer) and the hub (notification actions).
// Plain functions: imported at runtime by both sides.

export interface Choice {
  key: string; // the digit that selects it
  label: string;
  selected: boolean;
}

export interface ChoicePrompt {
  question?: string;
  choices: Choice[];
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
/** The label of a free-text option before anything is typed in it: Claude Code's placeholder, or blank when it is drawn faint. */
const PLACEHOLDER = /^(?:Type something\.?)?$/;
/** The hint of Claude Code's question footer while the cursor is on the free-text option, also wrapped in two rows. */
const EDIT_HINT = /ctrl\+g\s+to\s+edit/;
/** The first row of a question's footer. */
const FOOTER = /^\s*Enter to /;
/** The row Claude Code writes under a question cut short. */
const MORE_LINES = /^\s*[↑↓]\s*\d+\s+more\s+lines?\s*$/;

/**
 * Whether the question's footer, the first row from `from` on past blank rows, a «↑ N more lines» row and
 * the row that moves on (Submit, Next), offers ctrl+g to edit, read with the row after it (a narrow pane wraps it). The same hint written
 * above an input box of three lines is no footer.
 */
function footerOffersEdit(lines: string[], from: number, end: number): boolean {
  let r = from;
  while (r < end && (!lines[r].trim() || MORE_LINES.test(lines[r]) || SUBMIT.test(lines[r]))) r++;
  if (r >= end || !FOOTER.test(lines[r])) return false;
  return EDIT_HINT.test(lines.slice(r, r + 2).join(' '));
}

function hash(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return h.toString(16);
}

/** One option of a choice menu on a pane's rows. */
export interface MenuOption {
  /** The digit that picks it. */
  key: string;
  /** Its first row. */
  top: number;
  /** Its rows: its first one, and its description or its wrapped text. */
  height: number;
  /** The column its label starts at, after the number and a checkbox. */
  left: number;
  /** The text of its first row after the number and a checkbox; empty for a free-text option whose placeholder is blank. */
  label: string;
  /** The cursor (`❯`) is on it. */
  cursor: boolean;
  /** In a multiple-choice question, whether its box is checked; undefined in any other menu. */
  checked?: boolean;
  /**
   * The option the owner writes an answer in («Type something»): the one before the rule that sets off
   * «Chat about this», or, drawn last with no rule (Claude Code 2.1.340), the one showing the placeholder or
   * under the cursor while the question's footer offers ctrl+g.
   */
  free: boolean;
}

/** A choice menu on a pane's rows, as the panel lays its areas over it. */
export interface ChoiceMenu {
  options: MenuOption[];
  /** The row `Submit` (or `Next`) of a multiple-choice question, or null. */
  submit: number | null;
  /** The cursor is on that row (↑ and ↓ stop on it), so on no option. */
  submitCursor: boolean;
}

interface Found extends MenuOption {
  n: number;
  /** What follows the number, checkbox included, as the hub's notifications read it. */
  text: string;
}

/** The menu among the last `bottomLines` rows that are not blank: its options and the rows around them. */
function findMenu(rows: string[], bottomLines: number): { options: Found[]; submit: number | null; submitCursor: boolean } | null {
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
    found.push({
      n: Number(m[3]),
      key: m[3],
      top: i,
      height,
      left: lines[i].length - m[5].length,
      label: m[5].trim(),
      text: `${m[4] ?? ''}${m[5]}`.trim(),
      cursor: !!m[2],
      checked: m[4] ? m[4][1] !== ' ' : undefined,
      free: false,
    });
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

  let submit: number | null = null;
  best.forEach((o, k) => {
    const until = k + 1 < best.length ? best[k + 1].top : Math.min(end, o.top + o.height + 2);
    for (let r = o.top + o.height; r < until; r++) {
      if (RULE.test(lines[r]) && k + 1 < best.length) o.free = true;
      if (SUBMIT.test(lines[r])) submit = r;
    }
  });
  // Without that rule (Claude Code 2.1.340 draws the free-text option last): its placeholder, read blank when
  // faint, or the cursor on it with the question's footer offering ctrl+g, which it shows only on that option.
  const last = best[best.length - 1];
  const editHint = footerOffersEdit(lines, last.top + last.height, end);
  for (const o of best) if (PLACEHOLDER.test(o.label) || (o.cursor && editHint)) o.free = true;
  const submitCursor = submit !== null && /^\s*(?:❯|›|>)/.test(lines[submit]);
  // A menu has a cursor, on an option or on the row that moves on; a numbered list in Claude's prose does not.
  if (!submitCursor && !best.some((o) => o.cursor)) return null;
  return { options: best, submit, submitCursor };
}

/** The choice menu on a pane's rows (the cells written faint already blank), with where each option sits, or null. */
export function choiceMenu(rows: string[], bottomLines = 24): ChoiceMenu | null {
  const menu = findMenu(rows, bottomLines);
  if (!menu) return null;
  return { options: menu.options.map(({ n: _n, text: _text, ...o }) => o), submit: menu.submit, submitCursor: menu.submitCursor };
}

/**
 * The arrows that move a menu's cursor to its option at `index`: ↓ or ↑ once per stop between, the
 * row `Submit` (or `Next`) being one, between the free-text option and the rule.
 */
export function arrowsTo(menu: ChoiceMenu, index: number): string {
  const stops = menu.options.map((o) => o.top);
  if (menu.submit !== null) stops.push(menu.submit);
  stops.sort((a, b) => a - b);
  const from = stops.indexOf(menu.submitCursor ? (menu.submit as number) : (menu.options.find((o) => o.cursor)?.top ?? -1));
  const to = stops.indexOf(menu.options[index].top);
  if (from < 0 || to < 0) return '';
  return to > from ? '\x1b[B'.repeat(to - from) : '\x1b[A'.repeat(from - to);
}

/** One part of a question of several, on its tabs row. */
export interface QuestionTab {
  /** Its columns, from `left` up to `right` (not included): its mark and label with a space on each side. */
  left: number;
  right: number;
  /** Its header, without the mark before it (`☐`, `☒`, `✔`). */
  label: string;
  /** It is the part on screen. */
  current: boolean;
}

/** The tabs row of a question of several parts: `←  ☐ Color  ☐ Frutas  ✔ Submit  →`. */
export interface QuestionTabs {
  /** The columns of `←` (the part before) and `→` (the part after). */
  back: number;
  forward: number;
  tabs: QuestionTab[];
}

/**
 * The tabs on a question's tabs row, or null when the row is not one. Claude Code draws the part on
 * screen with a background colour, which the row's text does not hold: `highlighted` says, for a
 * column, whether its cell has one.
 */
export function questionTabs(row: string, highlighted: (col: number) => boolean): QuestionTabs | null {
  const text = row.trimEnd();
  const back = text.indexOf('←');
  if (back < 0 || text.slice(0, back).trim() || !text.endsWith('→')) return null;
  const forward = text.length - 1;
  const tabs: QuestionTab[] = [];
  // The tabs are set apart by two spaces or more.
  const part = /\S+(?: \S+)*/g;
  const inner = text.slice(back + 1, forward);
  for (let m = part.exec(inner); m; m = part.exec(inner)) {
    const start = back + 1 + m.index;
    const end = start + m[0].length;
    const left = start - 1;
    const right = end + 1;
    let current = false;
    for (let c = left; c < right && !current; c++) current = highlighted(c);
    tabs.push({ left, right, label: m[0].replace(/^[☐☒✔✓]\s+/, ''), current });
  }
  return tabs.length ? { back, forward, tabs } : null;
}

/** The choice menu at the bottom of a pane's screen, or null if there is none. */
export function parseChoices(screen: string, bottomLines = 24): ChoicePrompt | null {
  const rows = screen.replace(ANSI, '').split('\n');
  const menu = findMenu(rows, bottomLines);
  if (!menu) return null;
  const best = menu.options;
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
