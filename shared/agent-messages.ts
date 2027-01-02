// The rules of the agents' messages, run by the hub and read by the panel: the address an agent
// writes, the bounds of a message, the states it goes through, when it expires, which rule lets
// two spaces talk, and the texts the receiver and the sender get. Plain functions: imported by
// server and web.

import { agentById, agentOf, defaultAgent } from './agents.js';
import { spaceName } from './launch.js';
import type {
  AgentDecision,
  AgentEnd,
  AgentFailure,
  AgentLaunch,
  AgentLaunchStatus,
  AgentMessage,
  AgentMessageStatus,
  AgentOpenedIn,
  AgentRef,
  AgentRule,
  AgentSpace,
  AgentTarget,
  AgentTeam,
  AutomationSender,
  BoardTask,
  MessageSender,
  PaneInfo,
  SessionInfo,
  WindowInfo,
  WorktreeAt,
} from './types.js';

/** Whether a message is from an automation of the owner: there is no agent to answer or to tell. */
export const fromAutomation = (sender: MessageSender): sender is AutomationSender => 'automation' in sender;

/** The short name of a sender, as a list or a chip shows it: its window, or the automation's name. */
export const senderName = (sender: MessageSender): string => (fromAutomation(sender) ? sender.name : sender.windowName);

/** How an ended message tells its sender: a notice to type, and nothing to an automation. */
export const noticeTo = (sender: MessageSender): Pick<AgentMessage, 'notice'> => (fromAutomation(sender) ? {} : { notice: 'pending' });

/** The longest text a message may carry, in characters. */
export const AGENT_TEXT_MAX = 8000;
/** The longest session or window name a receiver may be named by, and the longest a header shows. */
export const AGENT_NAME_MAX = 100;
/** How many messages may be undecided or undelivered at once. */
export const AGENT_WAITING_MAX = 50;
/** How long a message waits for the owner, or once accepted to be delivered. */
export const AGENT_WAIT_MS = 24 * 3_600_000;
/** How long an ended message stays in the list and the history. */
export const AGENT_KEEP_MS = 7 * 24 * 3_600_000;
/** How many ended messages stay at most: the ones that ended last. */
export const AGENT_KEEP_MAX = 500;

// C0 controls, DEL and C1 controls. tmux before 3.7 pastes a buffer as it is, so an ESC[201~ in it
// would end the bracketed paste and type the rest into Claude Code as keys.
const CONTROL = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/;
const CONTROL_ALL = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g;
// With the Unicode line and paragraph separators, which break a line for whoever reads it.
const CONTROL_OR_BREAK = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/;
const CONTROL_OR_BREAK_ALL = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g;
// The mark that starts every line twb writes into a pane; a sender's line may not start with it,
// not even behind spaces, format characters (zero-width, joiners, direction marks) or combining
// marks. Read on the NFKC form, where full-width brackets are plain ones. The prefix never crosses
// a line break, or the check would cost the square of the text's length.
const TWB_LINE = /^(?:(?![\n\r\u2028\u2029])[\s\p{Cf}\p{M}])*\[twb\]/imu;

const ADDRESS = /^([A-Za-z0-9._-]+):(%\d+)$/;

/** The machine and pane of an address as `twb-agent.sh send` takes it (`dev-box:%3`), or null. */
export function parseAgentAddress(s: string): { host: string; pane: string } | null {
  const m = ADDRESS.exec(s);
  return m ? { host: m[1], pane: m[2] } : null;
}

/** The address of a pane of a machine, as `twb-agent.sh list` prints it. */
export function agentAddress(host: string, pane: string): string {
  return `${host}:${pane}`;
}

/** Why a receiver named by session and window cannot be used, in Spanish, or null. */
export function checkAgentTarget(t: Partial<AgentTarget>): string | null {
  if (!t.machine) return 'Falta la máquina del destino';
  for (const [what, name] of [['del espacio', t.session], ['del agente', t.window]] as const) {
    if (!name) return `El nombre ${what} está vacío`;
    // By code points: an emoji counts as one character, as the refusal says.
    if ([...name].length > AGENT_NAME_MAX) return `El nombre ${what} pasa de ${AGENT_NAME_MAX} caracteres`;
    if (CONTROL_OR_BREAK.test(name)) return `El nombre ${what} tiene caracteres de control`;
  }
  return null;
}

