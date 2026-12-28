import { signal } from '@preact/signals';
import { useEffect } from 'preact/hooks';
import type { TaskAnswerRequest, TaskAnswersRequest, TaskMessageRequest, TaskQuestion, TaskQuestionPages, TaskQuestionsResponse } from '../../shared/types';
import { askingPanes, paneKey, taskWindow } from '../../shared/board';
import { keepSentPages, pageDraft, requestAnswers, type PageDraft } from '../../shared/page-answers';
import { api } from './api';
import { hosts, tasks, toast } from './state';
import { holdAnswered, paneStates, sawQuestion } from './taskBoard';
import { draftOf, dropText, editDraft, editPages, pageTexts, textOf, type DraftText, type TaskDraft } from './taskDrafts';

// The questions of the agents of the board's tasks, and what the owner answers and writes to them
// (server/src/task-replies.ts). The card and the detail of a task read the same of it. All of it is
// kept by task and pane (paneKey): a window can have several agents.

const POLL_MS = 2000;
/** After an answer the agent takes a moment to draw its next question. */
const REDRAW_MS = 800;
/** How long the reason of a refusal stays in view, unless the owner does something first. */
const ERROR_MS = 20_000;

/** The question of each pane that waits for an answer (paneKey): null when it cannot be read, absent until it is. */
export const taskQuestions = signal<Record<string, TaskQuestion | null>>({});

/** The panes (paneKey) an answer or a text is on its way to, with the list of questions when their pages are. */
export const sending = signal<ReadonlyMap<string, string | undefined>>(new Map());

export interface ReplyError {
  /** Which box it is told by. */
  from: 'answer' | 'message';
  message: string;
  /** The window has to be looked at: something of it may have been typed. */
  window: boolean;
}

export const replyErrors = signal<Record<string, ReplyError | undefined>>({});

export function clearReplyError(id: string, pane: string): void {
  const key = paneKey(id, pane);
  if (replyErrors.peek()[key]) replyErrors.value = { ...replyErrors.peek(), [key]: undefined };
}

/** The pane a task's card speaks for, as the hub's snapshot has it now. */
function spokenPane(id: string): string | undefined {
  const t = tasks.peek().find((x) => x.id === id);
  return t ? taskWindow(t, hosts.peek().find((h) => h.id === t.host))?.pane?.id : undefined;
}

/** Reads the questions again before the next poll is due; nothing while nobody asks. */
let readSoon: (delay: number) => void = () => {};

/**
 * Keeps taskQuestions up to date while the board is on screen: polled while the page is visible
 * and some agent of a task is marked as waiting for an answer or a permission, and at once when one
 * starts to be. It follows the mark, not the board's state: an answered task is read too, so that
 * its agent's next question is seen.
 */
export function useTaskQuestions(): void {
  const asking = tasks.value
    .flatMap((t) => askingPanes(t, hosts.value.find((h) => h.id === t.host)).map((p) => paneKey(t.id, p.id)))
    .join('\n');
  useEffect(() => {
    // Who no longer asks keeps no question: its next one is another.
    const keys = new Set(asking.split('\n'));
    taskQuestions.value = Object.fromEntries(Object.entries(taskQuestions.peek()).filter(([key]) => keys.has(key)));
    if (!asking) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    /** The read that counts: an older one that answers late tells nothing. */
    let latest = 0;
    const poll = async () => {
      clearTimeout(timer);
      const mine = ++latest;
      if (document.visibilityState === 'visible') {
        try {
          const { questions } = await api<TaskQuestionsResponse>('/api/tasks/questions');
          if (stopped || mine !== latest) return;
          const read = keepSentPages(questions, taskQuestions.peek(), sending.peek());
          taskQuestions.value = read;
          for (const [key, q] of Object.entries(read)) if (q) sawQuestion(key.slice(0, key.indexOf(' ')), q);
        } catch {
          /* hub unreachable: try again on the next poll */
        }
      }
      if (!stopped && mine === latest) timer = setTimeout(poll, POLL_MS);
    };
    readSoon = (delay) => {
      latest++;
      clearTimeout(timer);
      timer = setTimeout(poll, delay);
    };
    void poll();
    document.addEventListener('visibilitychange', poll);
    return () => {
      stopped = true;
      readSoon = () => {};
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', poll);
    };
  }, [asking]);
}

interface Sent {
  kept: string;
  from: ReplyError['from'];
  path: string;
  body: TaskAnswerRequest | TaskAnswersRequest | TaskMessageRequest;
  taken: () => void;
  /** Of the question answered, or of the list of them. */
  fingerprint?: string;
  /** The list whose pages are sent. */
  list?: string;
  /** The hub refuses them for what one page has in the window, or lacks there: `unanswered`, it can then go without an answer. */
  refusedAt?: (page: number, unanswered: boolean) => void;
}

/**
 * Sends to the agent of one of a task's panes, one thing at a time for the box of `kept`, so a
 * second press sends nothing. `taken` runs when the hub took it, before the task leaves who waits.
 */
