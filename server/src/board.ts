import { randomBytes } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { type AgentId, agentById, agentProblem } from '../../shared/agents.js';
import { duplicateError, expiredDone, inboxOrder, moveProblem, openTaskOf, ownTitle, planQueue, taskError, windowChanges, type MachineWindows, type QueueMachine } from '../../shared/board.js';
import { parseIssueRef } from '../../shared/github.js';
import type { BoardTask, ExtLaunchRequest, ExtLaunchResult, GitHubAfterLaunch, HostInfo, TaskAddResult, TaskEdit, TaskOrigin, TaskRequest, TaskSettings, TrelloAfterLaunch, WorkItemKind } from '../../shared/types.js';
import { branchNameProblem, worktreeNameProblem, worktreeWindowName } from '../../shared/worktree.js';
import { GitHubPullRequestError, type IssueRead } from './github.js';
import type { TaskItem } from './tasks.js';
import type { CardRead } from './trello.js';

// The «Tareas» board: tasks on Trello cards, GitHub issues and emails, and tasks written by hand,
// in Inbox, Doing and Done, kept in dataDir/tasks.json. The hub launches the Inbox on its own, in arrival order and within
// the limits of HubSettings.tasks (see planQueue in shared/board.ts), one task at a time, on
// every change and every 20 s; «Ejecutar ya» launches at once. A task is saved as launching
// before its launch, so a hub that stops in the middle never launches it twice. A launched
// task moves its card to Doing or assigns its issue; it reaches Done when the owner moves it,
// its window closes on the same tmux server, or its agent runs the kit's task-done command,
// and then its card goes to Done or its issue is closed. A task written by hand has nothing outside
// to move or close. Done keeps a task 7 days.

const FILE = 'tasks.json';
const TICK_MS = 20_000;
const MAX_TASKS = 200;
const MAX_PROMPT = 10_000;
const MAX_TITLE = 500;
const CARD_ID = /^[0-9a-f]{24}$/i;
const SHORT_LINK = /^[A-Za-z0-9]{8}$/;
const MAIL_ACCOUNT = /^[^\s@\x00-\x1f\x7f]+@[^\s@\x00-\x1f\x7f]+$/;
const MAIL_ACCOUNT_MAX = 254;
const MAIL_MESSAGE_ID_MAX = 998;
const MAIL_URL_MAX = 2048;
const CONTROL = /[\x00-\x1f\x7f]/;
const ALL_KINDS: readonly WorkItemKind[] = ['trello', 'github', 'mail', 'own'];
/** What an access token may add (/api/ext/tasks): only tasks on something outside twb. */
export const EXT_KINDS: readonly WorkItemKind[] = ['trello', 'github', 'mail'];

/** A refusal, with the HTTP status the route answers. */
export class BoardError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 404 | 409 | 502,
  ) {
    super(message);
  }
}

/** What the board needs from the rest of the hub. */
export interface BoardDeps {
  settings(): TaskSettings;
  machines(): QueueMachine[];
  /** The machine's last snapshot: its status, the pid of its tmux server and its windows. */
  snapshot(host: string): HostInfo | undefined;
  /** Opens the task's window on its machine; `item` resolves to the read card or issue (its title). Throws why it could not. */
  launch(host: string, req: Omit<ExtLaunchRequest, 'host'>, item: Promise<TaskItem | null>): Promise<ExtLaunchResult>;
  /** Throws (a setup error) when the panel has no account for this kind of origin; an email and a task written by hand need none. */
  ready(kind: WorkItemKind): void;
  trello: {
    readCard(id: string): Promise<CardRead>;
    afterLaunch(read: CardRead, r: Pick<ExtLaunchResult, 'hostName' | 'space' | 'windowName'>): Promise<TrelloAfterLaunch>;
    afterDone(id: string): Promise<string[]>;
  };
  github: {
    readForLaunch(repo: unknown, number: unknown): Promise<IssueRead>;
    afterLaunch(read: IssueRead, r: Pick<ExtLaunchResult, 'hostName' | 'space' | 'windowName'>): Promise<GitHubAfterLaunch>;
    afterDone(repo: string, number: number): Promise<string[]>;
  };
  now?: () => number;
}

