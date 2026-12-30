// How the panel writes an OpenSpec change of a pane's repository: its tasks, its pull request,
// its review round and its open blockers, in that order and only those it has. The list's row,
// the «Pendientes» card and the hover tooltip all take their text from here.

import type { ChangeProgress } from './types.js';

/** Rounded down, so 100 only when every task is ticked. */
const percentDone = (tasks: NonNullable<ChangeProgress['tasks']>): number => Math.floor((tasks.done * 100) / tasks.total);

/** The share of a change's tasks done, «30 %», as a narrow window header shows it. */
export function taskPercent(tasks: NonNullable<ChangeProgress['tasks']>): string {
  return `${percentDone(tasks)} %`;
}

/** A change's task count with the share of it done, «7/23 (30 %)». */
export function taskProgress(tasks: NonNullable<ChangeProgress['tasks']>): string {
  return `${tasks.done}/${tasks.total} (${taskPercent(tasks)})`;
}

/** What a change's review says of it: «PR #74», «ronda 2/3», «1 bloqueante». */
function reviewFacts(change: ChangeProgress): string[] {
  const facts: string[] = [];
  const r = change.review;
  if (r?.pr) facts.push(`PR #${r.pr}`);
  if (r?.round) facts.push(`ronda ${r.round.n}/${r.round.of}`);
  if (r?.blockers) facts.push(`${r.blockers} ${r.blockers === 1 ? 'bloqueante' : 'bloqueantes'}`);
  return facts;
}

/** What is known of a change, each part as the panel writes it: its tasks, «7/23 (30 %)», and what its review says. */
export function changeFacts(change: ChangeProgress): string[] {
  return [...(change.tasks ? [taskProgress(change.tasks)] : []), ...reviewFacts(change)];
}

/** A change as the panel draws it: the bar of its progress and, beside it, the rest as text. */
export interface ChangeParts {
  /** Missing for a change with no progress, which has no bar. */
  progress?: { done: number; total: number; percent: number };
  /** Beside the bar, and '' with nothing else to say; with no bar, the whole line, «☑» first. */
  text: string;
}

/** `said`: as for changeLine. */
export function changeParts(change: ChangeProgress, said: readonly string[] = []): ChangeParts {
  const rest = reviewFacts(change)
    .filter((f) => !said.includes(f))
    .join(' · ');
  const { tasks } = change;
  return tasks ? { progress: { ...tasks, percent: percentDone(tasks) }, text: rest } : { text: `☑ ${rest || change.name}` };
}

/**
 * The change's line in the list and the cards: «☑ 7/23 (30 %) · PR #74 · ronda 2/3 · 1 bloqueante», or «☑ <name>» when nothing is known of it.
 * `said`: what stands beside the line already (the links of a task's card), which it leaves out.
 */
export function changeLine(change: ChangeProgress, said: readonly string[] = []): string {
  const facts = changeFacts(change).filter((f) => !said.includes(f));
  return `☑ ${facts.length ? facts.join(' · ') : change.name}`;
}
