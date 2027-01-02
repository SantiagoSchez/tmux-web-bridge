import { randomBytes } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { type AgentId, agentById, agentOf, agentProblem } from '../../shared/agents.js';
import { askingPanes, boardColumn, cardTime, doneHeld, duplicateError, expiredDone, familyOf, isTempTarget, moveProblem, newSessions, openTaskOf, openWithAgent, ownTitle, LAUNCHING_MS, paneKey, planQueue, queuePlaces, settleColumns, taskAgents, taskError, taskState, taskWindow, windowChanges, withAnswered, withLaunching, withWriting, type MachineWindows, type QueueMachine, type SettledColumn } from '../../shared/board.js';
import { plainName } from '../../shared/agent-messages.js';
import { writingSince } from '../../shared/board-messages.js';
import { parseIssueRef } from '../../shared/github.js';
import type { AgentMessage, BoardColumn, BoardTask, ClearDoneResult, ExtLaunchRequest, ExtLaunchResult, ExtLaunchTarget, GitHubAfterLaunch, HostInfo, PaneInfo, PaneState, TaskAddResult, TaskEdit, TaskLink, TaskOrigin, TaskParent, TaskRequest, TaskSettings, TaskTarget, TrelloAfterLaunch, WindowInfo, WorkItemKind } from '../../shared/types.js';
import { branchNameProblem, worktreeNameProblem, worktreeWindowName } from '../../shared/worktree.js';
import { AgentTeamStore, type WindowRef } from './agent-store.js';
import { GitHubPullRequestError, type IssueRead } from './github.js';
import type { LaunchedAt, TaskItem } from './tasks.js';
import type { CardRead } from './trello.js';
import { untilTyped } from './until-typed.js';

// The «Agentes» board: tasks on Trello cards, GitHub issues and emails, and tasks written by hand,
// in Inbox, Doing and Done, kept in dataDir/tasks.json. The hub launches the Inbox on its own, in arrival order and within
// the limits of HubSettings.tasks (see planQueue in shared/board.ts), opening one window at a
// time without waiting for its agent to start, on every change and every 20 s; «Ejecutar ya»
// launches at once. A task is saved as launching before its launch, so a hub that stops in the
// middle never launches it twice, and it stays launching until its agent runs. A launched
// task moves its card to Doing or assigns its issue; it reaches Done when the owner moves it or
// its window closes on the same tmux server, and then its card goes to Done or its issue is
// closed. A task written by hand has nothing outside to move or close. Done keeps a task 7 days.
//
// Every window with an agent that no task holds has one of its own, a session: it starts in Doing,
// follows its window, reaches Done when the window or its agent is gone, tells nothing outside and
// is kept in dataDir/task-sessions.json. A task in Done whose agent is at work again goes back to
// Doing (see comesBack).
//
// The task of an agent's launch (agent-launcher.ts) is one more in the Inbox, its card naming the
// agent that launched it; it is kept in dataDir/agent-tasks.json.
//
// Each task also keeps the column its card is in and since when (see placeCards), so that every
// device shows the cards in one order.

const FILE = 'tasks.json';
/** The sessions, apart: a hub of an earlier version has no case for their kind, and never reads them. */
const SESSIONS_FILE = 'task-sessions.json';
/** The tasks of the agents' launches, apart too: a hub of an earlier version must not take them for its own. */
const AGENT_FILE = 'agent-tasks.json';
const TICK_MS = 20_000;
/** How often the machines' last snapshots are read again, and how long a window has no agent before the board believes it gone. */
const LOOK_MS = 5_000;
const GONE_MS = 30_000;
/** How long a tie between two windows waits for the cards of both. */
const TIE_MS = 10 * 60_000;
/** The pane states of an agent that works or asks. */
const AT_WORK: ReadonlySet<PaneState> = new Set(['busy', 'question', 'attention']);
const atWork = (p: PaneInfo): boolean => !!agentOf(p) && p.state !== null && AT_WORK.has(p.state);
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
    /** The page of the questions asked at once it is about, from 0. */
    readonly page?: number,
    /** That page went past in the window with no answer: it can be sent so. */
    readonly unanswered?: true,
  ) {
    super(message);
  }
}

