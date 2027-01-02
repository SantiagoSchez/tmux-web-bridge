import { fromAutomation, openedLater, plainName } from './agent-messages.js';
import { marksAsking, taskWindow } from './board.js';
import type { AgentMail, AgentMessage, AgentRef, AgentWindowOpening, BoardTask, HostInfo, MessageSender } from './types.js';

/** A card in use: not in «Hechas», with its window not lost. */
const inUse = (t: BoardTask): boolean => t.column !== 'done' && !t.windowLost;

/**
 * The card of one end of a message: the one with its machine, tmux server and window. When there is
 * none, or it is no longer in use, the only card in use on that machine with its space and window
 * names, which outlive a tmux that starts again and a window twb opens again: a card left behind
 * gives its messages only to one of another tmux server, never to a new window of the same one,
 * and no card of another agent of those names takes them (mayBeEnd).
 * With no such card, or with several, the one of the window, or undefined. An automation, which
 * only sends, has no window and so no card.
 */
export function endTask(tasks: readonly BoardTask[], ref: MessageSender): BoardTask | undefined {
  if (fromAutomation(ref)) return undefined;
  const there = ref.window === null || ref.serverPid === null ? [] : tasks.filter((t) => t.host === ref.host && t.window?.window === ref.window && t.window.serverPid === ref.serverPid);
  const found = there.find(inUse) ?? there[0];
  if (found && inUse(found)) return found;
  const names = namesKey(ref.host, ref);
  const named = tasks.filter((t) => inUse(t) && t.host === ref.host && t.window && namesKey(t.host, t.window) === names && (!found || t.window.serverPid !== ref.serverPid) && mayBeEnd(ref, t.window));
  return named.length === 1 ? named[0] : found;
}

/**
 * Whether the window of a card with the names of an end may be that end. On the tmux server of the
 * end, only one opened after it closed: any other was open beside it. On another, any, unless
 * another agent had the name. That server is the one of its ids, or of `closed` once they are
 * emptied. An end with neither a window nor `closed` (for a new window, or stored before) says
 * nothing of this.
 */
function mayBeEnd({ window, serverPid, closed, namesake }: AgentRef, at: NonNullable<BoardTask['window']>): boolean {
  if (window === null && !closed) return true;
  if (at.serverPid !== (serverPid ?? closed?.serverPid)) return !namesake;
  return closed !== undefined && openedLater(at.window, closed.window);
}

const namesKey = (host: string, { space, windowName }: { space: string; windowName: string }): string => `${host}\n${plainName(space)}\n${plainName(windowName)}`;

/** What an end is known by: its card's id or, with none, its machine and its space and window names; an automation, by its id. */
export function endKey(tasks: readonly BoardTask[], ref: MessageSender): string {
  if (fromAutomation(ref)) return `automation:${ref.automation}`;
  return endTask(tasks, ref)?.id ?? namesKey(ref.host, ref);
}

/** By card id, when the oldest message of its agent that waits for the owner was sent: withWriting's `since`. */
export function writingSince(tasks: readonly BoardTask[], messages: readonly Pick<AgentMessage, 'at' | 'from' | 'status'>[]): Map<string, number> {
  const since = new Map<string, number>();
  for (const m of messages) {
    if (m.status !== 'pending') continue;
    const id = endTask(tasks, m.from)?.id;
    if (id !== undefined) since.set(id, Math.min(since.get(id) ?? m.at, m.at));
  }
  return since;
}

// ---------------------------------------------------------------- what the board shows

/** A fence that opens or closes a block of code, alone in its line. */
const FENCE = /^\s{0,3}(?:(`{3,})[^`]*|(~{3,}).*)$/;

/**
 * A message without its Markdown marks, line by line and with no empty line: what a card shows in
 * two or three lines. What is in code stays as written.
 */
export function plainMessage(text: string): string {
  const lines: string[] = [];
  let fence: string | null = null;
  for (const line of text.replaceAll('\0', '').split(/\r?\n/)) {
    const found = FENCE.exec(line);
    const mark = found?.[1] ?? found?.[2];
    if (mark && (fence === null || (mark[0] === fence[0] && mark.length >= fence.length))) fence = fence === null ? mark : null;
    else lines.push(fence === null ? plainLine(line) : line.trimEnd());
  }
  return lines.filter((line) => line.trim() !== '').join('\n');
}

