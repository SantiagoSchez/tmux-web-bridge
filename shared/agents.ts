// The coding agents the panel knows, each described once by a provider: how its process shows in
// tmux, what is typed to launch and resume it, how its screen is read and which of the panel's
// extras it takes. Whatever depends on the agent of a pane asks its provider, found here, instead
// of naming the agent. Claude Code, Antigravity and Copilot CLI so far. Plain functions: imported by web and server.

import { agy } from './agent-agy.js';
import { claude } from './agent-claude.js';
import { copilot } from './agent-copilot.js';
import type { ChoicePrompt } from './choices.js';
import type { PaneInfo, PaneState } from './types.js';

/** The agents the panel knows, by the id the hub and the kit name them with. */
export type AgentId = 'claude' | 'agy' | 'copilot';

/** Where an agent's input box is on a pane's screen, relative to the pane. */
export interface InputBox {
  /** First row of the text area. */
  top: number;
  /** Rows of the text area. */
  height: number;
}

/**
 * What an agent's input box holds: nothing, something typed (an attachment written in it too), its
 * shell mode (`!`), with or without a command, or nothing typed and a file pending above it.
 */
export type BoxContent = 'empty' | 'text' | 'shell' | 'attachment';

/** What is typed to launch an agent. */
export interface LaunchOptions {
  /** The command the machine runs for its folders, when it starts this agent; else the agent's default command. */
  command: string;
  /** Skip the agent's permission prompts instead of its automatic mode. */
  skipPermissions: boolean;
  /** A git worktree the agent makes for itself, by name: ignored by an agent that does not (`worktrees`). */
  worktree?: string;
  prompt?: string;
  /** A folder to start in (a worktree the hub prepared): typed as `cd <folder> &&` first. */
  cd?: string;
  /**
   * A folder the agent should trust for this session without asking (a temporary folder the hub made).
   * An agent that keeps trust per exact folder takes it on its launch line; one the hub trusts in the
   * agent's own files ignores it.
   */
  trust?: string;
}

/** What finds the images a reference stands for: Claude Code's `[Image #N]` is image `n`, Antigravity's `📎 2 image(s) (4 KB)` is `count` images of that total `size`, as it writes it. */
export type ImageQuery = { n: number } | { count: number; size: string };

/** A range of a terminal line that stands for images the agent holds, and the query that finds them. */
export interface ImageRef {
  /** Indices in the line: [start, end). */
  start: number;
  end: number;
  query: ImageQuery;
}