/** What the board needs from the rest of the hub. */
export interface BoardDeps {
  settings(): TaskSettings;
  /** Where the ties between windows wait for their cards; the hub's one store, or one over the board's folder. */
  teams?: AgentTeamStore;
  machines(): QueueMachine[];
  /** The machine's last snapshot: its status, the pid of its tmux server and its windows. */
  snapshot(host: string): HostInfo | undefined;
  /** The agents' messages that wait for the owner: each one puts its sender's card in «Te esperan» (messagesChanged). */
  pendingMessages?(): readonly Pick<AgentMessage, 'at' | 'from' | 'status'>[];
  /** The repository of a task's folder, read on its machine (git.ts folderRepo); nothing when it has none. */
  repoOf?(host: string, target: TaskTarget): Promise<string | undefined>;
  /** The prompt the agent of a launch's task gets: the task's own, with what twb says before it. */
  agentPrompt?(task: BoardTask): Promise<string>;
  /**
   * Opens the task's window on its machine and answers once its agent runs; `item` resolves to the
   * read card or issue (its title). `onTyped` is told where the window is once the line that
   * starts the agent is typed into it. Throws why it could not.
   */
  launch(host: string, req: Omit<ExtLaunchRequest, 'host'>, item: Promise<TaskItem | null>, onTyped?: (at: LaunchedAt) => void): Promise<ExtLaunchResult>;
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

/** How long «Ejecutar ya» and «Reintentar» wait for their launch to answer: Chrome drops an extension's call at 30 s. */
export const ANSWER_MS = 25_000;

/** `up` resolves ANSWER_MS from now; `clear` it once nothing waits for that. */
function answerDue(): { up: Promise<void>; clear(): void } {
  let timer: NodeJS.Timeout | undefined;
  const up = new Promise<void>((resolve) => (timer = setTimeout(resolve, ANSWER_MS)));
  return { up, clear: () => clearTimeout(timer) };
}

const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

/** Why the card of an agent nobody launched from the board is neither edited nor launched. */
const OUTSIDE_THE_BOARD = 'Un agente abierto fuera del tablero no se edita ni se lanza';

/** What one of the board's files holds for these tasks. */
const serialize = (tasks: BoardTask[]): string => JSON.stringify({ tasks }, null, 2);

/** What a card keeps of the card that opened it: its id and its names. */
function parentOf({ id, host, window }: BoardTask): TaskParent {
  return { task: id, host, space: plainName(window!.space), windowName: plainName(window!.windowName) };
}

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

/** An origin a request names: any but a session, which the hub alone finds, and an agent's launch, which it alone adds. */
type NewOrigin = Exclude<TaskOrigin, { kind: 'agent' | 'session' }>;

/** A card, an issue, an email or a task written by hand as a request names it, or why it is not one. */
function parseOrigin(raw: unknown): NewOrigin | string {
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
export function parseTaskRequest(raw: unknown): (TaskRequest & { origin: NewOrigin }) | string {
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

/** What the hub makes a task of once a launch is accepted. */
export interface AgentTask {
  host: string;
  target: TaskTarget;
  title: string;
  prompt: string;
  worktree?: string;
  base?: string;
  agent: AgentId;
  /** For a launch in a space by its number: the session its window opens in while open. */
  space?: string;
}

/**
 * Events: 'change' (BoardTask[]) after every save; 'launch' (BoardTask, ExtLaunchResult)
 * after each launch, for the activity.
 */
export class TaskBoard extends EventEmitter {
  private readonly file: string;
  private readonly sessionsFile: string;
  private readonly agentFile: string;
  /** What each file holds, so that neither is written unless its tasks change. */
  private readonly written = new Map<string, string>();
  private tasks: BoardTask[] = [];
  private timer: NodeJS.Timeout | null = null;
  private looks: NodeJS.Timeout | null = null;
  /** The look for when a change a card waits for has lasted its second, or a launch is over (placeCards). */
  private settling: NodeJS.Timeout | null = null;
  private stopped = false;
  /** Since when each task's window has had no agent (agentGone), by its id: kept in memory, so a hub that restarts counts again. */
  private readonly gone = new Map<string, number>();
  /** Where each task's card is, and the change it waits for, by its id (placeCards). */
  private cards = new Map<string, SettledColumn>();
  private readonly teams: AgentTeamStore;
  private checking: Promise<void> | null = null;
  private again = false;
  /** The window of each task whose launch has typed its line there, while its agent starts. */
  private readonly typedInto = new Map<string, string>();

  constructor(
    dataDir: string,
    private readonly deps: BoardDeps,
  ) {
    super();
    this.file = join(dataDir, FILE);
    this.sessionsFile = join(dataDir, SESSIONS_FILE);
    this.agentFile = join(dataDir, AGENT_FILE);
    this.teams = deps.teams ?? new AgentTeamStore(dataDir);
    this.tasks = [
      ...this.read(this.file, 'el tablero empieza vacío'),
      ...this.read(this.sessionsFile, 'las tarjetas de los agentes abiertos se crean otra vez'),
      ...this.read(this.agentFile, 'las tareas de los lanzamientos de los agentes se pierden'),
    ];
    // The hub stopped while launching these: the window may be open already, so never again on its own.
    const interrupted = this.tasks.filter((t) => t.launching);
    for (const t of interrupted) {
      delete t.launching;
      t.error = 'El hub se reinició mientras la lanzaba: mira si su agente se abrió antes de reintentarla';
    }
    if (interrupted.length) this.write();
  }

  private get now(): number {
    return this.deps.now?.() ?? Date.now();
  }

  /** The tasks of one of the board's files; a damaged one is put aside, and `lost` says what that means. */
  private read(file: string, lost: string): BoardTask[] {
    let tasks: BoardTask[] = [];
    if (existsSync(file)) {
      try {
        const data = JSON.parse(readFileSync(file, 'utf8')) as { tasks?: unknown };
        if (!Array.isArray(data.tasks)) throw new Error('sin lista');
        tasks = data.tasks.filter((t): t is BoardTask => !!t && typeof t === 'object' && typeof (t as BoardTask).id === 'string' && typeof (t as BoardTask).column === 'string');
      } catch {
        const aside = `${file}.corrupt-${this.now}`;
        renameSync(file, aside);
        console.warn(`[tareas] ${basename(file)} ilegible: apartado en ${aside}, ${lost}`);
      }
    }
    this.written.set(file, serialize(tasks));
    // A task saved before agents were chosen (or with one this hub does not know) launched Claude Code, and still does.
    for (const t of tasks) if (!agentById(String(t.agent))) t.agent = 'claude';
    return tasks;
  }

  /** Checks every 20 s, and looks at the machines every 5 s; the first of each is one interval after the start, once the machines have had their first poll. */
  start(): void {
    this.stopped = false;
    this.timer ??= setInterval(() => void this.check(), TICK_MS);
    this.looks ??= setInterval(() => void this.look(), LOOK_MS);
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    if (this.looks) clearInterval(this.looks);
    this.timer = null;
    this.looks = null;
    this.stopped = true;
    this.lookAgain(undefined);
  }

  get list(): BoardTask[] {
    return this.tasks.map((t) => structuredClone(t));
  }

  private write(): void {
    this.put(this.file, this.tasks.filter((t) => t.origin.kind !== 'session' && t.origin.kind !== 'agent'));
    this.put(this.sessionsFile, this.tasks.filter((t) => t.origin.kind === 'session'));
    this.put(this.agentFile, this.tasks.filter((t) => t.origin.kind === 'agent'));
  }

  private put(file: string, tasks: BoardTask[]): void {
    const data = serialize(tasks);
    if (data === this.written.get(file)) return;
    const tmp = `${file}.tmp`;
    writeFileSync(tmp, data, { mode: 0o600 });
    renameSync(tmp, file);
    this.written.set(file, data);
  }

  private save(): void {
    this.placeCards();
    this.nameParents();
    this.write();
    this.emit('change', this.list);
  }

  /**
   * What a read of the questions (`GET /api/tasks/questions`) found of the agents whose mark asks, as
   * `paneKey`s: which ask nothing any more and which do. A pane in neither is one it could not tell
   * of, and keeps what was known. What changes is saved and told at once: it is all a device knows.
   */
  heardQuestions(nothing: readonly string[], asks: readonly string[]): void {
    const answered = new Set(nothing);
    const asking = new Set(asks);
    let news = false;
    for (const t of this.tasks) {
      for (const { id } of askingPanes(t, this.deps.snapshot(t.host))) {
        const key = paneKey(t.id, id);
        const known = !!t.unasked?.includes(id);
        if (known ? !asking.has(key) : !answered.has(key)) continue;
        t.unasked = known ? t.unasked!.filter((pane) => pane !== id) : [...(t.unasked ?? []), id];
        news = true;
      }
    }
    if (news) this.save();
  }

  /** Forgets the panes of `unasked` whose mark no longer asks, once their machine answers: the next one is another question. */
  private forgetUnasked(): void {
    for (const t of this.tasks) {
      if (!t.unasked) continue;
      const machine = this.deps.snapshot(t.host);
      if (t.column === 'doing' && machine?.status !== 'ok') continue;
      const marked = new Set(askingPanes(t, machine).map((p) => p.id));
      t.unasked = t.unasked.filter((pane) => marked.has(pane));
      if (!t.unasked.length) delete t.unasked;
    }
  }

  /** Saves and tells if anything of the tasks is no longer as in `before`, where their cards are included. */
  private saveChanges(before: string): void {
    this.placeCards();
    if (JSON.stringify(this.tasks) !== before) this.save();
  }

  /**
   * Keeps in each task the column its card is in and since when (`moved`, design D18), as a browser
   * that had heard all the hub knows would show it: a change counts once it has lasted a second, from
   * when it was first seen, and the hub looks again then, and when a launch is no longer recent
   * (withLaunching), so that its time reaches the browsers about when their cards move.
   */
  private placeCards(): void {
    this.forgetUnasked();
    const at = this.now;
    const was = new Map<string, SettledColumn>();
    const asked = new Map<string, BoardColumn>();
    /** When the first launch there is will no longer be recent: nothing else says so. */
    let launchOver = Infinity;
    const writing = writingSince(this.tasks, this.deps.pendingMessages?.() ?? []);
    for (const t of this.tasks) {
      // After a start of the hub, what it knew of a card is what its task has saved.
      const last = this.cards.get(t.id) ?? (t.moved && { column: t.moved.column, place: t.moved.at });
      const machine = this.deps.snapshot(t.host);
      const launched = withLaunching(t, taskState(t, machine), at);
      if (t.column === 'doing' && launched?.state === 'launching') launchOver = Math.min(launchOver, t.doingAt! + LAUNCHING_MS);
      const status = withWriting(t, withAnswered(t, taskWindow(t, machine)?.pane?.id, launched), writing.get(t.id));
      // Its machine does not answer and nothing is known of its card: it has no time yet.
      if (status?.state === 'offline' && !last) continue;
      if (last) was.set(t.id, last);
      asked.set(t.id, boardColumn(t, status, last?.column));
    }
    const inUse = new Set<string>(); // only a browser holds a card
    // First, a change that lasted its second, though the state may ask for another column by now.
    const lasted = settleColumns(was, new Map([...was].map(([id, c]) => [id, c.next?.column ?? c.column])), inUse, at).settled;
    this.record(was, lasted, at);
    const next = settleColumns(lasted, asked, inUse, at);
    this.cards = next.settled;
    this.record(lasted, this.cards, at);
    const lookAt = Math.min(next.lookAt ?? Infinity, launchOver);
    this.lookAgain(lookAt === Infinity ? undefined : lookAt - at);
  }

  /** The messages that wait are others (BoardDeps.pendingMessages): looks at the columns again. */
  messagesChanged(): void {
    this.saveChanges(JSON.stringify(this.tasks));
  }

  /** Sets the one look that waits for a change, in place of the one there was; none once stopped. */
  private lookAgain(ms: number | undefined): void {
    if (this.settling) clearTimeout(this.settling);
    this.settling = ms === undefined || this.stopped ? null : setTimeout(() => this.saveChanges(JSON.stringify(this.tasks)), ms).unref();
  }

  /** Writes in each task whose card got to another column that column and when: `before` and `after` are two looks of settleColumns. */
  private record(before: ReadonlyMap<string, SettledColumn>, after: ReadonlyMap<string, SettledColumn>, at: number): void {
    for (const t of this.tasks) {
      const column = after.get(t.id)?.column;
      if (!column || t.moved?.column === column) continue;
      const next = before.get(t.id)?.next;
      // One saved with no time is taken to be there since it got to its stage.
      t.moved = { column, at: !t.moved ? cardTime(t).at : next?.column === column ? next.since : at };
    }
  }

  /**
   * The window `child` was opened for the agent in `parent` (design D2): its card names that
   * agent's as its orchestrator, now or once both cards are there, within 10 minutes.
   */
  tie(child: WindowRef, parent: WindowRef): void {
    const before = JSON.stringify(this.tasks);
    this.teams.setTies([...this.teams.ties, { child, parent, createdAt: this.now }]);
    this.applyTies();
    this.saveChanges(before);
  }

  /** Takes a card out of its family («Separar»): the agents it opened stay with it. */
  separate(id: string): BoardTask {
    const t = this.find(id);
    if (!t.parent) throw new BoardError('A esa tarea no la ha abierto ningún agente', 409);
    delete t.parent;
    t.separated = true;
    this.save();
    return structuredClone(t);
  }

  /** The card of a window: the one not in Done when there are several. */
  private cardOn({ host, serverPid, window }: WindowRef): BoardTask | undefined {
    const on = this.tasks.filter((t) => t.host === host && t.window?.window === window && (t.window.serverPid === serverPid || t.window.serverPid === null));
    return on.find((t) => t.column !== 'done') ?? on[0];
  }

  /** Makes the pending ties whose cards are there, and drops those that waited too long. */
  private applyTies(): void {
    const left = this.teams.ties.filter((tie) => {
      if (this.now - tie.createdAt > TIE_MS) return false;
      const child = this.cardOn(tie.child);
      const parent = this.cardOn(tie.parent);
      if (!child || !parent) return true;
      // Never its own orchestrator, nor an agent below it.
      if (!child.parent && !child.separated && !familyOf(this.tasks, child.id).includes(parent) && !this.under(parent, child)) child.parent = parentOf(parent);
      return false;
    });
    this.teams.setTies(left);
  }

  /**
   * Whether the window of `card` is that of an agent above `t`, by the names kept: a message of an
   * agent may open the closed window of its orchestrator again, which must stay on top.
   */
  private under(t: BoardTask, { host, window }: BoardTask): boolean {
    const space = plainName(window!.space);
    const windowName = plainName(window!.windowName);
    const seen = new Set<string>();
    for (let up = t.parent; up && !seen.has(up.task); up = this.tasks.find((x) => x.id === up!.task)?.parent) {
      if (up.host === host && up.space === space && up.windowName === windowName) return true;
      seen.add(up.task);
    }
    return false;
  }

  /** Keeps in each card the names its orchestrator's card shows now; they stay once that card is gone. */
  private nameParents(): void {
    for (const t of this.tasks) {
      const parent = t.parent && this.tasks.find((x) => x.id === t.parent!.task);
      if (parent?.window) t.parent = parentOf(parent);
    }
  }

  private find(id: string): BoardTask {
    const t = this.tasks.find((x) => x.id === id);
    if (!t) throw new BoardError('Esa tarea ya no está en el tablero', 404);
    return t;
  }

  /** A session is what a window shows: there is nothing in it to write, and it is running already. */
  private notSession(t: BoardTask): void {
    if (t.origin.kind === 'session') throw new BoardError(OUTSIDE_THE_BOARD, 400);
  }

  private notLaunching(t: BoardTask): void {
    if (t.launching) throw new BoardError('Esa tarea se está lanzando', 409);
  }

  /** Why a task cannot go to that machine and folder, as a refusal. */
  private checkTarget(t: Pick<BoardTask, 'host' | 'target'>): void {
    const error = taskError(t, this.deps.machines());
    if (error) throw new BoardError(error, 400);
  }

  /** Throws why the board cannot take this new task now: a duplicate, no account, a target gone. */
  private admit(req: TaskRequest & { origin: NewOrigin }): void {
    const open = openTaskOf(this.tasks, req.origin);
    if (open) throw new BoardError(duplicateError(open), 409);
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
      case 'agent': // no request names one, nor a session
      case 'session':
        return false;
    }
  }

  /**
   * A new task, of one of the `kinds` its caller may add: last in the Inbox, or launched at once
   * with «Ejecutar ya», which answers within ANSWER_MS (see launchBy).
   */
  async add(raw: unknown, kinds: readonly WorkItemKind[] = ALL_KINDS): Promise<TaskAddResult> {
    const req = parseTaskRequest(raw);
    if (typeof req === 'string') throw new BoardError(req, 400);
    if (!kinds.includes(req.origin.kind)) throw new BoardError('Las tareas escritas a mano solo se añaden desde el panel', 400);
    // Counted from the call: what is read before the launch is part of what its caller waits.
    const due = req.run === 'now' ? answerDue() : undefined;
    try {
      return await this.addAdmitted(req, due?.up);
    } finally {
      due?.clear();
    }
  }

  private async addAdmitted(req: TaskRequest & { origin: NewOrigin }, due: Promise<void> | undefined): Promise<TaskAddResult> {
    this.admit(req);
    if (await this.readOrigin(req.origin)) this.admit(req); // the board may have changed during the read
    const { run, ...fields } = req;
    const task: BoardTask = { ...fields, skipPermissions: fields.skipPermissions === true, agent: fields.agent ?? 'claude', id: randomBytes(6).toString('hex'), column: 'inbox', addedAt: this.now, warnings: [] };
    this.tasks.push(task);
    this.save();
    this.readRepo(task);
    console.log(`[tareas] ${task.origin.title}: añadida ${run === 'now' ? 'para ejecutar ya' : 'a la cola'} en ${task.host}`);
    if (due) return this.launchBy(task, due);
    return { task: structuredClone(task), place: queuePlaces(this.tasks).get(task.id) };
  }

  /**
   * The task of an accepted launch of the agent in `from`: last in the Inbox, its card naming that
   * agent's from then on, and never skipping permissions. The queue launches it as any other.
   */
  addFromAgent({ title, ...fields }: AgentTask, from: WindowRef | null): BoardTask {
    this.checkTarget(fields);
    const parent = from && this.cardOn(from);
    const task: BoardTask = {
      ...fields,
      origin: { kind: 'agent', title },
      skipPermissions: false,
      ...(parent && { parent: parentOf(parent) }),
      id: randomBytes(6).toString('hex'),
      column: 'inbox',
      addedAt: this.now,
      warnings: [],
    };
    this.tasks.push(task);
    this.save();
    this.readRepo(task);
    console.log(`[tareas] ${title}: añadida a la cola en ${task.host}, pedida por un agente`);
    return structuredClone(task);
  }

  /** A new machine, folder, prompt or worktree for an Inbox task: its error is cleared and it waits in the queue at its place again. */
  edit(id: string, raw: unknown): BoardTask {
    const t = this.find(id);
    this.notSession(t);
    this.notLaunching(t);
    if (t.column !== 'inbox') throw new BoardError('Solo se edita una tarea en cola', 409);
    const fields = parseTaskEdit(raw);
    if (typeof fields === 'string') throw new BoardError(fields, 400);
    // A task written by hand is named after its new text.
    const title = t.origin.kind === 'own' ? ownTitle(fields.prompt) : null;
    if (title === '') throw new BoardError('Falta el prompt', 400);
    this.checkTarget(fields);
    // The space the launch named is one of that machine, for work in that folder.
    if (fields.host !== t.host || JSON.stringify(fields.target) !== JSON.stringify(t.target)) delete t.space;
    for (const k of ['worktree', 'base', 'error', 'waiting', 'repo'] as const) delete t[k];
    Object.assign(t, fields);
    if (title) t.origin = { kind: 'own', title };
    this.save();
    this.readRepo(t);
    return structuredClone(t);
  }

  /** «Ejecutar ya» on an Inbox task, or «Reintentar» on one that failed: launched at once, whatever the limits. */
  async run(id: string): Promise<BoardTask> {
    const t = this.find(id);
    this.notSession(t);
    this.notLaunching(t);
    if (t.column !== 'inbox') throw new BoardError('La tarea ya se ha lanzado', 409);
    this.checkTarget(t);
    const due = answerDue();
    try {
      return (await this.launchBy(t, due.up)).task;
    } finally {
      due.clear();
    }
  }

  /**
   * The launch a call asked for: how it ended or, once its answer is due, the task as it stands,
   * still launching. The launch goes on by itself, and the board shows how it ends.
   */
  private launchBy(t: BoardTask, due: Promise<void>): Promise<{ task: BoardTask; followed?: string }> {
    return Promise.race([this.launch(t), due.then(() => ({ task: structuredClone(t) }))]);
  }

  /**
   * Reads the repository of a task's folder for its card, without holding up who asked; a machine
   * that cannot answer leaves it for the pane of its window to say.
   */
  private readRepo({ id, host, target }: BoardTask): void {
    void this.deps.repoOf?.(host, target).then(
      (repo) => {
        const t = this.tasks.find((x) => x.id === id);
        // Removed or edited while it was read: it has another read of its own, or needs none.
        if (!repo || !t || t.host !== host || JSON.stringify(t.target) !== JSON.stringify(target)) return;
        t.repo = repo;
        this.save();
      },
      () => {},
    );
  }

  /** Keeps the links the hub found for a task (task-links.ts): no request writes them. */
  setLinks(id: string, links: TaskLink[]): void {
    const t = this.tasks.find((x) => x.id === id);
    if (!t || JSON.stringify(t.links ?? []) === JSON.stringify(links)) return;
    if (links.length) t.links = links;
    else delete t.links;
    this.save();
  }

  /** Removes an Inbox or Done task; its card or issue is left as it is. */
  remove(id: string): void {
    const t = this.find(id);
    this.notLaunching(t);
    if (t.column === 'doing') throw new BoardError('Una tarea en marcha no se quita: márcala como hecha', 409);
    // Gone from the board, its window would get a session at the next poll.
    if (t.column === 'done' && openWithAgent(t, this.deps.snapshot(t.host))) throw new BoardError('Su agente sigue abierto: ciérralo antes de quitarla', 409);
    this.tasks = this.tasks.filter((x) => x !== t);
    this.save();
  }

  /** «Limpiar» of «Hechas»: removes, among `ids`, the tasks in Done that nothing holds (doneHeld), and counts those that stay. */
  clearDone(ids: unknown): ClearDoneResult {
    if (!Array.isArray(ids) || !ids.every((id) => typeof id === 'string')) throw new BoardError('Falta la lista de las tareas que quitar', 400);
    const asked = new Set<string>(ids);
    const result: ClearDoneResult = { removed: 0, open: 0, offline: 0 };
    const gone = new Set<BoardTask>();
    for (const t of this.tasks) {
      if (t.column !== 'done' || !asked.has(t.id)) continue;
      const held = doneHeld(t, this.deps.snapshot(t.host));
      if (held) result[held]++;
      else gone.add(t);
    }
    if (!gone.size) return result;
    this.tasks = this.tasks.filter((t) => !gone.has(t));
    this.save();
    return { ...result, removed: gone.size };
  }

  /** Doing to Done, or Done back to Doing (which changes nothing in its card or issue). */
  async move(id: string, to: unknown): Promise<BoardTask> {
    if (to !== 'doing' && to !== 'done') throw new BoardError('Una tarea solo se puede marcar como hecha o reabrir', 400);
    const t = this.find(id);
    const problem = moveProblem(t, to);
    if (problem) throw new BoardError(problem, 400);
    if (to === 'done') await this.done(t, 'a mano');
    else if (t.origin.kind === 'session') {
      const info = this.deps.snapshot(t.host);
      // A session is nothing but its window: closed, there is nothing to take up again.
      if (!taskWindow(t, info)) throw new BoardError('Su agente ya no está abierto', 409);
      this.backToDoing(t);
      this.save();
    } else {
      this.backToDoing(t);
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

  /** A task in Done is in Doing again, with nothing kept of what its window showed while it was there. */
  private backToDoing(t: BoardTask): void {
    t.column = 'doing';
    delete t.doneAt;
    delete t.underway;
    delete t.emptied;
    delete t.returned;
    this.gone.delete(t.id);
  }

  /** A task in Done whose agent is at work again goes back to Doing by itself, and is marked so that its next Done tells nothing outside. */
  private comeBack(t: BoardTask): void {
    this.backToDoing(t);
    t.returned = true;
    if (t.origin.kind !== 'session') {
      delete t.windowLost;
      t.windowSeen = true;
    }
    console.log(`[tareas] ${t.origin.title}: se reabre (su agente está otra vez en marcha)`);
  }

  /**
   * A machine's new poll: its launched tasks in Doing whose window closed reach Done, and the
   * others learn whether their window is there; the sessions follow their windows; and each window
   * with an agent that no task holds gets a session. A machine that does not answer changes
   * nothing, and the time it is away counts for nothing; `info` is undefined once it is out of
   * the panel, where its sessions end.
   */
  async machineChanged(host: string, info: HostInfo | undefined): Promise<void> {
    const own = this.tasks.filter((t) => t.host === host);
    const before = JSON.stringify(this.tasks);
    if (info && info.status !== 'ok') {
      for (const t of own) this.gone.delete(t.id);
      this.saveChanges(before);
      return;
    }
    if (info) this.noteRestart(host, info);
    const changes = info ? windowChanges(own, host, machineWindows(info)) : { done: [], lost: [], found: [] };
    const ended: { id: string; why: string; emptied?: boolean }[] = changes.done.map((id) => ({ id, why: 'se ha cerrado su agente' }));
    for (const t of own) {
      if (changes.lost.includes(t.id)) t.windowLost = true;
      if (changes.found.includes(t.id)) {
        delete t.windowLost;
        t.windowSeen = true;
      }
      if (info && t.column === 'done' && this.comesBack(t, info)) this.comeBack(t);
      if (t.origin.kind !== 'session') {
        // A folder its machine could not answer for when the task was added.
        const repo = info && !t.repo && 'folder' in t.target ? taskWindow(t, info)?.pane?.repo : undefined;
        if (repo) t.repo = repo;
        continue;
      }
      if (info) this.follow(t, info);
      if (t.column !== 'doing') continue;
      const end = this.ending(t, info);
      if (end) ended.push({ id: t.id, ...end });
    }
    const added = info ? this.adopt(host, info) : [];
    // A window the hub opened is told apart first: the names of a restored one only guess.
    this.applyTies();
    this.takeRestartedTies(added);
    this.saveChanges(before);
    for (const { id, why, emptied } of ended) {
      const t = this.tasks.find((x) => x.id === id);
      if (t?.column !== 'doing') continue;
      // It ended by having no agent: that much its window has shown already.
      if (emptied) t.emptied = true;
      await this.done(t, why);
    }
  }

  /**
   * Reads every machine's last snapshot again, for what no new poll brings: the time an agent has
   * been gone, a machine taken out of the panel, and what a poll showed while a task launched.
   */
  async look(): Promise<void> {
    for (const host of new Set([...this.deps.machines().map((m) => m.id), ...this.tasks.map((t) => t.host)])) await this.machineChanged(host, this.deps.snapshot(host));
  }

  /**
   * Why a session in Doing has ended, with its machine as `info` has it (undefined once it is out
   * of the panel), or null while it has not.
   */
  private ending(t: BoardTask, info: HostInfo | undefined): { why: string; emptied?: boolean } | null {
    if (!info) return { why: 'su máquina ya no está en el panel' };
    const found = taskWindow(t, info);
    if (!found) return { why: 'se ha cerrado su agente' };
    const since = this.agentGone(t, found.window);
    return since !== null && this.now - since >= GONE_MS ? { why: 'su agente ya no está', emptied: true } : null;
  }

  /**
   * What a task in Done learns from its window (`underway`, `emptied`), and whether what it shows
   * brings it back (design D20): an agent of the task (taskAgents) at work, or asking, that is not
   * under way; with none seen for 30 s, any agent. Each pane is followed on its own, so the turn
   * under way when it got to Done, permissions and all, never brings it back.
   */
  private comesBack(t: BoardTask, info: HostInfo): boolean {
    const found = taskWindow(t, info);
    if (!found) return false;
    const gone = this.agentGone(t, found.window);
    if (gone !== null) {
      if (this.now - gone >= GONE_MS) t.emptied = true;
      return false;
    }
    if (t.emptied) return true;
    const counting = new Set(taskAgents(t, found).map((p) => p.id));
    const working = found.window.panes.filter(atWork).map((p) => p.id);
    const seen = t.underway;
    if (seen && working.some((id) => counting.has(id) && !seen.includes(id))) return true;
    // The first look takes all the work it sees. Later, an agent that does not count brought nothing
    // back by starting, so its work is under way too by the time it counts.
    const underway = working.filter((id) => !seen || seen.includes(id) || !counting.has(id));
    t.underway = underway;
    return false;
  }

  /** Since when no agent has been seen in a task's window, this look included; null while one is there. */
  private agentGone(t: BoardTask, window: WindowInfo): number | null {
    if (window.panes.some(agentOf)) {
      this.gone.delete(t.id);
      return null;
    }
    const since = this.gone.get(t.id) ?? this.now;
    this.gone.set(t.id, since);
    return since;
  }

  /**
   * A session's card takes what its window shows now; with its window not there, it keeps the last
   * it showed. Its folder and agent are read from one pane while that pane has an agent: with two
   * agents in a window they would change with every change of their states.
   */
  private follow(t: BoardTask, info: HostInfo): void {
    const found = taskWindow(t, info);
    if (!found || !t.window) return;
    const { session, window } = found;
    const pane = window.panes.find((p) => p.id === t.window!.pane && agentOf(p)) ?? found.pane;
    t.window = { ...t.window, session: session.id, space: session.name, windowName: window.name, pane: pane?.id ?? t.window.pane };
    // The shell an agent leaves behind gives the window its own name, which says nothing of the work.
    if (!pane) return;
    t.origin = { kind: 'session', title: window.name };
    t.agent = agentOf(pane)!.id;
    // The branch and the repository are read apart from the panes: only another folder forgets them.
    if (!('folder' in t.target) || t.target.folder !== pane.path) {
      delete t.git;
      delete t.repo;
    }
    t.target = { folder: pane.path };
    if (pane.git) t.git = pane.git;
    if (pane.repo) t.repo = pane.repo;
  }

  /**
   * Gives each window with an agent that no task holds its session, and answers their cards. A
   * window a launch is starting its agent in gets none, and none does while a launch of the machine
   * has yet to type its line: its window is open before the hub knows its id, and it would get two.
   */
  private adopt(host: string, info: HostInfo): BoardTask[] {
    const launching = this.tasks.filter((t) => t.host === host && t.launching);
    if (launching.some((t) => !this.typedInto.has(t.id))) return [];
    const starting = new Set(launching.map((t) => this.typedInto.get(t.id)));
    return newSessions(this.tasks, host, info).filter(({ window }) => !starting.has(window.id)).map(({ session, window, pane }) => {
      const card: BoardTask = {
        id: randomBytes(6).toString('hex'),
        origin: { kind: 'session', title: window.name },
        host,
        target: { folder: pane.path },
        prompt: '',
        skipPermissions: false,
        agent: agentOf(pane)!.id,
        column: 'doing',
        addedAt: this.now,
        doingAt: this.now,
        window: { session: session.id, space: session.name, window: window.id, windowName: window.name, pane: pane.id, serverPid: info.serverPid! },
        windowSeen: true,
        warnings: [],
        ...(pane.git && { git: pane.git }),
        ...(pane.repo && { repo: pane.repo }),
      };
      this.tasks.push(card);
      console.log(`[tareas] ${window.name}: agente en ${host} › ${session.name} (${window.id})`);
      return card;
    });
  }

  /** Notes the cards whose tmux server has just ended, for the windows restored to take their ties (design D3). */
  private noteRestart(host: string, info: HostInfo): void {
    const ended = this.tasks.filter((t) => t.host === host && t.column === 'doing' && !t.windowLost && t.window && t.window.serverPid !== null && t.window.serverPid !== info.serverPid);
    if (!ended.length) return;
    // What an earlier restart of the machine left no longer stands.
    const pids = new Set(ended.map((t) => t.window!.serverPid));
    const kept = this.teams.restarted.filter((c) => c.host !== host || pids.has(c.serverPid));
    const known = new Set(kept.map((c) => c.task));
    const noted = ended
      .filter((t) => !known.has(t.id))
      .map((t) => ({ host, task: t.id, serverPid: t.window!.serverPid!, space: plainName(t.window!.space), windowName: plainName(t.window!.windowName) }));
    this.teams.setRestarted([...kept, ...noted]);
  }

  /**
   * Gives each new card the family ties of the one its window had before a restart of tmux: the
   * only one of its machine, space and window name. With two of those names, or two new windows of
   * them, there is no telling which is which.
   */
  private takeRestartedTies(added: BoardTask[]): void {
    let left = this.teams.restarted.filter((c) => this.tasks.some((t) => t.id === c.task));
    const names = ({ host, window }: BoardTask) => [host, plainName(window!.space), plainName(window!.windowName)].join('\n');
    for (const card of added) {
      const key = names(card);
      const found = left.filter((c) => [c.host, c.space, c.windowName].join('\n') === key);
      if (found.length !== 1 || added.filter((x) => names(x) === key).length > 1) continue;
      this.moveTies(this.tasks.find((t) => t.id === found[0].task)!, card);
      left = left.filter((c) => c !== found[0]);
    }
    this.teams.setRestarted(left);
  }

  /** The card `to` takes the place of `from` in its family: under its orchestrator and over its agents. */
  private moveTies(from: BoardTask, to: BoardTask): void {
    if (!to.parent && !to.separated) {
      if (from.parent) to.parent = from.parent;
      if (from.separated) to.separated = true;
    }
    delete from.parent;
    for (const t of this.tasks) if (t.parent?.task === from.id) t.parent = parentOf(to);
  }

  private async done(t: BoardTask, why: string): Promise<void> {
    const returned = t.returned;
    t.column = 'done';
    t.doneAt = this.now;
    delete t.windowLost;
    delete t.returned;
    this.save();
    console.log(`[tareas] ${t.origin.title}: hecha (${why})`);
    // It came back by itself: since its first Done the owner may have moved its card or opened its issue again.
    if (returned) return;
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
      case 'agent':
      case 'session':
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
    const expired = expiredDone(this.tasks, this.now, (host) => this.deps.snapshot(host));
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
    // How it ends wakes the queue, unless the hub is stopping.
    await untilTyped((typed) => this.launch(next, typed), `[tareas] ${next.origin.title}`, () => {
      if (!this.stopped) void this.check();
    });
    return true;
  }

  /** Where a launch of the task opens: its folder, in the session it names while its machine has one of that name. */
  private targetOf({ host, target, space }: BoardTask): ExtLaunchTarget {
    if (space === undefined || isTempTarget(target)) return target;
    const session = this.deps.snapshot(host)?.sessions.find((s) => s.name === space);
    return session ? { session: session.id, ...target } : target;
  }

  /**
   * Launches an Inbox task: saved as launching first; the card is read while the window opens,
   * the issue before (a pull request launches nothing); then the task is in Doing and its card
   * or issue follows, or it is back in the Inbox with the error. Answers the task, and what
   * its card or issue went through.
   */
  private async launch(t: BoardTask, typed?: () => void): Promise<{ task: BoardTask; followed?: string }> {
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
      let prompt = t.prompt;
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
        case 'agent': // its window keeps the launch's title: no rename instruction
          item = Promise.resolve(null);
          prompt = (await this.deps.agentPrompt?.(structuredClone(t))) ?? t.prompt;
          break;
        case 'session':
          throw new Error(OUTSIDE_THE_BOARD);
      }
      const req: Omit<ExtLaunchRequest, 'host'> = { target: this.targetOf(t), prompt, name: t.worktree && o.kind !== 'agent' ? worktreeWindowName(t.worktree) : o.title };
      if (t.worktree) req.worktree = t.worktree;
      if (t.base) req.base = t.base;
      req.skipPermissions = t.skipPermissions;
      req.agent = t.agent;
      const r = await this.deps.launch(t.host, req, item, ({ window }) => {
        this.typedInto.set(t.id, window);
        typed?.();
      });
      this.typedInto.delete(t.id);
      delete t.launching;
      delete t.windowSeen;
      delete t.windowLost;
      t.column = 'doing';
      t.doingAt = this.now;
      t.window = { session: r.session, space: r.space, window: r.window, windowName: r.windowName, pane: r.pane, serverPid: this.deps.snapshot(t.host)?.serverPid ?? null };
      t.warnings = r.notice ? [r.notice] : [];
      // Its window has one card: a session on it goes, and its family ties stay with the window.
      const w = t.window;
      const dropped = this.tasks.filter((x) => x.origin.kind === 'session' && x.host === t.host && x.window?.window === w.window && x.window.serverPid === w.serverPid);
      this.tasks = this.tasks.filter((x) => !dropped.includes(x));
      for (const x of dropped) this.moveTies(x, t);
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
      this.typedInto.delete(t.id);
      delete t.launching;
      t.error = (err as Error).message;
      this.save();
      console.log(`[tareas] ${o.title}: no se pudo lanzar (${t.error})`);
    }
    // What a poll showed while it launched: a launch that failed with its window open leaves it a session.
    await this.machineChanged(t.host, this.deps.snapshot(t.host));
    return followed ? { task: structuredClone(t), followed } : { task: structuredClone(t) };
  }
}
