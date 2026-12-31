import { effect, signal } from '@preact/signals';
import { formatShortcut, matchesShortcut, NUMBER_SHORTCUT_IDS, numberModifiers, panelShortcut, type Modifiers, type NumberShortcutId, type PanelShortcutId, type Shortcut } from '../../shared/shortcuts';
import { rowHolders } from '../../shared/space-teams';
import { spaceStop } from '../../shared/space-windows';
import type { HostInfo, SessionInfo } from '../../shared/types';
import { stepTab } from '../../shared/window-tabs';
import { isDesktop, prefs, toggleScratchpads, toggleSidebar, unfold } from './prefs';
import { closeTasks, openTasks, openWindow, route } from './router';
import { dialog, findWindow, hosts, listedSpaces, paletteOpen, sheet, shortcutLandings, spaceCardList, taskLayer, terminalFocus, toast } from './state';
import { openWindowKey, showTab, windowTabs } from './windowTabs';

/** A Mac (or an iPad with a keyboard): its default shortcuts use ⌘, and they are written with its symbols. */
export const isMac = /Mac|iPhone|iPad/.test(navigator.platform);

/** The shortcut whose new combination Ajustes › Atajos is waiting for: no shortcut acts meanwhile. */
export const recordingShortcut = signal<string | null>(null);

/** A panel shortcut on this device: the one changed in the settings, else its default. */
export function shortcutOf(id: PanelShortcutId): Shortcut {
  return panelShortcut(id, prefs.value.shortcuts[id], isMac);
}

/** A combination as this device's keyboard names it: «⇧⌘B» on a Mac, «Ctrl+Shift+B» elsewhere. */
export function shortcutText(sc: Shortcut): string {
  return formatShortcut(sc, isMac);
}

/** A panel shortcut as this device's keyboard names it, for buttons' titles. */
export function shortcutLabel(id: PanelShortcutId): string {
  return shortcutText(shortcutOf(id));
}

/** The modifiers of a family of number shortcuts on this device: the changed ones, else its default. */
export function numberModifiersOf(id: NumberShortcutId): Modifiers {
  return numberModifiers(id, prefs.value.numberShortcuts[id], isMac);
}

/**
 * Whether a key event is AltGr's: it types its character, whatever modifiers the browser reports
 * with it, as Ctrl+Alt. Not on a Mac, which has no AltGr and where Firefox reports Option as one.
 */
export const isAltGr = (e: KeyboardEvent): boolean => !isMac && e.getModifierState('AltGraph');

/** The combination a key event makes. */
export function shortcutFromEvent(e: KeyboardEvent): Shortcut {
  return { ctrl: e.ctrlKey, alt: e.altKey, shift: e.shiftKey, meta: e.metaKey, code: e.code };
}

/**
 * The last window opened on each host, and the host of the last one overall. Kept in
 * the browser (per device) so a reload or reopening the app still knows where you were.
 */
const STORE = 'twb-last-windows';
const saved = (() => {
  try {
    return JSON.parse(localStorage.getItem(STORE) ?? '{}') as { host?: string; windows?: Record<string, string> };
  } catch {
    return {};
  }
})();
const lastWindow = new Map<string, string>(Object.entries(saved.windows ?? {}));
let lastHost: string | null = saved.host ?? null;
effect(() => {
  const r = route.value;
  if (r.name !== 'window') return;
  lastWindow.set(r.host, r.window);
  lastHost = r.host;
  try {
    localStorage.setItem(STORE, JSON.stringify({ host: lastHost, windows: Object.fromEntries(lastWindow) }));
  } catch {
    /* private mode: only for this session */
  }
});

/** The window a space opens at: the active one, else its first. */
const spaceWindow = (s: SessionInfo | undefined): string | null => (s?.windows.find((x) => x.active) ?? s?.windows[0])?.id ?? null;

/** Where to land on a host: the window you last looked at there, else the first of its spaces in the list. */
function hostWindow(host: HostInfo): string | null {
  const last = lastWindow.get(host.id);
  if (last && findWindow(host.id, last)) return last;
  return spaceWindow(listedSpaces.value.find((s) => s.host.id === host.id)?.session);
}

/**
 * Shows the next (1) or previous (-1) tab of the open window, round through its own tab, and
 * gives the focus to the tab shown: the terminal, or the selected tab of the row. Nothing while
 * a dialog or a sheet is open, or the window has no tab besides its own.
 */
function stepWindowTab(step: 1 | -1): void {
  const key = openWindowKey.value;
  const tabs = key ? windowTabs.value[key] : undefined;
  if (!key || !tabs?.tabs.length || dialog.value || sheet.value) return;
  const next = stepTab(
    tabs.tabs.map((t) => t.id),
    tabs.shown,
    step,
  );
  showTab(key, next);
  if (next === null) terminalFocus.value = { pane: null, at: Date.now() };
  else requestAnimationFrame(() => document.querySelector<HTMLElement>('.window-tabs [role="tab"][aria-selected="true"]')?.focus({ preventScroll: true }));
}

