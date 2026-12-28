// The questions an agent asks at once: the list its machine publishes in the pane option
// `@agent_questions`, which the screen of the pane has to agree with before it is given as pages.

import { createHash } from 'node:crypto';
import type { AgentProvider, PageScreen } from '../../shared/agents.js';
import type { TaskQuestionPage, TaskQuestionPages } from '../../shared/types.js';

export interface Question {
  header?: string;
  text: string;
  /** None: the answer is a text. */
  options: string[];
  multiple: boolean;
  /** What the agent proposes: labels of its options, or the text of a question with none. */
  default?: string[];
}

export interface QuestionList {
  fingerprint: string;
  message?: string;
  questions: Question[];
}

/** A text as it compares with a screen's: without blanks nor the marks of an answer. */
const key = (text: string) => text.replace(/[\s✔✓]/g, '');

const isTexts = (value: unknown): value is string[] => Array.isArray(value) && value.every((v) => typeof v === 'string');
const isOptionalText = (value: unknown) => value === undefined || typeof value === 'string';

function isQuestion(value: unknown): value is Question {
  if (typeof value !== 'object' || value === null) return false;
  const q = value as Record<string, unknown>;
  return (
    isOptionalText(q.header) &&
    typeof q.text === 'string' &&
    key(q.text) !== '' &&
    isTexts(q.options) &&
    typeof q.multiple === 'boolean' &&
    (q.default === undefined || isTexts(q.default))
  );
}

/**
 * The list published in a pane's option, or null when it is not one: its value is whatever any program
 * of the machine wrote there. Nor is one with two questions that no screen could tell apart.
 */
export function readList(published: string, agent: AgentProvider): QuestionList | null {
  let value: unknown;
  try {
    value = JSON.parse(published);
  } catch {
    return null;
  }
  const { at, message, questions } = (value ?? {}) as Record<string, unknown>;
  if (typeof at !== 'number' || !isOptionalText(message) || !Array.isArray(questions) || questions.length < 2 || !questions.every(isQuestion)) return null;
  const told = questions.map((q) => JSON.stringify([agent.pages?.named ? q.header : null, key(q.text), q.options.map(key)]));
  if (new Set(told).size < told.length) return null;
  return { fingerprint: createHash('sha256').update(published).digest('hex'), message: message as string | undefined, questions };
}

/** Whether the rows over a menu end in a text, however it wraps. */
function endsWith(above: string[], text: string): boolean {
  const wanted = key(text);
  let found = '';
  for (let i = above.length - 1; i >= 0 && found.length < wanted.length; i--) found = key(above[i]!) + found;
  return found === wanted;
}

/** Whether a page on screen is that of a question. */
function matches(page: PageScreen, question: Question, named: boolean): boolean {
  if (named && key(page.name ?? '') !== key(question.header ?? '')) return false;
  if (!endsWith(page.above, question.text)) return false;
  const { options } = question;
  if (!options.length) return !page.prompt && !!page.field;
  // Its options and, after them, the row to answer in when there is one.
  return !!page.prompt && (page.rows.length === options.length || page.rows.length === options.length + 1) && options.every((o, i) => key(page.rows[i]!.label) === key(o));
}

/**
 * Which question's page a screen shows, or the step that confirms them all (`at` is then how many there
 * are, with no page), or null when it shows neither or cannot be told.
 */
export function locate(agent: AgentProvider, screen: string, list: QuestionList): { at: number; page: PageScreen | null } | null {
  const pages = agent.pages;
  if (!pages) return null;
  const found = list.questions.flatMap((q, at) => {
    const page = pages.read(screen, q.options);
    return page && matches(page, q, !!pages.named) ? [{ at, page }] : [];
  });
  if (found.length) return found.length === 1 ? found[0]! : null;
  return pages.confirm?.(screen, list.questions) ? { at: list.questions.length, page: null } : null;
}

/** A question as a page of the board, its options keyed by their place, from 1. */
function pageOf(q: Question, freeText: boolean): TaskQuestionPage {
  const options = q.options.map((label, i) => ({ key: String(i + 1), label }));
  const proposed = options.filter((o) => q.default?.includes(o.label)).map((o) => o.key);
  const initial = !options.length ? (q.default?.[0] ? { text: q.default[0] } : undefined) : proposed.length ? { options: proposed } : undefined;
  return { ...(q.header === undefined ? {} : { header: q.header }), text: q.text, options, multiple: q.multiple, freeText, ...(initial ? { initial } : {}) };
}

/**
 * What the page on screen starts with: the options marked or ticked there, over those the agent proposes.
 * None when its text is marked too: the card does not show that text, and the options alone would drop it.
 */
function initialShown({ pages }: AgentProvider, page: TaskQuestionPage, { rows, prompt }: PageScreen): string[] {
  if (rows[page.options.length]?.marked) return [];
  const marked = page.options.filter((_, i) => rows[i]!.marked).map((o) => o.key);
  // With several answers the boxes say them all, none of them ticked included.
  if (page.multiple || marked.length) return marked;
  const proposed = page.initial?.options ?? [];
  // Where the cursor hides the mark under it, one proposed that it is not on has none: it is no answer any more.
  return pages?.hidesCursorMark ? proposed.filter((key) => prompt!.choices[Number(key) - 1]?.selected) : proposed;
}

/** The questions published for a pane as its screen lets them be given, or null. */
export function shownPages(agent: AgentProvider, screen: string, published: string): TaskQuestionPages | null {
  const list = readList(published, agent);
  const found = list && locate(agent, screen, list);
  if (!found) return null;
  // Only the page in sight shows whether its row to answer in is known, and the others with options are drawn alike.
  const writable = !!agent.freeAnswer && (found.page?.prompt ? !!found.page.writeIn : true);
  const pages = list.questions.map((q) => pageOf(q, q.options.length ? writable : !!agent.freeAnswer));
  // A page with no options has nothing to mark.
  if (found.page && pages[found.at]!.options.length) {
    const { initial: _proposed, ...page } = pages[found.at]!;
    const options = initialShown(agent, pages[found.at]!, found.page);
    pages[found.at] = options.length ? { ...page, initial: { options } } : page;
  }
  return { fingerprint: list.fingerprint, at: found.at, ...(list.message === undefined ? {} : { message: list.message }), pages };
}
