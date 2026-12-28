import { computed, effect, signal, untracked } from '@preact/signals';
import { boardColumn, cardTime, paneKey, settleColumns, type SettledColumn } from '../../shared/board';
import { beforeCardsMove } from './boardJump';
import { dialog, hubAhead, tasks } from './state';
import { shownCards, taskStates } from './taskBoard';
import { draftsOf } from './taskDrafts';
import { taskQuestions } from './taskReplies';

// Where each card of the board is shown: a change of state moves it once it has lasted, and never
// while the card is in use (design D5, settleColumns), and its place in the column is the time the
// hub says it got there or, until then, the time this device saw it, by the hub's clock (design D18).
// Kept for every task while the panel is open, so a card whose machine stops answering stays where
// it was.

/** The task whose card a press is on. */
const pressed = signal<string | null>(null);

/** Gives the click of a press the time to run on the card before it may move from under it. */
const CLICK_MS = 100;

/** Takes away what the last press left to end it, so that it cannot end the next one. */
let dropPress: (() => void) | undefined;

/** Holds a task's card where it is while a press on it is under way. */
export function pressCard(id: string, pointerType: string): void {
  dropPress?.();
  pressed.value = id;
  let release: ReturnType<typeof setTimeout> | undefined;
  const unlisten = () => {
    removeEventListener('pointerup', end, true);
    removeEventListener('pointercancel', end, true);
    removeEventListener('contextmenu', end, true);
  };
  const end = () => {
    unlisten();
    release = setTimeout(() => (pressed.value = null), CLICK_MS);
  };
  dropPress = () => {
    unlisten();
    clearTimeout(release);
  };
  addEventListener('pointerup', end, true);
  addEventListener('pointercancel', end, true);
  // The browser's own menu can keep the `pointerup` of a press of the mouse, so the menu ends it too.
  // Not the menu of a finger's long press: the finger is still down, and its click may still come.
  if (pointerType === 'mouse') addEventListener('contextmenu', end, true);
}

/**
 * Whether an answer to an agent of the task is half written, or options are ticked for what it
 * still asks: what its card shows. A text of the detail's «Escríbele algo» does not count.
 */
const drafted = (id: string) =>
  draftsOf(id).some(({ pane, draft }) => draft.answer.trim() || (draft.ticks && taskQuestions.value[paneKey(id, pane)]?.fingerprint === draft.ticks.fingerprint));

/** The tasks whose card is in use: an answer half written or ticked, its menu open or a press on it. */
const inUse = computed(() => {
  const held = new Set(tasks.value.filter((t) => drafted(t.id)).map((t) => t.id));
  const menu = dialog.value;
  if (menu?.kind === 'menu' && menu.task) held.add(menu.task);
  if (pressed.value) held.add(pressed.value);
  return held;
});

let settled: ReadonlyMap<string, SettledColumn> = new Map();
/** Changes when a card that waits for its time is due to move. */
const due = signal(0);
let timer: ReturnType<typeof setTimeout> | undefined;

effect(() => {
  void due.value;
  const states = taskStates.value;
  const now = new Map(tasks.value.map((t) => [t.id, boardColumn(t, states.get(t.id), settled.get(t.id)?.column)]));
  const previous = settled;
  const times = new Map(tasks.value.map((t) => [t.id, cardTime(t)]));
  const at = Date.now();
  const next = settleColumns(previous, now, inUse.value, at, times, hubAhead.peek());
  settled = next.settled;
  clearTimeout(timer);
  if (next.lookAt !== undefined) timer = setTimeout(() => due.value++, next.lookAt - Date.now());
  const shown = shownCards.peek();
  if (shown.size === settled.size && [...settled].every(([id, { column, place }]) => shown.get(id)?.column === column && shown.get(id)?.place === place)) return;
  const columns = (cards: ReadonlyMap<string, Pick<SettledColumn, 'column'>>) => new Map([...cards].map(([id, { column }]) => [id, column]));
  // The page still shows the columns of before: the cards that move are measured in it.
  untracked(() => beforeCardsMove(columns(shown), columns(settled), (id) => previous.get(id)?.next?.since ?? at));
  shownCards.value = settled;
});
