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

import type { AgentProvider, BoxContent, InputBox, LaunchOptions } from './agents.js';
import { claude } from './agent-claude.js';
import { parseChoices as parseNumbered, type ChoicePrompt } from './choices.js';
import { shellPath, shellWord } from './shell.js';

/** A rule of `─` that Copilot draws above and below its input box, and around a question. */
const RULE = /^─{10,}$/;
/** The first row of the box: Copilot's `❯`, alone or followed by what was typed. */
const PROMPT = /^❯(?:\s|$)/;
/** The same row for `readBox`, which also takes the `!` of the shell mode in place of the `❯`. */
const PROMPT_OR_SHELL = /^[❯!](?:\s|$)/;

const ESCAPE = /\x1b(?:\[[0-9;:?]*[A-Za-z]|\][^\x07\x1b]*(?:\x07|\x1b\\)|.)/g;
const plain = (screen: string): string[] => screen.replace(ESCAPE, '').split('\n');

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

/**
 * Copilot's input box on the rows of a pane, or null: the row starting with `❯` between the last two
 * rules. A permission is drawn in a box of its own (`╭─╮`), and a question between two rules whose
 * first row is «Copilot needs information.», so neither is the input box.
 */
export function findInputBox(rows: string[]): InputBox | null {
  return boxBetweenRules(rows, PROMPT);
}

/**
 * What Copilot's input box holds, on a screen read with `capture-pane -p -e -J`. Its shell mode (`!`)
 * says so, whatever its placeholder; no box found (a shell, a permission, a question) is null: the hub
 * types nothing it cannot see room for.
 */
export function readBox(screen: string): BoxContent | null {
  const rows = plain(screen);
  const box = boxBetweenRules(rows, PROMPT_OR_SHELL);
  if (!box) return null;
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

function hash(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return h.toString(16);
}

/** The footer of a question's options: `↑/↓ select · enter accept · ctrl+d decline · esc cancel`. */
const QUESTION_FOOTER = /↑\/↓ select · enter accept/;
/** An option of a question, one space in: under the cursor (` ❯ rojo`) or not (`   verde`). */
const QUESTION_OPTION = /^ (❯ | {2})(\S.*)$/;
/** The row a question offers to type an answer of one's own: no key picks it. */
const WRITE_IN = /^Other\b/;
/** What heads every question, which is not the question itself. */
const QUESTION_HEAD = /^Copilot needs information\.?$/;

/**
 * The options of a question Copilot asks (its `ask_user` tool), at the bottom of the screen, or null:
 * the option rows right over the footer. Each takes the number of its place, from 1, which
 * `answerKeys` turns into arrows; the row to type an answer of one's own (`Other (type your answer)`)
 * has none. The question is the first row above them that says something but the field's label
 * (`Color:`) and the head.
 */
export function parseQuestion(screen: string): ChoicePrompt | null {
  const rows = plain(screen).map((r) => r.trimEnd());
  let footer = -1;
  for (let i = rows.length - 1; i >= Math.max(0, rows.length - 12); i--) {
    if (QUESTION_FOOTER.test(rows[i]!)) {
      footer = i;
      break;
    }
  }
  if (footer < 0) return null;
  let end = footer;
  while (end > 0 && rows[end - 1]!.trim() === '') end--;
  let start = end;
  while (start > 0 && QUESTION_OPTION.test(rows[start - 1]!)) start--;
  const options = rows.slice(start, end).map((r) => {
    const m = QUESTION_OPTION.exec(r)!;
    return { label: m[2]!.trim(), selected: m[1] === '❯ ' };
  });
  if (!options.some((o) => o.selected)) return null;
  const answerable = options.filter((o) => !WRITE_IN.test(o.label));
  if (answerable.length < 2) return null;
  let question: string | undefined;
  for (let i = start - 1; i >= Math.max(0, start - 6); i--) {
    const l = rows[i]!.trim();
    if (l && !/:$/.test(l) && !QUESTION_HEAD.test(l)) {
      question = l;
      break;
    }
  }
  const choices = answerable.map((o, i) => ({ key: String(i + 1), label: o.label.slice(0, 90), selected: o.selected }));
  return { question, choices, arrows: true, fingerprint: hash(`${question ?? ''}\n${choices.map((c) => `${c.key}.${c.label}`).join('\n')}`) };
}

/** A menu at the bottom of Copilot's screen: a numbered one (a permission, the folder's trust), else a question's. */
export function parseChoices(screen: string): ChoicePrompt | null {
  return parseNumbered(screen) ?? parseQuestion(screen);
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
  const moves = target - (at < 0 ? prompt.choices.length : at);
  return [...Array<string>(Math.abs(moves)).fill(moves > 0 ? 'Down' : 'Up'), 'Enter'];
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
  readBox,
  // Ctrl+U and Backspace, Ctrl+K and Delete empty it as they empty Claude Code's.
  emptyBoxKeys: claude.emptyBoxKeys,
  boxHoldsAttachment,
  clearKeys: claude.clearKeys,
  parseChoices,
  answerKeys,
  attach: true,
  imageRefs: () => [],
  messages: true,
  worktrees: false,
};
