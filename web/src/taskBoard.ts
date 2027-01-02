import { computed, effect, signal } from '@preact/signals';
import { endKey, endTask, writingSince } from '../../shared/board-messages';
import { boardPlaces } from '../../shared/board-teams';
import { boardOrder, DEFAULT_TASK_SETTINGS, familyHeir, familyRoot, filterTasks, LAUNCHING_MS, machineLoad, queuePlaces as placesInQueue, stepWaiting, taskState, taskWindow, waitsForOwner, withAnswered, withLaunching, withWriting, type BoardFilter, type SettledColumn, type TaskStatus } from '../../shared/board';
import type { AgentMail, AgentMessage, BoardTask, MessageSender, TaskQuestion } from '../../shared/types';
import { agentMail, agentMessages, hosts, hubAhead, hubSettings, taskDetail, taskTalk, tasks } from './state';

// The board as it stands now: each task's state and the order of its cards, by the rules of
// shared/board.ts, and the detail that is open over it. The header, the columns, the tabs and the
// detail read it from here.

/** The hub's clock, which the times of the tasks are by. */
const hubNow = () => Date.now() + hubAhead.peek();

/** Changes when a launch is no longer recent (withLaunching): nothing from the hub says so. */
const launchOver = signal(0);

/**
 * Each task's state by its id, as the hub's snapshot has it, or launching while the agent of one
 * just launched starts; null for a task in Done and for a window that shows no agent state.
 */
export const paneStates = computed(() => {
  void launchOver.value;
  const now = hubNow();
  return new Map(tasks.value.map((t) => [t.id, withLaunching(t, taskState(t, machineOf(t)), now)]));
});

const machineOf = (t: BoardTask) => hosts.value.find((h) => h.id === t.host);

/** Set for the first launch to be over; none while no task in Doing is launching. */
let launchTimer: ReturnType<typeof setTimeout> | undefined;

effect(() => {
  const states = paneStates.value;
  clearTimeout(launchTimer);
  const ends = tasks.peek().flatMap((t) => (t.column === 'doing' && states.get(t.id)?.state === 'launching' ? [t.doingAt! + LAUNCHING_MS] : []));
  if (ends.length) launchTimer = setTimeout(() => launchOver.value++, Math.min(...ends) - hubNow());
});

/** How long an answered task is left out of who waits while nothing says that its agent took the answer. */
const HELD_MS = 10_000;

/**
 * The tasks the hub just took an answer or a text for, left out of who waits on this device
 * (design D16): when it did, what their pane showed then and the question answered, if one was.
 */
interface Held {
  at: number;
  was: TaskStatus;
  question?: Pick<TaskQuestion, 'pane' | 'fingerprint'>;
}

const held = signal<ReadonlyMap<string, Held>>(new Map());

/**
 * Each task's state as the board shows it: one just answered from here works and, after that, one
 * whose mark outlived its question is answered (withAnswered). One whose agent has a message that
 * waits says so beside its state (withWriting).
 */
export const taskStates = computed(() => {
  const writing = writingSince(tasks.value, agentMessages.value);
  return new Map<string, TaskStatus | null>(
    tasks.value.map((t) => {
      const hold = held.value.get(t.id);
      const status: TaskStatus | null = hold ? { state: 'working', since: hold.at } : withAnswered(t, taskWindow(t, machineOf(t))?.pane?.id, paneStates.value.get(t.id) ?? null);
      return [t.id, withWriting(t, status, writing.get(t.id))];
    }),
  );
});

/** By card id, the messages of its agent that wait for the owner's decision, the oldest first. */
export const askedMessages = computed(() => {
  const asked = new Map<string, AgentMessage[]>();
  const waiting = agentMessages.value.filter((m) => m.status === 'pending').sort((a, b) => a.at - b.at || a.id - b.id);
  for (const m of waiting) {
    const id = endTask(tasks.value, m.from)?.id;
    if (id !== undefined) asked.set(id, [...(asked.get(id) ?? []), m]);
  }
  return asked;
});

/** When a message got to where its card shows it: delivered, or accepted while it waits. */
const receivedAt = (m: AgentMail) => (m.status === 'delivered' ? m.endedAt : m.decidedAt) ?? m.at;

/**
 * By card id, the message its agent received that the board shows. Two can fall on one card once tmux
 * starts again: the last one accepted while one is not delivered, and else the one delivered last.
 */
export const receivedMessages = computed(() => {
  const received = new Map<string, AgentMail>();
  const waits = (m: AgentMail) => Number(m.status !== 'delivered');
  // Each card keeps the last of its own.
  for (const m of [...agentMail.value].sort((a, b) => waits(a) - waits(b) || receivedAt(a) - receivedAt(b) || a.id - b.id)) {
    const id = endTask(tasks.value, m.to)?.id;
    if (id !== undefined) received.set(id, m);
  }
  return received;
});

/** Opens the conversation of a task's agent, on the one with the other end of the message pressed, `from`. */
export function openTalk(task: string, other: MessageSender, from: HTMLElement): void {
  taskTalk.value = { task, other: endKey(tasks.peek(), other), from };
}

/** The state of another agent of a task's window than the one its card speaks for, which its detail is on (design D21). */
export const otherState = (t: BoardTask, pane: string): TaskStatus | null => withAnswered(t, pane, taskState(t, machineOf(t), pane));

