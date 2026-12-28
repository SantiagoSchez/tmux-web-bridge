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
  /** Its box is ticked, in a question with several answers. */
  checked?: boolean;
}

/** The row of a question where the owner answers in their own words. */
export interface FreeRow {
  /** Its number, as an option's. */
  key: string;
  /** The cursor is on it. */
  selected: boolean;
  /** The arrow presses from the row under the cursor to it: Down when positive, Up when negative. */
  away: number;
  /** Its box is ticked, in a question with several answers: what is written in it goes with them. */
  checked?: boolean;
  /** The rows of the screen its field takes, while the cursor is on it and the field shows (Copilot CLI). */
  height?: number;
}

export interface ChoicePrompt {
  question?: string;
  choices: Choice[];
  /** Its options take no number: the arrows move the cursor to one and Enter picks it (Copilot CLI's questions). */
  arrows?: boolean;
  /** Several of its options may be chosen: each has a box. */
  multiple?: boolean;
  /** Where to answer in one's own words, when the screen shows it: it is not one of `choices`. */
  freeRow?: FreeRow;
  /**
   * The option that is also a field for a note to the agent (the «No» of a Copilot CLI permission): its
   * number only puts the cursor on it, and Enter sends it with what is written there.
   */
  note?: { key: string; selected: boolean; written: boolean };
  /** The arrow presses from the row under the cursor to the one that moves on (`Submit`, `Next`), when there is one. */
  submitAway?: number;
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
/** What a row has before its text: blanks and the side of a box. */
const MARGIN = /^[\s│┃|]*/;
/** The cursor on an option's first row. */
const CURSOR = /^([\s│┃|]*?)(❯|›|>)/;
/** The top of a box whose rows start with `│`: no row inside it can look like it. */
const CORNER_TOP = /^╭/;
/** The top of any other box: a rule, alone on its row from the first column. What the box holds may draw one too. */
const RULE_TOP = /^[─━]{10,}$/;
/** A row of nothing but a rule, of any length: a narrow pane leaves the rest of one on the next row. */
const RULE_ROW = /^[─━]+$/;
/** A message of the owner in `agy`'s conversation, which it draws under a rule of 60 whatever the pane's width. */
const OWNER_MESSAGE = /^> /;
/** Under the options of a box that does not fit in the pane: how many of its rows are out of sight. */
const HIDDEN_ROWS = /^\s*↑ \d+ more lines?\s*$/;
/** Under a list that does not fit in the pane, how many of its options are out of sight: no part of the option over it. */
const MORE_BELOW = /^\s*↓ \d+ more\s*$/;

/** The length of a row in characters, without the blanks at its end. */
const rowLength = (row: string): number => [...row.trimEnd()].length;

/** An option's first row as it reads with the cursor elsewhere. */
const withoutCursor = (row: string): string => row.replace(CURSOR, '$1 ');

/**
 * How an agent that wraps its options itself, with no indent, goes on on the row `next` with the one
 * whose text reaches the row `prev`: what joins the two, or null when `next` is not the rest of it.
 * `rows` are the screen's.
 */
export type WrappedText = (prev: string, next: string, rows: string[]) => string | null;

/** A rule, or the top of a box: how wide what an agent draws under it is. */
const EDGE_ROW = /^\s*(?:╭─{10,}╮|[─━╌]{10,})\s*$/;

/**
 * What goes between a row of an option's text and the one under it, on which it goes on: nothing when
 * the first was cut in the middle of a word, which shows as a row that reaches the edge and two halves
 * that would not have fitted one row together.
 */
export const joinRows: WrappedText = (prev, next, rows) => {
  let edge = rows.lastIndexOf(prev) - 1;
  while (edge >= 0 && !EDGE_ROW.test(rows[edge]!)) edge--;
  if (edge < 0) return ' ';
  // Inside a box, its side and the blank before it take two columns.
  const width = rowLength(rows[edge]!) - (rows[edge]!.trimStart().startsWith('╭') ? 2 : 0);
  const halves = /\S*$/.exec(prev.trimEnd())![0] + /^\S*/.exec(next.replace(MARGIN, ''))![0];
  return rowLength(prev) >= width - 2 && [...halves].length > width - MARGIN.exec(next)![0].length ? '' : ' ';
};

/** How the indented rows under an option's first one go back into its label. */
export interface LabelRows {
  join: WrappedText;
  /** The rows under an option may be its description too: only those written as its label is are of the label. */
  described?: boolean;
}

/** An SGR sequence, with its parameters. */
const SGR = /^\x1b\[([0-9;:]*)m$/;
/** The mark of the text each SGR code sets, and those each one takes away. */
const MARKS: Record<number, string> = { 1: 'bold', 2: 'faint', 3: 'italic', 4: 'underline', 7: 'inverse', 9: 'struck' };
const UNSETS: Record<number, string[]> = { 22: ['bold', 'faint'], 23: ['italic'], 24: ['underline'], 27: ['inverse'], 29: ['struck'], 39: ['text'], 49: ['fill'] };

/** Changes `style` as an SGR's parameters do. A colour's arguments (38;5;n, 38;2;r;g;b) stay with its code. */
function restyle(style: Map<string, string>, params: string): void {
  const codes = params.split(';');
  for (let i = 0; i < codes.length; i++) {
    const code = Number(codes[i]!.split(':')[0]) || 0;
    let value = codes[i]!;
    if (code === 38 || code === 48 || code === 58) {
      const more = value.includes(':') ? 0 : codes[i + 1] === '5' ? 2 : codes[i + 1] === '2' ? 4 : 0;
      value = codes.slice(i, i + more + 1).join(';');
      i += more;
    }
    if (code === 0) style.clear();
    else if (UNSETS[code]) for (const slot of UNSETS[code]) style.delete(slot);
    else if (MARKS[code]) style.set(MARKS[code], value);
    else if ((code >= 30 && code <= 38) || (code >= 90 && code <= 97)) style.set('text', value);
    else if ((code >= 40 && code <= 48) || (code >= 100 && code <= 107)) style.set('fill', value);
  }
}

/**
 * How each character of each row is written, on a screen read with its styles (`capture-pane -e`),
 * which carry over from row to row, as on the terminal. Without them every character is written alike.
 */
function stylesOf(screen: string): string[][] {
  const style = new Map<string, string>();
  return screen.split('\n').map((line) => {
    const cells: string[] = [];
    let last = 0;
    let written = [...style].sort().join();
    const take = (end: number) => {
      for (let i = last; i < end; i++) cells.push(written);
    };
    for (const m of line.matchAll(ANSI)) {
      take(m.index);
      last = m.index + m[0].length;
      const params = SGR.exec(m[0])?.[1];
      if (params === undefined) continue;
      restyle(style, params);
      written = [...style].sort().join();
    }
    take(line.length);
    return cells;
  });
}

/** The one style of what a row writes from column `from`: null when it writes nothing there, or in more than one. */
function styleFrom(row: string, styles: string[], from: number): string | null {
  let one: string | null = null;
  for (let i = from; i < row.length; i++) {
    if (row[i] === ' ') continue;
    if (one !== null && styles[i] !== one) return null;
    one = styles[i]!;
  }
  return one;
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
  /** The column of its first row where its words start, after the number and the checkbox. */
  from: number;
  /** The cursor (`❯`) is on it. */
  cursor: boolean;
}

/** The arrow keys that move a cursor `moves` rows down, or up when negative. */
export const arrowKeys = (moves: number): string[] => Array<string>(Math.abs(moves)).fill(moves > 0 ? 'Down' : 'Up');

/** The menu at the bottom of a screen: its options and the row that moves on, if any. */
interface Menu {
  /** The screen's rows without the side that closes a box. */
  rows: string[];
  options: Found[];
  submit: { top: number; cursor: boolean } | null;
}

/**
 * The options of the menu among the last `bottomLines` rows that are not blank, or null. A menu has
 * a cursor, on an option or on the row `Submit` (or `Next`) of a multiple-choice question.
 */
function findMenu(rows: string[], bottomLines: number, wrapped?: WrappedText): Menu | null {
  const lines = rows.map((l) => l.replace(/\s*[│┃|]\s*$/, ''));
  let end = lines.length;
  while (end && !lines[end - 1].trim()) end--;
  const start = Math.max(0, end - bottomLines);

  const found: Found[] = [];
  for (let i = start; i < end; i++) {
    const m = OPTION.exec(lines[i]);
    if (!m) continue;
    // What is written as far in as its label is its text, numbered or not: the owner's words in the
    // row to answer in may hold a list, which is no menu of its own.
    const column = m[0].length - (m[4] ?? '').length - m[5].length;
    const inside = (row: string) => MARGIN.exec(row)![0].length >= column && !SUBMIT.test(row);
    let height = 1;
    let text = `${m[4] ?? ''}${m[5]}`;
    while (i + height < end) {
      const next = lines[i + height];
      if (MORE_BELOW.test(next)) break;
      const join = next.trim() ? (wrapped?.(lines[i + height - 1], next, lines) ?? null) : null;
      if (join !== null) {
        text = text.trimEnd() + join + next.trim();
        height++;
        continue;
      }
      if (!(next.trim() && inside(next)) && (OPTION.test(next) || RULE.test(next) || SUBMIT.test(next) || !CONTINUES.test(next))) break;
      height++;
    }
    found.push({ n: Number(m[3]), key: m[3], top: i, height, text: text.trim(), from: m[0].length - m[5].length, cursor: !!m[2] });
    // Past an empty row of that text too.
    let after = i + height;
    while (after < end && (!lines[after].trim() || inside(lines[after]))) after++;
    i = after - 1;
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

  // The row that moves on sits between the options, or under the last one, which may be long with what was typed in it.
  let submit: number | null = null;
  best.forEach((o, k) => {
    const until = k + 1 < best.length ? best[k + 1].top : end;
    for (let r = o.top + o.height; r < until; r++) if (SUBMIT.test(lines[r])) submit = r;
  });
  const submitCursor = submit !== null && /^\s*(?:❯|›|>)/.test(lines[submit]);
  // A numbered list in Claude's prose has no cursor.
  if (!submitCursor && !best.some((o) => o.cursor)) return null;
  return { rows: lines, options: best, submit: submit === null ? null : { top: submit, cursor: submitCursor } };
}

/** Whether the rule on row `i`, whole or cut in several rows, is the one over a message of the owner. */
function opensTurn(rows: string[], i: number): boolean {
  let next = i + 1;
  while (RULE_ROW.test(rows[next]!.trimEnd())) next++;
  return OWNER_MESSAGE.test(rows[next]!);
}

/**
 * The first row of the box of a menu, under its top, or 0 when the top is off the screen. `end` is the
 * row after the last option, and `cut` says the pane does not fit the box, whose top is then out of sight.
 * A box drawn with `│` at its sides tops with `╭`. Any other tops with a rule as long as the pane: the
 * highest of the longest ones above the options, since what the box holds is under it, leaving out those
 * that open a turn of `agy`, which in a narrow pane are as long or longer, and none when a row of the box
 * is longer.
 */
function boxStart(rows: string[], first: Found, end: number, cut: boolean): number {
  if (rows[first.top]!.startsWith('│')) {
    let start = first.top;
    while (start > 0 && !CORNER_TOP.test(rows[start - 1]!)) start--;
    return start;
  }
  if (cut) return 0;
  let top = -1;
  let longest = 0;
  for (let i = 0; i < first.top; i++) {
    if (RULE_TOP.test(rows[i]!.trimEnd()) && rowLength(rows[i]!) > longest && !opensTurn(rows, i)) {
      top = i;
      longest = rowLength(rows[i]!);
    }
  }
  return top >= 0 && rows.slice(top + 1, end).every((row) => rowLength(row) <= longest) ? top + 1 : 0;
}

/**
 * The identity of a menu (`ChoicePrompt.identity`): every row from the start of its box (`boxStart`) to
 * the last option it offers, then the count of hidden rows.
 * The options it does not offer and the row that moves on are left out: one may be typed in, the other
 * only carries the cursor.
 */
function identityOf(rows: string[], found: Found[], offered: Found[]): string {
  const first = found[0]!;
  const last = offered[offered.length - 1]!;
  const end = last.top + last.height;
  const after = found[found.length - 1]!;
  const below = rows[after.top + after.height];
  const hidden = below !== undefined && HIDDEN_ROWS.test(below) ? below : null;
  const box: string[] = [];
  for (let i = boxStart(rows, first, end, hidden !== null); i < end; i++) {
    const option = found.find((o) => i >= o.top && i < o.top + o.height);
    if (option ? !offered.includes(option) : i > first.top && SUBMIT.test(rows[i]!)) continue;
    box.push(option?.top === i ? withoutCursor(rows[i]!) : rows[i]!);
  }
  if (hidden !== null) box.push(hidden);
  return box.map((row) => row.trimEnd()).join('\n');
}

/**
 * Which of a menu's options is the row to answer in one's own words, from their texts and the rows of
 * the screen under the last one: -1 when the menu has none.
 */
export type FreeOptionAt = (options: string[], below: string[]) => number;

const BOXED = /^\[([ ✔✓x×])\]/;

/** Whether an option's box is ticked, or undefined when it has none. */
const ticked = (o: Found): boolean | undefined => {
  const box = BOXED.exec(o.text);
  return box ? box[1] !== ' ' : undefined;
};

/**
 * The choice menu at the bottom of a pane's screen, or null if there is none. The option `freeAt`
 * names is reported apart (`freeRow`): it is no option, as no number answers it with a choice; a
 * menu left with none is no menu. A label is its option's first row, and the rows `labelRows` (told
 * the rows under the last option) says go back into it.
 */
export function parseChoices(screen: string, bottomLines = 24, freeAt?: FreeOptionAt, wrapped?: WrappedText, labelRows?: (below: string[]) => LabelRows): ChoicePrompt | null {
  const rows = screen.replace(ANSI, '').split('\n');
  const menu = findMenu(rows, bottomLines, wrapped);
  if (!menu) return null;
  const found = menu.options;
  const last = found[found.length - 1]!;
  const below = rows.slice(last.top + last.height);
  const at = freeAt?.(found.map((o) => o.text), below) ?? -1;
  const free = at >= 0 ? found[at] : undefined;
  const best = found.filter((o) => o !== free);
  if (!best.length) return null;
  const lines = rows.map((l) => l.replace(BOX, ''));

  let question: string | undefined;
  for (let i = best[0].top - 1; i >= Math.max(0, best[0].top - 5); i--) {
    const l = lines[i].trim();
    if (l && !OPTION.test(l)) {
      question = l;
      break;
    }
  }
  const wraps = labelRows?.(below);
  const styles = wraps?.described ? stylesOf(screen) : null;
  /**
   * The rows under an option's first one that are of its label: all of them, or, where a description may
   * follow, those written as the label is. A label and a description written alike cannot be told apart.
   */
  const labelEnd = (o: Found): number => {
    const end = o.top + o.height;
    if (!styles) return end;
    const first = menu.rows[o.top]!;
    const start = first.slice(o.from).search(/\S/);
    if (start < 0) return o.top + 1;
    const label = styles[o.top]![o.from + start]!;
    let r = o.top + 1;
    while (r < end && styleFrom(menu.rows[r]!, styles[r]!, 0) === label) r++;
    // With no row under it written otherwise, what goes on may be the description.
    return menu.rows.slice(r, end).some((row) => row.trim()) ? r : o.top + 1;
  };
  const labelOf = (o: Found): string => {
    let text = o.text;
    const end = wraps ? labelEnd(o) : o.top + 1;
    for (let r = o.top + 1; r < end; r++) {
      const row = menu.rows[r]!;
      if (row.trim()) text += wraps!.join(menu.rows[r - 1]!, row, menu.rows) + row.replace(MARGIN, '').trimEnd();
    }
    return text.replace(/\s{2,}/g, ' ');
  };
  const choices = best.map((o) => {
    const checked = ticked(o);
    return { key: o.key, label: labelOf(o), selected: o.cursor, ...(checked === undefined ? {} : { checked }) };
  });
  // The rows the cursor goes through, in their order.
  const stops = [...found, ...(menu.submit ? [menu.submit] : [])].sort((a, b) => a.top - b.top);
  const cursor = stops.findIndex((s) => s.cursor);
  const prompt: ChoicePrompt = { question, choices, identity: identityOf(rows, found, best) };
  if (found.some((o) => ticked(o) !== undefined)) prompt.multiple = true;
  if (free) {
    const checked = ticked(free);
    prompt.freeRow = { key: free.key, selected: free.cursor, away: stops.indexOf(free) - cursor, ...(checked === undefined ? {} : { checked }) };
  }
  if (menu.submit) prompt.submitAway = stops.indexOf(menu.submit) - cursor;
  return prompt;
}

/** An option's label without its box. */
export const bareLabel = (c: { label: string }): string => c.label.replace(/^\[.\]\s*/, '');

/**
 * Whether a row shows `mark` over what its option says, which may have that sign in its name. With no
 * option, a row the owner writes in, any one counts.
 */
export const marksOver = (row: string, option: string | undefined, mark: string): boolean => row.split(mark).length > (option ?? '').split(mark).length;

/** A text as it compares with another that may wrap elsewhere. */
export const unblanked = (s: string): string => s.replace(/\s/g, '');

const OPTION_ONE = /^[\s│┃|❯›>]*1[.)](?= |$)/;
/** The sides of a box's rows. */
const SIDES = /^\s*[│┃]|[│┃]\s*$/g;
/** A row still between two sides once those of the menu's box are off: Copilot boxes the command inside it. */
const BOXED_TWICE = /^\s*[│┃].*[│┃]\s*$/;

/** A row without the sides of the boxes around it. */
function unboxed(row: string): string {
  const inner = row.replace(SIDES, '');
  return BOXED_TWICE.test(inner) ? inner.replace(SIDES, '') : inner;
}

/** The rows of a numbered menu's box over its first option, without the box itself. */
export function rowsAbove(prompt: ChoicePrompt): string[] {
  const rows = prompt.identity.split('\n');
  let first = rows.length - 1;
  while (first >= 0 && !OPTION_ONE.test(rows[first]!)) first--;
  return rows.slice(0, Math.max(0, first)).map((row) => unboxed(row).trimEnd());
}
