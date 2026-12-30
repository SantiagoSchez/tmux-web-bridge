import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { agentOf, inputBoxFree } from '../../shared/agents.js';
import { pasteSafe } from '../../shared/agent-messages.js';
import { askingPanes, finishedPanes, marksAsking, paneKey, TASK_TEXT_MAX, taskWindow } from '../../shared/board.js';
import type { BoardTask, PaneInfo, TaskAnswerRequest, TaskAnswersRequest, TaskMessageRequest, TaskPageAnswer, TaskPageUnanswered, TaskQuestionsResponse } from '../../shared/types.js';
import { markTurnsSeen } from './actions.js';
import { answerPages, answerQuestion, asksNothing, COPY_MODE, QuestionReader, TypedTexts, type PaneLocks } from './answers.js';
import { BoardError, type TaskBoard } from './board.js';
import type { TmuxExec } from './exec.js';
import type { HostMonitor } from './host.js';
import { pasteIntoBox } from './paste.js';
import type { TallWindows } from './tall-window.js';

// The routes of the «Agentes» board that read the question of a task's agent, answer it, write to it
// and count its finished turns as seen. Only the panel's own session uses them: they act on a window
// for the owner.

const BAD = 'petición inválida';
const TOO_LONG = `El texto no puede pasar de ${TASK_TEXT_MAX.toLocaleString('es-ES', { useGrouping: 'always' })} caracteres`;
const NOT_DOING = 'La tarea no está en marcha';
const OFFLINE = 'La máquina de la tarea no responde ahora';
const NO_WINDOW = 'La ventana de la tarea ya no está';
const NO_PANE = 'El agente de la tarea ya no está en ese panel';
const BUSY = 'Ya se está enviando algo a esa ventana';
const ASKING = 'Su agente está preguntando: contesta primero';
const NO_AGENT = 'La ventana no tiene un agente que pueda recibirlo';
const DRAFT = 'Hay algo escrito en su cuadro de texto';
const NO_BOX = 'No se ve su cuadro de texto: no puede recibirlo ahora';
const NOT_ANSWERED = 'No se ha podido dar la respuesta: revisa la ventana';
const NOT_SENT = 'No se ha podido enviar: revisa la ventana';
const NOT_SEEN = 'No se ha podido marcar como leída';
export const GONE_TASK = 'Esa tarea ya no está en el tablero';

export interface TaskRepliesDeps {
  board: Pick<TaskBoard, 'list' | 'heardQuestions'>;
  hosts: ReadonlyMap<string, HostMonitor>;
  locks: PaneLocks;
  windows: TallWindows;
}

/** Refuses a bearer token (an access token, a machine's agent token), which the panel never sends. */
export const panelOnly = {
  onRequest: async (req: FastifyRequest, reply: FastifyReply) => {
    if (/^\s*bearer\b/i.test(req.headers.authorization ?? '')) return reply.code(401).send({ error: 'Solo se puede desde el panel' });
  },
};

const isText = (v: unknown): v is string => typeof v === 'string';
const isPaneId = (v: unknown): v is string => isText(v) && /^%\d+$/.test(v);

/** Whether a task may type into that pane: a launched one only into its own, a session into any of its window with an agent. */
const takes = (task: BoardTask, pane: PaneInfo) => (task.origin.kind === 'session' ? !!agentOf(pane) : pane.id === task.window?.pane);

/** Whether it names a pane and what it showed. */
const isAbout = (body: Partial<TaskAnswerRequest>) => isPaneId(body.pane) && isText(body.fingerprint) && body.fingerprint !== '';

/** Whether it holds options, a text or both, as they are written. */
function isGiven(v: unknown): v is TaskPageAnswer {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return false;
  const { options, text } = v as TaskPageAnswer;
  return (options === undefined || (Array.isArray(options) && options.every(isText))) && (text === undefined || isText(text));
}

const isAnswer = (body: Partial<TaskAnswerRequest>): body is TaskAnswerRequest => isAbout(body) && isGiven(body);

const isUnanswered = (v: unknown): v is TaskPageUnanswered => isGiven(v) && !v.options && v.text === undefined && ['keep', 'clear'].includes((v as { unanswered?: string }).unanswered ?? '');

/** Whether it is the answer of one of the questions asked at once, or says that it goes without one. */
const isPage = (v: unknown) => v === null || (isGiven(v) && ('unanswered' in v ? isUnanswered(v) : true));