const samePane = (a: TaskStatus | null | undefined, b: TaskStatus): boolean => a?.state === b.state && a.since === b.since;

function release(id: string, entry: Held): void {
  if (held.peek().get(id) !== entry) return;
  const rest = new Map(held.peek());
  rest.delete(id);
  held.value = rest;
}

/**
 * Leaves a task out of who waits until its pane changes state, its question is another one or
 * HELD_MS pass. `was`: its pane when the answer or the text was sent; with the question answered,
 * when it was an answer.
 */
export function holdAnswered(id: string, was: TaskStatus | null | undefined, question?: Held['question']): void {
  if (!was || !waitsForOwner(was) || !samePane(paneStates.peek().get(id), was)) return;
  const entry: Held = { at: Date.now(), was, question };
  held.value = new Map(held.peek()).set(id, entry);
  setTimeout(() => release(id, entry), HELD_MS);
}

/** A question a task's agent asks now: another one than the one answered, in its pane, brings the task back. */
export function sawQuestion(id: string, { pane, fingerprint, pages }: Pick<TaskQuestion, 'pane' | 'fingerprint' | 'pages'>): void {
  const entry = held.peek().get(id);
  // Questions asked at once are answered as a list: the page the window shows is none of them anew.
  if (entry?.question?.pane === pane && entry.question.fingerprint !== (pages?.fingerprint ?? fingerprint)) release(id, entry);
}

effect(() => {
  const states = paneStates.value;
  for (const [id, entry] of held.peek()) if (!samePane(states.get(id), entry.was)) release(id, entry);
});

/** The column each task's card is shown in and its place there, by its id: only boardSettle.ts writes it. */
export const shownCards = signal<ReadonlyMap<string, Pick<SettledColumn, 'column' | 'place'>>>(new Map());

/** The one family or project the board is showing, or null. Never saved: a board that opens half empty would hide work. */
export const boardFilter = signal<BoardFilter | null>(null);

/** Leaves on the board the whole family of the card `id`, from the agent at its top down. */
export function showFamily(id: string): void {
  boardFilter.value = { kind: 'family', root: familyRoot(tasks.peek(), id) };
}

/** The cards the board shows: all of them, or those of its filter. */
export const shownTasks = computed(() => filterTasks(tasks.value, boardFilter.value));

/** The board as it was when the filter last looked at it: what tells that a family moved to new cards. */
let filtered = tasks.peek();

// A family filter follows its agents to their new cards, and a filter ends when nothing is left of what it showed.
effect(() => {
  const now = tasks.value;
  const before = filtered;
  filtered = now;
  const filter = boardFilter.value;
  if (!filter) return;
  if (filter.kind === 'family') {
    const root = familyHeir(before, now, filter.root);
    if (root !== filter.root) {
      boardFilter.value = { kind: 'family', root };
      return;
    }
  }
  if (!filterTasks(now, filter).length) boardFilter.value = null;
});

/** Where the board draws each agent: with a card of its own in a column, or in the team of another card. */
export const boardDrawn = computed(() => boardPlaces(shownTasks.value, shownCards.value, taskStates.value));

/** The tasks with a card in each column, in the order it shows them, and those that wait for the owner, the most urgent first. */
export const boardView = computed(() => boardOrder(shownTasks.value, taskStates.value, shownCards.value, boardDrawn.value.places));

/** What a gap or «Del equipo de» asks the board to show, until Tasks.tsx has taken the owner there. */
export const sought = signal<{ id: string; what: 'card' | 'gap' } | null>(null);

/** Takes the owner to the card of an agent, or to the gap its team keeps for it. */
export function showOnBoard(id: string, what: 'card' | 'gap'): void {
  sought.value = { id, what };
}

/** Each Inbox task's place in the queue of its machine, from 1, by its id. */
export const queuePlaces = computed(() => placesInQueue(tasks.value));

/** A machine's tasks in course against its limit, as the board and its settings stand on this device. */
export const loadOf = (host: string) => machineLoad(tasks.value, hubSettings.value?.tasks ?? DEFAULT_TASK_SETTINGS, host);

/** The tasks that waited when the header or a card last opened the detail, in their order: what its arrows walk (stepWaiting). */
let walked: readonly string[] = [];

/**
 * Opens a task's detail from its card or from «Te esperan», over one already open too: the walk
 * starts again from who waits now. An arrow of the detail only sets `taskDetail`, which keeps it.
 */
export function openDetail(id: string): void {
  // A conversation would stay over it, the detail out of reach. Closed before the detail opens,
  // so the back button's count never holds both.
  const talk = taskTalk.peek();
  if (talk) talk.gaveWay = true;
  taskTalk.value = null;
  walked = boardView.peek().waiting.map((t) => t.id);
  taskDetail.value = id;
}

/** The task an arrow of the open detail opens from `from`, or null when no other one waits. */
export function detailStep(from: string, step: 1 | -1): string | null {
  return stepWaiting(walked, boardView.value.waiting.map((t) => t.id), from, step);
}

// A detail goes with its task, once that leaves the board.
effect(() => {
  if (taskDetail.value !== null && !tasks.value.some((t) => t.id === taskDetail.value)) taskDetail.value = null;
});
