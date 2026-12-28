import { effect, signal } from '@preact/signals';
import type { AgentId } from '../../shared/agents';
import { paneKey } from '../../shared/board';
import type { PagesDraft } from '../../shared/page-answers';
import type { TaskTarget } from '../../shared/types';
import { tasks } from './state';

// What the owner is writing to the agents of the tasks, per task and pane (design D21), and the
// task of «Nueva tarea» not added yet: kept in memory while the panel is open, whatever is closed
// or left meanwhile (design D12).

export interface TaskDraft {
  /** The answer in the owner's words. */
  answer: string;
  /** Its box is open. */
  answering: boolean;
  /** The options ticked for the question of this fingerprint; another question starts from its own marks. */
  ticks?: { fingerprint: string; keys: string[] };
  /** The text for «Escríbele algo». */
  message: string;
  /** The pages of questions asked at once, by the fingerprint of their list: those of questions that are gone keep their texts. */
  pages?: Record<string, PagesDraft>;
}

/** Where a text of a draft is kept. */
export type DraftText = 'answer' | 'message' | { list: string; page: number };

export const textOf = (draft: TaskDraft, at: DraftText): string => (typeof at === 'string' ? draft[at] : (draft.pages?.[at.list]?.answers[at.page]?.text ?? ''));

/** The texts written in the pages of a draft. */
export const pageTexts = (draft: TaskDraft): { list: string; page: number }[] =>
  Object.entries(draft.pages ?? {}).flatMap(([list, { answers }]) => Object.entries(answers).flatMap(([page, held]) => (held?.text.trim() ? [{ list, page: Number(page) }] : [])));

const EMPTY: TaskDraft = { answer: '', answering: false, message: '' };

/** By paneKey, the one written last at the end. */
const drafts = signal<Record<string, TaskDraft>>({});

export const draftOf = (id: string, pane: string): TaskDraft => drafts.value[paneKey(id, pane)] ?? EMPTY;

export function editDraft(id: string, pane: string, part: Partial<TaskDraft>): void {
  const key = paneKey(id, pane);
  const { [key]: before = EMPTY, ...rest } = drafts.peek();
  drafts.value = { ...rest, [key]: { ...before, ...part } };
}

export function editPages(id: string, pane: string, list: string, change: (pages: PagesDraft) => PagesDraft): void {
  const { pages } = draftOf(id, pane);
  editDraft(id, pane, { pages: { ...pages, [list]: change(pages?.[list] ?? { answers: {} }) } });
}

export function setText(id: string, pane: string, at: DraftText, text: string): void {
  if (typeof at === 'string') return editDraft(id, pane, { [at]: text });
  editPages(id, pane, at.list, (pages) => ({ ...pages, answers: { ...pages.answers, [at.page]: { ...pages.answers[at.page]!, text } } }));
}

/** Empties a text, and closes the box of the one that has one. */
export function dropText(id: string, pane: string, at: DraftText): void {
  setText(id, pane, at, '');
  if (at === 'answer') editDraft(id, pane, { answering: false });
}

/** The drafts of a task's panes, the one written last at the end. */
export function draftsOf(id: string): { pane: string; draft: TaskDraft }[] {
  const of = paneKey(id, '');
  return Object.entries(drafts.value).flatMap(([key, draft]) => (key.startsWith(of) ? [{ pane: key.slice(of.length), draft }] : []));
}

/** «Nueva tarea» as it was left, while it has a text. */
export interface NewTaskDraft {
  prompt: string;
  /** Its folder and machine, with the name of the folder's row; missing while none is chosen. */
  place?: { host: string; target: TaskTarget; name: string };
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
  return Object.values(drafts.value).some((d) => d.answer.trim() || d.message.trim() || pageTexts(d).length) || added;
}

// A draft goes when its task leaves Doing.
effect(() => {
  const doing = tasks.value.filter((t) => t.column === 'doing').map((t) => paneKey(t.id, ''));
  const kept = Object.entries(drafts.peek()).filter(([key]) => doing.some((of) => key.startsWith(of)));
  if (kept.length < Object.keys(drafts.peek()).length) drafts.value = Object.fromEntries(kept);
});
