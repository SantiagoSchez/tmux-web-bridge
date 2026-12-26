import type { BoardTask, GitHubIssue, HostInfo, HostStatus, PaneInfo, PaneState, SessionInfo, TaskAddResult, TaskColumn, TaskOrigin, TaskSettings, TrelloCard, WindowInfo } from './types.js';

// The rules of the «Tareas» board that the hub applies and the panel shows: which Inbox
// task the queue launches next and why the others wait, the duplicate rule, the moves
// between columns, and how long Done keeps a task. Pure: the hub's TaskBoard
// (server/src/board.ts) feeds them its tasks, its settings and its machines.

export const DEFAULT_TASK_SETTINGS: TaskSettings = { maxRunning: 3, maxPerMachine: 2, paused: false };
export const TASK_LIMIT_MIN = 1;
export const TASK_LIMIT_MAX = 20;
/** The longest text the owner writes to a task's agent from the board, as an answer or as a message. */
export const TASK_TEXT_MAX = 10_000;
/** Done empties a task this long after it got there. */
export const DONE_KEEP_MS = 7 * 86_400_000;

const COLUMN_NAMES: Record<TaskColumn, string> = { inbox: 'Inbox', doing: 'Doing', done: 'Done' };

/** A column as the board names it. */
export function columnName(c: TaskColumn): string {
  return COLUMN_NAMES[c];
}

const isLimit = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= TASK_LIMIT_MIN && v <= TASK_LIMIT_MAX;

