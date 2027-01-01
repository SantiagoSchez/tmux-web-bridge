import { plainName } from './agent-messages.js';
import { agentOf } from './agents.js';
import { HIGH, memUse } from './machine-stats.js';
import type { AgentLaunch, BoardColumn, BoardTask, GitHubIssue, HostInfo, HostStatus, MachineStats, PaneInfo, PaneState, SessionInfo, TaskAddResult, TaskColumn, TaskOrigin, TaskQuestion, TaskSettings, TrelloCard, ViewInfo, WindowInfo } from './types.js';
import { PRIO } from './window-details.js';

// The rules of the «Agentes» board that the hub applies and the panel shows: which Inbox
// task the queue launches next and why the others wait, the duplicate rule, the moves
// between columns, and how long Done keeps a task. Pure: the hub's TaskBoard
// (server/src/board.ts) feeds them its tasks, its settings and its machines.

export const DEFAULT_TASK_SETTINGS: TaskSettings = { limits: {}, paused: false };
/** The limit of a machine the owner has set none for. */
export const DEFAULT_TASK_LIMIT = 10;
/** The least a limit can be; there is no maximum. */
export const TASK_LIMIT_MIN = 1;
/** The longest text the owner writes to a task's agent from the board, as an answer or as a message. */
export const TASK_TEXT_MAX = 10_000;
/** Done empties a task this long after it got there. */
export const DONE_KEEP_MS = 7 * 86_400_000;

const COLUMN_NAMES: Record<BoardColumn, string> = { queued: 'En cola', resting: 'En reposo', working: 'Trabajando', needsOwner: 'Te esperan', done: 'Hechas' };

/** A column as the board names it. */
export function columnName(c: BoardColumn): string {
  return COLUMN_NAMES[c];
}

const STAGE_WORDS: Record<TaskColumn, string> = { inbox: 'en cola', doing: 'en marcha', done: 'hecha' };

/** A task's stage as a sentence says it («ya está en marcha»): no column of the board has its name (design D2). */
export function stageWords(c: TaskColumn): string {
  return STAGE_WORDS[c];
}

export const isTaskLimit = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= TASK_LIMIT_MIN;

/**
 * The board's settings from a saved value or a patch: each field kept from `previous` when
 * missing or not valid. The limits are merged machine by machine, so a patch names only the
 * machines it changes.
 */
export function sanitizeTaskSettings(raw: unknown, previous: TaskSettings): TaskSettings {
  const r = raw && typeof raw === 'object' ? (raw as Partial<Record<keyof TaskSettings, unknown>>) : {};
  const named = r.limits && typeof r.limits === 'object' && !Array.isArray(r.limits) ? Object.entries(r.limits).filter((e): e is [string, number] => isTaskLimit(e[1])) : [];
  return {
    // fromEntries, not assignment: a machine's id may be «__proto__».
    limits: Object.fromEntries([...Object.entries(previous.limits), ...named]),
    paused: typeof r.paused === 'boolean' ? r.paused : previous.paused,
  };
}

/** A Trello card as the origin of a task. */
export function trelloOrigin(card: TrelloCard): TaskOrigin {
  return { kind: 'trello', card: card.id, shortLink: card.shortLink, idShort: card.idShort, board: card.board, title: card.name, url: card.url };
}

/** A GitHub issue as the origin of a task. */
export function githubOrigin(issue: Pick<GitHubIssue, 'repo' | 'number' | 'title' | 'url'>): Extract<TaskOrigin, { kind: 'github' }> {
  return { kind: 'github', repo: issue.repo, number: issue.number, title: issue.title, url: issue.url };
}

/** One notice of adding a task: `warn` for a warning of its card or issue. */
export interface AddedNotice {
  text: string;
  kind: 'ok' | 'warn' | 'error';
}

/**
 * What adding a task tells the owner, in the panel and in the extension: its place in its
 * machine's queue, or where it launched and what its card or issue went through, or why it did not
 * launch, or that it is still being launched; then the warnings of its card or issue.
 */
export function addedNotices(r: TaskAddResult, hostName: string): AddedNotice[] {
  const t = r.task;
  const out: AddedNotice[] = [];
  if (r.place !== undefined) out.push({ text: `En la cola de ${hostName}: puesto ${r.place}`, kind: 'ok' });
  else if (t.column === 'doing' && t.window) {
    out.push({ text: `Lanzada en ${hostName} › ${t.window.space} · agente «${t.window.windowName}»${r.followed ? ` · ${r.followed}` : ''}`, kind: 'ok' });
  } else if (t.error) out.push({ text: `No se ha podido lanzar: ${t.error.replace(/\.$/, '')}. Te espera en el tablero.`, kind: 'error' });
  else if (t.launching) out.push({ text: `Se está lanzando en ${hostName}: el tablero dirá si arranca`, kind: 'ok' });
  for (const w of t.warnings) out.push({ text: w, kind: 'warn' });
  return out;
}

const OWN_TITLE_MAX = 90;

/**
 * The name of a task written by hand: the first line of its prompt that is not blank, without
 * control characters, cut to 90 characters with «…». '' when the prompt has no text.
 */
export function ownTitle(prompt: string): string {
  const line =
    prompt
      .split(/\r\n|\r|\n/)
      .map((l) => l.replace(/[\s\x00-\x1f\x7f]+/g, ' ').trim())
      .find((l) => l !== '') ?? '';
  const chars = [...line];
  return chars.length <= OWN_TITLE_MAX ? line : `${chars.slice(0, OWN_TITLE_MAX - 1).join('').trimEnd()}…`;
}

/**
 * What a work item is known by on the board: a card by its id, an issue by its repository and number, an email by its
 * account and Message-ID. Null for a task written by hand, an agent's launch and a session, which are no other task's work item.
 */
export function taskKey(o: TaskOrigin): string | null {
  switch (o.kind) {
    case 'trello':
      return `trello:${o.card}`;
    case 'github':
      return `github:${o.repo}#${o.number}`;
    case 'mail':
      return `mail:${o.account}#${o.messageId}`;
    case 'own':
    case 'agent':
    case 'session':
      return null;
  }
}

