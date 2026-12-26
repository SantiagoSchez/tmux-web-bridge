import { effect, signal } from '@preact/signals';
import { tasks } from './state';

// What the owner is writing to the agents of the tasks, per task: kept in memory while the panel
// is open, whatever is closed or left meanwhile (design D12).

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

/** Whether some text is waiting to be sent. */
export function unsentText(): boolean {
  return Object.values(drafts.value).some((d) => d.answer.trim() || d.message.trim());
}

// A draft goes when its task leaves Doing.
effect(() => {
  const doing = new Set(tasks.value.filter((t) => t.column === 'doing').map((t) => t.id));
  const kept = Object.entries(drafts.peek()).filter(([id]) => doing.has(id));
  if (kept.length < Object.keys(drafts.peek()).length) drafts.value = Object.fromEntries(kept);
});
