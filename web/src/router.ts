import { effect, signal } from '@preact/signals';
import { windowHref } from '../../shared/panel-links';
import { goBack, isAppEntry, replaceCurrent, takeOverlayEntry } from './backButton';
import { isDesktop } from './prefs';
import { drawerOpen, scratchpadsOpen, terminalFocus } from './state';
import { forgetOpeners, openWindowKey, tabKey } from './windowTabs';

export type Route = { name: 'home' } | { name: 'grid' } | { name: 'tasks' } | { name: 'window'; host: string; window: string; pane: string | null };

const GRID_HASH = '#/grid';
const TASKS_HASH = '#/tasks';

/** Hash routes: #/, #/grid, #/tasks and #/h/<host>/w/<window>[/p/<pane>] (tmux ids without @ and %). */
function parse(hash: string): Route {
  if (hash === GRID_HASH) return { name: 'grid' };
  if (hash === TASKS_HASH) return { name: 'tasks' };
  const m = /^#\/h\/([^/]+)\/w\/(\d+)(?:\/p\/(\d+))?/.exec(hash);
  if (!m) return { name: 'home' };
  return { name: 'window', host: decodeURIComponent(m[1]), window: `@${m[2]}`, pane: m[3] ? `%${m[3]}` : null };
}


export const route = signal<Route>(parse(location.hash));

// The window open, for its tabs (windowTabs.ts), which the back button counts: set with the route, never after it.
// A page change also forgets where the tabs were opened from (forgetOpeners); popstate sets an equal
// route again on each step back over a layer, which is no page change.
let lastPage: string | null = null;
effect(() => {
  const r = route.value;
  const page = JSON.stringify(r);
  if (page !== lastPage) forgetOpeners();
  lastPage = page;
  openWindowKey.value = r.name === 'window' ? tabKey(r.host, r.window) : null;
});

/** What each page keeps in its history state of where it sits. */
interface Place {
  /** One more than the page it was added over: tells going back from going forward. */
  page: number;
  /** Whether the list is the page under it. */
  fromList: boolean;
}

/** The place of the current page; 0 and false for one that has none yet. */
function placeHere(): Place {
  const state = history.state as Partial<Place> | null;
  return { page: state?.page ?? 0, fromList: !!state?.fromList };
}

/** Writes its place into the current entry, keeping the rest of its state. */
function givePlace(place: Place): void {
  history.replaceState({ ...history.state, ...place }, '');
}

// The page the app loads at, if the browser added it: the lowest there is.
if (!isAppEntry(history.state)) givePlace(placeHere());

/** The place of the page on screen. */
let shown = placeHere();

/** A new page in the history, in place of the back button's entry if that is the current one. */
function push(state: object | null, hash: string): void {
  shown = { page: placeHere().page + 1, fromList: route.value.name === 'home' };
  const entry = { ...state, ...shown };
  if (takeOverlayEntry()) history.replaceState(entry, '', hash);
  else history.pushState(entry, '', hash);
}

export function navigate(hash: string, replace = false): void {
  if (location.hash === hash) return;
  const go = () => {
    if (replace) history.replaceState(placeHere(), '', hash);
    else push(null, hash);
    route.value = parse(location.hash);
  };
  if (replace) replaceCurrent(go);
  else go();
}

/** Back to the list: real history back if we came from it (keeps Android's back button natural). */
export function goHome(): void {
  if (history.state?.fromHome) goBack();
  else navigate('#/');
}

/** Opens a window, or the one already open again: on a computer its terminal takes the keyboard. */
export function openWindow(host: string, window: string, pane?: string | null, replace = false): void {
  terminalFocus.value = { pane: null, at: Date.now() };
  const hash = windowHref(host, window, pane);
  if (location.hash === hash) return;
  const go = () => {
    // From the grid too: going back returns to it.
    const fromHome = route.value.name !== 'window' || (replace && history.state?.fromHome);
    if (replace) history.replaceState({ ...placeHere(), fromHome }, '', hash);
    else push({ fromHome }, hash);
    route.value = parse(location.hash);
  };
  if (replace) replaceCurrent(go);
  else go();
}

/** The windows grid, or back to where you were if it is already open. */
export function toggleGrid(): void {
  if (route.value.name !== 'grid') {
    push({ fromApp: true }, GRID_HASH);
    route.value = parse(location.hash);
  } else if (history.state?.fromApp) goBack();
  else navigate('#/');
}

/** The «Agentes» board, over everything: going back returns to where it was opened. */
export function openTasks(): void {
  if (route.value.name === 'tasks') return;
  // A drawer does not show over the board: left open, the back button would spend a press on it.
  drawerOpen.value = false;
  scratchpadsOpen.value = false;
  push({ fromApp: true }, TASKS_HASH);
  route.value = parse(location.hash);
}

/** Set while the app itself goes back from the board to where it was opened. */
let toOpener = false;

/** The board's shortcut, pressed on it: back to where it was opened, or to the list. */
export function closeTasks(): void {
  if (history.state?.fromApp) {
    toOpener = true;
    goBack();
  } else navigate('#/');
}

/**
 * The button that closes the board: always to the list. Back in the history when the list is what
 * is under it, so as not to pile up entries; otherwise the list takes the board's entry, so going
 * back does not open the board again.
 */
export function leaveTasks(): void {
  if (history.state?.fromList) goBack();
  else navigate('#/', true);
}

// Also heard on a link or an address that changes the hash. Registered after the back button's
// listener (backButton.ts), which has then already closed or counted its own entries.
window.addEventListener('popstate', () => {
  const to = parse(location.hash);
  const from = shown;
  if (!isAppEntry(history.state)) {
    // An address or a link: a new page over the one on screen, unless it is its own link
    // followed again, which takes its place.
    const again = JSON.stringify(to) === JSON.stringify(route.value);
    givePlace(again ? from : { page: from.page + 1, fromList: route.value.name === 'home' });
  }
  shown = placeHere();
  const asked = toOpener;
  toOpener = false;
  // On a phone the back button leaves the board for the list, wherever it was opened from: the page
  // it lands on is not drawn, and gives the list its place as the board's button does with the board's.
  const leftBoard = route.value.name === 'tasks' && shown.page < from.page && to.name !== 'tasks' && to.name !== 'home';
  if (leftBoard && !asked && !isDesktop.value) leaveTasks();
  else route.value = to;
});