/** The task of the card, issue or email still in Inbox or Doing, if any: a second one is refused. */
export function openTaskOf(tasks: BoardTask[], origin: TaskOrigin): BoardTask | undefined {
  const key = taskKey(origin);
  if (key === null) return undefined;
  return tasks.find((t) => t.column !== 'done' && taskKey(t.origin) === key);
}

/** Why a second task on the same card, issue or email is refused. */
export function duplicateError(open: BoardTask): string {
  return `${originNoun(open.origin)} ya tiene una tarea ${stageWords(open.column)}`;
}

function originNoun(o: TaskOrigin): string {
  switch (o.kind) {
    case 'trello':
      return 'La tarjeta';
    case 'github':
      return 'El issue';
    case 'mail':
      return 'El correo';
    case 'own':
    case 'agent':
      return 'La tarea';
    case 'session':
      return 'El agente';
  }
}

/** A task counts against the limits from the moment it is launching until it reaches Done. */
export const running = (t: BoardTask): boolean => t.column === 'doing' || (t.column === 'inbox' && t.launching === true);

/** A machine's tasks in course against its limit. */
export interface MachineLoad {
  running: number;
  limit: number;
}

export function machineLoad(tasks: BoardTask[], settings: TaskSettings, host: string): MachineLoad {
  return {
    running: tasks.filter((t) => t.host === host && running(t)).length,
    // Only an entry of its own: a machine may be called «constructor».
    limit: Object.hasOwn(settings.limits, host) ? settings.limits[host]! : DEFAULT_TASK_LIMIT,
  };
}

/** «3/10 en curso», as every place that names a machine says it. */
export const loadText = (load: MachineLoad): string => `${load.running}/${load.limit} en curso`;

/** What a machine with no room left says after its count, or null below its limit. */
export function loadWarning({ running, limit }: MachineLoad): 'al límite' | 'por encima de su límite' | null {
  if (running < limit) return null;
  return running === limit ? 'al límite' : 'por encima de su límite';
}

/** The count and, with no room left, that too: «4/4 en curso · al límite». */
export function loadLine(load: MachineLoad): string {
  const warning = loadWarning(load);
  return warning ? `${loadText(load)} · ${warning}` : loadText(load);
}

/** A machine as a drop-down names it, its count as the detail, warned about with no room left; its name alone with no count. */
export function machineOption(name: string, connected: boolean, load?: MachineLoad): { label: string; detail?: string; warn?: boolean } {
  const label = connected ? name : `${name} (sin conexión)`;
  return load ? { label, detail: loadText(load), warn: loadWarning(load) !== null } : { label };
}

/** A machine as the queue sees it. */
export interface QueueMachine {
  id: string;
  name: string;
  connected: boolean;
  /** The paths of its folders of «Nuevo espacio». */
  folders: string[];
  /** Why its Claude account cannot take more work (past a threshold of «Cambio automático de cuenta»); missing when it can. */
  accountPast?: string;
}

/** What one check of the queue decided: the task to launch, and why each other Inbox task waits or failed. */
export interface QueuePlan {
  launch: string | null;
  /** Passing reasons, by task id: they are recomputed on every check. */
  waiting: Record<string, string>;
  /** Errors of the task itself, by task id: they stay until the owner retries or edits it. */
  errors: Record<string, string>;
}

/** Whether a target is the temporary folder (`{ temp: true }`): a task's or a launch's. */
export function isTempTarget(t: unknown): t is { temp: true } {
  return typeof t === 'object' && t !== null && (t as { temp?: unknown }).temp === true;
}

/** Why a task cannot launch at all (its machine or its folder is gone), or null. The temporary folder needs only its machine. */
export function taskError(t: Pick<BoardTask, 'host' | 'target'>, machines: QueueMachine[]): string | null {
  const m = machines.find((x) => x.id === t.host);
  if (!m) return `La máquina «${t.host}» ya no está en el panel`;
  if (isTempTarget(t.target)) return null;
  if (!m.folders.includes(t.target.folder)) return `La carpeta ${t.target.folder} ya no está entre las de ${m.name}`;
  return null;
}

/** The Inbox in the order the queue takes it: arrival order. */
export function inboxOrder(tasks: BoardTask[]): BoardTask[] {
  return tasks.filter((t) => t.column === 'inbox').sort((a, b) => a.addedAt - b.addedAt);
}

/**
 * The place (from 1) of each Inbox task the queue can still launch, among those of its machine:
 * not of one that failed, which waits for the owner, nor of one being launched.
 */
export function queuePlaces(tasks: BoardTask[]): Map<string, number> {
  const last = new Map<string, number>();
  const places = new Map<string, number>();
  for (const t of inboxOrder(tasks)) {
    if (t.launching || t.error) continue;
    const place = (last.get(t.host) ?? 0) + 1;
    last.set(t.host, place);
    places.set(t.id, place);
  }
  return places;
}

/** Why a machine cannot take one more agent now: `text` as the panel shows it, `en` as twb-agent.sh prints it. */
export interface NoRoom {
  /** `queue`: what already waits there fills its limit (rankMachines only). */
  why: 'offline' | 'account' | 'full' | 'paused' | 'queue';
  text: string;
  en: string;
}

/** Why the queue, or an opening under the team permission, starts nothing on a machine now; null with room. */
export function roomOn(tasks: BoardTask[], settings: TaskSettings, machine: Pick<QueueMachine, 'id' | 'name' | 'connected' | 'accountPast'>): NoRoom | null {
  const { id, name, connected, accountPast } = machine;
  if (!connected) return { why: 'offline', text: `${name} no está conectada`, en: `${name} is not connected` };
  if (accountPast) return { why: 'account', text: accountPast, en: `the account of ${name} is past its usage limit` };
  const load = machineLoad(tasks, settings, id);
  const full = loadWarning(load);
  if (full) {
    const en = full === 'al límite' ? 'at' : 'over';
    return { why: 'full', text: `${name} está ${full} (${loadText(load)})`, en: `${name} is ${en} its limit of tasks (${load.running}/${load.limit})` };
  }
  return settings.paused ? { why: 'paused', text: 'la cola está en pausa', en: 'the queue is paused' } : null;
}

