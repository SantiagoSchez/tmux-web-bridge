import { computed, effect } from '@preact/signals';
import { boardOrder, inboxOrder, stepWaiting, taskState } from '../../shared/board';
import { hosts, taskDetail, tasks } from './state';

// The board as it stands now: each task's state and the order of its cards, by the rules of
// shared/board.ts, and the detail that is open over it. The header, the columns, the tabs and the
// detail read it from here.

/** Each task's state by its id; null for a task in Done and for a window that shows no agent state. */
export const taskStates = computed(() => new Map(tasks.value.map((t) => [t.id, taskState(t, hosts.value.find((h) => h.id === t.host))])));

/** The columns in the order they show their tasks, and those that wait for the owner, the most urgent first. */
export const boardView = computed(() => boardOrder(tasks.value, taskStates.value));

/** Each Inbox task's place in the queue, from 1, by its id. */
export const queuePlaces = computed(() => new Map(inboxOrder(tasks.value).map((t, i) => [t.id, i + 1])));

/** The tasks that waited when the open detail was opened, in their order: what its arrows walk (stepWaiting). */
let walked: readonly string[] = [];

/** Opens a task's detail, or shows it in the one already open. */
export function openDetail(id: string): void {
  if (taskDetail.peek() === null) walked = boardView.peek().waiting.map((t) => t.id);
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
