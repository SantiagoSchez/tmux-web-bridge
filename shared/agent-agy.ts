// Antigravity (`agy`), the second agent of the panel: how its process shows in tmux, what is typed to
// resume it, and how its screen is read (its input box, an attachment pending in it, its numbered
// menus, the images it shows as sent). Plain functions: imported by web and server through the
// registry of shared/agents.ts.

import { claude } from './agent-claude.js';
import type { AgentProvider, BoxContent, FieldContent, FreeAnswer, ImageRef, InputBox, LaunchOptions, MultipleAnswer, PageScreen } from './agents.js';
import { bareLabel, marksOver, parseChoices, rowsAbove, type WrappedText } from './choices.js';
import { shellPath, shellWord } from './shell.js';

/** A rule of `─` that agy draws above and below its input box, and between turns. */
const RULE = /^─{10,}$/;
/** The first row of the box: agy's `>`, alone or followed by what was typed. */
const PROMPT = /^>(?:\s|$)/;
/** The same row for `readBox`, which also takes the `!` of the shell mode in place of the `>`. */
const PROMPT_OR_SHELL = /^[>!](?:\s|$)/;
/** An option of a menu (`> 1. Yes`, `  2. No`): what agy draws under a rule when it asks, never under the box. */
const MENU_OPTION = /^(?:> | {2})\d{1,2}\. /;

/**
 * agy's input box on the rows of a pane, or null: the row starting with `>` between the last two
 * rules, which have the width of the pane. The past prompts of the conversation start with `>` too and
 * the turns are told apart by shorter rules, so a permission or a question (whose menu hangs from a
 * rule of its own, followed by numbered options) is no box, whatever width the pane has.
 */
export function findInputBox(rows: string[]): InputBox | null {
  return boxBetweenRules(rows, PROMPT);
}

/** The box between the last two rules of the rows, when its first row starts as `prompt` says. */
function boxBetweenRules(rows: string[], prompt: RegExp): InputBox | null {
  const rules = rows.flatMap((row, i) => (RULE.test(row.trimEnd()) ? [i] : []));
  if (rules.length < 2) return null;
  const top = rules[rules.length - 2];
  const end = rules[rules.length - 1];
  if (end - top < 2 || rows[top].trimEnd().length !== rows[end].trimEnd().length) return null;
  if (!prompt.test(rows[top + 1].trimEnd())) return null;
  if (rows.slice(end + 1).some((row) => MENU_OPTION.test(row))) return null;
  return { top: top + 1, height: end - top - 1 };
}

const ESCAPE = /\x1b(?:\[([0-9;:?]*)([A-Za-z])|\][^\x07\x1b]*(?:\x07|\x1b\\)|.)/g;

/** Whether an SGR's parameters leave the text grey (90, agy's hint colour), from `grey` before it. Colour arguments (38;5;n, 38;2;r;g;b) are skipped, so their numbers are never read as codes. */
function greyAfter(params: string, grey: boolean): boolean {
  const codes = params.split(';').map((p) => Number(p.split(':')[0]) || 0);
  for (let i = 0; i < codes.length; i++) {
    const c = codes[i];
    if (c === 38 || c === 48 || c === 58) {
      i += codes[i + 1] === 5 ? 2 : codes[i + 1] === 2 ? 4 : 0;
      if (c === 38) grey = false;
    } else if (c === 90) grey = true;
    else if (c === 0 || c === 39 || (c >= 30 && c <= 37) || (c >= 91 && c <= 97)) grey = false;
  }
  return grey;
}

/**
 * The rows of a screen read with `capture-pane -p -e` as plain text, with the grey cells (agy's mode
 * hint, and its rules) blank when `blankGrey` says so. The colour carries over from row to row, as on the terminal.
 */
function plainRows(screen: string, blankGrey: boolean): string[] {
  let grey = false;
  return screen.split('\n').map((line) => {
    let out = '';
    let last = 0;
    for (const m of line.matchAll(ESCAPE)) {
      const text = line.slice(last, m.index);
      out += blankGrey && grey ? ' '.repeat([...text].length) : text;
      last = m.index + m[0].length;
      if (m[2] === 'm') grey = greyAfter(m[1] ?? '', grey);
    }
    const rest = line.slice(last);
    return out + (blankGrey && grey ? ' '.repeat([...rest].length) : rest);
  });
}

/** What agy draws for a file waiting in its box: `▸ 📎 1 media attached (file, 69 B, image/png)`. Once sent it reads `📎 1 image(s) (69 B)`. */
const PENDING = /📎 \d+ media attached/;

/** Whether the rows hold a pending attachment right above the box (the line of each pending file group), or anywhere when there is no box to look above. */
function rowsHoldAttachment(rows: string[]): boolean {
  const box = findInputBox(rows);
  if (!box) return rows.some((row) => PENDING.test(row));
  return PENDING.test(rows[box.top - 2] ?? '');
}

