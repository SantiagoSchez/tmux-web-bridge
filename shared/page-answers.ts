// The answers the board holds for the questions an agent asks at once, page by page, until «Enviar»
// gives them all. A page with no answer here, before the one the window shows, is taken as answered there.

import type { TaskPageAnswer, TaskQuestion, TaskQuestionPages } from './types.js';

/** What the board holds of a page. */
export interface PageDraft {
  /** Option keys marked or ticked. */
  options: string[];
  text: string;
  /** The box of «Otra respuesta…» is open: its text counts only then. A page with no options has no button. */
  writing: boolean;
}

/** The pages of one list of questions, as the owner leaves them. */
export interface PagesDraft {
  /** The page in sight, the panel's own: it does not follow the window. */
  page?: number;
  answers: Record<number, PageDraft | undefined>;
}

/** What a page holds: what the owner left in it or, untouched, what it starts with, unless the window went past it. */
export function pageDraft({ at, pages }: TaskQuestionPages, draft: PagesDraft | undefined, i: number): PageDraft {
  const initial = i < at ? undefined : pages[i]!.initial;
  return draft?.answers[i] ?? { options: initial?.options ?? [], text: initial?.text ?? '', writing: false };
}

/** What the board answers a page with, or null. A page with one answer takes its text instead of an option. */
export function pageAnswer(pages: TaskQuestionPages, draft: PagesDraft | undefined, i: number): TaskPageAnswer | null {
  const { options, multiple } = pages.pages[i]!;
  const held = pageDraft(pages, draft, i);
  const text = (held.writing || !options.length) && held.text.trim() ? held.text : '';
  const marked = text && !multiple ? [] : held.options;
  if (!text && !marked.length) return null;
  return { ...(marked.length ? { options: marked } : {}), ...(text ? { text } : {}) };
}

/** Whether the board leaves a page as the window has it: an answer of the owner's always wins. */
export function answeredInWindow(pages: TaskQuestionPages, draft: PagesDraft | undefined, i: number): boolean {
  return i < pages.at && !pageAnswer(pages, draft, i);
}

/** The pages with no answer, neither here nor in the window. */
export function missingPages(pages: TaskQuestionPages, draft: PagesDraft | undefined): number[] {
  return pages.pages.flatMap((_, i) => (pageAnswer(pages, draft, i) || answeredInWindow(pages, draft, i) ? [] : [i]));
}

/** The page in sight before the owner goes to any. */
export function firstPage(pages: TaskQuestionPages, draft: PagesDraft | undefined): number {
  return missingPages(pages, draft)[0] ?? 0;
}

/** The page shown after marking the page `from`: the next one with no answer, round to the earlier ones, or itself. */
export function nextMissingPage(pages: TaskQuestionPages, draft: PagesDraft | undefined, from: number): number {
  const missing = missingPages(pages, draft).filter((i) => i !== from);
  return missing.find((i) => i > from) ?? missing[0] ?? from;
}

/** The answers of the request that sends them all: null for a page answered in the window. */
export function requestAnswers(pages: TaskQuestionPages, draft: PagesDraft | undefined): (TaskPageAnswer | null)[] {
  return pages.pages.map((_, i) => pageAnswer(pages, draft, i));
}

/**
 * The questions `read` from the hub, keeping the pages of each pane whose answers are being typed as
 * the board `shown` them when they were sent: meanwhile its window shows them half way, and the hub
 * leaves out a question it has not read yet. `sending` holds, by pane, the list on its way, if any.
 */
export function keepSentPages(
  read: Record<string, TaskQuestion | null>,
  shown: Record<string, TaskQuestion | null>,
  sending: ReadonlyMap<string, string | undefined>,
): Record<string, TaskQuestion | null> {
  const kept = { ...read };
  for (const [key, list] of sending) {
    const before = shown[key];
    if (list && before?.pages) kept[key] = before;
  }
  return kept;
}