/**
 * One check of the queue. It walks the Inbox in arrival order: a task with an error is
 * skipped; a task whose machine cannot take it now (offline, its account past a threshold,
 * at its limit) waits, and every later task of that machine waits for the same reason, so
 * each machine keeps its order; the first task that can run is the one to launch, unless the
 * queue is paused. No limit holds the machines together. A task being launched counts as Doing.
 */
export function planQueue(tasks: BoardTask[], settings: TaskSettings, machines: QueueMachine[]): QueuePlan {
  const plan: QueuePlan = { launch: null, waiting: {}, errors: {} };
  for (const t of inboxOrder(tasks)) {
    if (t.launching) continue;
    if (t.error) continue;
    const error = taskError(t, machines);
    if (error) {
      plan.errors[t.id] = error;
      continue;
    }
    const noRoom = roomOn(tasks, settings, machines.find((x) => x.id === t.host)!);
    if (noRoom) plan.waiting[t.id] = noRoom.text;
    else if (!plan.launch) plan.launch = t.id;
  }
  return plan;
}

/** Why the owner cannot move a task to `to`, or null: Doing to Done and Done back to Doing only. */
export function moveProblem(t: BoardTask, to: 'doing' | 'done'): string | null {
  if (t.column === 'inbox') return 'Una tarea en cola solo se pone en marcha al lanzarse';
  if (t.column === to) return `La tarea ya está ${stageWords(to)}`;
  return null;
}

/** A machine as one poll left it, for windowChanges. */
export interface MachineWindows {
  status: HostStatus;
  /** The tmux server that answered; missing when none runs. */
  serverPid?: number;
  /** The ids of the windows it has. */
  windows: Set<string>;
}

/**
 * What one poll of machine `host` changes in its tasks in Doing. A window id names a window
 * only on the tmux server that gave it, so a task reaches Done only when the machine answers
 * with that same server and the window is gone; another server, or none, leaves the task in
 * Doing as lost; a machine that does not answer changes nothing. A window no poll has seen
 * yet is not taken as closed: a poll that started before the launch does not have it. A task
 * launched before the hub had read the server's pid is never taken as done: its window is lost.
 * `found` lists the tasks whose window shows up for the first time or again. A session has its
 * own rules (the hub's TaskBoard), since nothing was asked for in it.
 */
export function windowChanges(tasks: BoardTask[], host: string, m: MachineWindows): { done: string[]; lost: string[]; found: string[] } {
  const out = { done: [] as string[], lost: [] as string[], found: [] as string[] };
  if (m.status !== 'ok') return out;
  for (const t of tasks) {
    if (t.column !== 'doing' || t.host !== host || !t.window || t.origin.kind === 'session') continue;
    const sameServer = m.serverPid !== undefined && m.serverPid === t.window.serverPid;
    if (sameServer && m.windows.has(t.window.window)) {
      if (t.windowLost || !t.windowSeen) out.found.push(t.id);
    } else if (sameServer) {
      if (t.windowSeen) out.done.push(t.id);
    } else if (!t.windowLost) {
      out.lost.push(t.id);
    }
  }
  return out;
}

/** A window with an agent that no task holds: the space it is listed in and the pane its session speaks for. */
export interface AgentWindow {
  session: SessionInfo;
  window: WindowInfo;
  pane: PaneInfo;
}

/** The pane of a window's most urgent agent, by the order its own state uses (PRIO), the first one on a tie; undefined when no agent runs in it. */
export function agentPane(window: WindowInfo): PaneInfo | undefined {
  const rank = (p: PaneInfo) => (p.state ? PRIO[p.state] : 0);
  return window.panes.filter(agentOf).reduce<PaneInfo | undefined>((best, p) => (best && rank(best) >= rank(p) ? best : p), undefined);
}

/**
 * The windows of machine `host` that get a session: those with an agent that are in no task of
 * the board, each once however many spaces list it. None from a machine that does not answer or
 * whose tmux server the hub does not know, where a window id names nothing. A task launched before
 * the hub had read that server's pid holds its window on it all the same: it never gets a second card.
 */
export function newSessions(tasks: BoardTask[], host: string, machine: TaskMachine): AgentWindow[] {
  const { serverPid } = machine;
  if (machine.status !== 'ok' || serverPid === undefined) return [];
  const held = new Set(tasks.flatMap((t) => (t.host === host && t.window && (t.window.serverPid === serverPid || t.window.serverPid === null) ? [t.window.window] : [])));
  const out: AgentWindow[] = [];
  for (const session of machine.sessions)
    for (const window of session.windows) {
      const pane = agentPane(window);
      if (!pane || held.has(window.id)) continue;
      held.add(window.id);
      out.push({ session, window, pane });
    }
  return out;
}

/** Whether a task's window is there with an agent in it, as far as its machine's snapshot tells. */
export function openWithAgent(t: BoardTask, machine: TaskMachine | undefined): boolean {
  return !!taskWindow(t, machine)?.window.panes.some(agentOf);
}

/** What keeps a task in Done on the board. */
export type DoneHeld = 'open' | 'offline';

/**
 * Why a done task cannot leave on its own: its window is open with an agent, which would get a
 * session at once, or its machine does not answer, where that is not known. Null with no window,
 * or with its machine out of the panel.
 */
export function doneHeld(t: BoardTask, machine: TaskMachine | undefined): DoneHeld | null {
  if (!t.window || !machine) return null;
  if (machine.status !== 'ok') return 'offline';
  return openWithAgent(t, machine) ? 'open' : null;
}

/**
 * The ids of the tasks that have been in Done longer than DONE_KEEP_MS and that nothing holds
 * there (doneHeld). `machineOf`: a machine's snapshot, undefined once it is out of the panel.
 */
