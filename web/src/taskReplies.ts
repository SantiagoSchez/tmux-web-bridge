import { signal } from '@preact/signals';
import { useEffect } from 'preact/hooks';
import type { TaskAnswerRequest, TaskMessageRequest, TaskQuestion, TaskQuestionsResponse } from '../../shared/types';
import { api } from './api';
import { toast } from './state';
import { asksNothing, holdAnswered, paneStates, sawQuestion, setAsksNothing } from './taskBoard';
import { draftOf, editDraft } from './taskDrafts';

// The questions of the agents of the board's tasks, and what the owner answers and writes to them
// (server/src/task-replies.ts). The card and the detail of a task read the same of it.

const POLL_MS = 2000;
/** After an answer the agent takes a moment to draw its next question. */
const REDRAW_MS = 800;
/** How long the reason of a refusal stays in view, unless the owner does something first. */
const ERROR_MS = 20_000;

/** The question of each task that waits for an answer: null when it cannot be read, absent until it is. */
export const taskQuestions = signal<Record<string, TaskQuestion | null>>({});

/** The tasks an answer or a text is on its way to. */
export const sending = signal<ReadonlySet<string>>(new Set());

export interface ReplyError {
  /** Which box it is told by. */
  from: 'answer' | 'message';
  message: string;
  /** The window has to be looked at: something of it may have been typed. */
  window: boolean;
}

export const replyErrors = signal<Record<string, ReplyError | undefined>>({});

export function clearReplyError(id: string): void {
  if (replyErrors.peek()[id]) replyErrors.value = { ...replyErrors.peek(), [id]: undefined };
}

/** Reads the questions again before the next poll is due; nothing while nobody asks. */
let readSoon: (delay: number) => void = () => {};

/**
 * Keeps taskQuestions up to date while the board is on screen: polled while the page is visible
 * and some task's window is marked as waiting for an answer or a permission, and at once when one
 * starts to be. It follows the mark, not the board's state: an answered task is read too, so that
 * its agent's next question is seen.
 */
export function useTaskQuestions(): void {
  const asking = [...paneStates.value]
    .filter(([, s]) => s?.state === 'question' || s?.state === 'permission')
    .map(([id]) => id)
    .join(' ');
  useEffect(() => {
    // Who no longer asks keeps no question: its next one is another.
    const ids = new Set(asking.split(' '));
    taskQuestions.value = Object.fromEntries(Object.entries(taskQuestions.peek()).filter(([id]) => ids.has(id)));
    setAsksNothing([...asksNothing.peek()].filter((id) => ids.has(id)));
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
          const { questions, answered } = await api<TaskQuestionsResponse>('/api/tasks/questions');
          if (stopped || mine !== latest) return;
          taskQuestions.value = questions;
          setAsksNothing(answered);
          for (const [id, q] of Object.entries(questions)) if (q) sawQuestion(id, q.fingerprint);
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

/**
 * Sends to a task's agent, one thing at a time for each task, so a second press sends nothing.
 * `taken` runs when the hub took it, before the task leaves who waits.
 */
async function send(id: string, from: ReplyError['from'], path: string, body: unknown, taken: () => void, fingerprint?: string): Promise<void> {
  if (sending.peek().has(id)) return;
  const was = paneStates.peek().get(id);
  sending.value = new Set(sending.peek()).add(id);
  clearReplyError(id);
  try {
    await api(path, body);
    taken();
    holdAnswered(id, was, fingerprint);
    readSoon(REDRAW_MS);
  } catch (err) {
    const { status, message } = err as Error & { status?: number };
    if (status === 404) return toast(message, 'error');
    const error: ReplyError = { from, message: status ? message : 'El hub no responde: no se sabe si ha llegado', window: status === 502 };
    replyErrors.value = { ...replyErrors.peek(), [id]: error };
    setTimeout(() => replyErrors.peek()[id] === error && clearReplyError(id), ERROR_MS);
    // «La pregunta ya no está»: what the card shows is old.
    if (status === 409) readSoon(0);
  } finally {
    const rest = new Set(sending.peek());
    rest.delete(id);
    sending.value = rest;
  }
}

/** Empties a box whose text the hub took, unless something else was written in it meanwhile. */
function clearSent(id: string, from: ReplyError['from'], text: string): void {
  if (draftOf(id)[from] === text) editDraft(id, from === 'answer' ? { answer: '', answering: false } : { message: '' });
}

/** Answers the question of this pane and fingerprint: an option, a text or, with several answers, every ticked option and a text. */
export function answerTask(id: string, { pane, fingerprint }: Pick<TaskQuestion, 'pane' | 'fingerprint'>, answer: Pick<TaskAnswerRequest, 'options' | 'text'>): void {
  const body: TaskAnswerRequest = { pane, fingerprint, ...answer };
  const taken = () => {
    editDraft(id, { ticks: undefined });
    // An option leaves alone what was being written: it has not been sent.
    if (answer.text !== undefined) clearSent(id, 'answer', answer.text);
  };
  void send(id, 'answer', `/api/tasks/${id}/answer`, body, taken, fingerprint);
}

/** Writes to the agent of that pane what a box of the task holds: «Escríbele algo», or an answer whose question is gone. */
export function writeToTask(id: string, pane: string, from: ReplyError['from']): void {
  const text = draftOf(id)[from];
  if (!text.trim()) return;
  const body: TaskMessageRequest = { pane, text };
  void send(id, from, `/api/tasks/${id}/message`, body, () => clearSent(id, from, text));
}
