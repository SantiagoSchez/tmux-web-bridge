// Claude Code, the first agent of the panel: how its process shows in tmux, what is typed to launch
// and resume it, and how its screen is read (its input box, an attachment in it, its choice menus).
// Plain functions: imported by web and server through the registry of shared/agents.ts.

import type { AgentProvider, BoxContent, Countdown, FieldContent, FreeAnswer, ImageRef, InputBox, LaunchOptions, MultipleAnswer, PageScreen } from './agents.js';
import { arrowKeys, bareLabel, joinRows, marksOver, parseChoices, rowsAbove, unblanked, type ChoicePrompt, type FreeOptionAt, type LabelRows } from './choices.js';
import { shellPath, shellWord } from './shell.js';

const RULE = /^─{10,}$/;
/** What starts the first row of the box, in its current form and in the older one. */
// \s takes the no-break space too.
const PROMPT = /^❯(?:\s|$)/;
const OLDER_PROMPT = /^│ > /;
/** The same rows for `readBox`, which also takes the `!` of the shell mode in place of the prompt. */
const PROMPT_OR_SHELL = /^[❯!](?:\s|$)/;
const OLDER_PROMPT_OR_SHELL = /^│ [>!] /;

/** Whether a row can be one of the box under its first: indented, or empty. */
const isBoxRow = (row: string) => row.trimEnd() === '' || row.startsWith('  ');

/**
 * The box whose closing rule is at `end`, in the current form: a rule, a row starting with `❯` and
 * a space (a no-break one in Claude Code 2.1), rows starting with two spaces (or empty), and the rule.
 */
function currentForm(rows: string[], end: number): InputBox | null {
  for (let first = end - 1; first > 0; first--) {
    const row = rows[first];
    if (PROMPT.test(row)) return RULE.test(rows[first - 1].trimEnd()) ? { top: first, height: end - first } : null;
    if (!isBoxRow(row)) return null;
  }
  return null;
}

/** The box whose bottom border is at `end`, in the older form: `╭─╮`, `│ > … │` and `│   … │` rows, `╰─╯`. */
function olderForm(rows: string[], end: number, prompt: RegExp): InputBox | null {
  if (!/^╰─+╯$/.test(rows[end].trimEnd())) return null;
  for (let first = end - 1; first > 0; first--) {
    const row = rows[first].trimEnd();
    if (!row.startsWith('│') || !row.endsWith('│')) return null;
    if (prompt.test(row)) return /^╭─+╮$/.test(rows[first - 1].trimEnd()) ? { top: first, height: end - first } : null;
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
    const found = RULE.test(rows[end].trimEnd()) ? currentForm(rows, end) : olderForm(rows, end, OLDER_PROMPT);
    if (found) return found;
  }
  return null;
}

/**
 * A rule with a label on it, as Claude Code draws on a box too tall for its pane (`─── ↑ 10 more
 * ───`, `─── ↓ 5 more ───`) and on one showing a past prompt (`─── History 17/17 ───`).
 */
const LABELLED_RULE = /^─{2,} [^─\s][^─]* ─*$/;
/** The labels that say rows of the box are out of sight, above it or under it. */
const HIDDEN_ABOVE = /^─{2,} ↑ \d+ more\b/;
const HIDDEN_BELOW = /^─{2,} ↓ \d+ more\b/;
/** A row a permission or a question shows under its rule, its selected option among them; no box has one under it. */
const DIALOG_ROW = /^\s*(?:❯|\d{1,2}\. )/;

/** A box as `readBox` takes it: its rows in sight, and whether some of its text is out of sight. */
interface SeenBox extends InputBox {
  hidden: boolean;
  /** Whole, between two plain rules: the form `findInputBox` takes too. */
  whole: boolean;
}

/**
 * The box of the current form that closes at `end`, taller than the pane too: its upper rule may
 * say how many rows it hides, or both it and the `❯` row may be above the screen, which then holds
 * nothing but rows of the box down to the closing rule.
 */