const isAnswers = (body: Partial<TaskAnswersRequest>): body is TaskAnswersRequest =>
  isAbout(body) && Array.isArray(body.answers) && body.answers.every(isPage) && body.answers.some((a) => a === null || !('unanswered' in a));

/** Pastes the owner's text into the empty input box of a pane's agent and submits it; the box is never emptied. */
async function writeTo(exec: TmuxExec, pane: PaneInfo, text: string): Promise<void> {
  const marked = marksAsking(pane.state);
  if (marked && !(await asksNothing(exec, pane))) throw new BoardError(ASKING, 409);
  if (pane.inMode) throw new BoardError(COPY_MODE, 409);
  const agent = agentOf(pane);
  // A marked pane that asks nothing any more has its box as free as a waiting one.
  if (!agent || !(marked || inputBoxFree(pane))) throw new BoardError(NO_AGENT, 409);
  const refusal = agent.commandRefusal?.(text);
  if (refusal) throw new BoardError(refusal, 409);
  const box = agent.readBox(await exec.run(['capture-pane', '-p', '-e', '-J', '-t', pane.id]));
  if (box !== 'empty') throw new BoardError(box === null ? NO_BOX : DRAFT, 409);
  let pasted = false;
  const sent = await pasteIntoBox(exec, pane.id, agent, text, { empty: false, waits: pane.state !== 'busy', pasting: () => (pasted = true) });
  // Without the paste, something was written in the box since it was read.
  if (!sent) throw pasted ? new BoardError(NOT_SENT, 502) : new BoardError(DRAFT, 409);
}

