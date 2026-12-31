import { batch, effect } from '@preact/signals';
// First: its popstate listener gives back a replaced entry's state before this module reads it.
import { pushEntry } from './historyEntry';
import { finePointer, isDesktop } from './prefs';
import { closePreviewLayer, previewLayers, leaveTab, shownTab, shownTabSteps } from './windowTabs';
import { dialog, dialogStep, drawerOpen, openDropdown, paletteOpen, scratchpadsOpen, settingsTab, sheet, taskDetail, taskLayer, taskTalk } from './state';
import { boardFilter } from './taskBoard';

// The phone's back button closes what is open on top (a drop-down's sheet, a dialog, a menu, a
// sheet, a section of the settings, the search, a drawer) instead of leaving the page. Each
// of those layers has a history entry of ours, with the same URL and its depth in the
// state (1 for the bottom one), pushed when it opens: going back from it closes it.
//
// The entries are pushed only then, while the tap that opened the layer still counts
// as the user's: Chrome on Android skips, on back, entries added without one, so an
// entry put back after closing the top layer (from popstate) made the next press
// leave the app.
//
// Entries left behind when layers are closed by hand (a tap outside, a button) are
// "stale": history can't drop them, so the next layers to open reuse them, a
// navigation of the app replaces the current one, and going back from one goes back
// once more, so that press still does what it would have done. An entry the browser
// added (an address pasted, a bookmark, a link) is not going back: it closes the layers
// it arrives over, and nothing else.

/**
 * Open layers, each with its own entry: the settings on the phone count a section apart,
 * the open window one per step of the shown tab's way back (itself, the tabs it was opened from, a drawer
 * at the end: see leaveTab), an explorer's
 * preview or a graph's details one more over the tab, dialog or sheet that holds it, a dialog's step
 * (`dialogStep`) one per step over its dialog, and the «Agentes» board's explorer one per step
 * (its boards and repositories, a board's or repository's items, an item whole, an item's form);
 * what else opens over the board is one, the detail of a task under it is one more and, on the phone,
 * the board's filter under that.
 * A drop-down counts one more on a touch screen, where it is a sheet; with a mouse each opening
 * of its list would leave an entry behind for nothing.
 */
function layers(): number {
  const settingsSection = sheet.value === 'settings' && !!settingsTab.value && !isDesktop.value;
  const tab = shownTabSteps();
  const previews = livePreviews();
  const steps = dialog.value ? (dialogStep.value?.depth ?? 0) : 0;
  const t = taskLayer.value;
  const board = !t ? 0 : t.kind !== 'explorer' ? 1 : 1 + Number(!!t.place) + Number(!!t.viewing) + Number(!!t.picked);
  const filtered = !!boardFilter.value && !isDesktop.value;
  return Number(filtered) + Number(listOpen()) + Number(!!dialog.value) + steps + Number(!!sheet.value) + Number(settingsSection) + Number(paletteOpen.value) + Number(drawerOpen.value) + Number(scratchpadsOpen.value) + tab + previews + board + Number(!!taskDetail.value) + Number(!!taskTalk.value);
}

/** Whether a drop-down is open as a layer: only without a fine pointer, where it is a sheet. */
function listOpen(): boolean {
  return !finePointer.value && !!openDropdown.value;
}

/**
 * The preview layers whose owner is open (the dialog, the sheet, the tab shown): a hidden tab keeps its
 * graph's details or explorer's preview for when it shows again, but that layer has no entry until then,
 * and closeTop() could never reach it.
 */
function livePreviews(): number {
  const shown = shownTab();
  const tab = shown ? `${shown.key}#${shown.tab.id}` : null;
  return previewLayers.value.filter((p) => p.owner === tab || (p.owner !== null && (p.owner === dialog.value || p.owner === sheet.value))).length;
}

/** The depth of an entry of ours, 0 for a page (true: one from before depths were kept). */
function depthOf(state: unknown): number {
  const d = (state as { twbOverlay?: unknown } | null)?.twbOverlay;
  return typeof d === 'number' ? d : d ? 1 : 0;
}

/**
 * Whether an entry is one the app added, or has seen since: the router gives each
 * page its place (`page`), and ours copy their page's. One the browser added has none
 * yet in the popstate listener below, which runs before the router's.
 */
export function isAppEntry(state: unknown): boolean {
  return typeof (state as { page?: unknown } | null)?.page === 'number';
}

/** Depth of the current entry: how many of ours there are down to the page. */
let depth = depthOf(history.state);
/** What to do once back on the page (replaceCurrent), run when that going back lands. */
let afterLeaving: (() => void) | null = null;