/** One agent, as the hub, the panel and the kit's tables see it. */
export interface AgentProvider {
  id: AgentId;
  /** Its name for people («Claude Code»). */
  name: string;
  /** Its name in running text and labels, as a person says it («Claude»): the close and reload dialogs and the idle state's label. */
  shortName: string;
  /** Whether a pane runs it, from the command tmux reports there (its process name or the title it sets) and the pane's title, which an agent written in node may need to be told from any other node. */
  runs(command: string, title?: string): boolean;
  /** The command the panel shows for a pane that runs it, whatever title its process set. */
  processName: string;
  /** Whether a typed command starts it. */
  starts(command: string): boolean;
  /** What is typed to start it when nothing else is said. */
  defaultCommand: string;
  /** The line typed into a shell to launch it. */
  launch(o: LaunchOptions): string;
  /** The line that resumes it in a folder: its session when known, else the folder's last. */
  resume(o: { path: string; session?: string }): string;
  /** Its input box on the rows of a pane's screen, or null when it is not drawn there. */
  findInputBox(rows: string[]): InputBox | null;
  /** What its input box holds, on a screen read with `capture-pane -p -e -J`, or null when no box is drawn there. */
  readBox(screen: string): BoxContent | null;
  /**
   * How a text reaches an empty box that would not take its start as written (Claude Code's «!» turns
   * it into a shell), null for any other: what is pasted first, the keys that then leave of it only the
   * start of the text, and what is pasted behind.
   */
  splitPaste?(text: string): { first: string; keys: string[]; rest: string } | null;
  /**
   * Why a text would be run as a command by it however it was pasted, as the owner is told, or null:
   * the hub then types nothing. Absent: any text reaches it as a text.
   */
  commandRefusal?(text: string): string | null;
  /**
   * The `send-keys` arguments that empty its input box whatever it holds, before and after the cursor,
   * and take it out of its shell mode, without interrupting it. A long draft needs them more than once.
   */
  emptyBoxKeys: readonly string[];
  /** Whether its input box, on a screen of its pane, holds an attachment that emptying the box would delete. */
  boxHoldsAttachment(screen: string): boolean;
  /** The `send-keys` arguments that empty its input box of what a dictation typed, without interrupting it. */
  clearKeys(typed: string, width: number): string[];
  /**
   * The choice menu it shows at the bottom of a screen, for the answer buttons of a push and the cards
   * of the board. Menus that are compared are read with their styles (`capture-pane -p -e -J`), which may
   * be all that tells an option's label from what is under it.
   */
  parseChoices(screen: string): ChoicePrompt | null;
  /**
   * A screen of its pane, without styles, less what moves on it by itself while the agent waits for the
   * owner: what tells whether it still shows the same. Absent: nothing moves.
   */
  steady?(screen: string): string;
  /** The time it counts down inside a question, which is no part of what is asked. Absent: it counts none. */
  countdown?: Countdown;
  /**
   * The `send-keys` arguments that pick the option `key` of a menu `parseChoices` read: without it, the
   * key itself, the option's number. An agent whose menu takes no number moves its cursor there and accepts.
   */
  answerKeys?(prompt: ChoicePrompt, key: string): string[];
  /**
   * What takes the cursor off a menu's field (a question's, or an option that takes a note) before
   * another answer, where what is pressed would go into the field: null when the cursor is on none.
   * `left` tells from a screen read afterwards whether it is where the answer goes on from.
   */
  leaveField?(prompt: ChoicePrompt): LeaveField | null;
  /** Absent: the panel offers no answer in one's own words for it. */
  freeAnswer?: FreeAnswer;
  multipleAnswer?: MultipleAnswer;
  /** Absent: several questions asked at once are offered one at a time, as each shows. */
  pages?: AgentPages;
  /** It takes files dropped or uploaded into its pane (the 📎). */
  attach: boolean;
  /** The ranges of a terminal line that stand for images it holds (the panel opens them), each with the query that finds them: none for a line that shows none. */
  imageRefs(line: string): ImageRef[];
  /** It takes the messages of other agents through the hub. */
  messages: boolean;
  /** It makes a worktree itself (`--worktree`): when false, the hub prepares the worktree and the agent starts in it. */
  worktrees: boolean;
}

/** The sentence of a question where its agent says how long is left to answer it. */
export interface Countdown {
  /** A screen without styles, or a menu's identity, less that time and how its sentence wraps, which its length changes. */
  without(text: string): string;
  /** A menu's identity with the sentence as a screen without styles, read later, says it: as it was when that screen says none. */
  update(identity: string, screen: string): string;
}

/** How the cursor is taken off a menu's field: the keys, and whether a screen shows them done. */
export interface LeaveField {
  keys: string[];
  left(now: ChoicePrompt): boolean;
}

/** Keys to send to a pane once its screen shows what `when` asks, at once without it. */
export interface KeyStep {
  keys: string[];
  when?(screen: string): boolean;
}

/** What the field of a question holds, as its screen shows it: of a long text its end, or the number of lines of a paste the agent folds. */
export interface FieldContent {
  text: string;
  pastedLines?: number;
}