/**
 * Whether agy's input box, on a screen of its pane (with or without colours), holds an attachment
 * that emptying the box would delete: a line `📎 … media attached` right above the box's top rule.
 * Without a box on the screen, one anywhere counts, so a box that cannot be found is never emptied
 * over an attachment in sight.
 */
export function boxHoldsAttachment(screen: string): boolean {
  return rowsHoldAttachment(plainRows(screen, false));
}

/**
 * What agy's input box holds, on a screen read with `capture-pane -p -e -J`: its grey mode hint
 * counts as nothing, and a pending attachment, a line above the box that emptying it leaves there,
 * counts only when nothing is typed. No box found (a shell, a permission, a question) is null: the
 * hub types nothing it cannot see room for.
 */
export function readBox(screen: string): BoxContent | null {
  const rows = plainRows(screen, false);
  const box = boxBetweenRules(rows, PROMPT_OR_SHELL);
  if (!box) return null;
  if (rows[box.top].startsWith('!')) return 'shell';
  // The rules are grey too, so the box is found before the grey is blanked, on the same rows.
  const typed = plainRows(screen, true)
    .slice(box.top, box.top + box.height)
    .some((row, i) => (i === 0 ? row.replace(/^>/, '') : row).trim() !== '');
  if (typed) return 'text';
  return PENDING.test(rows[box.top - 2] ?? '') ? 'attachment' : 'empty';
}

/** The size agy writes after the images of a sent message: bytes, whole KB, or MB with a decimal. */
const SENT = /📎 (\d{1,4}) image\(s\) \((\d+(?:\.\d+)? [KMG]?B)\)/g;

/** The `📎 N image(s) (T)` of a terminal line: the images of one message, found by their count and the total size agy wrote. */
function imageRefs(line: string): ImageRef[] {
  return [...line.matchAll(SENT)].map((m) => ({ start: m.index, end: m.index + m[0].length, query: { count: Number(m[1]), size: m[2] } }));
}

/** The footer of a menu, which has at most a statusline under it. */
const MENU_FOOTER = /↑\/↓ Navigate/;

/** Whether a menu closes the screen: it is then looked for in every row, as long options take more rows than a menu is otherwise looked for in. */
const endsInMenu = (screen: string): boolean => plainRows(screen, false).filter((row) => row.trim()).slice(-4).some((row) => MENU_FOOTER.test(row));

/** The row of a question to write an answer of one's own, which keeps its label. */
const WRITE_IN = /^Write-in\.*$/;
/** Over the field, once it is open. */
const YOUR_ANSWER = /^\s*Your answer:$/;
/** The footer of an open field: «Submit All» on the last question. */
const FIELD_FOOTER = /enter Submit(?: All)? · esc Back/;
/** An option's row under the cursor. */
const CHOSEN = /^> \d{1,2}\. /;

/**
 * What the field of a question holds, on a screen read with `capture-pane -p -e -J`, or null when it
 * is not open. It has no placeholder, and shows only the last rows of a long text.
 */
function readField(screen: string): FieldContent | null {
  const rows = plainRows(screen, false).map((r) => r.trimEnd());
  let footer = rows.length - 1;
  // Under it, only agy's statusline.
  while (footer >= 0 && !FIELD_FOOTER.test(rows[footer]!)) footer--;
  if (footer < 0 || rows.slice(footer + 1).filter(Boolean).length > 3) return null;
  let i = footer - 1;
  while (i >= 0 && !YOUR_ANSWER.test(rows[i]!) && !CHOSEN.test(rows[i]!)) i--;
  if (i < 0 || !YOUR_ANSWER.test(rows[i]!)) return null;
  const text = rows.slice(i + 1, footer).map((r) => r.replace(/^ {2}/, ''));
  return { text: text.join('\n').trim() };
}

/**
 * The screen of a question without what is written in its open field, whose rows are the owner's: a
 * numbered list among them would be read as the menu.
 */
function withoutFieldText(screen: string): string {
  const rows = screen.split('\n');
  // Looked for on the plain rows: on a screen with its styles, escapes break up what a row says.
  const plain = plainRows(screen, false);
  let footer = rows.length - 1;
  while (footer >= 0 && !FIELD_FOOTER.test(plain[footer]!)) footer--;
  let answer = footer - 1;
  while (answer >= 0 && !YOUR_ANSWER.test(plain[answer]!.trimEnd())) answer--;
  return answer < 0 ? screen : [...rows.slice(0, answer + 1), ...rows.slice(footer)].join('\n');
}

/** A row from the first column that is neither the cursor's option nor a rule. */
const UNINDENTED = /^(?!> \d{1,2}\. )[^\s─]/;

/**
 * agy wraps an option that does not fit itself, onto rows with no indent, which no other row of its
 * menus has. A word longer than a row is cut where it fills it, two columns short of the pane, as wide
 * as the rule over the menu.
 */