export function expiredDone(tasks: BoardTask[], now: number, machineOf: (host: string) => TaskMachine | undefined): string[] {
  return tasks.filter((t) => t.column === 'done' && t.doneAt !== undefined && now - t.doneAt > DONE_KEEP_MS && !doneHeld(t, machineOf(t.host))).map((t) => t.id);
}

// What the board says of a task: the state of its window, whether it waits for the owner, and
// the order of the cards. The panel only draws what these answer.

/** A task's state on the board. */
export type TaskState = 'launching' | 'queued' | 'failed' | 'question' | 'permission' | 'answered' | 'finished' | 'seen' | 'working' | 'lost' | 'offline';

/** A task's state and, when it is its window's and the hub saw it begin, since when (epoch ms). */
export interface TaskStatus {
  state: TaskState;
  since?: number;
  /** When the oldest message of its agent that waits for the owner to decide it was sent; missing with none (withWriting). */
  writes?: number;
}

/** A machine as taskState reads it, from the panel's snapshot. */
export type TaskMachine = Pick<HostInfo, 'status' | 'sessions' | 'serverPid'>;

/** The state a task has for each state of the pane it speaks for. */
export const PANE_STATES: Partial<Record<PaneState, TaskState>> = { question: 'question', attention: 'permission', done: 'finished', idle: 'seen', busy: 'working' };

/**
 * A task's window on its machine, with its space and the pane it speaks for: a launched task's
 * own, while it is there, and a session's most urgent agent (agentPane). Null when the task has no
 * window, its machine does not answer, its window is lost or it is not there: a window id names the
 * task's window only on the tmux server it was launched on.
 */
export function taskWindow(t: Pick<BoardTask, 'origin' | 'window' | 'windowLost'>, machine: TaskMachine | undefined): { session: SessionInfo; window: WindowInfo; pane?: PaneInfo } | null {
  const w = t.window;
  if (!w || t.windowLost || machine?.status !== 'ok' || machine.serverPid === undefined || machine.serverPid !== w.serverPid) return null;
  for (const session of machine.sessions) {
    const window = session.windows.find((x) => x.id === w.window);
    if (window) return { session, window, pane: t.origin.kind === 'session' ? agentPane(window) : window.panes.find((p) => p.id === w.pane) };
  }
  return null;
}

/**
 * The agents of a task's window whose work is the task's, from what taskWindow found: all of them
 * for a session; a launched task's own while its pane has one, and any of them without it, since
 * its card then shows the window's state (taskState).
 */
export function taskAgents(t: Pick<BoardTask, 'origin'>, { window, pane }: { window: WindowInfo; pane?: PaneInfo }): PaneInfo[] {
  return t.origin.kind !== 'session' && pane && agentOf(pane) ? [pane] : window.panes.filter(agentOf);
}

/**
 * What is of one agent of a task (design D21) goes under this: its question, as the hub answers it,
 * and what the panel keeps of it (a draft, a send on its way). No task id has a space.
 */
export const paneKey = (task: string, pane: string): string => `${task} ${pane}`;

/** Whether the kit marks a pane as asking: a question, or a permission. */
export const marksAsking = (state: PaneState | null | undefined): boolean => state === 'question' || state === 'attention';

/**
 * The panes of a task in Doing whose agent is marked as asking, whose questions the hub reads: a
 * launched task's own, and that of every agent of a session's window, since its detail may be on any
 * of them. The pane the card speaks for stands for its window's state, as in taskState.
 */
export function askingPanes(t: BoardTask, machine: TaskMachine | undefined): PaneInfo[] {
  const found = t.column === 'doing' ? taskWindow(t, machine) : null;
  if (!found) return [];
  const { window, pane: spoken } = found;
  const panes = t.origin.kind === 'session' ? window.panes.filter(agentOf) : spoken ? [spoken] : [];
  return panes.filter((p) => marksAsking(p === spoken ? (p.state ?? window.state) : p.state));
}

/**
 * The panes whose finished turn a task's card waits for, which «Marcar como leída» counts as seen
 * (design D20): a launched task's own, every finished one of a session's window, and every one of the
 * window when the card speaks for its state. None for a card that waits for something else.
 */
export function finishedPanes(t: BoardTask, machine: TaskMachine | undefined): PaneInfo[] {
  if (taskState(t, machine)?.state !== 'finished') return [];
  const { window, pane } = taskWindow(t, machine)!;
  const spoken = t.origin.kind !== 'session' && pane?.state ? [pane] : window.panes;
  return spoken.filter((p) => p.state === 'done');
}

/**
 * What an agent of a task's window other than the one on `shown` waits for, which its card and its
 * detail say (design D21): a question before a permission, then, for a session, a finished turn
 * (D24), and undefined when none waits. One whose mark outlived what it asked waits for nothing
 * (`unasked`).
 */
export function otherWaits(t: BoardTask, machine: TaskMachine | undefined, shown: string): 'question' | 'permission' | 'finished' | undefined {
  const others = askingPanes(t, machine).filter((p) => p.id !== shown && !t.unasked?.includes(p.id));
  if (others.length) return others.some((p) => p.state === 'question') ? 'question' : 'permission';
  const window = t.column === 'doing' && t.origin.kind === 'session' ? taskWindow(t, machine)?.window : undefined;
  return window?.panes.some((p) => p.id !== shown && p.state === 'done' && agentOf(p)) ? 'finished' : undefined;
}

/**
 * The agents of a task's window other than the one its card shows, in the order of the window: the
 * lines of «En otros paneles» (design D15). `shown`: the pane the card talks to (talkPane);
 * without an agent there, the card stands for its window and shows its most urgent one. None for a
 * task out of Doing, and none while its window cannot be seen.
 */
export function otherAgents(t: BoardTask, machine: TaskMachine | undefined, shown?: string): PaneInfo[] {
  const window = t.column === 'doing' ? taskWindow(t, machine)?.window : undefined;
  if (!window) return [];
  const agents = window.panes.filter(agentOf);
  const own = agents.find((p) => p.id === shown) ?? agentPane(window);
  return agents.filter((p) => p !== own);
}