function seenBox(rows: string[], end: number): SeenBox | null {
  const isRule = (row: string) => RULE.test(row) || LABELLED_RULE.test(row);
  const closing = rows[end].trimEnd();
  if (!isRule(closing)) return null;
  let at = end - 1;
  while (at >= 0 && isBoxRow(rows[at])) at--;
  if (at >= 0 && PROMPT_OR_SHELL.test(rows[at])) {
    const above = at > 0 ? rows[at - 1].trimEnd() : null;
    if (above !== null && !isRule(above)) return null;
    const hidden = HIDDEN_ABOVE.test(above ?? '') || HIDDEN_BELOW.test(closing);
    return { top: at, height: end - at, hidden, whole: above !== null && RULE.test(above) && RULE.test(closing) };
  }
  // No prompt in sight: the box's first rows are hidden, under a rule that says so or above the screen.
  if (at >= 0 && !HIDDEN_ABOVE.test(rows[at])) return null;
  const top = at + 1;
  return top < end ? { top, height: end - top, hidden: true, whole: false } : null;
}

/**
 * The lowest box of a screen's rows for `readBox`. One that is not whole between plain rules counts
 * only with no dialog's row under it: the conversation above a permission or a question can look
 * like rows of a box, and an Enter there would answer it.
 */
function lowestSeenBox(rows: string[]): SeenBox | null {
  let dialog = false;
  for (let end = rows.length - 1; end >= 0; end--) {
    const older = olderForm(rows, end, OLDER_PROMPT_OR_SHELL);
    if (older) return { ...older, hidden: false, whole: true };
    const box = seenBox(rows, end);
    if (box && (box.whole || !dialog)) return box;
    dialog ||= DIALOG_ROW.test(rows[end]);
  }
  return null;
}

const ESCAPE = /\x1b(?:\[([0-9;:?]*)([A-Za-z])|\][^\x07\x1b]*(?:\x07|\x1b\\)|.)/g;

/** What of the style of the cells `readBox` and `readField` care about: faint text, and the inverse video of the cursor Claude Code draws. */
interface CellStyle {
  faint: boolean;
  inverse: boolean;
}

/** The style an SGR's parameters leave, from `style` before it. Colour arguments (38;5;n, 38;2;r;g;b) are skipped, so their numbers are never read as codes. */
function styleAfter(params: string, style: CellStyle): CellStyle {
  let { faint, inverse } = style;
  const codes = params.split(';').map((p) => Number(p.split(':')[0]) || 0);
  for (let i = 0; i < codes.length; i++) {
    const c = codes[i];
    if (c === 38 || c === 48 || c === 58) i += codes[i + 1] === 5 ? 2 : codes[i + 1] === 2 ? 4 : 0;
    else if (c === 2) faint = true;
    else if (c === 22) faint = false;
    else if (c === 7) inverse = true;
    else if (c === 27) inverse = false;
    else if (c === 0) faint = inverse = false;
  }
  return { faint, inverse };
}

/**
 * A row of `capture-pane -e` as plain text, its faint cells blank. Faintness carries over from row to
 * row, as on the terminal. Claude Code draws its cursor as one inverse cell, which over a faint
 * placeholder is not faint itself: it is blank too.
 */
function plainRows(screen: string): string[] {
  let style: CellStyle = { faint: false, inverse: false };
  return screen.split('\n').map((line) => {
    const out: string[] = [];
    // Where a run of one inverse cell was written, until the next run says whether it was the cursor on a placeholder.
    let cursor: number | null = null;
    const write = (text: string) => {
      const cells = [...text];
      if (!cells.length) return;
      if (cursor !== null && style.faint) out[cursor] = ' ';
      cursor = cells.length === 1 && style.inverse && !style.faint ? out.length : null;
      for (const cell of cells) out.push(style.faint ? ' ' : cell);
    };
    let last = 0;
    for (const m of line.matchAll(ESCAPE)) {
      write(line.slice(last, m.index));
      last = m.index + m[0].length;
      if (m[2] === 'm') style = styleAfter(m[1] ?? '', style);
    }
    write(line.slice(last));
    return out.join('');
  });
}

/**
 * What Claude Code's input box holds, on a screen read with `capture-pane -p -e -J`: its faint
 * placeholder counts as nothing, and an attachment as text, since it is written in the box. A box
 * taller than the pane holds text, whatever its rows in sight show. No box found (a shell, a
 * permission, a question, a box drawn some other way) is null: the hub types nothing it cannot see
 * room for.
 */
export function readBox(screen: string): BoxContent | null {
  const rows = plainRows(screen);
  const box = lowestSeenBox(rows);
  if (!box) return null;
  // Only the first row in sight can start with ❯ or ! (or │ >, │ !): the ones under it are indented.
  if (/^(?:│ )?!/.test(rows[box.top])) return 'shell';
  if (box.hidden) return 'text';
  const typed = rows.slice(box.top, box.top + box.height).some((row) => {
    const text = row.trimEnd().startsWith('│') ? row.trimEnd().replace(/^│( >)?/, '').replace(/│$/, '') : row.replace(/^❯/, '');
    return text.trim() !== '';
  });
  return typed ? 'text' : 'empty';
}