const wrappedText: WrappedText = (prev, next, rows) => {
  if (!UNINDENTED.test(next)) return null;
  const rule = rows.findLast((row) => RULE.test(row.trimEnd()));
  const full = !!rule && [...prev.trimEnd()].length >= rule.trimEnd().length - 2;
  return full && !/\s/.test(prev.replace(MENU_OPTION, '').trim()) ? '' : ' ';
};

/**
 * agy's field for an answer of one's own: its digit opens it from any row, and there digits and space
 * are text. Escape would discard what is written in it, so no option is picked while it is open.
 */
const freeAnswer: FreeAnswer = {
  reach: (prompt) => (prompt.freeRow ? [prompt.freeRow.key] : []),
  read: readField,
  submit: () => [{ keys: ['Enter'] }],
  holdsTheMenu: true,
};

/** A question with several answers: a digit ticks its option and Enter sends them, from any option. */
const multipleAnswer: MultipleAnswer = {
  toggle: (_prompt, key) => [key],
  // On «Write-in...» Enter would open it.
  submit: (prompt) => [{ keys: prompt.freeRow?.selected ? ['Up', 'Enter'] : ['Enter'] }],
};

/** What heads the text of each of several questions. */
const QUESTION_NUMBER = /^\s*Question \d+\/\d+: /;

/**
 * A page of several questions. The row to write in is looked for by its place, as with a text given it is
 * no longer «Write-in...»; it is known for that row while it reads as one of the two.
 */
function readPage(screen: string, options: readonly string[]): PageScreen | null {
  const menu = withoutFieldText(screen);
  const bottom = endsInMenu(screen) ? Infinity : undefined;
  const prompt = parseChoices(menu, bottom, (texts) => (texts.length > options.length ? options.length : -1), wrappedText);
  const all = parseChoices(menu, bottom, undefined, wrappedText);
  if (!prompt || !all) return null;
  const above = rowsAbove(prompt);
  const at = above.findLastIndex((row) => QUESTION_NUMBER.test(row));
  if (at < 0) return null;
  const rows = all.choices.map((c, i) => ({ label: bareLabel(c), marked: c.checked ?? (c.label.startsWith('✓ ') && marksOver(c.label, options[i], '✓')) }));
  // A text half written is in the field under it, which leaves the row as it was.
  const written = rows[options.length];
  return {
    above: above.slice(at).map((row) => row.replace(QUESTION_NUMBER, '')),
    prompt,
    rows,
    writeIn: !!written && (WRITE_IN.test(written.label) || written.marked),
  };
}

/** A typed command that starts agy: its program is `agy`, by name or by path. */
const AGY_COMMAND = /^(\S*\/)?agy(\s|$)/;

/**
 * The line typed into a shell to start it: the permission mode chosen in the panel (`--mode auto`, or
 * skipping the permissions), the folder to trust for the session, if any (`--settings`), and the prompt, if any, as `-i`'s argument. It has no `--worktree`: the
 * hub prepares a worktree and `cd` starts it there.
 */
function launch(o: LaunchOptions): string {
  return [
    o.cd ? `cd ${shellWord(o.cd)} &&` : '',
    `${o.command} ${o.skipPermissions ? '--dangerously-skip-permissions' : '--mode auto'}`,
    // Merged into agy's settings for this session; the file is never written.
    o.trust ? `--settings ${shellWord(JSON.stringify({ trustedWorkspaces: [o.trust] }))}` : '',
    o.prompt ? `-i ${shellWord(o.prompt)}` : '',
  ]
    .filter(Boolean)
    .join(' ');
}

/** Antigravity as the panel's agents describe it. */
export const agy: AgentProvider = {
  id: 'agy',
  name: 'Antigravity',
  shortName: 'Antigravity',
  runs: (command) => command === 'agy',
  processName: 'agy',
  starts: (command) => AGY_COMMAND.test(command),
  defaultCommand: 'agy',
  launch,
  resume: ({ path, session }) => `cd ${shellPath(path)} && agy ${session ? `--conversation ${session}` : '-c'}`,
  findInputBox,
  readBox,
  emptyBoxKeys: claude.emptyBoxKeys,
  boxHoldsAttachment,
  clearKeys: claude.clearKeys,
  // A number answers a menu's option; on «Write-in...» it opens the field.
  parseChoices: (screen) => parseChoices(withoutFieldText(screen), endsInMenu(screen) ? Infinity : undefined, (texts) => texts.findIndex((text) => WRITE_IN.test(text)), wrappedText),
  // The rows of a spinner, which turns and counts the seconds of what runs.
  steady: (screen) => screen.replace(/^[\u2800-\u28ff].*$/gm, ''),
  freeAnswer,
  multipleAnswer,
  pages: { back: 'Left', forward: 'Right', closeField: 'Escape', read: readPage, skip: () => ['Escape'] },
  attach: true,
  imageRefs,
  messages: true,
  worktrees: false,
};