// Each run of marks is matched from its start only, so a long one is read once.
const INLINE_CODE = /(?<!`)(`+)(?!`)(.+?)(?<!`)\1(?!`)/g;
const ESCAPED = /\\([!-/:-@[-`{-~])/g;
const EMPHASIS = [
  /(?<!\*)(\*{1,3})(?![\s*])(.+?)(?<![\s*])\1(?!\*)/g,
  /(?<![\p{L}\p{N}_])(_{1,3})(?![\s_])(.+?)(?<![\s_])\1(?![\p{L}\p{N}_])/gu,
  /(?<!~)(~~)(?![\s~])(.+?)(?<![\s~])\1(?!~)/g,
];

/** One line outside a block of code, without its marks. */
function plainLine(line: string): string {
  let plain = line.trim();
  if (/^([-*_])(?:\s*\1){2,}$/.test(plain) || (/^[\s|:-]+$/.test(plain) && plain.includes('|'))) return '';
  if (plain.startsWith('|') && plain.endsWith('|')) plain = plain.split('|').map((cell) => cell.trim()).filter(Boolean).join(' · ');
  plain = plain.replace(/^(?:>\s?)+/, '').trimStart();
  const heading = /^#{1,6}\s+/.exec(plain);
  if (heading) plain = plain.slice(heading[0].length).replace(/(?<=\s)#+$/, '').trimEnd();
  plain = plain.replace(/^[-*+]\s+/, '').replace(/^\[[ xX]\]\s+/, '');

  // What no mark may be looked for in is set aside, and put back at the end.
  const kept: string[] = [];
  const keep = (s: string) => `\0${kept.push(s) - 1}\0`;
  plain = plain
    .replace(INLINE_CODE, (_, _ticks, code: string) => keep(code.trim()))
    .replace(ESCAPED, (_, mark: string) => keep(mark))
    .replace(/!?\[([^[\]]*)\]\((?:[^()]|\([^()]*\))*\)/g, '$1')
    .replace(/!?\[([^[\]]+)\]\[[^[\]]*\]/g, '$1')
    .replace(/<((?:https?:\/\/|mailto:)[^\s<>]+)>/g, (_, url: string) => keep(url))
    .replace(/https?:\/\/[^\s<>()*]+/g, keep);
  // Twice, for one emphasis inside another.
  for (let i = 0; i < 2; i++) for (const marked of EMPHASIS) plain = plain.replace(marked, '$2');
  const restore = (s: string): string => s.replace(/\0(\d+)\0/g, (_, i: string) => restore(kept[Number(i)]!));
  return restore(plain);
}

/**
 * What accepting a message opens, while that counts: a message keeps its `opens` once the window
 * was there after all, which shows as a pane with no `openedAt`.
 */
export const stillOpens = ({ opens, openedAt, to }: Pick<AgentMessage, 'opens' | 'openedAt' | 'to'>): AgentWindowOpening | undefined =>
  openedAt !== undefined || to.pane === null ? opens : undefined;

/** How much of a message the board is sent, in characters. */
export const MAIL_TEXT_MAX = 400;

/**
 * How much of a message is read for its start, in UTF-16 units: the marks are looked for up to the
 * end of their line, which costs the square of the length of a long one.
 */
const START_READ_MAX = 4 * MAIL_TEXT_MAX;

/** The start of a message without its marks, for a place with no room for all of it; `cut`: there is more. */
export function messageStart(text: string): { text: string; cut: boolean } {
  let end = Math.min(text.length, START_READ_MAX);
  // Never between the two halves of a character.
  if (end < text.length && text.codePointAt(end - 1)! > 0xffff) end--;
  return { text: plainMessage(text.slice(0, end)), cut: end < text.length };
}

function toMail(m: AgentMessage, status: AgentMail['status']): AgentMail {
  const start = messageStart(m.text);
  const characters = [...start.text];
  return {
    id: m.id,
    at: m.at,
    ...(m.decidedAt !== undefined && { decidedAt: m.decidedAt }),
    ...(m.endedAt !== undefined && { endedAt: m.endedAt }),
    from: m.from,
    to: m.to,
    ...(m.replyTo !== undefined && { replyTo: m.replyTo }),
    ...(stillOpens(m) && { opens: m.opens }),
    ...(m.waiting !== undefined && { waiting: m.waiting }),
    status,
    text: characters.slice(0, MAIL_TEXT_MAX).join(''),
    ...((characters.length > MAIL_TEXT_MAX || start.cut) && { cut: true }),
  };
}

/**
 * The messages the board shows besides those that wait for the owner: every one accepted and not
 * delivered yet, and the last one delivered to each receiver's window, the oldest first.
 */
export function boardMail(messages: readonly AgentMessage[]): AgentMail[] {
  const mail: AgentMail[] = [];
  const last = new Map<string, AgentMessage>();
  const ended = (m: AgentMessage) => m.endedAt ?? m.at;
  for (const m of messages) {
    if (m.status === 'accepted' || m.status === 'delivering') mail.push(toMail(m, m.status));
    if (m.status !== 'delivered') continue;
    const receiver = m.to.window === null ? namesKey(m.to.host, m.to) : `${m.to.host}\n${m.to.serverPid}\n${m.to.window}`;
    const before = last.get(receiver);
    if (!before || ended(m) - ended(before) > 0 || (ended(m) === ended(before) && m.id > before.id)) last.set(receiver, m);
  }
  for (const m of last.values()) mail.push(toMail(m, 'delivered'));
  return mail.sort((a, b) => a.id - b.id);
}

/**
 * Why a message of the board has not been delivered, in Spanish, from what the panel has: `task`
 * the card of its receiver and `machine` its machine. Null once it is delivered.
 */
export function mailHold(
  mail: Pick<AgentMail, 'status' | 'to' | 'opens' | 'waiting'>,
  task: Pick<BoardTask, 'origin' | 'window' | 'windowLost' | 'unasked'> | undefined,
  machine: Pick<HostInfo, 'status' | 'sessions' | 'serverPid'> | undefined,
): string | null {
  if (mail.status === 'delivered') return null;
  if (machine?.status !== 'ok') return `Le llegará cuando ${mail.to.hostName} se conecte`;
  // The receiver's pane, on the tmux server that gave its id; after another, the one of its card.
  const pane =
    mail.to.pane !== null && machine.serverPid === mail.to.serverPid
      ? machine.sessions.flatMap((s) => s.windows.flatMap((w) => w.panes)).find((p) => p.id === mail.to.pane)
      : task && taskWindow(task, machine)?.pane;
  if (pane && marksAsking(pane.state) && !task?.unasked?.includes(pane.id)) return 'Le llegará cuando le contestes';
  if (pane?.inMode) return 'Le llegará cuando salgas del modo copia de su terminal';
  if (mail.opens || mail.waiting !== undefined) return `Le llegará cuando arranque su agente${mail.waiting === undefined ? '' : `: ${mail.waiting}`}`;
  return 'Le llegará enseguida';
}

// ---------------------------------------------------------------- conversations

/** What a card's agent and another one wrote to each other. */
export interface Conversation {
  /** The other end: endKey. */
  key: string;
  /** The other end as its latest message names it: an agent, or an automation that wrote to the card's. */
  end: MessageSender;
  /** Its card, when one has it. */
  task?: BoardTask;
  /** The oldest first; `mine`: sent by the agent the conversation is read from. */
  messages: { message: AgentMessage; mine: boolean }[];
}

/**
 * The messages with `task` at one end, by the other end, the conversation with the latest message
 * first. `task` counts though it has left `tasks`. Between two agents of its window, those sent
 * from `pane`, the one the card speaks for, are its own.
 */
export function conversations(messages: readonly AgentMessage[], task: BoardTask, tasks: readonly BoardTask[], pane: string | undefined = task.window?.pane): Conversation[] {
  const all = tasks.some((t) => t.id === task.id) ? tasks : [...tasks, task];
  const found = new Map<string, Conversation>();
  const latest: string[] = [];
  for (const message of [...messages].sort((a, b) => a.at - b.at || a.id - b.id)) {
    const from = endTask(all, message.from)?.id === task.id;
    const to = endTask(all, message.to)?.id === task.id;
    if (!from && !to) continue;
    const mine = from && (!to || (!fromAutomation(message.from) && message.from.pane === pane));
    const end = mine ? message.to : message.from;
    const key = endKey(all, end);
    const card = endTask(all, end);
    const before = found.get(key);
    found.set(key, { key, end, ...(card && { task: card }), messages: [...(before?.messages ?? []), { message, mine }] });
    if (before) latest.splice(latest.indexOf(key), 1);
    latest.unshift(key);
  }
  return latest.map((key) => found.get(key)!);
}