/** The pairs of each kind that `emptyBoxKeys` sends, one per line of the box. */
const EMPTY_PAIRS = 50;

/**
 * The `send-keys` arguments that empty Claude Code's input box wherever its cursor is: Ctrl+U and
 * Backspace pairs for the lines before it, then Ctrl+K and Delete pairs for the rest. They leave the
 * shell mode and close the `/` menu, and none interrupts Claude Code while it works.
 */
export const emptyBoxKeys: readonly string[] = [['C-u', 'BSpace'], ['C-k', 'DC']].flatMap((pair) => Array.from({ length: EMPTY_PAIRS }, () => pair).flat());

/** Ctrl+U and Backspace pairs for what the box held before the dictation, and the most ever sent. */
const CLEAR_MARGIN = 50;
const CLEAR_MAX = 400;

/**
 * The `send-keys` arguments that empty Claude Code's input box before the cursor: Ctrl+U deletes one
 * line as the box shows it, wrapped at the pane's width, and Backspace joins the line above, so one
 * pair per line the dictated text can take, plus a margin for what was typed before. Neither key
 * interrupts Claude Code while it works, as Ctrl+C and Escape do, and an extra pair on an empty box
 * does nothing.
 */
export function clearKeys(typed: string, width: number): string[] {
  const cols = Math.max(width - 4, 10);
  const lines = Math.ceil(typed.length / cols) + (typed.match(/\n/g)?.length ?? 0);
  const n = Math.min(CLEAR_MAX, lines + CLEAR_MARGIN);
  return Array.from({ length: n }, () => ['C-u', 'BSpace']).flat();
}