/** How an answer in the owner's words is written into a question of an agent. */
export interface FreeAnswer {
  /** The `send-keys` arguments that take the cursor from where the screen of `prompt` has it to the field, and open it. */
  reach(prompt: ChoicePrompt): string[];
  /** The field on a screen read with `capture-pane -p -e -J`, or null when no field is open on it. */
  read(screen: string): FieldContent | null;
  /** The keys that send what the field holds, from the prompt read before it was opened. */
  submit(prompt: ChoicePrompt): KeyStep[];
  /** The `send-keys` arguments that empty the open field: only where a page's «(sin contestar)» takes another answer. */
  empty?: string[];
  /**
   * The `send-keys` arguments that take the cursor from the open field to the first option, what is written
   * kept, without reading where it is there: only for a field open on the screen just read. Needed with
   * `AgentPages.loneAnswerUnnamed`: a low pane may show nothing of a page with its field open.
   */
  leave?(prompt: ChoicePrompt): string[];
  /** While its field is open no option can be picked without losing what is written in it. */
  holdsTheMenu?: boolean;
}

/** How a question with several answers is answered in an agent. */
export interface MultipleAnswer {
  /** The `send-keys` arguments that tick or untick option `key`. */
  toggle(prompt: ChoicePrompt, key: string): string[];
  /** The keys that send the question as it is ticked, with nothing written in its field. */
  submit(prompt: ChoicePrompt): KeyStep[];
  /** The keys that keep what is left written in the field out of the answer, where it would go with it. */
  dropDraft?(prompt: ChoicePrompt): string[];
  /** The keys that, from the open field, take off a text already given: they empty it, close it and untick its row. */
  untickGiven?: KeyStep[];
}

/** A page of the questions an agent asks at once, as its screen shows it. */
export interface PageScreen {
  /** Its name, where the screen says which page it shows. */
  name?: string;
  /** The rows over its options, or over its text box: the question ends them. */
  above: string[];
  /** Its menu, with the row to answer in as `freeRow`, or null for a page with no options. */
  prompt: ChoicePrompt | null;
  /** The rows of its menu that are of the question, the one to answer in included, and whether each shows the mark of an answer. */
  rows: { label: string; marked: boolean }[];
  /** Its row to answer in is there and reads as the agent's: a text for this page can be written in it. */
  writeIn?: boolean;
  /** The text given in that row, where the row shows it: with the cursor off it. */
  given?: string;
  /** Its box fills the pane: it may be read only with the cursor on its first option. */
  fillsPane?: boolean;
  /** The text box of a page with no options. */
  field?: FieldContent;
}

/** How the questions an agent asks at once are gone through. */
export interface AgentPages {
  /** The `send-keys` arguments that show the page before, and the one after. */
  back: string;
  forward: string;
  /** Its screen names the page it shows, which has to be that of the question. */
  named?: boolean;
  /**
   * The page on a screen read with `capture-pane -p -e -J`, taken for one of a question with these
   * `options`, or null. Only what they say tells the agent's mark beside one from a mark in its name.
   */
  read(screen: string, options: readonly string[]): PageScreen | null;
  /**
   * The key that closes an open field with no answer, discarding what was written and not given with
   * Enter: page keys do not work inside it. Absent: they do, or `leaveField` takes the cursor off it.
   */
  closeField?: string;
  /** Which questions are answered, on the step that confirms them all, or null when the screen is not that step. */
  confirm?(screen: string, questions: { header?: string; text: string }[]): boolean[] | null;
  /** The mark of an answer does not show under the cursor. */
  hidesCursorMark?: boolean;
  /** Its model gets the only answer to a form without the question it answers. */
  loneAnswerUnnamed?: boolean;
  /** A page with no options: the keys that empty its box, and those that give what it holds. */
  text?: { empty: string[]; submit: string[] };
  /**
   * With no step that confirms them: the keys that send the others from a last page with no answer,
   * in none and with its field closed, or null where no key gives nothing there. Not asked of a page
   * that gets «(sin contestar)» for a lone answer (`loneAnswerUnnamed`).
   */
  skip?(page: PageScreen, multiple: boolean): string[] | null;
}

