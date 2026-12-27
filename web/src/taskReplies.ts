import { signal } from '@preact/signals';
import { useEffect } from 'preact/hooks';
import type { TaskAnswerRequest, TaskMessageRequest, TaskQuestion, TaskQuestionsResponse } from '../../shared/types';
import { askingPanes, paneKey, taskWindow } from '../../shared/board';
import { api } from './api';
import { hosts, tasks, toast } from './state';
import { asksNothing, holdAnswered, paneStates, sawQuestion, setAsksNothing } from './taskBoard';
import { draftOf, editDraft } from './taskDrafts';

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

/** The panes (paneKey) an answer or a text is on its way to. */
export const sending = signal<ReadonlySet<string>>(new Set());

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
    setAsksNothing([...asksNothing.peek()].filter((key) => keys.has(key)));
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
          for (const [key, q] of Object.entries(questions)) if (q) sawQuestion(key.slice(0, key.indexOf(' ')), q);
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
 * Sends to the agent of one of a task's panes, one thing at a time for the box of `kept`, so a
 * second press sends nothing. `taken` runs when the hub took it, before the task leaves who waits.
 */
async function send(
  id: string,
  { kept, from, path, body, taken, fingerprint }: { kept: string; from: ReplyError['from']; path: string; body: TaskAnswerRequest | TaskMessageRequest; taken: () => void; fingerprint?: string },
): Promise<void> {
  const key = paneKey(id, kept);
  if (sending.peek().has(key)) return;
  // The task waits for what the pane its card speaks for shows: what another one takes changes nothing of that.
  const was = spokenPane(id) === body.pane ? paneStates.peek().get(id) : undefined;
  sending.value = new Set(sending.peek()).add(key);
  clearReplyError(id, kept);
  try {
    await api(path, body);
    taken();
    holdAnswered(id, was, fingerprint === undefined ? undefined : { pane: body.pane, fingerprint });
    readSoon(REDRAW_MS);
  } catch (err) {
    const { status, message } = err as Error & { status?: number };
    if (status === 404) return toast(message, 'error');
    const error: ReplyError = { from, message: status ? message : 'El hub no responde: no se sabe si ha llegado', window: status === 502 };
    replyErrors.value = { ...replyErrors.peek(), [key]: error };
    setTimeout(() => replyErrors.peek()[key] === error && clearReplyError(id, kept), ERROR_MS);
    // «La pregunta ya no está»: what the card shows is old.
    if (status === 409) readSoon(0);
  } finally {
    const rest = new Set(sending.peek());
    rest.delete(key);
    sending.value = rest;
  }
}

/** Empties a box whose text the hub took, unless something else was written in it meanwhile. */
function clearSent(id: string, pane: string, from: ReplyError['from'], text: string): void {
  if (draftOf(id, pane)[from] === text) editDraft(id, pane, from === 'answer' ? { answer: '', answering: false } : { message: '' });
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

/**
 * Writes to the agent of `pane` what a box of the task holds: «Escríbele algo», or an answer whose
 * question is gone. `kept`: the pane the text was written for, another one once its agent is gone.
 */
export function writeToTask(id: string, pane: string, from: ReplyError['from'], kept = pane): void {
  const text = draftOf(id, kept)[from];
  if (!text.trim()) return;
  const body: TaskMessageRequest = { pane, text };
  void send(id, { kept, from, path: `/api/tasks/${id}/message`, body, taken: () => clearSent(id, kept, from, text) });
}
