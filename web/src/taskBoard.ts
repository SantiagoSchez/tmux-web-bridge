import { computed, effect, signal } from '@preact/signals';
import { boardOrder, DEFAULT_TASK_SETTINGS, machineLoad, queuePlaces as placesInQueue, stepWaiting, taskState, waitsForOwner, withAnswered, type TaskStatus } from '../../shared/board';
import { hosts, hubSettings, taskDetail, tasks } from './state';

// The board as it stands now: each task's state and the order of its cards, by the rules of
// shared/board.ts, and the detail that is open over it. The header, the columns, the tabs and the
// detail read it from here.

/** Each task's state by its id, as the hub's snapshot has it; null for a task in Done and for a window that shows no agent state. */
export const paneStates = computed(() => new Map(tasks.value.map((t) => [t.id, taskState(t, hosts.value.find((h) => h.id === t.host))])));

/** How long an answered task is left out of who waits while nothing says that its agent took the answer. */
const HELD_MS = 10_000;

/**
 * The tasks the hub just took an answer or a text for, left out of who waits on this device
 * (design D16): when it did, what their pane showed then and the question answered, if one was.
 */
interface Held {
  at: number;
  was: TaskStatus;
  fingerprint?: string;
}

const held = signal<ReadonlyMap<string, Held>>(new Map());

/** The tasks whose window is still marked as asking while their agent asks nothing any more, as the last read of the questions said (useTaskQuestions). */
export const asksNothing = signal<ReadonlySet<string>>(new Set());

/** Keeps them; the same ones again change nothing. */
export function setAsksNothing(ids: string[]): void {
  const now = asksNothing.peek();
  if (ids.length !== now.size || ids.some((id) => !now.has(id))) asksNothing.value = new Set(ids);
}

/**
 * Each task's state as the board shows it: one just answered from here works and, after that, one
 * whose mark outlived its question is answered (withAnswered).
 */
export const taskStates = computed(
  () =>
    new Map<string, TaskStatus | null>(
      [...paneStates.value].map(([id, status]) => {
        const hold = held.value.get(id);
        return [id, hold ? { state: 'working', since: hold.at } : withAnswered(status, asksNothing.value.has(id))];
      }),
    ),
);

const samePane = (a: TaskStatus | null | undefined, b: TaskStatus): boolean => a?.state === b.state && a.since === b.since;

function release(id: string, entry: Held): void {
  if (held.peek().get(id) !== entry) return;
  const rest = new Map(held.peek());
  rest.delete(id);
  held.value = rest;
}

/**
 * Leaves a task out of who waits until its pane changes state, its question is another one or
 * HELD_MS pass. `was`: its pane when the answer or the text was sent; with the fingerprint of the
 * question answered, when it was an answer.
 */
export function holdAnswered(id: string, was: TaskStatus | null | undefined, fingerprint?: string): void {
  if (!was || !waitsForOwner(was.state) || !samePane(paneStates.peek().get(id), was)) return;
  const entry: Held = { at: Date.now(), was, fingerprint };
  held.value = new Map(held.peek()).set(id, entry);
  setTimeout(() => release(id, entry), HELD_MS);
}

/** The question a task asks now: another one than the one answered brings the task back. */
export function sawQuestion(id: string, fingerprint: string): void {
  const entry = held.peek().get(id);
  if (entry?.fingerprint && entry.fingerprint !== fingerprint) release(id, entry);
}

effect(() => {
  const states = paneStates.value;
  for (const [id, entry] of held.peek()) if (!samePane(states.get(id), entry.was)) release(id, entry);
});

/** The columns in the order they show their tasks, and those that wait for the owner, the most urgent first. */
export const boardView = computed(() => boardOrder(tasks.value, taskStates.value));

/** Each Inbox task's place in the queue of its machine, from 1, by its id. */
export const queuePlaces = computed(() => placesInQueue(tasks.value));

/** A machine's tasks in course against its limit, as the board and its settings stand on this device. */
export const loadOf = (host: string) => machineLoad(tasks.value, hubSettings.value?.tasks ?? DEFAULT_TASK_SETTINGS, host);

/** The tasks that waited when the header or a card last opened the detail, in their order: what its arrows walk (stepWaiting). */
let walked: readonly string[] = [];

/**
 * Opens a task's detail from its card or from «Te esperan», over one already open too: the walk
 * starts again from who waits now. An arrow of the detail only sets `taskDetail`, which keeps it.
 */
export function openDetail(id: string): void {
  walked = boardView.peek().waiting.map((t) => t.id);
  taskDetail.value = id;
}

/** The task an arrow of the open detail opens from `from`, or null when no other one waits. */
export function detailStep(from: string, step: 1 | -1): string | null {
  return stepWaiting(walked, boardView.value.waiting.map((t) => t.id), from, step);
}

// A detail goes with its task, once that leaves the board.
effect(() => {
  if (taskDetail.value !== null && !tasks.value.some((t) => t.id === taskDetail.value)) taskDetail.value = null;
});