/** Every agent the panel knows, Claude Code first. */
export const AGENTS: readonly AgentProvider[] = [claude, agy, copilot];

/** The agent launched when a machine's command starts none. */
export const defaultAgent: AgentProvider = claude;

/** The agent of an id, or null for an id the panel does not know (a newer kit's, a typo). */
export function agentById(id: string): AgentProvider | null {
  return AGENTS.find((a) => a.id === id) ?? null;
}

/**
 * Why a value sent as the agent of a launch is not one, or null when it is an agent the panel knows
 * (or is missing: the launch then starts the machine's). `launchAgent` falls back to the machine's
 * agent for an id it does not know, so whoever takes a launch from outside asks this first.
 */
export function agentProblem(agent: unknown): string | null {
  if (agent === undefined || (typeof agent === 'string' && agentById(agent))) return null;
  return `Agente desconocido: ${typeof agent === 'string' ? agent : JSON.stringify(agent) ?? String(agent)}`;
}

/**
 * Whether an automation of the limits can be of `agent`: the weekly limit the schedule waits for is
 * that of a Claude account, the only one twb knows per machine.
 */
export function allowsLimitsSchedule(agent: AgentId): boolean {
  return agent === 'claude';
}

/** The agent running in a pane, from the command tmux reports there, or null. */
export function agentByProcess(command: string, title = ''): AgentProvider | null {
  return AGENTS.find((a) => a.runs(command, title)) ?? null;
}

/** The agent a machine's command (its «Comando al abrir») starts, or null for any other command or none. */
export function machineAgent(command: string): AgentProvider | null {
  return AGENTS.find((a) => a.starts(command)) ?? null;
}

/**
 * The agent a launch starts and the command typed for it: the agent asked for, else the machine's
 * (`machineAgent`), else Claude Code. The machine's command, with its options, when that agent is the
 * one it starts; else the agent's own default command.
 */
export function launchAgent(command: string, agent?: AgentId): { provider: AgentProvider; command: string } {
  const started = machineAgent(command);
  const provider = (agent && agentById(agent)) || started || defaultAgent;
  return { provider, command: provider === started ? command : provider.defaultCommand };
}

/**
 * The agent whose process runs in a pane, or null: what dictation, the agent messages and the
 * terminal's extras follow. A shell the kit still marks (an agent that exited, or one started from
 * a shell without job control, which tmux reports as that shell) has none.
 */
export function agentOf(pane: Pick<PaneInfo, 'agent'>): AgentProvider | null {
  return pane.agent ? agentById(pane.agent) : null;
}

/** The pane states (from the kit) of an agent with its input box free: working, waiting, or finished. */
const BOX_STATES: ReadonlySet<PaneState> = new Set(['busy', 'idle', 'done']);

/**
 * Whether the hub may type over the input box of a pane (a dictation's cleaned text, a message of
 * another agent): only on a pane, polled right before, that runs an agent working, waiting or
 * finished and is not in tmux's copy mode. The keys that empty the box would answer a permission or
 * a question, join a shell's or an editor's lines, or move copy mode's cursor.
 */
export function inputBoxFree(pane: Pick<PaneInfo, 'state' | 'agent' | 'inMode'> | null): boolean {
  if (!pane?.state || pane.inMode) return false;
  return agentOf(pane) !== null && BOX_STATES.has(pane.state);
}

/**
 * The agent of a pane as closing or reloading it sees it: the running one, else the one the kit
 * marks the pane with while it shows an agent's state (any but ssh), since tmux reports the launching
 * shell for an agent started from a shell without job control.
 */
export function markedAgentOf(pane: Pick<PaneInfo, 'agent' | 'agentMark' | 'state'>): AgentProvider | null {
  const running = agentOf(pane);
  if (running) return running;
  return pane.agentMark && pane.state !== null && pane.state !== 'ssh' ? agentById(pane.agentMark) : null;
}