/**
 * The agent of a task the panel talks to (design D21): the one something not sent holds it on,
 * while it has an agent; else one that asks, when it is the one the card speaks for (taskWindow);
 * else the one whose finished turn the detail has been showing, while that agent is done or idle
 * (design D24: a turn counted as seen is no longer the most urgent); else the card's.
 *
 * `drafted` are the panes with something not sent, the one written last at the end. `pane` is that
 * agent's, when it can be seen; `to` is the pane a text goes to, which with no agent to see is where
 * the text was written, so that the hub says why it takes nothing; `gone` are the drafted panes
 * whose agent is no longer in the window while another one is shown. `finished` is what the detail
 * remembers and gives back the next time: the pane whose finished turn it shows, or has shown and
 * stays on. The card gives none.
 */
export function talkPane(
  t: BoardTask,
  machine: TaskMachine | undefined,
  drafted: readonly string[],
  finished?: string,
): { pane?: PaneInfo; to: string; gone: string[]; finished?: string } {
  const found = taskWindow(t, machine);
  const agents = !found ? [] : t.origin.kind === 'session' ? found.window.panes.filter(agentOf) : found.pane ? [found.pane] : [];
  const held = drafted.findLast((id) => agents.some((p) => p.id === id));
  const kept = marksAsking(found?.pane?.state) ? undefined : agents.find((p) => p.id === finished && (p.state === 'done' || p.state === 'idle'));
  const pane = agents.find((p) => p.id === held) ?? kept ?? found?.pane;
  return {
    pane,
    to: pane?.id ?? drafted.at(-1) ?? t.window?.pane ?? '',
    gone: pane ? drafted.filter((id) => !agents.some((p) => p.id === id)) : [],
    // With no agent to see, as while the machine does not answer, nothing says the turn is left.
    finished: !pane ? finished : pane.state === 'done' || (pane.id === finished && pane.state === 'idle') ? pane.id : undefined,
  };
}

/**
 * What the open detail of a task in Doing shows, sent as a window sends its own `view`, so that a
 * finished turn looked at counts as seen (design D24). `on`: the pane of the agent the detail is
 * on (talkPane). The card's pane stands for its window's state (taskState), so when it has none of
 * its own the pane to send is the one in that state, whose turn the detail tells of. Null for a task
 * out of Doing and for one whose window cannot be seen.
 */
export function detailView(t: BoardTask, machine: TaskMachine | undefined, on: string | undefined): ViewInfo | null {
  if (t.column !== 'doing') return null;
  const found = taskWindow(t, machine);
  if (!found) return null;
  const { session, window, pane: spoken } = found;
  const shown = window.panes.find((p) => p.id === on) ?? spoken;
  const told = shown === spoken && !shown?.state ? window.panes.find((p) => p.state && p.state === window.state) : undefined;
  const pane = told ?? shown ?? window.panes.find((p) => p.active);
  return pane ? { host: t.host, session: session.id, window: window.id, pane: pane.id } : null;
}

/**
 * The state of a task in the Inbox or in Doing. In Doing it is that of its pane, or of its window
 * when the pane is gone or has none. Null for a task in Done, which has none, and for a window
 * that shows no agent state (no kit, or a shell or ssh in it). With `paneId`, the state of that
 * agent of its window instead, which the detail may be on (design D21).
 */
export function taskState(t: BoardTask, machine: TaskMachine | undefined, paneId?: string): TaskStatus | null {
  if (t.column === 'done') return null;
  if (t.column === 'inbox') return { state: t.launching ? 'launching' : t.error ? 'failed' : 'queued' };
  if (machine?.status !== 'ok') return { state: 'offline' };
  const found = taskWindow(t, machine);
  if (!found) return { state: 'lost' };
  const { window, pane: spoken } = found;
  // Another agent than the card's says only what its own pane does.
  const other = paneId === spoken?.id ? undefined : window.panes.find((p) => p.id === paneId);
  const pane = other ?? spoken;
  const shown = other ? other.state : (pane?.state ?? window.state);
  const state = shown ? PANE_STATES[shown] : undefined;
  if (!state) return null;
  const since = (pane?.state ? pane : window.panes.find((p) => p.state === shown))?.since;
  return since === undefined ? { state } : { state, since };
}

/**
 * The status the board shows for the agent of `pane` when it asks nothing any more while its window
 * is still marked as asking (`unasked` of the task): the mark outlived what was asked. It has no
 * time of its own, since the mark's is when the agent asked.
 */
export function withAnswered(t: Pick<BoardTask, 'unasked'>, pane: string | undefined, status: TaskStatus | null): TaskStatus | null {
  return pane && t.unasked?.includes(pane) && (status?.state === 'question' || status?.state === 'permission') ? { state: 'answered' } : status;
}

/** How long a task just launched may take to begin its first turn before the board says it rests. */
export const LAUNCHING_MS = 20_000;

/**
 * The status the board shows for a launched task whose agent is still starting (design D16): its
 * pane shows no state, then that of a turn already seen, in the LAUNCHING_MS after `doingAt`. Any
 * other state stands. A session has no launch. `now` is by the hub's clock, as `doingAt` is.
 */
export function withLaunching(t: Pick<BoardTask, 'origin' | 'column' | 'doingAt'>, status: TaskStatus | null, now: number): TaskStatus | null {
  if (t.column !== 'doing' || t.origin.kind === 'session' || t.doingAt === undefined) return status;
  if (status && status.state !== 'seen') return status;
  return Math.abs(now - t.doingAt) < LAUNCHING_MS ? { state: 'launching' } : status;
}

/**
 * The status of a card whose agent has a message to another waiting for the owner: `since` is when
 * the oldest of them was sent, undefined with none. Only a card in Doing writes, and one whose
 * window shows no state is at rest while it does. Its state does not change. It goes after
 * withLaunching and withAnswered.
 */
