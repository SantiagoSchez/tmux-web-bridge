// Copilot CLI (`copilot`), the third agent of the panel: how its process shows in tmux, what is typed
// to launch and resume it, and how its screen is read (its input box, its menus). Plain functions:
// imported by web and server through the registry of shared/agents.ts.
//
// Copilot CLI is written in node: tmux reports its process as `node`, unless the kit starts it with
// NODE_OPTIONS=--title=copilot, which names it `copilot`. It always sets the pane's title to «GitHub
// Copilot», or «<session> - GitHub Copilot» once its session has a name, which tells it from any other
// node. Its permission menus are numbered (`❯ 1. Yes`), as Claude Code's, and a number answers them;
// the questions it asks (`Copilot needs information.`) list their options without numbers, under a
// cursor that the arrows move and Enter accepts.

import type { AgentProvider, BoxContent, FieldContent, FreeAnswer, InputBox, LaunchOptions, LeaveField, MultipleAnswer, PageScreen } from './agents.js';
import { claude } from './agent-claude.js';
import { arrowKeys, joinRows, parseChoices as parseNumbered, type ChoicePrompt, type WrappedText } from './choices.js';
import { shellPath, shellWord } from './shell.js';

/** A rule of `─` that Copilot draws above and below its input box, and around a question. */
const RULE = /^─{10,}$/;
/** The first row of the box: Copilot's `❯`, alone or followed by what was typed. */
const PROMPT = /^❯(?:\s|$)/;
/** The same row for `readBox`, which also takes the `!` of the shell mode in place of the `❯`. */
const PROMPT_OR_SHELL = /^[❯!](?:\s|$)/;

const ESCAPE = /\x1b(?:\[[0-9;:?]*[A-Za-z]|\][^\x07\x1b]*(?:\x07|\x1b\\)|.)/g;
const plain = (screen: string): string[] => screen.replace(ESCAPE, '').split('\n');
/** The line over a question's box that says for how long it has waited, cut to what the count leaves. */
const WAITING = /^\s*\S\s+Asking user\b/;

/** The box between the last two rules of the rows, when its first row starts as `prompt` says; the rules have the pane's width. */
function boxBetweenRules(rows: string[], prompt: RegExp): InputBox | null {
  const rules = rows.flatMap((row, i) => (RULE.test(row.trimEnd()) ? [i] : []));
  if (rules.length < 2) return null;
  const top = rules[rules.length - 2]!;
  const end = rules[rules.length - 1]!;
  if (end - top < 2 || rows[top]!.trimEnd().length !== rows[end]!.trimEnd().length) return null;
  if (!prompt.test(rows[top + 1]!.trimEnd())) return null;
  return { top: top + 1, height: end - top - 1 };
}

/** Whether a box has a second rule right over its own, the one that closes a question: it is then the field that question opened. */
const underAQuestion = (rows: string[], box: InputBox): boolean => box.top >= 2 && RULE.test(rows[box.top - 2]!.trimEnd());

/**
 * The box of the field of a question, open under its footer, and the row of that footer, or null. It
 * reads as an input box but for the rule that closes the question right over it.
 */
function openField(rows: string[]): { footer: number; box: InputBox } | null {
  const box = boxBetweenRules(rows, PROMPT);
  if (!box || !underAQuestion(rows, box)) return null;
  // A narrow pane wraps the footer.
  for (let i = box.top - 3; i >= Math.max(0, box.top - 5); i--) {
    if (QUESTION_FOOTER.test(rows[i]!)) return { footer: i, box };
  }
  return null;
}

/**
 * Copilot's input box on the rows of a pane, or null: the row starting with `❯` between the last two
 * rules. A permission is drawn in a box of its own (`╭─╮`), and a question between two rules whose
 * first row is «Copilot needs information.», so neither is the input box; nor is the field a question
 * opens under its footer, where what is pasted answers it, whether a low pane leaves that footer in
 * sight or not.
 */
export function findInputBox(rows: string[]): InputBox | null {
  const box = boxBetweenRules(rows, PROMPT);
  return box && !underAQuestion(rows, box) ? box : null;
}

/**
 * What Copilot's input box holds, on a screen read with `capture-pane -p -e -J`. Its shell mode (`!`)
 * says so, whatever its placeholder; no box found (a shell, a permission, a question) is null: the hub
 * types nothing it cannot see room for.
 */
