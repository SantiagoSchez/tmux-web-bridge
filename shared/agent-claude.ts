// Claude Code, the first agent of the panel: how its process shows in tmux, what is typed to launch
// and resume it, and how its screen is read (its input box, an attachment in it, its choice menus).
// Plain functions: imported by web and server through the registry of shared/agents.ts.

import type { AgentProvider, BoxContent, ImageRef, InputBox, LaunchOptions } from './agents.js';
import { parseChoices } from './choices.js';
import { shellPath, shellWord } from './shell.js';

const RULE = /^─{10,}$/;

/** What starts the first row of the box in either of its forms: the prompt, and for `readBox` also the `!` of the shell mode in its place. */
interface Marks {
  current: RegExp;
  older: RegExp;
}
// \s takes the no-break space too.
const PROMPT: Marks = { current: /^❯(?:\s|$)/, older: /^│ > / };
const PROMPT_OR_SHELL: Marks = { current: /^[❯!](?:\s|$)/, older: /^│ [>!] / };

/**
 * The box whose closing rule is at `end`, in the current form: a rule, a row starting with `❯` and
 * a space (a no-break one in Claude Code 2.1), rows starting with two spaces (or empty), and the rule.
 */
function currentForm(rows: string[], end: number, marks: Marks): InputBox | null {
  for (let first = end - 1; first > 0; first--) {
    const row = rows[first];
    if (marks.current.test(row)) return RULE.test(rows[first - 1].trimEnd()) ? { top: first, height: end - first } : null;
    if (row.trimEnd() !== '' && !row.startsWith('  ')) return null;
  }
  return null;
}

/** The box whose bottom border is at `end`, in the older form: `╭─╮`, `│ > … │` and `│   … │` rows, `╰─╯`. */
function olderForm(rows: string[], end: number, marks: Marks): InputBox | null {
  for (let first = end - 1; first > 0; first--) {
    const row = rows[first].trimEnd();
    if (!row.startsWith('│') || !row.endsWith('│')) return null;
    if (marks.older.test(row)) return /^╭─+╮$/.test(rows[first - 1].trimEnd()) ? { top: first, height: end - first } : null;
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
  return lowestBox(rows, PROMPT);
}

/** The lowest box of the rows, in either form, whose first row starts as `marks` say. */
function lowestBox(rows: string[], marks: Marks): InputBox | null {
  for (let end = rows.length - 1; end > 1; end--) {
    const row = rows[end].trimEnd();
    const found = RULE.test(row) ? currentForm(rows, end, marks) : /^╰─+╯$/.test(row) ? olderForm(rows, end, marks) : null;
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
 * What Claude Code's input box holds, on a screen read with `capture-pane -p -e -J`: its faint
 * placeholder counts as nothing, and an attachment as text, since it is written in the box. No box
 * found (a shell, a permission, a question, a box drawn some other way) is null: the hub types
 * nothing it cannot see room for.
 */
export function readBox(screen: string): BoxContent | null {
  const rows = plainRows(screen);
  const box = lowestBox(rows, PROMPT_OR_SHELL);
  if (!box) return null;
  // Only the box's first row can start with ❯ or ! (or │ >, │ !): lowestBox takes no other.
  if (/^(?:│ )?!/.test(rows[box.top])) return 'shell';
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
  emptyBoxKeys,
  boxHoldsAttachment,
  clearKeys,
  parseChoices: (screen) => parseChoices(screen),
  attach: true,
  imageRefs,
  messages: true,
  worktrees: true,
};