const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

/** A snapshot as windowChanges reads it. */
function machineWindows(info: HostInfo): MachineWindows {
  return { status: info.status, serverPid: info.serverPid, windows: new Set(info.sessions.flatMap((s) => s.windows.map((w) => w.id))) };
}

/** An email's address in the mail client, as the board links to it: an absolute http: or https: URL. */
function mailUrl(raw: string): boolean {
  if (!raw || raw.length > MAIL_URL_MAX || CONTROL.test(raw)) return false;
  try {
    const { protocol } = new URL(raw);
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
}

/** A card, an issue, an email or a task written by hand as a request names it, or why it is not one. */
function parseOrigin(raw: unknown): TaskOrigin | string {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const title = str(o.title).replace(/[\x00-\x1f\x7f]+/g, ' ').slice(0, MAX_TITLE);
  if (o.kind === 'trello') {
    const board = (o.board && typeof o.board === 'object' ? o.board : {}) as Record<string, unknown>;
    const shortLink = str(o.shortLink);
    const idShort = o.idShort;
    if (!CARD_ID.test(str(o.card)) || !SHORT_LINK.test(shortLink) || !Number.isInteger(idShort) || (idShort as number) < 1 || !CARD_ID.test(str(board.id)) || str(o.url) !== `https://trello.com/c/${shortLink}`)
      return 'No se reconoce la tarjeta';
    if (!title) return 'Falta el título de la tarjeta';
    return { kind: 'trello', card: str(o.card), shortLink, idShort: idShort as number, board: { id: str(board.id), name: str(board.name).slice(0, MAX_TITLE) }, title, url: str(o.url) };
  }
  if (o.kind === 'github') {
    const ref = parseIssueRef(o.repo, o.number);
    if (!ref || str(o.url) !== `https://github.com/${ref.repo}/issues/${ref.number}`) return 'No se reconoce el issue';
    if (!title) return 'Falta el título del issue';
    return { kind: 'github', repo: ref.repo, number: ref.number, title, url: str(o.url) };
  }
  if (o.kind === 'mail') {
    const account = str(o.account).toLowerCase();
    const messageId = str(o.messageId).replace(/^<(.*)>$/, '$1');
    const url = str(o.url);
    if (!MAIL_ACCOUNT.test(account) || account.length > MAIL_ACCOUNT_MAX) return 'No se reconoce el correo';
    if (!messageId || messageId.length > MAIL_MESSAGE_ID_MAX || CONTROL.test(messageId) || !mailUrl(url)) return 'No se reconoce el correo';
    if (!title) return 'Falta el asunto del correo';
    return { kind: 'mail', account, messageId, title, url };
  }
  // Its title is never the caller's: parseTaskRequest takes it from the prompt.
  if (o.kind === 'own') return { kind: 'own', title: '' };
  return 'No se reconoce la tarea';
}

/** The fields an edit and a new task share, or why they are not valid. */
function parseFields(o: Record<string, unknown>): TaskEdit | string {
  const host = str(o.host);
  if (!host) return 'Falta la máquina';
  const t = (o.target && typeof o.target === 'object' ? o.target : {}) as Record<string, unknown>;
  const temp = t.temp !== undefined;
  if (temp && t.temp !== true) return 'El destino de la carpeta temporal no es válido';
  if (temp && (t.folder !== undefined || t.sub !== undefined)) return 'Una tarea va en una carpeta o en la carpeta temporal, no en las dos';
  const folder = str(t.folder);
  if (!temp && !folder) return 'Falta la carpeta';
  const sub = str(t.sub);
  const prompt = typeof o.prompt === 'string' ? o.prompt.trim() : '';
  if (prompt.length > MAX_PROMPT) return 'El prompt es demasiado largo';
  const worktree = str(o.worktree);
  if (temp && (worktree || str(o.base))) return 'Una tarea en una carpeta temporal no va en un worktree';
  const base = worktree ? str(o.base) : '';
  if (worktree) {
    const problem = worktreeNameProblem(worktree);
    if (problem) return problem;
  }
  if (base) {
    const problem = branchNameProblem(base);
    if (problem) return problem;
  }
  if (!prompt && !worktree) return 'Falta el prompt';
  const unknown = agentProblem(o.agent);
  if (unknown) return unknown;
  const out: TaskEdit = { host, target: temp ? { temp: true } : sub ? { folder, sub } : { folder }, prompt, skipPermissions: o.skipPermissions === true };
  if (o.agent !== undefined) out.agent = o.agent as AgentId;
  if (worktree) out.worktree = worktree;
  if (base) out.base = base;
  return out;
}

/** A request to add a task (POST /api/tasks, /api/ext/tasks), narrowed field by field, or why it is not valid. */
export function parseTaskRequest(raw: unknown): (TaskRequest & { origin: TaskOrigin }) | string {
  if (!raw || typeof raw !== 'object') return 'No se reconoce la tarea';
  const o = raw as Record<string, unknown>;
  const origin = parseOrigin(o.origin);
  if (typeof origin === 'string') return origin;
  const fields = parseFields(o);
  if (typeof fields === 'string') return fields;
  if (origin.kind === 'own') {
    origin.title = ownTitle(fields.prompt);
    // A new worktree is not enough: with no text there is nothing to do, and nothing to name it after.
    if (!origin.title) return 'Falta el prompt';
  }
  if (o.run !== 'queue' && o.run !== 'now') return 'Elige A la cola o Ejecutar ya';
  return { origin, ...fields, run: o.run };
}

/** An edit of an Inbox task (PATCH /api/tasks/:id), or why it is not valid. */
export function parseTaskEdit(raw: unknown): TaskEdit | string {
  if (!raw || typeof raw !== 'object') return 'No se reconoce la tarea';
  return parseFields(raw as Record<string, unknown>);
}

/**
 * Events: 'change' (BoardTask[]) after every save; 'launch' (BoardTask, ExtLaunchResult)
 * after each launch, for the activity.
 */
export class TaskBoard extends EventEmitter {
  private readonly file: string;
  private tasks: BoardTask[] = [];
  private timer: NodeJS.Timeout | null = null;
  private checking: Promise<void> | null = null;
  private again = false;

  constructor(
    dataDir: string,
    private readonly deps: BoardDeps,
  ) {
    super();
    this.file = join(dataDir, FILE);
    if (existsSync(this.file)) {
      try {
        const data = JSON.parse(readFileSync(this.file, 'utf8')) as { tasks?: unknown };
        if (!Array.isArray(data.tasks)) throw new Error('sin lista');
        this.tasks = data.tasks.filter((t): t is BoardTask => !!t && typeof t === 'object' && typeof (t as BoardTask).id === 'string' && typeof (t as BoardTask).column === 'string');
        // A task saved before agents were chosen (or with one this hub does not know) launched Claude Code, and still does.
        for (const t of this.tasks) if (!agentById(String(t.agent))) t.agent = 'claude';
      } catch {
        const aside = `${this.file}.corrupt-${this.now}`;
        renameSync(this.file, aside);
        console.warn(`[tareas] tasks.json ilegible: apartado en ${aside}, el tablero empieza vacío`);
      }
    }
    // The hub stopped while launching these: the window may be open already, so never again on its own.
    const interrupted = this.tasks.filter((t) => t.launching);
    for (const t of interrupted) {
      delete t.launching;
      t.error = 'El hub se reinició mientras la lanzaba: mira si su ventana se abrió antes de reintentarla';
    }
    if (interrupted.length) this.write();
  }

  private get now(): number {
    return this.deps.now?.() ?? Date.now();
  }

  /** Checks every 20 s; the first check is one interval after the start, once the machines have had their first poll. */
  start(): void {
    this.timer ??= setInterval(() => void this.check(), TICK_MS);
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  get list(): BoardTask[] {
    return this.tasks.map((t) => structuredClone(t));
  }

  private write(): void {
    const tmp = `${this.file}.tmp`;
    writeFileSync(tmp, JSON.stringify({ tasks: this.tasks }, null, 2), { mode: 0o600 });
    renameSync(tmp, this.file);
  }

  private save(): void {
    this.write();
    this.emit('change', this.list);
  }

  private find(id: string): BoardTask {
    const t = this.tasks.find((x) => x.id === id);
    if (!t) throw new BoardError('Esa tarea ya no está en el tablero', 404);
    return t;
  }

  private notLaunching(t: BoardTask): void {
    if (t.launching) throw new BoardError('Esa tarea se está lanzando', 409);
  }

  /** Why a task cannot go to that machine and folder, as a refusal. */
  private checkTarget(t: Pick<BoardTask, 'host' | 'target'>): void {
    const error = taskError(t, this.deps.machines());
    if (error) throw new BoardError(error, 400);
  }

  /** Throws why the board cannot take this new task now: a duplicate, a full board, no account, a target gone. */
  private admit(req: TaskRequest & { origin: TaskOrigin }): void {
    const open = openTaskOf(this.tasks, req.origin);
    if (open) throw new BoardError(duplicateError(open), 409);
    if (this.tasks.filter((t) => t.column !== 'done').length >= MAX_TASKS) throw new BoardError(`Como mucho ${MAX_TASKS} tareas sin terminar en el tablero`, 400);
    this.deps.ready(req.origin.kind);
    this.checkTarget(req);
  }

  /**
   * What adding a task reads from its origin before it is kept: a number that is a pull request
   * never reaches the board, and any other read failure lets the task in (its launch reads the
   * issue again and warns). Whether it read anything, so the board may have changed meanwhile.
   * A card is not read until its launch, and an email or a task written by hand never.
   */
  private async readOrigin(o: TaskOrigin): Promise<boolean> {
    switch (o.kind) {
      case 'github':
        try {
          await this.deps.github.readForLaunch(o.repo, o.number);
        } catch (err) {
          if (err instanceof GitHubPullRequestError) throw new BoardError(err.message, 400);
          throw err;
        }
        return true;
      case 'trello':
      case 'mail':
      case 'own':
        return false;
    }
  }

  /** A new task, of one of the `kinds` its caller may add: last in the Inbox, or launched at once with «Ejecutar ya». */
  async add(raw: unknown, kinds: readonly WorkItemKind[] = ALL_KINDS): Promise<TaskAddResult> {
    const req = parseTaskRequest(raw);
    if (typeof req === 'string') throw new BoardError(req, 400);
    if (!kinds.includes(req.origin.kind)) throw new BoardError('Las tareas escritas a mano solo se añaden desde el panel', 400);
    this.admit(req);
    if (await this.readOrigin(req.origin)) this.admit(req); // the board may have changed during the read
    const { run, ...fields } = req;
    const task: BoardTask = { ...fields, skipPermissions: fields.skipPermissions === true, agent: fields.agent ?? 'claude', id: randomBytes(6).toString('hex'), column: 'inbox', addedAt: this.now, warnings: [] };
    this.tasks.push(task);
    this.save();
    console.log(`[tareas] ${task.origin.title}: añadida ${run === 'now' ? 'para ejecutar ya' : 'a la cola'} en ${task.host}`);
    if (run === 'now') return this.launch(task);
    return { task: structuredClone(task), place: inboxOrder(this.tasks).findIndex((t) => t.id === task.id) + 1 };
  }

  /** A new machine, folder, prompt or worktree for an Inbox task: its error is cleared and it waits in the queue at its place again. */
  edit(id: string, raw: unknown): BoardTask {
    const t = this.find(id);
    this.notLaunching(t);
    if (t.column !== 'inbox') throw new BoardError('Solo se edita una tarea del Inbox', 409);
    const fields = parseTaskEdit(raw);
    if (typeof fields === 'string') throw new BoardError(fields, 400);
    // A task written by hand is named after its new text.
    const title = t.origin.kind === 'own' ? ownTitle(fields.prompt) : null;
    if (title === '') throw new BoardError('Falta el prompt', 400);
    this.checkTarget(fields);
    for (const k of ['worktree', 'base', 'error', 'waiting'] as const) delete t[k];
    Object.assign(t, fields);
    if (title) t.origin = { kind: 'own', title };
    this.save();
    return structuredClone(t);
  }

  /** «Ejecutar ya» on an Inbox task, or «Reintentar» on one that failed: launched at once, whatever the limits. */
  async run(id: string): Promise<BoardTask> {
    const t = this.find(id);
    this.notLaunching(t);
    if (t.column !== 'inbox') throw new BoardError('La tarea ya se ha lanzado', 409);
    this.checkTarget(t);
    return (await this.launch(t)).task;
  }

  /** Removes an Inbox or Done task; its card or issue is left as it is. */
  remove(id: string): void {
    const t = this.find(id);
    this.notLaunching(t);
    if (t.column === 'doing') throw new BoardError('Una tarea en Doing no se quita: pásala a Done', 409);
    this.tasks = this.tasks.filter((x) => x !== t);
    this.save();
  }

  /** Doing to Done, or Done back to Doing (which changes nothing in its card or issue). */
  async move(id: string, to: unknown): Promise<BoardTask> {
    if (to !== 'doing' && to !== 'done') throw new BoardError('Solo se pasa a Doing o a Done', 400);
    const t = this.find(id);
    const problem = moveProblem(t, to);
    if (problem) throw new BoardError(problem, 400);
    if (to === 'done') await this.done(t, 'a mano');
    else {
      t.column = 'doing';
      delete t.doneAt;
      // It starts over: only a window a poll sees again lets it reach Done by its window, so
      // a window closed while it was in Done never sends it back there, or its origin twice.
      delete t.windowSeen;
      t.windowLost = true;
      const info = this.deps.snapshot(t.host);
      if (info && windowChanges([t], t.host, machineWindows(info)).found.includes(t.id)) {
        delete t.windowLost;
        t.windowSeen = true;
      }
      this.save();
    }
    return structuredClone(t);
  }

  /** The kit's task-done notice from a pane: its Doing task reaches Done. Whether there was one. */
  async doneByPane(host: string, pane: string): Promise<boolean> {
    // tmux reuses pane ids on a new server: only a task launched on the current one, and not lost.
    const pid = this.deps.snapshot(host)?.serverPid;
    const t = this.tasks.find((x) => x.column === 'doing' && x.host === host && !x.windowLost && x.window?.pane === pane && pid !== undefined && x.window.serverPid === pid);
    if (!t) return false;
    await this.done(t, 'su agente la ha marcado');
    return true;
  }

  /** A machine's new poll: its tasks in Doing whose window closed reach Done, and the others learn whether their window is there. */
  async machineChanged(host: string, info: HostInfo): Promise<void> {
    const { done, lost, found } = windowChanges(this.tasks, host, machineWindows(info));
    if (!done.length && !lost.length && !found.length) return;
    for (const t of this.tasks) {
      if (lost.includes(t.id)) t.windowLost = true;
      if (found.includes(t.id)) {
        delete t.windowLost;
        t.windowSeen = true;
      }
    }
    if (lost.length || found.length) this.save();
    for (const id of done) {
      const t = this.tasks.find((x) => x.id === id);
      if (t?.column === 'doing') await this.done(t, 'se ha cerrado su ventana');
    }
  }

  private async done(t: BoardTask, why: string): Promise<void> {
    t.column = 'done';
    t.doneAt = this.now;
    delete t.windowLost;
    this.save();
    console.log(`[tareas] ${t.origin.title}: hecha (${why})`);
    const o = t.origin;
    let warnings: string[];
    switch (o.kind) {
      case 'trello':
        warnings = await this.deps.trello.afterDone(o.card);
        break;
      case 'github':
        warnings = await this.deps.github.afterDone(o.repo, o.number);
        break;
      case 'mail': // nothing outside the hub to tell
      case 'own':
        warnings = [];
        break;
    }
    if (!warnings.length) return;
    t.warnings = [...t.warnings, ...warnings];
    this.save();
  }

  /**
   * One check of the queue: empties Done of its old tasks, records why each Inbox task waits
   * or failed, and launches the one planQueue picks, then checks again. A call while one runs
   * makes it check once more when it ends instead of running beside it: the hub calls check()
   * on every change the rounds themselves save.
   */
  check(): Promise<void> {
    if (this.checking) {
      this.again = true;
      return this.checking;
    }
    this.checking = this.rounds();
    return this.checking;
  }

  /** The rounds of one check. The first waits a tick, so `checking` is set before a round saves anything. */
  private async rounds(): Promise<void> {
    await Promise.resolve();
    try {
      do {
        this.again = false;
        if (await this.round()) this.again = true;
      } while (this.again);
    } finally {
      this.checking = null;
    }
  }

  /** One pass of check(); whether it launched a task. */
  private async round(): Promise<boolean> {
    const before = JSON.stringify(this.tasks);
    const expired = expiredDone(this.tasks, this.now);
    if (expired.length) this.tasks = this.tasks.filter((t) => !expired.includes(t.id));
    const plan = planQueue(this.tasks, this.deps.settings(), this.deps.machines());
    for (const t of this.tasks) {
      if (t.column !== 'inbox' || t.launching) continue;
      if (plan.errors[t.id]) t.error = plan.errors[t.id];
      if (plan.waiting[t.id]) t.waiting = plan.waiting[t.id];
      else delete t.waiting;
    }
    if (JSON.stringify(this.tasks) !== before) this.save();
    const next = plan.launch ? this.tasks.find((t) => t.id === plan.launch) : undefined;
    if (!next) return false;
    await this.launch(next);
    return true;
  }

  /**
   * Launches an Inbox task: saved as launching first; the card is read while the window opens,
   * the issue before (a pull request launches nothing); then the task is in Doing and its card
   * or issue follows, or it is back in the Inbox with the error. Answers the task, and what
   * its card or issue went through.
   */
  private async launch(t: BoardTask): Promise<{ task: BoardTask; followed?: string }> {
    let followed: string | undefined;
    t.launching = true;
    delete t.error;
    delete t.waiting;
    this.save();
    const o = t.origin;
    // What follows the launch in the origin's own service: nothing for an email or a task written by hand.
    let after: (r: ExtLaunchResult) => Promise<TrelloAfterLaunch | GitHubAfterLaunch | null> = async () => null;
    try {
      let item: Promise<TaskItem | null>;
      switch (o.kind) {
        case 'trello': {
          const readCard = this.deps.trello.readCard(o.card);
          item = readCard.then((r) => (r.card ? { kind: 'trello', title: r.card.name } : null));
          after = async (r) => this.deps.trello.afterLaunch(await readCard, r);
          break;
        }
        case 'github': {
          const readIssue = await this.deps.github.readForLaunch(o.repo, o.number);
          item = Promise.resolve(readIssue.issue ? { kind: 'github', title: readIssue.issue.title } : null);
          after = (r) => this.deps.github.afterLaunch(readIssue, r);
          break;
        }
        case 'mail':
        case 'own':
          item = Promise.resolve({ kind: o.kind, title: o.title });
          break;
      }
      const req: Omit<ExtLaunchRequest, 'host'> = { target: t.target, prompt: t.prompt, name: t.worktree ? worktreeWindowName(t.worktree) : o.title };
      if (t.worktree) req.worktree = t.worktree;
      if (t.base) req.base = t.base;
      req.skipPermissions = t.skipPermissions;
      req.agent = t.agent;
      const r = await this.deps.launch(t.host, req, item);
      delete t.launching;
      delete t.windowSeen;
      delete t.windowLost;
      t.column = 'doing';
      t.doingAt = this.now;
      t.window = { session: r.session, space: r.space, window: r.window, windowName: r.windowName, pane: r.pane, serverPid: this.deps.snapshot(t.host)?.serverPid ?? null };
      t.warnings = r.notice ? [r.notice] : [];
      this.save();
      console.log(`[tareas] ${o.title}: lanzada en ${t.host} › ${r.space} (${r.window})`);
      this.emit('launch', structuredClone(t), r);
      const followUp = await after(r);
      if (followUp) {
        if ('movedTo' in followUp && followUp.movedTo) followed = `tarjeta movida a ${followUp.movedTo}`;
        if ('assigned' in followUp && followUp.assigned) followed = 'issue asignado';
        if (followUp.warnings.length) {
          t.warnings = [...t.warnings, ...followUp.warnings];
          this.save();
        }
      }
    } catch (err) {
      delete t.launching;
      t.error = (err as Error).message;
      this.save();
      console.log(`[tareas] ${o.title}: no se pudo lanzar (${t.error})`);
    }
    return followed ? { task: structuredClone(t), followed } : { task: structuredClone(t) };
  }
}