export function withWriting(t: Pick<BoardTask, 'column'>, status: TaskStatus | null, since: number | undefined): TaskStatus | null {
  if (since === undefined || t.column !== 'doing') return status;
  return { ...(status ?? { state: 'seen' }), writes: since };
}

/**
 * What waits for the owner, the most urgent first: a question before a permission, as their panes'
 * PRIO, and a message to another agent after them and before a finished turn.
 */
const URGENCY: readonly (TaskState | 'message')[] = ['question', 'permission', 'message', 'finished', 'failed', 'lost'];

/** Whether a task with this status waits for the owner. */
export function waitsForOwner(status: TaskStatus): boolean {
  return status.writes !== undefined || URGENCY.includes(status.state);
}

/** The columns, in the order the board shows them. */
export const BOARD_COLUMNS: readonly BoardColumn[] = ['queued', 'resting', 'working', 'needsOwner', 'done'];

/**
 * The column a task's card goes to, from its stage and its state (taskState). `last`: the column it
 * is shown in now, where it stays while its machine does not answer; with none, the one the hub
 * remembers (`moved`) stands for it. One that no task in Doing can be in, as that of a task launched
 * or reopened since, counts as not known. One whose agent writes waits for the owner, whatever its
 * state.
 */
export function boardColumn(task: Pick<BoardTask, 'column' | 'moved'>, status: TaskStatus | null | undefined, last?: BoardColumn): BoardColumn {
  if (task.column === 'done') return 'done';
  const state = status?.state;
  if (task.column === 'inbox') return state === 'failed' ? 'needsOwner' : 'queued';
  if (status?.writes !== undefined) return 'needsOwner';
  if (state === 'offline') {
    const known = last ?? task.moved?.column;
    return known === 'working' || known === 'needsOwner' ? known : 'resting';
  }
  if (state === 'working' || state === 'answered' || state === 'launching') return 'working';
  return status && waitsForOwner(status) ? 'needsOwner' : 'resting';
}

/** How long a column has to be asked for before a card moves there, so that a state that passes moves none (design D5). */
export const SETTLE_MS = 1_000;

/** When a task got to its stage. */
const stageTime = (t: BoardTask): number => (t.column === 'done' ? t.doneAt : t.column === 'doing' ? t.doingAt : undefined) ?? t.addedAt;

/** What gives a card its place in a column (design D18). */
export interface CardTime {
  /** The column the time is of, as the hub recorded it; missing when it has recorded none. */
  column?: BoardColumn;
  at: number;
}

/** What the hub has stored of a task's card (`moved`), or the time of its stage for one with nothing. */
export const cardTime = (t: BoardTask): CardTime => t.moved ?? { at: stageTime(t) };

/** The column a task's card is shown in and its place there and, while its state asks for another column, which and since when (epoch ms). */
export interface SettledColumn {
  column: BoardColumn;
  /** A time of the hub's clock: the later, the nearer the top. */
  place: number;
  next?: { column: BoardColumn; since: number };
}

/**
 * The columns the cards are shown in from now and their places there, from those of the last look
 * (`settled`), the columns their states ask for (`now`, boardColumn of every task of the board), the
 * cards in use (an answer half written or ticked, an open menu, a press under way), which stay where
 * they are until they are left, and what the hub has stored of each (`times`, cardTime). A new task
 * is in its column at once, one that reaches Done or leaves it moves with no wait, and a task `now`
 * does not name is gone. `lookAt` is when a card that waits for its time moves, if nothing changes;
 * missing when none does. `at` and `lookAt` are by the clock of whoever looks, which is `ahead`
 * behind the hub's.
 *
 * A card's place is the time the hub says it got to the column it is shown in and, while the hub has
 * said none, when it was first seen to ask for it (design D18). So it does not depend on the other
 * cards, nor on what this device saw before.
 */
export function settleColumns(
  settled: ReadonlyMap<string, SettledColumn>,
  now: ReadonlyMap<string, BoardColumn>,
  inUse: ReadonlySet<string>,
  at: number,
  times: ReadonlyMap<string, CardTime> = new Map(),
  ahead = 0,
): { settled: Map<string, SettledColumn>; lookAt?: number } {
  const out = new Map<string, SettledColumn>();
  let lookAt: number | undefined;
  for (const [id, column] of now) {
    const was = settled.get(id);
    const time = times.get(id);
    const told = time?.column === column ? time.at : undefined;
    if (!was) {
      out.set(id, { column, place: time?.at ?? 0 });
      continue;
    }
    if (was.column === column) {
      out.set(id, { column, place: inUse.has(id) ? was.place : (told ?? was.place) });
      continue;
    }
    const since = was.next?.column === column ? was.next.since : at;
    // No state that passes takes a task to Done or out of it.
    const due = was.column === 'done' || column === 'done' ? since : since + SETTLE_MS;
    if (at >= due && !inUse.has(id)) {
      out.set(id, { column, place: told ?? since + ahead });
      continue;
    }
    out.set(id, { ...was, next: { column, since } });
    if (due > at) lookAt = Math.min(lookAt ?? due, due);
  }
  return lookAt === undefined ? { settled: out } : { settled: out, lookAt };
}

/**
 * The tasks of each column as it shows them, those that wait for the owner, the most urgent first,
 * and how many agents of each column are in the teams of other cards.
 */
export type BoardOrder = Record<BoardColumn, BoardTask[]> & { waiting: BoardTask[]; inTeams: Record<BoardColumn, number> };

/**
 * The order of the board, from each task's state by its id (taskState). `shown` holds the column
 * each card is in and its place there (settleColumns); a task it does not name is in the column its
 * state asks for (boardColumn), at the place the hub's time gives it (cardTime). Every column shows
 * first the last card that got to it (design D18). Who waits goes apart, by urgency and, inside each
 * state, by who has waited longest: a state the hub did not see begin before any it did, and tasks
 * with no time of their own by when they got to their stage. A task that `places` (boardPlaces) puts
 * in a team is in no column, only counted, and still among who waits.
 */