/**
 * What is on top, as the owner of a preview layer (see PreviewLayer): the dialog,
 * the sheet or the tab shown (`<key>#<id>`); null for the search and the rest, which hold no preview layer.
 */
function topOwner(): unknown {
  if (dialog.value) return dialog.value;
  if (paletteOpen.value) return null;
  if (sheet.value) return sheet.value;
  if (taskLayer.value || taskTalk.value || taskDetail.value || boardFilter.value || scratchpadsOpen.value || drawerOpen.value) return null;
  const shown = shownTab();
  return shown ? `${shown.key}#${shown.tab.id}` : null;
}

/**
 * Closes the one on top; a drop-down before anything, a preview layer (an explorer's preview, a graph's details) before what holds it, and the settings on
 * the phone go from a section back to their list first. The tab shown is under all the
 * rest: it closes (or, with changes not saved, stays) and where it was opened from shows.
 */
function closeTop(): void {
  const owner = topOwner();
  const preview = owner === null ? undefined : previewLayers.value.find((p) => p.owner === owner);
  if (listOpen()) {
    // Out of the count at once, as a dialog's step below.
    const shut = openDropdown.value!;
    openDropdown.value = null;
    shut();
  } else if (preview) closePreviewLayer(preview);
  else if (dialog.value && dialogStep.value) {
    // Out of the count at once: the step goes only on the next render, and popstate
    // keeps calling this while more layers are counted than entries are left.
    const { back } = dialogStep.value;
    dialogStep.value = null;
    back();
  } else if (dialog.value) dialog.value = null;
  else if (paletteOpen.value) paletteOpen.value = false;
  else if (sheet.value === 'settings' && settingsTab.value && !isDesktop.value) settingsTab.value = null;
  else if (sheet.value) sheet.value = null;
  else if (taskLayer.value) closeTaskStep();
  else if (taskTalk.value) taskTalk.value = null;
  else if (taskDetail.value) taskDetail.value = null;
  // Under the detail of a task; the board clears it as it goes, so it is only counted while the board shows.
  else if (boardFilter.value && !isDesktop.value) boardFilter.value = null;
  else if (scratchpadsOpen.value) scratchpadsOpen.value = false;
  else if (drawerOpen.value) drawerOpen.value = false;
  else {
    const shown = shownTab();
    if (shown) leaveTab(shown.key, shown.tab.id);
  }
}

/** One step back over the «Agentes» board: the explorer's form to the item whole or its items, the item whole to its items, its items to the boards and repositories, then shut. */
function closeTaskStep(): void {
  const t = taskLayer.value;
  if (t?.kind === 'explorer' && t.picked) taskLayer.value = { ...t, picked: undefined };
  else if (t?.kind === 'explorer' && t.viewing) taskLayer.value = { ...t, viewing: undefined };
  else if (t?.kind === 'explorer' && t.place) taskLayer.value = { kind: 'explorer' };
  else taskLayer.value = null;
}

effect(() => {
  const open = layers();
  // The state of the page under them is kept (fromHome, fromApp), for the router's going back.
  while (depth < open) pushEntry({ ...history.state, twbOverlay: ++depth });
});

window.addEventListener('popstate', () => {
  if (afterLeaving) {
    const then = afterLeaving;
    afterLeaving = null;
    then();
    return;
  }
  const from = depth;
  depth = depthOf(history.state);
  if (depth >= from) return; // forward, or onto a page
  if (depth < layers()) {
    // Off live entries: close their layers (more than one with history.go), and stop on one that
    // closeTop() cannot close, rather than hang the page.
    // In a batch: the effect above, run between two, would add the entry of the one left.
    batch(() => {
      for (let open = layers(); depth < open; ) {
        closeTop();
        const left = layers();
        if (left >= open) break;
        open = left;
      }
    });
  } else if (isAppEntry(history.state)) {
    // Off a stale one: once more, onto the next live entry or off the page.
    history.back();
  }
});

/**
 * For the router, before it adds a page to the history: true when the current entry
 * is ours, so the page replaces it instead (closing a dialog and then opening a window
 * leaves no entry in between that going back would stop at).
 */
export function takeOverlayEntry(): boolean {
  if (!depth) return false;
  depth = 0;
  return true;
}

/**
 * For the router, to put a page in place of the current one: if the current entry is
 * ours, back to the page first, so the page it was opened over is the one replaced.
 */
export function replaceCurrent(replace: () => void): void {
  if (!depth) return replace();
  afterLeaving = replace;
  history.go(-depth);
  depth = 0;
}

/** The router going back a page: past the back button's entries too, if the current one is ours. */
export function goBack(): void {
  const n = depth + 1;
  depth = 0;
  history.go(-n);
}