async function send(id: string, { kept, from, path, body, taken, fingerprint, list, refusedAt }: Sent): Promise<void> {
  const key = paneKey(id, kept);
  if (sending.peek().has(key)) return;
  // The task waits for what the pane its card speaks for shows: what another one takes changes nothing of that.
  const was = spokenPane(id) === body.pane ? paneStates.peek().get(id) : undefined;
  sending.value = new Map(sending.peek()).set(key, list);
  clearReplyError(id, kept);
  try {
    await api(path, body);
    taken();
    holdAnswered(id, was, fingerprint === undefined ? undefined : { pane: body.pane, fingerprint });
    readSoon(REDRAW_MS);
  } catch (err) {
    const { status, message, data } = err as Error & { status?: number; data?: { page?: number; unanswered?: boolean } };
    if (status === 404) return toast(message, 'error');
    if (data?.page !== undefined) refusedAt?.(data.page, !!data.unanswered);
    // Answers given half way are seen in the window.
    const error: ReplyError = { from, message: status ? message : 'El hub no responde: no se sabe si ha llegado', window: status === 502 || !!list };
    replyErrors.value = { ...replyErrors.peek(), [key]: error };
    setTimeout(() => replyErrors.peek()[key] === error && clearReplyError(id, kept), ERROR_MS);
    // «La pregunta ya no está»: what the card shows is old.
    if (status === 409) readSoon(0);
  } finally {
    const rest = new Map(sending.peek());
    rest.delete(key);
    sending.value = rest;
  }
}

/**
 * Whether an answer to the agent of a task's pane is half given: its text or that of a page, or the
 * ticks and the pages answered of what it still asks. It is what the card shows, so a text of
 * «Escríbele algo» does not count.
 */
export function halfAnswered(id: string, { pane, draft }: { pane: string; draft: TaskDraft }): boolean {
  const q = taskQuestions.value[paneKey(id, pane)];
  return (
    !!draft.answer.trim() ||
    pageTexts(draft).length > 0 ||
    (!!draft.ticks && q?.fingerprint === draft.ticks.fingerprint) ||
    (!!q?.pages && Object.keys(draft.pages?.[q.pages.fingerprint]?.answers ?? {}).length > 0)
  );
}

/** Empties a box whose text the hub took, unless something else was written in it meanwhile. */
function clearSent(id: string, pane: string, from: DraftText, text: string): void {
  if (textOf(draftOf(id, pane), from) === text) dropText(id, pane, from);
}

/** Answers the question of this pane and fingerprint: an option, a text or, with several answers, every ticked option and a text. */
export function answerTask(id: string, { pane, fingerprint }: Pick<TaskQuestion, 'pane' | 'fingerprint'>, answer: Pick<TaskAnswerRequest, 'options' | 'text'>): void {
  const body: TaskAnswerRequest = { pane, fingerprint, ...answer };
  const taken = () => {
    editDraft(id, pane, { ticks: undefined });
    // An option leaves alone what was being written: it has not been sent.
    if (answer.text !== undefined) clearSent(id, pane, 'answer', answer.text);
  };
  void send(id, { kept: pane, from: 'answer', path: `/api/tasks/${id}/answer`, body, taken, fingerprint });
}

/** Gives the agent of `pane` the answers to the questions it asks at once, all together. */
export function answerPages(id: string, pane: string, pages: TaskQuestionPages): void {
  const list = pages.fingerprint;
  const draft = draftOf(id, pane).pages?.[list];
  const answers = requestAnswers(pages, draft);
  // What goes out is kept as the owner's: a proposal typed before a stop would else look answered in the window.
  const held: Record<number, PageDraft | undefined> = { ...draft?.answers };
  // And what was to be taken off goes on being so, should the send stop before it is.
  const sent = new Set(draft?.sent);
  const went = answers.map((answer) => (answer && !('unanswered' in answer) ? answer : null));
  answers.forEach((answer, i) => {
    if (went[i]) held[i] = pageDraft(pages, draft, i);
    if (went[i] || (answer && 'unanswered' in answer && answer.unanswered === 'clear')) sent.add(i);
  });
  editPages(id, pane, list, (p) => ({ ...p, answers: held, sent: [...sent] }));
  const taken = () => {
    // A text in a closed box did not go: it stays, to be sent on its own.
    const unsent = Object.entries(held).flatMap(([i, page]) => (page?.text.trim() && !went[Number(i)]?.text ? [[i, { options: [], text: page.text, writing: false }]] : []));
    editPages(id, pane, list, () => ({ answers: Object.fromEntries(unsent) }));
  };
  const refusedAt = (page: number, unanswered: boolean) =>
    editPages(id, pane, list, (p) => ({ ...p, page, ...(unanswered ? { refused: [...(p.refused ?? []), page] } : {}) }));
  const body: TaskAnswersRequest = { pane, fingerprint: list, answers };
  void send(id, { kept: pane, from: 'answer', path: `/api/tasks/${id}/answers`, body, taken, fingerprint: list, list, refusedAt });
}

/**
 * Writes to the agent of `pane` what a box of the task holds: «Escríbele algo», or an answer whose
 * question is gone. `kept`: the pane the text was written for, another one once its agent is gone.
 */
export function writeToTask(id: string, pane: string, from: DraftText, kept = pane): void {
  const text = textOf(draftOf(id, kept), from);
  if (!text.trim()) return;
  const body: TaskMessageRequest = { pane, text };
  void send(id, { kept, from: from === 'message' ? 'message' : 'answer', path: `/api/tasks/${id}/message`, body, taken: () => clearSent(id, kept, from, text) });
}
