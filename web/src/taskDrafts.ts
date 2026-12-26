import { effect, signal } from '@preact/signals';
import type { AgentId } from '../../shared/agents';
import type { TaskTarget } from '../../shared/types';
import { tasks } from './state';

// What the owner is writing to the agents of the tasks, per task, and the task of «Nueva tarea»
// not added yet: kept in memory while the panel is open, whatever is closed or left meanwhile
// (design D12).

export interface TaskDraft {
  /** The answer in the owner's words. */
  answer: string;
  /** Its box is open. */
  answering: boolean;
  /** The options ticked for the question of this fingerprint; another question starts from its own marks. */
  ticks?: { fingerprint: string; keys: string[] };
  /** The text for «Escríbele algo». */
  message: string;
}

const EMPTY: TaskDraft = { answer: '', answering: false, message: '' };

const drafts = signal<Record<string, TaskDraft>>({});

export const draftOf = (id: string): TaskDraft => drafts.value[id] ?? EMPTY;

export function editDraft(id: string, part: Partial<TaskDraft>): void {
  drafts.value = { ...drafts.peek(), [id]: { ...(drafts.peek()[id] ?? EMPTY), ...part } };
}

/** «Nueva tarea» as it was left, while it has a text. */
export interface NewTaskDraft {
  prompt: string;
  host: string;
  target?: TaskTarget;
  worktree: boolean;
  /** The worktree's name written by hand; missing, it follows the text. */
  name?: string;
  /** The base branch chosen, for the folder of this key. */
  base?: { key: string; branch: string };
  skip: boolean;
  /** The agent picked by hand; missing, it follows the folder. */
  agent?: AgentId;
}

export const newTaskDraft = signal<NewTaskDraft | null>(null);

/** «Nueva tarea» is being added: its form, also a reopened one, sends nothing else meanwhile. */
export const newTaskSending = signal(false);

/** Whether some text is waiting to be sent. */
export function unsentText(): boolean {
  const added = !!newTaskDraft.value?.prompt.trim();
  return Object.values(drafts.value).some((d) => d.answer.trim() || d.message.trim()) || added;
}

// A draft goes when its task leaves Doing.
effect(() => {
  const doing = new Set(tasks.value.filter((t) => t.column === 'doing').map((t) => t.id));
  const kept = Object.entries(drafts.peek()).filter(([id]) => doing.has(id));
  if (kept.length < Object.keys(drafts.peek()).length) drafts.value = Object.fromEntries(kept);
});
