import { computed } from '@preact/signals';
import { boardOrder, taskState } from '../../shared/board';
import { hosts, tasks } from './state';

// The board as it stands now: each task's state and the order of its cards, by the rules of
// shared/board.ts. The header, the columns, the tabs and the detail read it from here.

/** Each task's state by its id; null for a task in Done and for a window that shows no agent state. */
export const taskStates = computed(() => new Map(tasks.value.map((t) => [t.id, taskState(t, hosts.value.find((h) => h.id === t.host))])));

/** The columns in the order they show their tasks, and those that wait for the owner, the most urgent first. */
export const boardView = computed(() => boardOrder(tasks.value, taskStates.value));