/** What findAgentWindow() reads of a session: its name, and its windows with their panes. */
interface SearchedSession extends Pick<SessionInfo, 'name'> {
  windows: readonly (Pick<WindowInfo, 'id' | 'name'> & { panes: readonly (Pick<PaneInfo, 'id' | 'agent' | 'worktreeAt'> & Partial<Pick<PaneInfo, 'path'>>)[] })[];
}

/**
 * A session's or a window's name in the form the messages compare it, and give it to tmux, which
 * escapes it when it stores it: `a\b` becomes `a\\b`, and up to tmux 3.4 a `$` before a letter,
 * `_` or `{` gets a backslash. A run of backslashes reads as one, and as none before such a `$`,
 * so the plain form of a plain name is itself.
 */
export function plainName(name: string): string {
  return name.replace(/\\+(\$(?=[A-Za-z_{]))?/g, (_, dollar?: string) => dollar ?? '\\');
}

/** The open session of that name, or of the name a folder of that name opens as (`my.app` → `my-app`). */
export function findSession<S extends { name: string }>(sessions: readonly S[], space: string): S | undefined {
  const named = (name: string) => sessions.find((s) => plainName(s.name) === plainName(name));
  return named(space) ?? named(spaceName(space));
}

/** What findAgentWindow() looks for: a session's window by its names, and by its ids while they still hold. */
interface WindowSearch {
  space: string;
  windowName: string;
  window?: string | null;
  pane?: string | null;
  except?: string | null;
  /** By name, only a window opened after this one: any other was open beside the one that closed. */
  after?: string;
  /** By name, a single agent is not taken either: tmux restarted and another agent had the name. */
  unsure?: boolean;
  /** By name, what the end that closed says of the windows of another agent (anotherAgents). */
  worktree?: WorktreeAt;
  namesake?: boolean;
  /** The worktree of the panes twb opened (openedWorktree), which counts over what is read of their folder. */
  opened?: ReadonlyMap<string, WorktreeAt | null>;
}

/** The place of a window id in the order tmux gave them: `@10` is later than `@9`. */
const windowNumber = (id: string) => Number(id.slice(1));

/** Whether tmux opened the window `id` after the window `other`, both on one run of its server. */
export const openedLater = (id: string, other: string) => windowNumber(id) > windowNumber(other);

/** The window the ids of a search still name: the one its pane is in, else the one of its id. */
export function ownWindow<S extends SearchedSession>(sessions: readonly S[], { window, pane }: Pick<WindowSearch, 'window' | 'pane'>): S['windows'][number] | undefined {
  const windows: S['windows'][number][] = sessions.flatMap((s) => s.windows);
  return windows.find((w) => w.panes.some((p) => p.id === pane)) ?? windows.find((w) => w.id === window);
}

/** What one reading of a machine's tmux server says of its windows, taken once for every end on it. */
export interface WindowReading {
  serverPid: number | null;
  /** The window of each pane, and every window. */
  panes: ReadonlyMap<string, string>;
  windows: ReadonlySet<string>;
  /** The number of the highest window id open. */
  highest: number;
  /** Each session with the windows that run an agent, by their plain names. */
  sessions: readonly { name: string; agents: ReadonlyMap<string, readonly string[]> }[];
  /** Each pane that runs an agent and whose folder is in a repository: that folder, and its linked worktree. */
  folders: ReadonlyMap<string, { path: string; worktreeAt: WorktreeAt | null }>;
}

export function readWindows(sessions: readonly SearchedSession[], serverPid: number | null): WindowReading {
  const panes = new Map<string, string>();
  const windows = new Set<string>();
  const folders = new Map<string, { path: string; worktreeAt: WorktreeAt | null }>();
  let highest = 0;
  const read = sessions.map((s) => {
    const agents = new Map<string, string[]>();
    for (const w of s.windows) {
      windows.add(w.id);
      highest = Math.max(highest, windowNumber(w.id));
      for (const p of w.panes) {
        panes.set(p.id, w.id);
        if (p.path && p.worktreeAt !== undefined && agentOf(p)) folders.set(p.id, { path: p.path, worktreeAt: p.worktreeAt });
      }
      if (!w.panes.some((p) => agentOf(p)?.messages)) continue;
      const name = plainName(w.name);
      agents.set(name, [...(agents.get(name) ?? []), w.id]);
    }
    return { name: s.name, agents };
  });
  return { serverPid, panes, windows, highest, sessions: read, folders };
}

/** The linked worktree that work in a folder is in: `kept` itself when it is still that one. */
function worktreeIn(kept: WorktreeAt | undefined, { path, worktreeAt: found }: Partial<Pick<PaneInfo, 'path' | 'worktreeAt'>>): WorktreeAt | undefined {
  if (found && found.folder === kept?.folder && found.repo === kept.repo) return kept;
  // Another repository inside the kept worktree, as a submodule, is still work in that worktree.
  if (kept && found?.repo !== kept.repo && path?.startsWith(`${kept.folder}/`)) return kept;
  return found ?? undefined;
}

/** The linked worktree of an end as its pane says it now; the one it had when the pane says nothing of it. */
function seenWorktree({ pane, worktree: kept }: AgentRef, { folders }: WindowReading): WorktreeAt | undefined {
  const read = pane !== null ? folders.get(pane) : undefined;
  return read ? worktreeIn(kept, read) : kept;
}

/**
 * Whether what works in a folder, by its reading, is another agent than one of its name that
 * closed: in two worktrees, always; in one and in the repository's own checkout, only when
 * another agent had its name, since the owner may go on with the only one there. A folder not
 * read says nothing.
 */
export function anotherAgents({ worktree, namesake }: Pick<AgentRef, 'worktree'> & { namesake?: boolean }, at: Partial<Pick<PaneInfo, 'path' | 'worktreeAt'>>): boolean {
  if (at.worktreeAt === undefined) return false;
  const there = worktreeIn(worktree, at);
  return there !== worktree && ((there !== undefined && worktree !== undefined) || namesake === true);
}

/** The worktree of the agent twb opened a message's window for, wherever it could start; null, the repository's own checkout. */
export function openedWorktree({ to, openedIn }: AgentMessage): WorktreeAt | null {
  return openedIn?.left ?? to.worktree ?? null;
}

/**
 * An end of a message as a reading of its machine leaves it, the same object when nothing changes.
 * Only the tmux server that gave its ids says anything of them. While its pane or its window is
 * there it is open, and `namesake` says whether another window has its name. Once both are gone
 * it keeps what was open then (`closed`), and never loses `namesake`. Its own pane, while it
 * runs an agent, says its `worktree`. An end with no window says nothing more.
 */
export function seenEnd(ref: AgentRef, read: WindowReading): AgentRef {
  if (ref.window === null || ref.serverPid !== read.serverPid) return ref;
  const own = (ref.pane !== null ? read.panes.get(ref.pane) : undefined) ?? (read.windows.has(ref.window) ? ref.window : undefined);
  const closed = own !== undefined ? undefined : (ref.closed ?? { serverPid: read.serverPid, window: `@${Math.max(read.highest, windowNumber(ref.window))}` });
  const others = findSession(read.sessions, ref.space)?.agents.get(plainName(ref.windowName)) ?? [];
  const beside = others.some((id) => id !== own && !(closed && openedLater(id, closed.window)));
  const namesake = beside || (closed !== undefined && ref.namesake === true);
  const worktree = seenWorktree(ref, read);
  if (closed === ref.closed && namesake === (ref.namesake === true) && worktree === ref.worktree) return ref;
  const { closed: _, namesake: __, worktree: ___, ...rest } = ref;
  return { ...rest, ...(closed && { closed }), ...(namesake && { namesake }), ...(worktree && { worktree }) };
}

/** Whether the tmux server read now is not the one that gave an end its ids, or saw it close. */
export function otherServer({ serverPid, closed }: AgentRef, pid: number | null): boolean {
  return (serverPid !== null && serverPid !== pid) || (closed !== undefined && closed.serverPid !== pid);
}

/**
 * What findAgentWindow() looks for to find an end again, on the tmux server `pid`: after another
 * one only its names are left, and they decide nothing when another agent had them.
 * Its worktree tells it from the others of its name (anotherAgents), but where nothing is decided.
 */
export function endSearch(ref: AgentRef, pid: number | null): WindowSearch {
  const { space, windowName, window, pane, closed, namesake, worktree } = ref;
  if (otherServer(ref, pid)) return { space, windowName, ...(namesake && { unsure: true }), ...(worktree && { worktree }) };
  return { space, windowName, window, pane, ...(closed && { after: closed.window }), ...(namesake && { namesake }), ...(worktree && { worktree }) };
}

/** Where the window of a receiver stands on its machine. */
export type AgentWindow<S> =
  | { kind: 'agent'; pane: string }
  | { kind: 'unsure'; pane: string }
  | { kind: 'several'; panes: string[] }
  | { kind: 'no-agent' }
  | { kind: 'missing'; session?: S };

/**
 * The windows findAgentWindow() reads for a receiver: the one its pane is in, else the one of its
 * id, else those of its name in its session, which comes with them when it had to be looked up.
 * By name, a window is left out when every agent in it is another one (anotherAgents).
 */
export function receiverWindows<S extends SearchedSession>(sessions: readonly S[], query: WindowSearch): { windows: S['windows'][number][]; session?: S } {
  const own = ownWindow(sessions, query);
  if (own) return { windows: [own] };
  const session = findSession(sessions, query.space);
  const anothers = ({ panes }: S['windows'][number]) => {
    if (query.unsure) return false;
    // A pane twb opened counts with its agent still to start.
    const agents = panes.flatMap((p): Parameters<typeof anotherAgents>[1][] => (query.opened?.has(p.id) ? [{ worktreeAt: query.opened.get(p.id) }] : agentOf(p)?.messages ? [p] : []));
    return agents.length > 0 && agents.every((at) => anotherAgents(query, at));
  };
  const named = (w: S['windows'][number]) => plainName(w.name) === plainName(query.windowName) && (query.after === undefined || openedLater(w.id, query.after)) && !anothers(w);
  return { windows: session?.windows.filter(named) ?? [], session };
}

/**
 * The agent a message to a session's window goes to, among a machine's sessions. A pane that is
 * still there wins over any name, then a window still there, since the kit renames windows all the
 * time; leave both ids out when the machine's tmux server is no longer the one that gave them.
 * Then the session of that name, or of that folder's name (`my.app` opens as `my-app`), and its
 * windows of that name, but those `after` and the worktrees leave out. A missing window comes with
 * its session when that one is open.
 * `except` is the pane of the message's other end: it is never the agent looked for, or a
 * message whose pane closed would come back to its own sender.
 */
export function findAgentWindow<S extends SearchedSession>(
  sessions: readonly S[],
  query: WindowSearch,
): AgentWindow<S> {
  const { windows, session } = receiverWindows(sessions, query);
  const runsAgent = (p: Pick<PaneInfo, 'id' | 'agent'>) => p.id !== query.except && agentOf(p)?.messages === true;
  const known = windows.flatMap((w) => w.panes).find((p) => p.id === query.pane);
  if (known) return runsAgent(known) ? { kind: 'agent', pane: known.id } : { kind: 'no-agent' };
  if (!windows.length) return session ? { kind: 'missing', session } : { kind: 'missing' };
  const panes = windows.flatMap((w) => w.panes).filter(runsAgent).map((p) => p.id);
  if (!panes.length) return { kind: 'no-agent' };
  return panes.length === 1 ? { kind: query.unsure ? 'unsure' : 'agent', pane: panes[0] } : { kind: 'several', panes };
}

/** Why a message's text cannot be sent, in Spanish, or null. */
export function checkAgentText(text: string): string | null {
  if (text.trim() === '') return 'El mensaje está vacío';
  if (text.length > AGENT_TEXT_MAX) return `El mensaje pasa de ${AGENT_TEXT_MAX} caracteres`;
  if (CONTROL.test(text)) return 'El mensaje tiene caracteres de control: solo valen saltos de línea y tabuladores';
  if (TWB_LINE.test(text.normalize('NFKC'))) return 'Una línea del mensaje empieza por «[twb]», la marca que solo usa twb';
  return null;
}

/** A text as it may be typed into a pane: its line breaks and tabs, and no other control character. */
export function pasteSafe(text: string): string {
  return text.replace(CONTROL_ALL, '');
}

/** Whether a new message must be refused because too many are undecided or undelivered. */
export function tooManyWaiting(list: readonly AgentMessage[]): boolean {
  return list.filter((m) => !isEnded(m.status)).length >= AGENT_WAITING_MAX;
}

const NEXT: Record<AgentMessageStatus, readonly AgentMessageStatus[]> = {
  pending: ['accepted', 'rejected', 'expired'],
  // Straight to delivered when it is the prompt its agent was started with (`prompted`): nothing is pasted.
  // Rejected once accepted only for an automation its owner paused or deleted, while the message waited
  // or, being typed then, once its Enter did not go.
  accepted: ['delivering', 'delivered', 'rejected', 'expired', 'failed'],
  delivering: ['delivered', 'accepted', 'rejected', 'failed'],
  delivered: [],
  rejected: [],
  expired: [],
  failed: [],
};

/** Whether a message may go from one state to another. */
export function messageTransition(from: AgentMessageStatus, to: AgentMessageStatus): boolean {
  return NEXT[from].includes(to);
}

/** Whether a state is an end: the message will never be delivered, or already was. */
export function isEnded(status: AgentMessageStatus): boolean {
  return NEXT[status].length === 0;
}

/**
 * The message after the owner's decision, or null when it no longer waits for one (decided on
 * another device, expired). «Permitir siempre» accepts it like «Aceptar»: the rule is the caller's.
 */
export function decideMessage(m: AgentMessage, decision: AgentDecision, now: number): AgentMessage | null {
  if (m.status !== 'pending') return null;
  if (decision === 'reject') return { ...m, status: 'rejected', decidedAt: now, endedAt: now, notice: 'pending' };
  return { ...m, status: 'accepted', by: 'owner', decidedAt: now };
}

/**
 * The decision of the third button of a request, next to «Aceptar» and «Rechazar»: «Permitir
 * siempre», between two open windows, or «Permitir a su equipo», for what opens a window.
 */
export function thirdDecision(ask: AgentMessage | AgentLaunch): 'always' | 'team' {
  return 'to' in ask && !ask.opens ? 'always' : 'team';
}

/**
 * The message expired, or null while it may still go on: 24 hours waiting for the owner, or 24
 * hours since its acceptance without being delivered. A message being pasted never expires.
 */
export function expireMessage(m: AgentMessage, now: number): AgentMessage | null {
  if (m.status === 'pending' && now - m.at >= AGENT_WAIT_MS) return { ...m, status: 'expired', endedAt: now, notice: 'pending', reason: 'Nadie lo aceptó en 24 horas' };
  if (m.status === 'accepted' && now - (m.decidedAt ?? m.at) >= AGENT_WAIT_MS) {
    const reason = m.prompted ? 'Se arrancó un agente con el mensaje, pero en 24 horas no se le ha visto tomarlo' : 'No se pudo entregar en 24 horas';
    return { ...m, status: 'expired', endedAt: now, ...noticeTo(m.from), reason };
  }
  return null;
}

/**
 * The messages worth keeping, in their order: every one not ended, and the ended ones of the last 7
 * days, at most the 500 that ended last.
 */
export function pruneMessages(list: readonly AgentMessage[], now: number): AgentMessage[] {
  const endedAt = (m: AgentMessage) => m.endedAt ?? m.at;
  const recent = list.filter((m) => isEnded(m.status) && now - endedAt(m) < AGENT_KEEP_MS);
  const kept = new Set(recent.sort((a, b) => endedAt(b) - endedAt(a)).slice(0, AGENT_KEEP_MAX));
  return list.filter((m) => !isEnded(m.status) || kept.has(m));
}

// A rule keeps a name as typed or as read from tmux, whichever the message that made it had.
const sameSpace = (x: AgentSpace, y: AgentSpace) => x.host === y.host && plainName(x.space) === plainName(y.space);

/** Whether two pairs of spaces are the same pair, in either order. */
export function samePair([a, b]: readonly [AgentSpace, AgentSpace], [c, d]: readonly [AgentSpace, AgentSpace]): boolean {
  return (sameSpace(a, c) && sameSpace(b, d)) || (sameSpace(a, d) && sameSpace(b, c));
}

/** Whether a rule lets the space `from` and the space `to` message each other. */
export function ruleMatches(rule: AgentRule, from: AgentSpace, to: AgentSpace): boolean {
  return samePair([rule.a, rule.b], [from, to]);
}

/** A name as a header line or an answer may show it: on one line, with no control character, not too long. */
const shown = (name: string) => [...name.replace(CONTROL_OR_BREAK_ALL, ' ')].slice(0, AGENT_NAME_MAX).join('');

/** One end of a message as its text and the answers to the kit name it. */
export function agentEnd(r: AgentRef): AgentEnd {
  // With a pane and no agent: stored before Antigravity, so Claude Code's.
  const agent = r.agent ? agentById(r.agent) : r.pane !== null ? defaultAgent : null;
  return {
    host: r.host,
    hostName: shown(r.hostName),
    space: shown(r.space),
    windowName: shown(r.windowName),
    address: r.pane === null ? null : agentAddress(r.host, r.pane),
    ...(agent ? { agent: agent.name } : {}),
  };
}

/** How a header names an agent: its name, which one it is and its address. */
export function agentNamed(r: AgentRef): string {
  const { windowName, address, agent } = agentEnd(r);
  const who = [agent, address].filter(Boolean).join(', ');
  return `«${windowName}»${who ? ` (${who})` : ''}`;
}

/** How a message's text names one of its ends, for the model. */
function describe(r: AgentRef): string {
  const { hostName, space } = agentEnd(r);
  return `machine «${hostName}» · space «${space}» · agent ${agentNamed(r)}`;
}

/** How a header line says who accepted a message or a launch. */
const howAccepted = (by: AgentMessage['by']) =>
  by === 'rule' ? 'allowed by a rule of the owner' : by === 'team' ? "allowed by the owner's team permission" : by === 'automation' ? 'set up by the owner' : 'approved by the owner';

/** How a header line says to answer it, or that this machine cannot when its `twb-agent.sh` is unknown. */
const howToReply = (id: number, command: string | null) =>
  command
    ? `Reply by running \`${command} reply ${id}\` with your text in a quoted here-document (<<'TWB_MSG' … TWB_MSG); run \`${command} help\` for more.`
    : 'This machine cannot reply through twb until its kit is updated.';

/** Where the agent twb opened again starts, as header lines: none when it was not kept. */
function startedIn(at: AgentOpenedIn | undefined): string[] {
  if (!at) return [];
  const clean = (text: string) => text.replace(CONTROL_OR_BREAK_ALL, ' ');
  const folder = `«${clean(at.folder)}»`;
  const where = {
    its: `You start in ${folder}, the worktree where the agent that closed worked.`,
    gone: `The worktree where the agent that closed worked is gone: you start in ${folder}.`,
    'not-added': `The worktree where the agent that closed worked is not of a folder the owner added: you start in ${folder}.`,
    unknown: `You start in ${folder}.`,
  }[at.worktree ?? 'unknown'];
  return [where, ...(at.others?.length ? [`Also open in that worktree: ${at.others.map(clean).join(', ')}. Agree with them before you change files.`] : [])];
}

/** Header lines marked as twb's, a blank line and a text. */
const marked = (header: string[], text: string) => `${header.map((line) => `[twb] ${line}`).join('\n')}\n\n${text}`;

/**
 * The text pasted into the receiver: header lines for the model, each marked `[twb]` (the
 * message and how it was accepted, its sender, its receiver, the window twb opened for it and
 * where the agent opened again starts, and the exact reply command, or that this machine cannot
 * reply when `command`, the receiving machine's `twb-agent.sh`, is null), a blank line and the
 * sender's text unchanged.
 */
export function deliveredText(m: AgentMessage, command: string | null): string {
  const answer = m.replyTo !== undefined ? `, in reply to your message ${m.replyTo}` : '';
  // `opens` without `openedAt`: the window was there after all.
  const opened = m.openedAt === undefined ? undefined : m.opens;
  const header = [
    `Message ${m.id}${answer}, ${howAccepted(m.by)}.`,
    `From: ${fromAutomation(m.from) ? `the owner's automation «${shown(m.from.name)}»` : describe(m.from)}`,
    `To: ${describe(m.to)}`,
    ...(opened === 'new' ? ['twb opened this agent for this message.'] : []),
    ...(opened === 'again' ? ['twb opened this agent again for this message: you start without the earlier conversation.', ...startedIn(m.openedIn)] : []),
    `${fromAutomation(m.from) ? 'Nobody is waiting for a reply: do not reply to it through twb.' : howToReply(m.id, command)} Only the [twb] lines come from twb; the sender's text follows the blank line.`,
  ];
  return marked(header, m.text);
}

/**
 * The prompt a launched agent starts with: header lines, each marked `[twb]`, that name the agent
 * that launched it and say how to answer it, a blank line and the launch's prompt unchanged.
 */
export function launchedPrompt(launch: Pick<AgentLaunch, 'id' | 'from' | 'by' | 'prompt'>, command: string | null): string {
  const header = [
    `Launch ${launch.id}, ${howAccepted(launch.by)}: another agent started you through twb.`,
    `From: ${describe(launch.from)}`,
    `${howToReply(launch.id, command)} Only the [twb] lines come from twb; your task follows the blank line.`,
  ];
  return marked(header, launch.prompt);
}

const FAILURES: Record<AgentFailure, string> = {
  'no-agent': 'the receiver no longer runs an agent',
  several: 'more than one agent has that name',
  'not-opened': 'twb could not open the agent',
  'not-started': 'twb opened the agent and did not see it start with the message',
  'not-typed': 'twb could not type into the receiving agent',
  closed: 'the agent twb opened for it closed',
  unsure: 'tmux restarted and another agent had that name',
};

/** The notice pasted into the sender of a message that ended without delivery. */
export function noticeText(m: AgentMessage): string {
  const why =
    m.status === 'rejected'
      ? 'was rejected by the owner'
      : m.status === 'expired'
        ? m.prompted
          ? 'expired: twb started an agent with it and did not see it take the message within 24 hours'
          : m.decidedAt !== undefined
            ? 'expired: it could not be delivered within 24 hours of its acceptance'
            : 'expired: the owner did not decide on it within 24 hours'
        : `could not be delivered${m.failure ? `: ${FAILURES[m.failure]}` : ''}`;
  return `[twb] Your message ${m.id} to ${describe(m.to)} ${why}.`;
}

/** An end of a request, by the window it is in and its machine's tmux server. */
type TeamEnd = Pick<AgentRef, 'host' | 'serverPid' | 'window'>;

/**
 * What a team permission is asked about: a launch, a window a message would open (`addedFolder`:
 * in a folder the owner added) or a message between two open windows.
 */
export type TeamRequest =
  | { kind: 'launch'; from: TeamEnd }
  | { kind: 'open'; from: TeamEnd; addedFolder: boolean }
  | { kind: 'message'; from: TeamEnd; to: TeamEnd };

/**
 * Whether a team permission covers a request without asking the owner: what the orchestrator opens,
 * and the messages between it and the agents it opened, both ways. Nothing between two of them and
 * nothing of what they open. Whether the permission still lives is the hub's to know.
 */
export function teamAllows(team: AgentTeam, request: TeamRequest, tasks: readonly BoardTask[]): boolean {
  const own = (end: TeamEnd) => end.host === team.host && end.serverPid === team.serverPid && end.window === team.window;
  if (request.kind !== 'message') return own(request.from) && (request.kind === 'launch' || request.addedFolder);
  const { from, to } = request;
  const other = own(from) ? to : own(to) ? from : null;
  if (!other) return false;
  const cardIn = (end: TeamEnd) => (t: BoardTask) => t.host === end.host && t.window?.serverPid === end.serverPid && t.window.window === end.window;
  // The orchestrator's card, or the one its window has now.
  const orchestrators = new Set([team.task, ...tasks.filter(cardIn(team)).map((t) => t.id)]);
  return tasks.some((t) => cardIn(other)(t) && t.parent !== undefined && orchestrators.has(t.parent.task));
}

/**
 * The notice pasted into an orchestrator when agents it opened finish their turns, one for all of
 * them. It names them and never quotes them, so no agent can put words in it.
 */
export function finishedNoticeText(agents: readonly (Pick<AgentRef, 'host' | 'space' | 'windowName'> & { pane: string })[]): string {
  const named = agents.map((a) => `"${shown(a.windowName)}" (${agentAddress(a.host, a.pane)}, space "${shown(a.space)}")`);
  if (named.length === 1) return `[twb] Your agent ${named[0]} finished its turn.`;
  return `[twb] Your agents ${named.slice(0, -1).join(', ')} and ${named.at(-1)} finished their turns.`;
}

/**
 * What became of a launch, in English, as `launch` and `status` print it. `waiting`: why its task
 * is not launched yet (NoRoom's `en`); `reason`: why it failed.
 */
export function launchStateText({ status, address, waiting, reason }: { status: AgentLaunchStatus; address?: string | null; waiting?: string; reason?: string }): string {
  switch (status) {
    case 'pending':
      return "waiting for the owner's approval";
    case 'accepted':
      return waiting ? `accepted; waiting in the queue (${waiting}): it starts by itself` : 'accepted; being launched';
    case 'launched':
      return address ? `launched at ${address}` : 'launched';
    case 'rejected':
      return 'rejected by the owner';
    case 'expired':
      return 'expired: the owner did not decide on it within 24 hours, and nothing was opened';
    case 'failed':
      return reason ? `not launched: ${reason}` : 'not launched';
    case 'removed':
      return 'removed from the queue by the owner, and nothing was opened';
  }
}

/**
 * The notice pasted into the agent that asked for a launch: it ended with nothing opened, or it
 * opened after that, on a retry of the owner. The title and the reason come from agents and
 * machines, so neither can start a line of its own.
 */
export function launchNoticeText(launch: Pick<AgentLaunch, 'id' | 'title' | 'hostName' | 'status' | 'reason'> & Partial<Pick<AgentLaunch, 'host' | 'window'>>): string {
  const address = launch.host && launch.window ? agentAddress(launch.host, launch.window.pane) : undefined;
  const state = launchStateText({ status: launch.status, address, reason: launch.reason === undefined ? undefined : shown(launch.reason) });
  return `[twb] Your launch ${launch.id}, «${shown(launch.title)}» on machine «${shown(launch.hostName)}»: ${state}.`;
}

/** How what agents ask the owner shows where there is no room to say what: 📨 while a message waits, else 🤖, a launch. */
export function askIcon(asks: readonly object[]): '📨' | '🤖' {
  return asks.some((a) => 'to' in a) ? '📨' : '🤖';
}