export function boardOrder(
  tasks: BoardTask[],
  states: ReadonlyMap<string, TaskStatus | null>,
  shown: ReadonlyMap<string, Pick<SettledColumn, 'column' | 'place'>> = new Map(),
  places: ReadonlyMap<string, { in: 'column' | 'team' }> = new Map(),
): BoardOrder {
  const status = (t: BoardTask) => states.get(t.id) ?? undefined;
  const cards = tasks.map((t) => ({ t, ...(shown.get(t.id) ?? { column: boardColumn(t, status(t)), place: cardTime(t).at }) }));
  // By the id on a tie, so that every device orders two cards of the same time alike.
  cards.sort((a, b) => b.place - a.place || b.t.id.localeCompare(a.t.id));
  const inTeam = (t: BoardTask) => places.get(t.id)?.in === 'team';
  const column = (c: BoardColumn) => cards.filter((card) => card.column === c && !inTeam(card.t)).map((card) => card.t);
  const inTeams: Record<BoardColumn, number> = { queued: 0, resting: 0, working: 0, needsOwner: 0, done: 0 };
  for (const card of cards) if (inTeam(card.t)) inTeams[card.column]++;
  const entered = (t: BoardTask) => t.doingAt ?? t.addedAt;
  const rank = (what: TaskState | 'message') => {
    const at = URGENCY.indexOf(what);
    return at < 0 ? URGENCY.length : at;
  };
  // What a card waits for and since when: the more urgent of its state and of the message it writes.
  const held = ({ state, since, writes }: TaskStatus) =>
    writes !== undefined && rank(state) > rank('message') ? { rank: rank('message'), since: writes } : { rank: rank(state), since: since ?? 0 };
  const urgency = (a: BoardTask, b: BoardTask) => {
    const x = held(status(a)!);
    const y = held(status(b)!);
    return x.rank - y.rank || x.since - y.since || entered(a) - entered(b);
  };
  const waits = (t: BoardTask) => {
    const s = status(t);
    return t.column !== 'done' && s !== undefined && waitsForOwner(s);
  };
  return {
    queued: column('queued'),
    resting: column('resting'),
    working: column('working'),
    needsOwner: column('needsOwner'),
    done: column('done'),
    waiting: tasks.filter(waits).sort(urgency),
    inTeams,
  };
}

/**
 * The task an arrow of the detail opens, or null when no other one waits. `walked` is who waited,
 * in order, when the open detail was opened; `waiting` who waits now, in order; `from` the open
 * task. The arrows walk `walked` and then those that started waiting since, round and round,
 * skipping who no longer waits: so a task just answered keeps its place, and the current order
 * moves nothing. From a task in neither, forward opens the most urgent one and back the last.
 */
export function stepWaiting(walked: readonly string[], waiting: readonly string[], from: string, step: 1 | -1): string | null {
  const ring = [...walked, ...waiting.filter((id) => !walked.includes(id))];
  const at = ring.indexOf(from);
  if (at < 0) return waiting.at(step === 1 ? 0 : -1) ?? null;
  const waits = new Set(waiting);
  for (let i = 1; i < ring.length; i++) {
    const id = ring[(at + step * i + ring.length) % ring.length];
    if (waits.has(id)) return id;
  }
  return null;
}

// ---------------------------------------------------------------- families

/**
 * The card at the top of `id`'s family: the highest orchestrator still on the board above it,
 * `id` itself when it has none there. A walk stops at a card already visited.
 */
export function familyRoot(tasks: readonly BoardTask[], id: string): string {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const seen = new Set([id]);
  let top = id;
  for (;;) {
    const up = byId.get(top)?.parent?.task;
    if (up === undefined || !byId.has(up) || seen.has(up)) return top;
    seen.add(up);
    top = up;
  }
}

/**
 * The card `id` and every card opened from it, at any depth, in the order of `tasks`. The card
 * itself may have left the board: those that name it, and theirs, are still its family.
 */
export function familyOf(tasks: readonly BoardTask[], id: string): BoardTask[] {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const under = (t: BoardTask) => {
    const seen = new Set<string>();
    for (let at: string | undefined = t.id; at !== undefined && !seen.has(at); at = byId.get(at)?.parent?.task) {
      if (at === id) return true;
      seen.add(at);
    }
    return false;
  };
  return tasks.filter(under);
}

/**
 * The top card a filter on the family of `root` goes on with once the board has changed from
 * `before` to `after`: `root`, unless its agents name another card now, as when its tmux server
 * restarts and its window gets a new one. That card is told as the hub tells it, by machine, space
 * and window name: the only one of those that has agents now and had none.
 */
export function familyHeir(before: readonly BoardTask[], after: readonly BoardTask[], root: string): string {
  const named = (tasks: readonly BoardTask[], id: string) => tasks.some((t) => t.parent?.task === id);
  const old = before.find((t) => t.id === root);
  if (!old?.window || !named(before, root) || named(after, root)) return root;
  const names = ({ host, window }: BoardTask) => window && [host, plainName(window.space), plainName(window.windowName)].join('\n');
  const heirs = after.filter((t) => t.id !== root && names(t) === names(old) && named(after, t.id) && !named(before, t.id));
  return heirs.length === 1 ? heirs[0]!.id : root;
}

/** What an agent of a family does, as its team counts it. */
export type FamilyState = 'working' | 'waiting' | 'finished' | 'resting' | 'queued' | 'offline' | 'done';

/** The states in the order a team counts them, what asks for the owner first, each as it reads after its count. */
const FAMILY_WORDS: Record<FamilyState, (n: number) => string> = {
  waiting: (n) => (n === 1 ? 'te espera' : 'te esperan'),
  finished: (n) => (n === 1 ? 'ha terminado' : 'han terminado'),
  working: () => 'trabajando',
  resting: () => 'en reposo',
  queued: () => 'en cola',
  offline: () => 'sin conexión',
  done: (n) => (n === 1 ? 'hecho' : 'hechos'),
};