export function taskReplyRoutes(app: FastifyInstance, { board, hosts, locks, windows }: TaskRepliesDeps): void {
  const questions = new QuestionReader(windows);
  /** What was typed in the pages of each pane, by machine and pane. */
  const typedIn = new Map<string, { host: string; pane: string; texts: TypedTexts }>();

  /** The memory of a pane, once those of the panes and machines that are gone are dropped. */
  function typedTexts(host: string, pane: string): TypedTexts {
    for (const [key, kept] of typedIn) {
      const snapshot = hosts.get(kept.host)?.snapshot;
      // A machine that does not answer says nothing of its panes.
      const gone = !snapshot || (snapshot.status === 'ok' && !snapshot.sessions.some((s) => s.windows.some((w) => w.panes.some((p) => p.id === kept.pane))));
      if (gone) typedIn.delete(key);
    }
    const key = `${host} ${pane}`;
    const kept = typedIn.get(key) ?? { host, pane, texts: new TypedTexts() };
    typedIn.set(key, kept);
    return kept.texts;
  }

  /**
   * Types into the pane the panel showed of a task in Doing, as a poll made now shows it, with the
   * pane locked. `failed`: what the owner is told of a failure nothing else explains.
   */
  async function intoPane(id: string, paneId: string, failed: string, type: (exec: TmuxExec, pane: PaneInfo, host: string) => Promise<void>): Promise<void> {
    const task: BoardTask | undefined = board.list.find((t) => t.id === id);
    if (!task) throw new BoardError(GONE_TASK, 404);
    if (task.column !== 'doing') throw new BoardError(NOT_DOING, 409);
    const host = hosts.get(task.host);
    if (!host) throw new BoardError(NO_WINDOW, 409);
    const release = locks.take(host.id, paneId);
    if (!release) throw new BoardError(BUSY, 409);
    try {
      await host.refresh();
      if (host.snapshot.status !== 'ok') throw new BoardError(OFFLINE, 409);
      const found = taskWindow(task, host.snapshot);
      if (!found) throw new BoardError(NO_WINDOW, 409);
      const pane = found.window.panes.find((p) => p.id === paneId);
      if (!pane || !takes(task, pane)) throw new BoardError(NO_PANE, 409);
      await type(host.exec, pane, host.id);
      console.log(`[tareas] ${host.id} ${paneId}: escrito desde el tablero`);
    } catch (err) {
      if (err instanceof BoardError) throw err;
      console.warn(`[tareas] ${host.id} ${paneId}: ${(err as Error).message}`);
      throw new BoardError(failed, 502);
    } finally {
      // What the pane showed before is old.
      questions.forget(host.id, paneId);
      release();
    }
  }

  /**
   * Counts as seen every finished turn the task's card waits for, as a poll made now shows it. With
   * none, as after a first press or one on another device, it changes nothing.
   */
  async function seen(id: string): Promise<void> {
    const task: BoardTask | undefined = board.list.find((t) => t.id === id);
    if (!task) throw new BoardError(GONE_TASK, 404);
    const host = hosts.get(task.host);
    await host?.refresh();
    if (host?.snapshot.status !== 'ok') throw new BoardError(`${NOT_SEEN}: la máquina de la tarea no responde ahora`, 409);
    const panes = finishedPanes(task, host.snapshot).map((p) => p.id);
    if (!panes.length) return;
    try {
      await markTurnsSeen(host, panes);
    } catch (err) {
      console.warn(`[tareas] ${host.id} ${panes.join(' ')}: ${(err as Error).message}`);
      throw new BoardError(`${NOT_SEEN}: revisa la ventana`, 502);
    }
  }

  async function answered(reply: FastifyReply, done: Promise<void>) {
    try {
      await done;
      return { ok: true };
    } catch (err) {
      if (err instanceof BoardError) return reply.code(err.status).send({ error: err.message, page: err.page, unanswered: err.unanswered });
      throw err;
    }
  }

  app.get('/api/tasks/questions', panelOnly, async (): Promise<TaskQuestionsResponse> => {
    const waiting = board.list.flatMap((task) => {
      const host = hosts.get(task.host);
      return host ? askingPanes(task, host.snapshot).map((pane) => ({ key: paneKey(task.id, pane.id), host, pane })) : [];
    });
    const read = await Promise.all(
      waiting.map(async ({ key, host, pane }) => {
        const question = await questions.read(host.id, host.exec, pane);
        // One not read yet may still draw its menu.
        const nothing = question === null ? await questions.asksNothing(host.id, host.exec, pane) : undefined;
        return { key, question: question && { ...question, pane: pane.id }, nothing };
      }),
    );
    // Who asks nothing any more the board keeps on the task and tells every device; what was not read or could not be says nothing.
    board.heardQuestions(
      read.filter((p) => p.nothing).map((p) => p.key),
      read.filter((p) => p.question || p.nothing === false).map((p) => p.key),
    );
    return { questions: Object.fromEntries(read.flatMap((p) => (p.question === undefined ? [] : [[p.key, p.question]]))) };
  });

  app.post('/api/tasks/:id/seen', panelOnly, async (req, reply) => answered(reply, seen((req.params as { id: string }).id)));

  app.post('/api/tasks/:id/answer', panelOnly, async (req, reply) => {
    const body = (req.body ?? {}) as Partial<TaskAnswerRequest>;
    if (!isAnswer(body)) return reply.code(400).send({ error: BAD });
    if ((body.text?.length ?? 0) > TASK_TEXT_MAX) return reply.code(400).send({ error: TOO_LONG });
    const { id } = req.params as { id: string };
    // Read, ticked, written and sent in one hold: the question may not fit in its pane.
    const answering = (exec: TmuxExec, pane: PaneInfo, host: string) => windows.hold(host, exec, pane.id, (room) => answerQuestion(exec, pane, body, undefined, room));
    return answered(reply, intoPane(id, body.pane, NOT_ANSWERED, answering));
  });

  app.post('/api/tasks/:id/answers', panelOnly, async (req, reply) => {
    const body = (req.body ?? {}) as Partial<TaskAnswersRequest>;
    if (!isAnswers(body)) return reply.code(400).send({ error: BAD });
    if (body.answers.some((a) => a && 'text' in a && (a.text?.length ?? 0) > TASK_TEXT_MAX)) return reply.code(400).send({ error: TOO_LONG });
    const { id } = req.params as { id: string };
    // Every page in one hold: its window stays at one height while they are gone through.
    const answering = (exec: TmuxExec, pane: PaneInfo, host: string) => windows.hold(host, exec, pane.id, (room) => answerPages(exec, pane, body, typedTexts(host, pane.id), undefined, room));
    return answered(reply, intoPane(id, body.pane, NOT_ANSWERED, answering));
  });

  app.post('/api/tasks/:id/message', panelOnly, async (req, reply) => {
    const { pane, text } = (req.body ?? {}) as Partial<TaskMessageRequest>;
    if (!isPaneId(pane) || !isText(text) || !pasteSafe(text).trim()) return reply.code(400).send({ error: BAD });
    if (text.length > TASK_TEXT_MAX) return reply.code(400).send({ error: TOO_LONG });
    const { id } = req.params as { id: string };
    return answered(reply, intoPane(id, pane, NOT_SENT, (exec, pane) => writeTo(exec, pane, pasteSafe(text))));
  });
}