/**
 * The panel's shortcuts. The configurable ones (Ajustes › Atajos): search (⌘K / Ctrl+Shift+K)
 * opens the search to jump to any window by name; fold the list (⌘B / Ctrl+Shift+B, not
 * Ctrl+B: tmux's prefix) and fold the scratchpads (⌘. / Ctrl+Shift+.) fold or unfold them
 * on a wide screen; quick note (⌃⌥N / Ctrl+Alt+N) opens the quick note dialog, closing the
 * search, unless another dialog is open; the board (⌃⌥T / Ctrl+Shift+L) opens the «Agentes»
 * board, or closes it when it is open, closing the search, unless a dialog, a sheet or a
 * layer of the board (its explorer, a task form) is open: closing the board would
 * lose what a form holds, and opening it would put it under the sheet; the next and previous tab
 * (Ctrl+Tab / Ctrl+Shift+Tab) show the open window's next or previous tab. The board is checked
 * after search, fold and quick note, and the tab shortcuts after the board, so a combination two
 * of them use acts as the one checked first. The number
 * shortcuts come last, three families with modifiers of their own, by default tmux's keys (with
 * Ghostty): Ctrl+1..9 goes to window N of the current space, Ctrl+Shift+1..9 to the space with
 * that number in the list, on any machine, and Ctrl+Alt+Shift+1..9 to machine N, in the order of
 * «Máquinas». AltGr with a number types (`isAltGr`), and inside the quick note Alt with 1 to 5
 * chooses its colour. They unfold the space of the window they land on and what holds its row
 * in the list, which then shows it.
 *
 * The shortcut of a space opens its first agent and, with one of its windows open, the next
 * one, round them all (`spaceStop`). Keys held down count once: their repeats are claimed and
 * ignored, so they neither run through the windows nor get typed.
 *
 * They move the app like a click in the list, so the web terminal never switches
 * by itself behind the app's back. Capture phase on window: they fire before the
 * terminal (xterm.js) sees the key. None acts while the settings wait for a new
 * combination: this listener runs before the settings' own.
 */
export function bindShortcuts(): () => void {
  const claim = (e: KeyboardEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };
  const onKey = (e: KeyboardEvent) => {
    if (recordingShortcut.value) return;
    if (matchesShortcut(e, shortcutOf('search'))) {
      claim(e);
      paletteOpen.value = !paletteOpen.value;
      return;
    }
    if (matchesShortcut(e, shortcutOf('quickNote'))) {
      claim(e);
      if (dialog.value) return;
      // Over the search it would open hidden under it.
      paletteOpen.value = false;
      dialog.value = { kind: 'quickNote' };
      return;
    }
    if (isDesktop.value && matchesShortcut(e, shortcutOf('foldList'))) {
      claim(e);
      toggleSidebar();
      return;
    }
    if (isDesktop.value && matchesShortcut(e, shortcutOf('foldPads'))) {
      claim(e);
      toggleScratchpads();
      return;
    }
    if (matchesShortcut(e, shortcutOf('tasks'))) {
      claim(e);
      if (dialog.value || sheet.value || taskLayer.value) return;
      paletteOpen.value = false;
      if (route.value.name === 'tasks') closeTasks();
      else openTasks();
      return;
    }
    const step = matchesShortcut(e, shortcutOf('nextTab')) ? 1 : matchesShortcut(e, shortcutOf('prevTab')) ? -1 : 0;
    if (step) {
      claim(e);
      stepWindowTab(step);
      return;
    }
    const digit = /^Digit([1-9])$/.exec(e.code);
    if (!digit || isAltGr(e)) return;
    const family = NUMBER_SHORTCUT_IDS.find((id) => matchesShortcut(e, { ...numberModifiersOf(id), code: e.code }));
    if (!family) return;
    const n = Number(digit[1]);
    // The quick note's colours, which the dialog reads after this listener.
    if (dialog.value?.kind === 'quickNote' && n <= 5 && e.altKey && !e.ctrlKey && !e.shiftKey && !e.metaKey) return;
    // Claimed even when there is no such window, space or machine, as tmux does: the key is not typed.
    claim(e);

    const r = route.value;
    const current = r.name === 'window' ? findWindow(r.host, r.window) : null;
    let host = current?.host ?? hosts.value.find((h) => h.id === lastHost) ?? hosts.value[0];
    let target: string | null = null;

    if (family === 'machine') {
      host = hosts.value[n - 1];
      if (!host) return;
      if (host.status !== 'ok') return toast(`${host.name}: sin conexión`, 'error');
      target = hostWindow(host);
      if (!target) return toast(`${host.name} no tiene espacios abiertos`);
    } else if (family === 'space') {
      if (e.repeat) return;
      const space = listedSpaces.value.find((s) => s.num === n);
      if (!space) return;
      host = space.host;
      // Window ids are each machine's own: the open one counts only on the space's machine.
      target = spaceStop(space.session.windows, current?.host.id === host.id ? current.window.id : null);
    } else if (current) {
      target = current.session.windows.find((x) => x.index === n)?.id ?? null;
    }
    if (!target || !host) return;
    // The window already open keeps its pane: openWindow only gives its terminal the keyboard back.
    const here = current?.host.id === host.id && current.window.id === target && r.name === 'window';
    // Before it opens: the list then finds its row, not what stood for it.
    const held = rowHolders(spaceCardList.value, host.id, target);
    unfold(held.spaces.map((s) => ({ host: s.host.id, name: s.session.name })), held.teams);
    openWindow(host.id, target, here ? r.pane : null);
    shortcutLandings.value++;
  };
  window.addEventListener('keydown', onKey, { capture: true });
  return () => window.removeEventListener('keydown', onKey, { capture: true });
}