export function readBox(screen: string): BoxContent | null {
  const rows = plain(screen);
  const box = boxBetweenRules(rows, PROMPT_OR_SHELL);
  if (!box || underAQuestion(rows, box)) return null;
  if (rows[box.top]!.startsWith('!')) return 'shell';
  const typed = rows.slice(box.top, box.top + box.height).some((row, i) => (i === 0 ? row.replace(/^❯/, '') : row).trim() !== '');
  return typed ? 'text' : 'empty';
}

/** Copilot's mark of an attachment in its input box, from its opening: `[image: red.png]`, or `[Paste #1 - 40 lines]` for a long paste. */
const ATTACHMENT = /\[(?:image:|Paste #\d+ -)/;

/**
 * Whether Copilot's input box, on a screen of its pane (with or without colours), holds an attachment,
 * which emptying the box would delete. The box is the one between the last two rules, in shell mode too;
 * a screen where it cannot be found counts whole, so a box out of sight is never emptied over a mark.
 */
export function boxHoldsAttachment(screen: string): boolean {
  const rows = plain(screen);
  const box = boxBetweenRules(rows, PROMPT_OR_SHELL);
  return (box ? rows.slice(box.top, box.top + box.height) : rows).some((row) => ATTACHMENT.test(row));
}

/** The footer of a question's options: `↑/↓ select · enter accept · ctrl+d decline · esc cancel`, with «space toggle» when several may be chosen. */
const QUESTION_FOOTER = /↑\/↓ select · (?:enter accept|space toggle)/;
/** The mark of an option of a question with several answers, ticked or not. */
const MARKED = /^([✓•]) (.*)$/;
/** The row that names the fields of a form, the one shown in brackets: it is not the question. */
const TAB_ROW = /^ {2,}(?:[^[\]]*\s{2,})?\[[^[\]]+\](?:\s{2,}[^[\]]*)?$/;
/** The first row of an option, one space in: under the cursor (` ❯ rojo`), not (`   verde`), or one already given (` ✓ azul`). */
const QUESTION_OPTION = /^ (❯ | {2}|✓ )(\S.*)$/;
/**
 * A row one space in that starts no option: what goes on of the option above, which Copilot wraps with
 * its own line breaks (so `capture-pane -J` does not join them), or the field's label above the first.
 */
const QUESTION_ROW = /^ \S/;
/**
 * The last row of a question, to type an answer of one's own: no key picks it. Only this text: an option
 * of the question's own may start with «Other» too.
 */
const WRITE_IN = ['Other (type your answer)', 'Other (type your answer below)'];
/** How that row reads with a text written there. */
const WRITTEN_IN = /^Other: /;
/**
 * The most rows Copilot leaves over the box of a question that does not fit in its pane: its tabs, a
 * blank and a row of the conversation. Nothing else marks a list cut there.
 */
const ROWS_OVER_A_FULL_BOX = 3;
/** What heads every question, which is not the question itself. */
const QUESTION_HEAD = /^Copilot needs information\.?$/;

/**
 * The row of a question's footer among the pane's plain rows, or -1: no question is on screen. It is
 * over the open field, however long what is written there, or among the last 12 rows.
 */
function questionFooter(rows: string[]): number {
  const open = openField(rows);
  if (open) return open.footer;
  for (let i = rows.length - 1; i >= Math.max(0, rows.length - 12); i--) {
    if (QUESTION_FOOTER.test(rows[i]!)) return i;
  }
  return -1;
}

/**
 * The options of a question Copilot asks (its `ask_user` tool), at the bottom of the screen, or null:
 * the option rows right over the footer, each with the rows it wraps onto. Each takes the number of its
 * place on screen, from 1, which `answerKeys` turns into arrows; only the last one is left out, when it
 * is the row to type an answer of one's own (`Other (type your answer)`). The question is what says
 * something between the head (or the rule above it) and the field's label (`Color:`), its rows joined.
 * Its identity is every row under that rule down to the last option offered, without the cursor.
 *
 * A box that takes all the pane gives it may leave options out, and is no menu when it can tell: with no
 * row to type in under the list, or with the cursor past the first option shown, as a list scrolled to
 * its end has it. A form of another MCP server has no such row, and is read where its box has room left.
 */
export function parseQuestion(screen: string): ChoicePrompt | null {
  return readQuestion(screen)?.prompt ?? null;
}

/**
 * `parseQuestion`, with each of its rows and whether it shows the mark of an answer, and the screen row
 * of the first. `count`, the options the question has, tells its last row, to answer in, by its place:
 * with a text given there, it reads as that text.
 */
function readQuestion(screen: string, count?: number): { prompt: ChoicePrompt; rows: PageScreen['rows']; top: number; full: boolean } | null {
  const rows = plain(screen).map((r) => r.trimEnd());
  const footer = questionFooter(rows);
  if (footer < 0) return null;
  let end = footer;
  while (end > 0 && rows[end - 1]!.trim() === '') end--;
  let start = end;
  while (start > 0 && (QUESTION_OPTION.test(rows[start - 1]!) || QUESTION_ROW.test(rows[start - 1]!))) start--;
  const multiple = /space toggle/.test(rows[footer]!);
  /** `top` and `end`: the rows of the screen it takes, [top, end). */
  const options: { label: string; checked?: boolean; marked: boolean; selected: boolean; top: number; end: number }[] = [];
  for (let r = start; r < end; r++) {
    const m = QUESTION_OPTION.exec(rows[r]!);
    const above = options[options.length - 1];
    if (m) {
      const marked = multiple ? MARKED.exec(m[2]!.trim()) : null;
      const checked = marked ? marked[1] === '✓' : undefined;
      options.push({ label: marked ? marked[2]! : m[2]!.trim(), checked, marked: checked ?? m[1] === '✓ ', selected: m[1] === '❯ ', top: r, end: r + 1 });
    }
    else if (above) {
      above.label += joinRows(rows[r - 1]!, rows[r]!, rows) + rows[r]!.trim();
      above.end = r + 1;
    }
    // Before the first option: the field's label.
  }
  const field = openField(rows);
  const chosen = options.findIndex((o) => o.selected);
  if (chosen < 0) return null;
  const last = options[options.length - 1]!;
  const writeIn = (count === undefined ? WRITE_IN.includes(last.label) : options.length === count + 1) ? last : null;
  const answerable = writeIn ? options.slice(0, -1) : options;
  if (!answerable.length) return null;
  let i = start - 1;
  while (i >= 0 && rows[i] === '') i--;
  const asked: string[] = [];
  for (; i >= 0 && !RULE.test(rows[i]!) && !QUESTION_HEAD.test(rows[i]!.trim()); i--) {
    if (rows[i] && !TAB_ROW.test(rows[i]!)) asked.unshift(rows[i]!.trim());
  }
  const question = asked.join(' ') || undefined;
  // `i` stopped at the box's rule or at the head under it.
  while (i >= 0 && !RULE.test(rows[i]!)) i--;
  // A rule on the first row is no whole pane of Copilot's, which has its tabs there.
  const full = i < 0 || (i > 0 && i <= ROWS_OVER_A_FULL_BOX);
  if (full && (!writeIn || chosen > 0)) return null;
  // These options take no number, so only the cursor's own `❯` goes: any other sign is an option's text.
  const cursor = answerable.find((o) => o.selected)?.top;
  const identity = rows
    .slice(i + 1, answerable[answerable.length - 1]!.end)
    .map((row, r) => (i + 1 + r === cursor ? row.replace('❯', ' ') : row))
    .join('\n');
  const choices = answerable.map((o, i) => ({ key: String(i + 1), label: o.label, selected: o.selected, ...(o.checked === undefined ? {} : { checked: o.checked }) }));
  const prompt: ChoicePrompt = { question, choices, arrows: true, identity };
  if (multiple) prompt.multiple = true;
  if (writeIn) {
    const at = options.length - 1;
    const { selected, checked } = writeIn;
    prompt.freeRow = { key: String(at + 1), selected, away: at - chosen, ...(checked === undefined ? {} : { checked }), ...(selected && field ? { height: field.box.height } : {}) };
  }
  return { prompt, rows: options.map(({ label, marked }) => ({ label, marked })), top: options[0]!.top, full };
}

/** The footer of a page with no options, a text or a number: of the several questions of a form. */
const FIELD_PAGE_FOOTER = /^(?:enter accept|↑\/↓ adjust) · .*ctrl\+d decline/;
/** The rules above and below the box of such a page. */
const INSET_RULE = /^ ─{10,}$/;
/** The name of the page in sight, among those of the tab row. */
const TAB_NAME = /\[([^[\]]+)\]/;

/** The first row of the footer of a page with no options, or -1: the paragraph over the rule that closes the question. */
function fieldPageFooter(rows: string[]): number {
  const end = rows.findLastIndex((row) => RULE.test(row));
  let top = end;
  while (top > 0 && rows[top - 1] !== '') top--;
  return top >= 0 && FIELD_PAGE_FOOTER.test(rows.slice(top, end).map((row) => row.trim()).join(' ')) ? top : -1;
}

/**
 * A page of several questions: the name in brackets on the tab row, and under it the page's own name,
 * what it asks and its options, or its box when it takes a text or a number.
 */
function readPage(screen: string, options: readonly string[]): PageScreen | null {
  const rows = plain(screen).map((r) => r.trimEnd());
  const boxFooter = fieldPageFooter(rows);
  const footer = boxFooter >= 0 ? boxFooter : questionFooter(rows);
  let i = footer;
  while (i >= 0 && !QUESTION_HEAD.test(rows[i]!.trim())) i--;
  if (i < 0) return null;
  // The tab row: the first paragraph under the head's that shows a name in brackets.
  let name: string | undefined;
  while (!name && i < footer) {
    while (i < footer && rows[i] !== '') i++;
    while (i < footer && rows[i] === '') i++;
    const start = i;
    while (i < footer && rows[i] !== '') i++;
    name = TAB_NAME.exec(rows.slice(start, i).join(' '))?.[1];
  }
  if (!name) return null;
  while (rows[i] === '') i++;
  /** What it asks, under the row with the page's name, which is all of it when nothing else is said. */
  const asks = (end: number) => (end > i + 1 ? rows.slice(i + 1, end) : [name]);
  if (boxFooter >= 0) {
    const end = rows.slice(0, boxFooter).findLastIndex((row) => INSET_RULE.test(row));
    const top = rows.slice(0, end).findLastIndex((row) => INSET_RULE.test(row));
    if (top < 0) return null;
    const text = rows
      .slice(top + 1, end)
      .map((row, r) => row.replace(r === 0 ? /^ ❯ ?/ : /^ {3}/, ''))
      .join('\n');
    return { name, above: asks(top), prompt: null, rows: [], field: fieldContent(text) };
  }
  const question = readQuestion(screen, options.length);
  if (!question) return null;
  const written = question.rows[options.length]?.label;
  const writeIn = written !== undefined && (WRITE_IN.includes(written) || WRITTEN_IN.test(written));
  const given = writeIn && WRITTEN_IN.test(written) ? { given: written.replace(WRITTEN_IN, '') } : {};
  return { name, above: asks(question.top), prompt: question.prompt, rows: question.rows, writeIn, ...given, ...(question.full ? { fillsPane: true } : {}) };
}

/** What ends the «No» of a permission, where what to do instead can be typed. */
const NOTE_END = '(Esc to stop)';
/** That option with nothing typed in it, and what it is named. */
const NOTE_EMPTY = /^No, and tell Copilot\b/;
const NOTE_LABEL = `No, and tell Copilot what to do differently ${NOTE_END}`;

/**
 * A numbered menu whose last option takes a note, read the same whether the note is in sight or not: it
 * takes the place of the option's words, and only while the cursor is on its row.
 */
function withNote(prompt: ChoicePrompt | null): ChoicePrompt | null {
  const last = prompt?.choices.at(-1);
  if (!prompt || !last) return prompt;
  const at = prompt.identity.lastIndexOf(` ${last.key}. `);
  if (!prompt.identity.slice(at).replace(/[\s│]+/g, ' ').includes(NOTE_END)) return prompt;
  return {
    ...prompt,
    choices: [...prompt.choices.slice(0, -1), { ...last, label: NOTE_LABEL }],
    identity: `${prompt.identity.slice(0, at)} ${last.key}. ${NOTE_LABEL}`,
    note: { key: last.key, selected: last.selected, written: !NOTE_EMPTY.test(last.label) },
  };
}

/**
 * How the rows of a numbered menu's option go on: a permission wraps its options after a slash or a
 * hyphen too, where nothing was between the two halves.
 */
const numberedRows: WrappedText = (prev, next, rows) => (/\S[/-]$/.test(prev.trimEnd()) ? '' : joinRows(prev, next, rows));

/**
 * A menu at the bottom of Copilot's screen: a question's when its footer is there, else a numbered one
 * (a permission, the folder's trust). The footer names a question without doubt, while a numbered menu
 * is known only by its numbers and cursor, which a message still on screen or the question's own options
 * may have too: under that footer the numbers are never read, and a question that cannot be read is no
 * menu, rather than one that types a digit into it. An answered question keeps no footer, so it never
 * hides the menu below it. A page with no options is no menu either, whatever list is written in its box.
 */
export function parseChoices(screen: string): ChoicePrompt | null {
  const rows = plain(screen).map((r) => r.trimEnd());
  if (questionFooter(rows) >= 0) return parseQuestion(screen);
  return fieldPageFooter(rows) >= 0 ? null : withNote(parseNumbered(screen, undefined, undefined, undefined, () => ({ join: numberedRows })));
}

/**
 * The keys that pick option `key`: its number, in a numbered menu; in a question, the arrows from the
 * option under the cursor (from the row to type an answer, the last, when none of the others has it)
 * and Enter.
 */
export function answerKeys(prompt: ChoicePrompt, key: string): string[] {
  if (!prompt.arrows) return [key];
  const target = Number(key) - 1;
  const at = prompt.choices.findIndex((c) => c.selected);
  return [...arrowKeys(target - (at < 0 ? prompt.choices.length : at)), 'Enter'];
}

/** What the field of a question reads while nothing is written in it, which Copilot does not write faint. */
const FIELD_PLACEHOLDER = 'Type your answer...';
/** A paste of more than 10 lines, which Copilot folds. */
const FOLDED = /^\[Paste #\d+ - (\d+) lines\]$/;

/** What the field of a question holds, or null when its box is not on the screen: what is written in it is out of sight while the cursor is elsewhere. */
function readField(screen: string): FieldContent | null {
  const rows = plain(screen).map((r) => r.trimEnd());
  const open = openField(rows);
  if (!open) return null;
  const { top, height } = open.box;
  return fieldContent(
    rows
      .slice(top, top + height)
      .map((row, i) => row.replace(i === 0 ? /^❯ ?/ : /^ {2}/, ''))
      .join('\n'),
  );
}

/** What a field holds, from its rows without their margin. */
function fieldContent(written: string): FieldContent {
  const text = written.trim();
  if (text === FIELD_PLACEHOLDER) return { text: '' };
  const folded = FOLDED.exec(text);
  return folded ? { text, pastedLines: Number(folded[1]) } : { text };
}

/** The arrows to the first option from any row above the field, or from the start of its text. They stop there, so the one to spare is harmless. */
function upToFirst(prompt: ChoicePrompt): string[] {
  return Array<string>(prompt.choices.length + 1).fill('Up');
}

/**
 * From the open field. Its text takes an arrow for each of its rows, blank ones and those out of sight
 * too, so they are not counted: Ctrl+Home goes to its start, and the first Up then leaves it. Never with
 * the cursor on an option, where Ctrl+Home scrolls the conversation and hides the question.
 */
function leaveOpenField(prompt: ChoicePrompt): string[] {
  return ['C-Home', ...upToFirst(prompt)];
}

/** Copilot's field for an answer of one's own: the arrows reach it, and its box opens with the cursor on its row. */
const freeAnswer: FreeAnswer = {
  // On its row with the box hidden (Enter on the empty field hides it), leaving it and coming back shows it.
  reach: (prompt) => (prompt.freeRow?.selected ? ['Up', 'Down'] : arrowKeys(prompt.freeRow?.away ?? 0)),
  read: readField,
  submit: () => [{ keys: ['Enter'] }],
  // What was given stays in the row until something else is.
  empty: ['C-u'],
  leave: leaveOpenField,
};

/** A question with several answers: space ticks the option under the cursor, and Enter on an option sends them. */
const multipleAnswer: MultipleAnswer = {
  toggle: (prompt, key) => {
    const at = prompt.freeRow?.selected ? prompt.choices.length : prompt.choices.findIndex((c) => c.selected);
    return [...arrowKeys(Number(key) - 1 - at), 'Space'];
  },
  submit: () => [{ keys: ['Enter'] }],
  untickGiven: [
    { keys: freeAnswer.empty! },
    // Enter on the empty field hides its box, and only then does Space tick the row instead of typing one.
    { keys: ['Enter'], when: (screen) => readField(screen)?.text === '' },
    { keys: ['Space'], when: (screen) => readField(screen) === null },
  ],
};

function leaveField(prompt: ChoicePrompt): LeaveField | null {
  // A number pressed on the «No» is typed as its note.
  if (prompt.note?.selected) return { keys: ['Up'], left: (now) => !now.note?.selected };
  const field = prompt.freeRow;
  if (!field?.selected) return null;
  // With its box hidden nothing is written there. The cursor is only known to have settled once it is on
  // the first option.
  return { keys: field.height === undefined ? upToFirst(prompt) : leaveOpenField(prompt), left: (now) => !!now.choices[0]?.selected };
}

/** A typed command that starts Copilot CLI: its program is `copilot`, by name or by path, maybe after environment assignments. */
const COPILOT_COMMAND = /^(?:\w+=\S*\s+)*(\S*\/)?copilot(\s|$)/;
/** The title Copilot sets on its pane: «GitHub Copilot», or «<session> - GitHub Copilot». */
const COPILOT_TITLE = /(^| - )GitHub Copilot$/;

/** What names Copilot's node process `copilot` for tmux, so the kit and the hub see it without its title. */
const PROCESS_NAME = 'NODE_OPTIONS=--title=copilot';

/**
 * The line typed into a shell to start it: its process named `copilot`, permissions skipped
 * (`--yolo`) when the panel says so (Copilot has no automatic mode: without it, it asks), and the
 * prompt, if any, as `-i`'s argument. With `--yolo`, `COPILOT_ALLOW_ALL=true` also trusts the folder
 * for the session: a temporary folder, a worktree or anything a task made starts without the trust
 * question, which `--yolo` alone still asks. It has no `--worktree`: the hub prepares a worktree and
 * `cd` starts it there.
 */
function launch(o: LaunchOptions): string {
  const env = [/\bNODE_OPTIONS=/.test(o.command) ? '' : PROCESS_NAME, o.skipPermissions ? 'COPILOT_ALLOW_ALL=true' : ''].filter(Boolean).join(' ');
  const command = env ? `${env} ${o.command}` : o.command;
  return [o.cd ? `cd ${shellWord(o.cd)} &&` : '', command, o.skipPermissions ? '--yolo' : '', o.prompt ? `-i ${shellWord(o.prompt)}` : '']
    .filter(Boolean)
    .join(' ');
}

/** Copilot CLI runs whatever starts with «!» as a command, blanks before it included. */
const commandRefusal = (text: string) => (/^\s*!/.test(text) ? 'Copilot CLI ejecutaría este texto como una orden: no lo empieces por «!»' : null);

/** Copilot CLI as the panel's agents describe it. */
export const copilot: AgentProvider = {
  id: 'copilot',
  name: 'GitHub Copilot CLI',
  shortName: 'Copilot',
  runs: (command, title = '') => command === 'copilot' || (command === 'node' && COPILOT_TITLE.test(title)),
  processName: 'copilot',
  starts: (command) => COPILOT_COMMAND.test(command),
  defaultCommand: 'copilot',
  launch,
  resume: ({ path, session }) => `cd ${shellPath(path)} && ${PROCESS_NAME} copilot ${session ? `--resume=${session}` : '--continue'}`,
  findInputBox,
  commandRefusal,
  readBox,
  // Ctrl+U and Backspace, Ctrl+K and Delete empty it as they empty Claude Code's.
  emptyBoxKeys: claude.emptyBoxKeys,
  boxHoldsAttachment,
  clearKeys: claude.clearKeys,
  parseChoices,
  steady: (screen) => screen.split('\n').filter((row) => !WAITING.test(row)).join('\n'),
  answerKeys,
  leaveField,
  freeAnswer,
  multipleAnswer,
  pages: {
    back: 'BTab',
    forward: 'Tab',
    named: true,
    hidesCursorMark: true,
    // `User responded: 3`, where two answers read `User responded: base=PostgreSQL, copias=3`.
    loneAnswerUnnamed: true,
    text: { empty: ['Home', 'C-k'], submit: ['Enter'] },
    read: readPage,
    // Enter leaves out a box with nothing and several answers with none ticked; on one answer it gives the option under the cursor.
    skip: (page, multiple) => (multiple || !page.prompt ? ['Enter'] : null),
  },
  attach: true,
  imageRefs: () => [],
  messages: true,
  worktrees: false,
};
