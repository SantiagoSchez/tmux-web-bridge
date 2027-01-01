import { computed, effect, signal, untracked } from '@preact/signals';
import { boardColumn, cardTime, filterTasks, settleColumns, type SettledColumn } from '../../shared/board';
import { boardPlaces, withHolders } from '../../shared/board-teams';
import type { BoardTask } from '../../shared/types';
import { beforeCardsMove } from './boardJump';
import { dialog, hubAhead, tasks } from './state';
import { boardFilter, shownCards, taskStates } from './taskBoard';
import { draftsOf } from './taskDrafts';
import { halfAnswered } from './taskReplies';

// Where each card of the board is shown: a change of state moves it once it has lasted, and never
// while the card is in use (design D5, settleColumns), and its place in the column is the time the
// hub says it got there or, until then, the time this device saw it, by the hub's clock (design D18).
// A card in use holds those its place depends on too (withHolders). Kept for every task while the
// panel is open, so a card whose machine stops answering stays where it was.

/** The tasks a press is on: that of the card and, on a line of its team, that of the line and of the orchestrators between the two. */
const pressed = signal<readonly string[]>([]);

/** Gives the click of a press the time to run on the card before it may move from under it. */
const CLICK_MS = 100;

/** Takes away what the last press left to end it, so that it cannot end the next one. */
let dropPress: (() => void) | undefined;

/** Holds tasks where they are while a press on them is under way. */
export function pressCard(ids: readonly string[], pointerType: string): void {
  dropPress?.();
  pressed.value = ids;
  let release: ReturnType<typeof setTimeout> | undefined;
  const unlisten = () => {
    removeEventListener('pointerup', end, true);
    removeEventListener('pointercancel', end, true);
    removeEventListener('contextmenu', end, true);
  };
  const end = () => {
    unlisten();
    release = setTimeout(() => (pressed.value = []), CLICK_MS);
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

/** The tasks in use: an answer half given, their menu open or a press on their card or row. */
const inUse = computed(() => {
  const held = new Set(tasks.value.filter((t) => draftsOf(t.id).some((d) => halfAnswered(t.id, d))).map((t) => t.id));
  const menu = dialog.value;
  if (menu?.kind === 'menu' && menu.task) held.add(menu.task);
  for (const id of pressed.value) held.add(id);
  return held;
});

let settled: ReadonlyMap<string, SettledColumn> = new Map();
/** Whether a card's state asks for another column than the one it is shown in, which it has not moved to yet. */
export const columnPending = (id: string): boolean => settled.get(id)?.next !== undefined;
/** The tasks of the last run: what the board drew until now. */
let drawn: readonly BoardTask[] = [];
/** Changes when a card that waits for its time is due to move. */
const due = signal(0);
let timer: ReturnType<typeof setTimeout> | undefined;

effect(() => {
  void due.value;
  const states = taskStates.value;
  const now = new Map(tasks.value.map((t) => [t.id, boardColumn(t, states.get(t.id), settled.get(t.id)?.column)]));
  const previous = settled;
  const were = drawn;
  drawn = tasks.value;
  const times = new Map(tasks.value.map((t) => [t.id, cardTime(t)]));
  const at = Date.now();
  const shown = shownCards.peek();
  // The places before and after, both under the filter of now: a change of the filter alone moves
  // nothing, and a tie that changes moves an agent while no column does (design D4).
  const places = (list: readonly BoardTask[], columns: typeof shown) => boardPlaces(filterTasks([...list], boardFilter.peek()), columns).places;
  const before = places(were, shown);
  // What holds a card in use is where the board draws it now, not where it is about to be.
  const next = settleColumns(previous, now, withHolders(inUse.value, were, before), at, times, hubAhead.peek());
  settled = next.settled;
  clearTimeout(timer);
  if (next.lookAt !== undefined) timer = setTimeout(() => due.value++, next.lookAt - Date.now());
  // The page still shows the places of before: what moves is measured in it.
  untracked(() => beforeCardsMove(before, places(drawn, settled), (id) => previous.get(id)?.next?.since ?? at));
  if (shown.size === settled.size && [...settled].every(([id, { column, place }]) => shown.get(id)?.column === column && shown.get(id)?.place === place)) return;
  shownCards.value = settled;
});