/** Claude Code's marker of an attachment in its input box: an image, or a long paste. */
const ATTACHMENT = /\[(?:Image #\d+\]|Pasted text #\d+)/;
/** A line of the rules Claude Code draws above and below its input box. */
const RULE_LINE = /^\s*─{10,}\s*$/;

/**
 * Whether Claude Code's input box, on a screen of its pane, holds an attachment, which emptying the
 * box would delete. The box is what lies between the last two rules of the screen; a screen with
 * fewer counts whole, so a box that cannot be found is never emptied over a marker in sight.
 */
export function boxHoldsAttachment(screen: string): boolean {
  const lines = screen.split('\n');
  const rules = lines.flatMap((line, i) => (RULE_LINE.test(line) ? [i] : []));
  const box = rules.length >= 2 ? lines.slice(rules[rules.length - 2] + 1, rules[rules.length - 1]) : lines;
  return box.some((line) => ATTACHMENT.test(line));
}

/** What Claude Code writes for an image pasted into its box. */
const IMAGE = /\[Image #(\d{1,9})\]/g;

/** The `[Image #N]` placeholders of a terminal line: image N of the session, which Claude Code saved when it was pasted. */
function imageRefs(line: string): ImageRef[] {
  return [...line.matchAll(IMAGE)].map((m) => ({ start: m.index, end: m.index + m[0].length, query: { n: Number(m[1]) } }));
}

/** A typed command that starts Claude Code: its program is `claude`, by name or by path. */
const CLAUDE_COMMAND = /^(\S*\/)?claude(\s|$)/;

/** Claude Code's process title is its version (2.1.301), which tmux reports as the pane's command. */
const VERSION_TITLE = /^\d+\.\d+\.\d+/;

/**
 * The launch line: the permission mode chosen in the panel (auto mode, or skipping the
 * permissions), the worktree it makes (`--worktree`, through the machine's WorktreeCreate hook if
 * it has one) and the prompt, if any. With `cd`, a worktree the hub prepared: it starts in it instead.
 */
function launch(o: LaunchOptions): string {
  return [
    o.cd ? `cd ${shellWord(o.cd)} &&` : '',
    `${o.command} ${o.skipPermissions ? '--dangerously-skip-permissions' : '--permission-mode auto'}`,
    o.worktree && !o.cd ? `--worktree ${shellWord(o.worktree)}` : '',
    o.prompt ? shellWord(o.prompt) : '',
  ]
    .filter(Boolean)
    .join(' ');
}

/**
 * The footer of a question, which its other menus and dialogs do not have. A low or narrow pane
 * shortens it to what the row under the cursor takes: an option, a box, or the field to write in.
 */
const QUESTION_FOOTER = /to navigate|enter to select · esc to cancel|space to toggle · esc to cancel|enter to submit · ctrl\+g to edit in/i;
/** That short footer on the row that moves on, which other dialogs have too: only under that row is it a question's. */
const CONFIRM_FOOTER = /enter to confirm · esc to cancel/i;

/** Whether the rows under a menu's last option are those of a question. */
function isQuestion(below: string[]): boolean {
  const rest = below.map((row) => row.trim()).join(' ');
  return QUESTION_FOOTER.test(rest) || (CONFIRM_FOOTER.test(rest) && below.some((row) => MOVES_ON.test(row) || ON_MOVES_ON.test(row)));
}
/** Under the options of a question too tall for its pane: how many are out of sight, in either of its forms. */
const HIDDEN_OPTIONS = /\+\d+ more options?\b|(?:^| )↓ \d+ more(?: |$)/;
/** The last option of an older question, under the row to write in: it leaves the question to talk it over. */
const CHAT = 'Chat about this';
/** The options of the step that ends several questions, which reviews their answers. */
const REVIEW = ['Submit answers', 'Cancel'];
/** What Claude Code heads that step with, where it heads it. */
const REVIEW_TEXT = 'Review your answers';

/**
 * The row to write an answer of one's own, known by its place since its label is whatever is typed in
 * it: the last numbered row of a question, over «Chat about this» in the older form.
 */
const freeOptionAt: FreeOptionAt = (options, below) => {
  if (!isQuestion(below) || options[0] === REVIEW[0]) return -1;
  return options.length - (options[options.length - 1] === CHAT ? 2 : 1);
};

/**
 * The indented rows under an option of a permission are the rest of its label; a question's are its
 * description too, in the same column, which only its style tells from the label's.
 */
const labelRows = (below: string[]): LabelRows => ({ join: joinRows, described: isQuestion(below) });

/**
 * Whether the screen ends in the footer of a question or of a dialog: its menu is then looked for in
 * every row, as a question with long descriptions takes more than a menu is otherwise looked for in.
 */
function endsInMenu(screen: string): boolean {
  const last = screen.replace(ESCAPE, '').split('\n').map((row) => row.trim()).filter(Boolean).slice(-4).join(' ');
  return QUESTION_FOOTER.test(last) || CONFIRM_FOOTER.test(last);
}

/**
 * The choice menu Claude Code shows at the bottom of a screen, or null, also when only some of its
 * options are in sight. `freeAt` says which of its rows is the one to write in.
 */
function choices(screen: string, freeAt: FreeOptionAt = freeOptionAt): ChoicePrompt | null {
  let hidden = false;
  const prompt = parseChoices(screen, endsInMenu(screen) ? Infinity : undefined, freeAt, undefined, (below) => {
    hidden = HIDDEN_OPTIONS.test(below.map((row) => row.trim()).join(' '));
    return labelRows(below);
  });
  if (hidden) return null;
  const review = prompt?.choices.length === REVIEW.length && prompt.choices.every((c, i) => c.label === REVIEW[i]);
  // Its own text: the rows right over its options are the last answer.
  return prompt && review ? { ...prompt, question: REVIEW_TEXT } : prompt;
}

/** The footer of a question with the cursor on the row to write in: it offers to edit it in the owner's editor. */
const FIELD_OPEN = /ctrl\+g to edit in/;
/** The first row of a footer of a menu. */
const FOOTER_START = /(?:↑\/↓|[Ee]nter) to /;
/** The row to write in under the cursor: its number, its box when it has one, and what is typed in it. */
const FIELD_ROW = /^ {0,4}❯\s*\d{1,2}\.(?: |$)(?:\[[ ✔✓x×]\](?: |$))?(.*)$/;
/** Under a field too tall for its pane: the rows out of sight. */
const MORE_LINES = /^\s*↑ \d+ more lines?\b/;
const CHAT_ROW = /^\s*\d{1,2}\. Chat about this\s*$/;
const MOVES_ON = /^\s+(?:Submit|Next)\s*$/;
/** The mark of a question's answer, apart from the text it was written in. */
const GIVEN_MARK = / {2,}✔$/;
/** The row that moves on, under the cursor. */
const ON_MOVES_ON = /^\s*❯\s+(?:Submit|Next)\s*$/;

/** The text of rows that go on under the first, without the margin they share. */
function dedent(rows: string[]): string[] {
  const margin = Math.min(...rows.filter((r) => r.trim()).map((r) => r.length - r.trimStart().length));
  return rows.map((r) => r.slice(margin));
}

/**
 * What the field of a question holds, on a screen read with `capture-pane -p -e -J`, or null when the
 * cursor is not on it. Its faint placeholder counts as nothing. A text too tall for the pane reads as
 * the rows in sight, its last ones.
 */
function readField(screen: string): FieldContent | null {
  const rows = plainRows(screen).map((r) => r.trimEnd());
  let end = rows.length;
  while (end && !rows[end - 1]) end--;
  let footer = end - 1;
  while (footer >= Math.max(0, end - 4) && !FOOTER_START.test(rows[footer]!)) footer--;
  if (footer < 0 || !FOOTER_START.test(rows[footer] ?? '') || !FIELD_OPEN.test(rows.slice(footer, end).map((r) => r.trim()).join(' '))) return null;
  let i = footer - 1;
  const skip = (row: RegExp) => {
    while (i >= 0 && (!rows[i] || MORE_LINES.test(rows[i]!))) i--;
    if (i >= 0 && row.test(rows[i]!)) i--;
  };
  // Under the field: the row that moves on and, in the older form, the rule and «Chat about this».
  skip(CHAT_ROW);
  skip(RULE_LINE);
  skip(MOVES_ON);
  while (i >= 0 && (!rows[i] || MORE_LINES.test(rows[i]!))) i--;
  const under: string[] = [];
  let first: string | null = null;
  for (; i >= 0 && first === null; i--) {
    const row = rows[i]!;
    const found = FIELD_ROW.exec(row);
    if (found) first = found[1]!;
    else if (!row || row.startsWith('     ')) under.unshift(row);
    else return null;
  }
  // An answer already given has its mark beside the first row of its text, which is no part of it.
  const lines = [...(first === null ? [] : [first.replace(GIVEN_MARK, '')]), ...dedent(under)];
  return { text: lines.join('\n').trim() };
}

/** Claude Code's field for an answer of one's own. Digits do not reach it: the arrows do. */
const freeAnswer: FreeAnswer = {
  reach: (prompt) => arrowKeys(prompt.freeRow?.away ?? 0),
  read: readField,
  submit: (prompt) =>
    prompt.multiple
      ? // Enter moves to «Submit» (or «Next»), and Enter there goes on.
        [{ keys: ['Enter'] }, { keys: ['Enter'], when: onMovesOn }]
      : [{ keys: ['Enter'] }],
};

const onMovesOn = (screen: string) => plainRows(screen).some((row) => ON_MOVES_ON.test(row));

/** A question with several answers: a digit ticks its option, and «Submit» (or «Next») sends them. */
const multipleAnswer: MultipleAnswer = {
  toggle: (_prompt, key) => [key],
  submit: (prompt) => [{ keys: arrowKeys(prompt.submitAway ?? 0) }, { keys: ['Enter'], when: onMovesOn }],
  dropDraft: (prompt) => (prompt.freeRow?.checked ? [prompt.freeRow.key] : []),
};

/** A page of several questions: its menu, with every row of it that is an answer. */
function readPage(screen: string, options: readonly string[]): PageScreen | null {
  // With the options known, a row to write in is only one after them: where it is missing, none of them is taken for it.
  const prompt = choices(screen, (texts, below) => {
    const at = freeOptionAt(texts, below);
    return at === options.length ? at : -1;
  });
  if (!prompt || prompt.question === REVIEW_TEXT) return null;
  // The row to answer in too, whatever is typed in it.
  const all = parseChoices(screen, endsInMenu(screen) ? Infinity : undefined, undefined, undefined, labelRows)!;
  const rows = all.choices
    .filter((c) => c.label !== CHAT)
    .map((c, i) => ({ label: bareLabel(c), marked: c.checked ?? marksOver(c.label, options[i], '✔') }));
  // Its row has no text of its own to know it by: it is what is typed in it.
  return { above: rowsAbove(prompt), prompt, rows, writeIn: !!prompt.freeRow };
}

/**
 * Which of several questions are answered, as the step that confirms them says, or null when the screen
 * is not that step or it lists others: each under its header («Not answered» without an answer) or, in
 * the older form, only the answered ones, each with its text.
 */
function confirmStep(screen: string, questions: { header?: string; text: string }[]): boolean[] | null {
  const prompt = choices(screen);
  if (prompt?.question !== REVIEW_TEXT) return null;
  const rows = rowsAbove(prompt).map((row) => row.trim());
  const listed = rows.filter((row) => row.startsWith('●')).length;
  if (listed) {
    const all = unblanked(rows.join(''));
    const answered = questions.map((q) => all.includes(`●${unblanked(q.text)}→`));
    return answered.filter(Boolean).length === listed ? answered : null;
  }
  const answered: boolean[] = [];
  let from = 0;
  for (const { header } of questions) {
    const at = header === undefined ? -1 : rows.findIndex((row, i) => i >= from && row.startsWith(`${header}:`));
    if (at < 0) return null;
    answered.push(rows[at]!.slice(header!.length + 1).trim() !== 'Not answered');
    from = at + 1;
  }
  return answered;
}

/** Where the sentence of a countdown may wrap, at any blank of it, and the indent of the row it goes on in. */
const WRAP = String.raw`(?: |\n *)`;
const wrappable = (words: string) => words.split(' ').join(WRAP);
/** A time left, and nothing else: `0:46`, `1:02:03`, `46s`, `1m 5s`. */
const TIME_LEFT = String.raw`(?:\d+(?::\d\d){1,2}|(?:\d+[hm]${WRAP})*\d+[hms])`;
const BEFORE_TIME = 'Claude Code will automatically block this request in';
const AFTER_TIME = 'to avoid holding up an unattended session';
/**
 * The last sentence of a text where Claude Code counts down the time left to answer a permission, under
 * what the permission asks: only the last one is matched, so a command that says the same above it
 * keeps its own time. What comes before the sentence is the first group.
 */
const COUNTDOWN = new RegExp(String.raw`^([\s\S]*)(${wrappable(BEFORE_TIME)}${WRAP}${TIME_LEFT},${WRAP}${wrappable(AFTER_TIME)})`);

/** The row under a question's box while Claude Code counts to going on by itself: no part of what is asked, a key stops it. */
const AUTO_CONTINUE = new RegExp(String.raw`\n *auto-continue in ${TIME_LEFT} · any key to stay$`, 'm');

const countdown: Countdown = {
  // A character no screen holds stands for the time: no text a box writes there compares as one.
  without: (text) => text.replace(COUNTDOWN, `$1${BEFORE_TIME} \0, ${AFTER_TIME}`),
  update: (identity, screen) => {
    const now = COUNTDOWN.exec(screen)?.[2];
    return now === undefined ? identity : identity.replace(COUNTDOWN, (_all, before: string) => before + now);
  },
};

/** Claude Code as the panel's agents describe it. */
export const claude: AgentProvider = {
  id: 'claude',
  name: 'Claude Code',
  shortName: 'Claude',
  runs: (command) => command === 'claude' || VERSION_TITLE.test(command),
  processName: 'claude',
  starts: (command) => CLAUDE_COMMAND.test(command),
  defaultCommand: 'claude',
  launch,
  resume: ({ path, session }) => `cd ${shellPath(path)} && claude ${session ? `--resume ${session}` : '--continue'}`,
  findInputBox,
  readBox,
  // A «!» that is not typed first stays text, and stays so once what was before it is deleted.
  splitPaste: (text) => (text.startsWith('!') ? { first: 'x!', keys: ['Home', 'DC', 'End'], rest: text.slice(1) } : null),
  emptyBoxKeys,
  boxHoldsAttachment,
  clearKeys,
  parseChoices: choices,
  // While a permission waits, the bullet of the tool it is for blinks, the row over the tool's output
  // counts its seconds and, in some, a sentence of its box the time left; under a question's box a row
  // may count too. Nothing of a question or its options is at the edge or over a `⎿`.
  steady: (screen) => countdown.without(screen.replace(/^[●⏺]/gm, ' ').replace(/ · (?:\d+[hm] )*\d+s(?=\n {2}⎿)/g, '').replace(AUTO_CONTINUE, '')),
  countdown,
  // A digit pressed on the field's row is typed in it. On «Next» (or «Submit»), under the field, it does
  // nothing, nor do the arrows that change page.
  leaveField: (prompt) => {
    if (prompt.freeRow?.selected) return { keys: ['Up'], left: (now) => !now.freeRow?.selected };
    return prompt.submitAway === 0 ? { keys: ['Up', 'Up'], left: (now) => now.submitAway !== 0 && !now.freeRow?.selected } : null;
  },
  freeAnswer,
  multipleAnswer,
  pages: { back: 'Left', forward: 'Right', read: readPage, confirm: confirmStep },
  attach: true,
  imageRefs,
  messages: true,
  worktrees: true,
};
