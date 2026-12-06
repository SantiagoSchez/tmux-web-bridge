import type { BoardTask, HostStatus, TaskColumn, TaskOrigin, TaskSettings } from './types.js';

// The rules of the «Tareas» board that the hub applies and the panel shows: which Inbox
// task the queue launches next and why the others wait, the duplicate rule, the moves
// between columns, and how long Done keeps a task. Pure: the hub's TaskBoard
// (server/src/board.ts) feeds them its tasks, its settings and its machines.

export const DEFAULT_TASK_SETTINGS: TaskSettings = { maxRunning: 3, maxPerMachine: 2, paused: false };
export const TASK_LIMIT_MIN = 1;
export const TASK_LIMIT_MAX = 20;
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

/** What a card or an issue is known by on the board: a card by its id, an issue by its repository and number. */
export function taskKey(o: TaskOrigin): string {
  return o.kind === 'trello' ? `trello:${o.card}` : `github:${o.repo}#${o.number}`;
}

/** The task of the card or issue still in Inbox or Doing, if any: a second one is refused. */
export function openTaskOf(tasks: BoardTask[], origin: TaskOrigin): BoardTask | undefined {
  const key = taskKey(origin);
  return tasks.find((t) => t.column !== 'done' && taskKey(t.origin) === key);
}

/** Why a second task on the same card or issue is refused. */
export function duplicateError(open: BoardTask): string {
  const what = open.origin.kind === 'trello' ? 'La tarjeta' : 'El issue';
  return `${what} ya tiene una tarea en ${columnName(open.column)}`;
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

/** Why a task cannot launch at all (its machine or its folder is gone), or null. */
export function taskError(t: Pick<BoardTask, 'host' | 'target'>, machines: QueueMachine[]): string | null {
  const m = machines.find((x) => x.id === t.host);
  if (!m) return `La máquina «${t.host}» ya no está en el panel`;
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