/** The board's settings from a saved value or a patch: each field kept from `previous` when missing or not valid. */
export function sanitizeTaskSettings(raw: unknown, previous: TaskSettings): TaskSettings {
  const r = raw && typeof raw === 'object' ? (raw as Partial<Record<keyof TaskSettings, unknown>>) : {};
  return {
    maxRunning: isLimit(r.maxRunning) ? r.maxRunning : previous.maxRunning,
    maxPerMachine: isLimit(r.maxPerMachine) ? r.maxPerMachine : previous.maxPerMachine,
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
 * What adding a task tells the owner, in the panel and in the extension: its place in the
 * Inbox, or where it launched and what its card or issue went through, or why it did not
 * launch; then the warnings of its card or issue.
 */
export function addedNotices(r: TaskAddResult, hostName: string): AddedNotice[] {
  const t = r.task;
  const out: AddedNotice[] = [];
  if (r.place !== undefined) out.push({ text: `En la cola de ${hostName}: puesto ${r.place} del Inbox`, kind: 'ok' });
  else if (t.column === 'doing' && t.window) {
    out.push({ text: `Lanzada en ${hostName} › ${t.window.space} · ventana «${t.window.windowName}»${r.followed ? ` · ${r.followed}` : ''}`, kind: 'ok' });
  } else if (t.error) out.push({ text: `No se ha podido lanzar: ${t.error.replace(/\.$/, '')}. Sigue en el Inbox.`, kind: 'error' });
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
 * account and Message-ID. Null for a task written by hand, which is no other task's work item.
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
  return `${originNoun(open.origin)} ya tiene una tarea en ${columnName(open.column)}`;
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
      return 'La tarea';
  }
}

/** A task counts against the limits from the moment it is launching until it reaches Done. */
export const running = (t: BoardTask): boolean => t.column === 'doing' || (t.column === 'inbox' && t.launching === true);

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
 * One check of the queue. It walks the Inbox in arrival order: a task with an error is
 * skipped; a task whose machine cannot take it now (offline, its account past a threshold,
 * at its limit) waits, and every later task of that machine waits for the same reason, so
 * each machine keeps its order; the first task that can run is the one to launch, unless the queue is paused or
 * at its global limit. A task being launched counts as Doing.
 */
export function planQueue(tasks: BoardTask[], settings: TaskSettings, machines: QueueMachine[]): QueuePlan {
  const plan: QueuePlan = { launch: null, waiting: {}, errors: {} };
  const active = tasks.filter(running);
  const full = active.length >= settings.maxRunning;
  for (const t of inboxOrder(tasks)) {
    if (t.launching) continue;
    if (t.error) continue;
    const error = taskError(t, machines);
    if (error) {
      plan.errors[t.id] = error;
      continue;
    }
    const m = machines.find((x) => x.id === t.host)!;
    const onIt = active.filter((x) => x.host === t.host).length;
    const reason = !m.connected
      ? `${m.name} no está conectada`
      : m.accountPast
        ? m.accountPast
        : onIt >= settings.maxPerMachine
          ? `${m.name} ya tiene ${onIt} tareas en curso, su límite`
          : null;
    if (reason) {
      plan.waiting[t.id] = reason;
      continue;
    }
    if (plan.launch) continue;
    if (settings.paused) plan.waiting[t.id] = 'La cola está en pausa';
    else if (full) plan.waiting[t.id] = `Hay ${active.length} tareas en curso, el límite`;
    else plan.launch = t.id;
  }
  return plan;
}

/** Why the owner cannot move a task to `to`, or null: Doing to Done and Done back to Doing only. */
export function moveProblem(t: BoardTask, to: 'doing' | 'done'): string | null {
  if (t.column === 'inbox') return 'Una tarea del Inbox pasa a Doing solo al lanzarse';
  if (t.column === to) return `La tarea ya está en ${columnName(to)}`;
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
 * `found` lists the tasks whose window shows up for the first time or again.
 */
export function windowChanges(tasks: BoardTask[], host: string, m: MachineWindows): { done: string[]; lost: string[]; found: string[] } {
  const out = { done: [] as string[], lost: [] as string[], found: [] as string[] };
  if (m.status !== 'ok') return out;
  for (const t of tasks) {
    if (t.column !== 'doing' || t.host !== host || !t.window) continue;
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

/** The ids of the tasks that have been in Done longer than DONE_KEEP_MS. */
export function expiredDone(tasks: BoardTask[], now: number): string[] {
  return tasks.filter((t) => t.column === 'done' && t.doneAt !== undefined && now - t.doneAt > DONE_KEEP_MS).map((t) => t.id);
}

// What the board says of a task: the state of its window, whether it waits for the owner, and
// the order of the cards. The panel only draws what these answer.

/** A task's state on the board. */
export type TaskState = 'launching' | 'queued' | 'failed' | 'question' | 'permission' | 'answered' | 'finished' | 'seen' | 'working' | 'lost' | 'offline';

/** A task's state and, when it is its window's and the hub saw it begin, since when (epoch ms). */
export interface TaskStatus {
  state: TaskState;
  since?: number;
}

/** A machine as taskState reads it, from the panel's snapshot. */
type TaskMachine = Pick<HostInfo, 'status' | 'sessions' | 'serverPid'>;

const PANE_STATES: Partial<Record<PaneState, TaskState>> = { question: 'question', attention: 'permission', done: 'finished', idle: 'seen', busy: 'working' };

/**
 * A task's window on its machine, with its space and, while it is there, its pane. Null when the
 * task has none, its machine does not answer, its window is lost or it is not there: a window id
 * names the task's window only on the tmux server it was launched on.
 */
export function taskWindow(t: Pick<BoardTask, 'window' | 'windowLost'>, machine: TaskMachine | undefined): { session: SessionInfo; window: WindowInfo; pane?: PaneInfo } | null {
  const w = t.window;
  if (!w || t.windowLost || machine?.status !== 'ok' || machine.serverPid === undefined || machine.serverPid !== w.serverPid) return null;
  for (const session of machine.sessions) {
    const window = session.windows.find((x) => x.id === w.window);
    if (window) return { session, window, pane: window.panes.find((p) => p.id === w.pane) };
  }
  return null;
}

/**
 * The state of a task in the Inbox or in Doing. In Doing it is that of its pane, or of its window
 * when the pane is gone or has none. Null for a task in Done, which has none, and for a window
 * that shows no agent state (no kit, or a shell or ssh in it).
 */
export function taskState(t: BoardTask, machine: TaskMachine | undefined): TaskStatus | null {
  if (t.column === 'done') return null;
  if (t.column === 'inbox') return { state: t.launching ? 'launching' : t.error ? 'failed' : 'queued' };
  if (machine?.status !== 'ok') return { state: 'offline' };
  const found = taskWindow(t, machine);
  if (!found) return { state: 'lost' };
  const { window, pane } = found;
  const shown = pane?.state ?? window.state;
  const state = shown ? PANE_STATES[shown] : undefined;
  if (!state) return null;
  const since = (pane?.state ? pane : window.panes.find((p) => p.state === shown))?.since;
  return since === undefined ? { state } : { state, since };
}

/**
 * The status the board shows for a task whose agent asks nothing any more while its window is still
 * marked as asking (`answered` of TaskQuestionsResponse): the mark outlived what was asked. It has no
 * time of its own, since the mark's is when the agent asked.
 */
export function withAnswered(status: TaskStatus | null, answered: boolean): TaskStatus | null {
  return answered && (status?.state === 'question' || status?.state === 'permission') ? { state: 'answered' } : status;
}

/** The states that wait for the owner, the most urgent first: a question before a permission, as their panes' PRIO. */
const WAITING: readonly TaskState[] = ['question', 'permission', 'finished', 'failed', 'lost'];

/** Whether a task in this state waits for the owner. */
export function waitsForOwner(state: TaskState): boolean {
  return WAITING.includes(state);
}

/** The tasks of each column as it shows them, and those that wait in the order of «Te esperan». */
export interface BoardOrder {
  inbox: BoardTask[];
  doing: BoardTask[];
  done: BoardTask[];
  waiting: BoardTask[];
}

/** How urgent the states of Doing that do not wait are: an answered one first, since its agent may be idle, and one with no state before the machines that do not answer. */
const calm = (state: TaskState | undefined): number => (state === 'answered' ? 0 : state === 'working' ? 1 : state === 'seen' ? 2 : state === 'offline' ? 4 : 3);

/**
 * The order of the board, from each task's state by its id (taskState). Who waits goes by
 * urgency and, inside each state, by who has waited longest: a state the hub did not see begin
 * before any it did, and tasks with no time of their own by when they got to their column. Each
 * column shows those first; then the Inbox follows the queue, Doing goes by the urgency of the
 * state, and Done, where nothing waits, starts with the last one that got there.
 */
export function boardOrder(tasks: BoardTask[], states: ReadonlyMap<string, TaskStatus | null>): BoardOrder {
  const status = (t: BoardTask) => states.get(t.id) ?? undefined;
  const rank = (t: BoardTask) => WAITING.indexOf(status(t)!.state);
  const entered = (t: BoardTask) => t.doingAt ?? t.addedAt;
  const waits = (t: BoardTask) => {
    const s = status(t);
    return t.column !== 'done' && s !== undefined && waitsForOwner(s.state);
  };
  const waiting = tasks.filter(waits).sort((a, b) => rank(a) - rank(b) || (status(a)!.since ?? 0) - (status(b)!.since ?? 0) || entered(a) - entered(b));
  const column = (c: TaskColumn, rest: BoardTask[]) => [...waiting.filter((t) => t.column === c), ...rest.filter((t) => !waits(t))];
  const doing = tasks.filter((t) => t.column === 'doing').sort((a, b) => calm(status(a)?.state) - calm(status(b)?.state) || entered(a) - entered(b));
  return {
    inbox: column('inbox', inboxOrder(tasks)),
    doing: column('doing', doing),
    done: tasks.filter((t) => t.column === 'done').sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0)),
    waiting,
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