/** What a card does, as a family counts it, from its column and its state (taskState). */
export function familyState(task: Pick<BoardTask, 'column' | 'moved'>, status: TaskStatus | null | undefined): FamilyState {
  if (status?.state === 'offline') return 'offline';
  if (status?.state === 'finished' && status.writes === undefined) return 'finished';
  const column = boardColumn(task, status);
  return column === 'needsOwner' ? 'waiting' : column;
}

/** How many of `states` are in each one, as text: «1 te espera, 2 trabajando». The board and the side list alike. */
export function familyCounts(states: readonly FamilyState[]): string {
  return (Object.keys(FAMILY_WORDS) as FamilyState[])
    .flatMap((state) => {
      const n = states.filter((s) => s === state).length;
      return n ? [`${n} ${FAMILY_WORDS[state](n)}`] : [];
    })
    .join(', ');
}

export const agentCount = (n: number): string => (n === 1 ? '1 agente' : `${n} agentes`);

/** Whether a card's menu offers «Separar»: another agent opened it, and it is not being launched. */
export function canSeparate(t: BoardTask): boolean {
  return !!t.parent && !(t.column === 'inbox' && t.launching);
}

/** What the board shows one of: a family, by the card at its top, or a project, by its repository. */
export type BoardFilter = { kind: 'family'; root: string } | { kind: 'project'; repo: string };

/**
 * What two names of a repository are compared by: not their case, which GitHub, GitLab and
 * Bitbucket do not tell apart either. The name itself keeps the case its clone was made with.
 */
export const repoKey = (repo: string): string => repo.toLowerCase();

/** The cards the board shows under a filter; all of them with none. */
export function filterTasks(tasks: BoardTask[], filter: BoardFilter | null): BoardTask[] {
  if (!filter) return tasks;
  if (filter.kind === 'family') return familyOf(tasks, filter.root);
  const key = repoKey(filter.repo);
  return tasks.filter((t) => t.repo !== undefined && repoKey(t.repo) === key);
}

/**
 * The repositories of the board's cards, each once. Of several spellings, the first in code unit
 * order (capitals first), whatever the order of the cards.
 */
export function projectsOf(tasks: readonly BoardTask[]): string[] {
  const names = new Map<string, string>();
  for (const repo of tasks.flatMap((t) => (t.repo ? [t.repo] : [])).sort()) if (!names.has(repoKey(repo))) names.set(repoKey(repo), repo);
  return [...names].sort(([a], [b]) => (a < b ? -1 : 1)).map(([, repo]) => repo);
}

/** The repositories the header offers to choose among: none with fewer than two, whatever filter is on. */
export function projectChoices(tasks: readonly BoardTask[]): string[] {
  const repos = projectsOf(tasks);
  return repos.length > 1 ? repos : [];
}

/** How a repository is named: «github.com/acme/shop» is «acme/shop». */
export function projectName(repo: string): string {
  return repo.slice(repo.indexOf('/') + 1);
}

/** A machine a launch could go to, with the hub's last reading of its load when it has one. */
export interface RankCandidate extends Pick<QueueMachine, 'id' | 'name' | 'connected' | 'accountPast'> {
  stats?: MachineStats;
}

export interface MachineRank<M> {
  machine: M;
  /** Can start a task; can, but with its CPU or memory high; a launch would wait there; cannot take it. */
  group: 'free' | 'loaded' | 'waits' | 'unreachable';
  running: number;
  /** Tasks in its queue and launches the owner has yet to decide on. */
  waiting: number;
  limit: number;
  /** Percentages in use, as the panel shows them; missing when not known. */
  cpu?: number;
  mem?: number;
  /** Why a launch would not start there now. */
  noRoom?: NoRoom;
}

const RANK_ORDER: Record<MachineRank<unknown>['group'], number> = { free: 0, loaded: 1, waits: 2, unreachable: 3 };

/**
 * The machines in the order a launch prefers them: by group, then by the fewest tasks, running and
 * waiting, for their limit, then by the lowest CPU use. A value not known counts against no machine.
 */
export function rankMachines<M extends RankCandidate>(
  tasks: BoardTask[],
  settings: TaskSettings,
  launches: readonly Pick<AgentLaunch, 'host' | 'status'>[],
  machines: readonly M[],
): MachineRank<M>[] {
  const ranks = machines.map((machine): MachineRank<M> => {
    const { id, name, stats } = machine;
    const load = machineLoad(tasks, settings, id);
    const waiting =
      tasks.filter((t) => t.host === id && t.column === 'inbox' && !t.launching && !t.error).length +
      launches.filter((l) => l.host === id && l.status === 'pending').length;
    let noRoom = roomOn(tasks, settings, machine);
    if (!noRoom && load.running + waiting >= load.limit)
      noRoom = {
        why: 'queue',
        text: `${name} no admite más: ${load.running} en curso y ${waiting} en espera, con un límite de ${load.limit}`,
        en: `what already waits on ${name} fills its limit of tasks (${load.running} running, ${waiting} waiting, limit ${load.limit})`,
      };
    const cpu = stats?.cpu === undefined ? undefined : Math.round(stats.cpu);
    const used = stats && memUse(stats);
    const mem = used === undefined ? undefined : Math.round(used);
    const busy = (cpu ?? 0) >= HIGH.cpu || (mem ?? 0) >= HIGH.mem;
    const group = !machine.connected ? 'unreachable' : noRoom ? 'waits' : busy ? 'loaded' : 'free';
    return { machine, group, running: load.running, waiting, limit: load.limit, ...(cpu !== undefined && { cpu }), ...(mem !== undefined && { mem }), ...(noRoom && { noRoom }) };
  });
  const share = (r: MachineRank<M>) => (r.running + r.waiting) / r.limit;
  return ranks.sort((a, b) => RANK_ORDER[a.group] - RANK_ORDER[b.group] || share(a) - share(b) || (a.cpu ?? 0) - (b.cpu ?? 0));
}
