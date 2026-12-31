// Keeps the panel on the build the hub serves. A browser can hand back a copy of an older
// page (Chrome restoring an installed app's page did, with the hub several releases ahead),
// so each time the app websocket opens, the first time and after every reconnection (a hub
// restart is when a new build arrives), the panel asks the hub for its page without any
// cache and compares the hashed files it names with those of its own page. On another
// build it reloads itself as shared/panel-build.ts decides: never while the owner has
// something to lose (unsavedWork), at once on the first connection or in the background,
// otherwise when the page goes to the background; and never again for the build it last
// reloaded for, remembered for the tab in sessionStorage.

import { effect } from '@preact/signals';
import { builtFiles, reloadFor, reloadWhen } from '../../shared/panel-build';
import { dictating } from './dictation';
import { dialog, sheet, taskDetail, taskLayer, taskTalk, wsStatus } from './state';
import { unsentText } from './taskDrafts';
import { pickingFiles, uploading } from './upload';
import { editedTabs } from './windowTabs';

/** The built files this page named when it loaded, before any dynamic import added a link. */
const OWN = builtFiles(document.documentElement.outerHTML);

/** sessionStorage key of the served build this tab last reloaded for. */
const RELOADED_KEY = 'tmux-web-bridge:reloaded-for';

/** How long the hub's page may take to arrive before the check gives up. */
const CHECK_TIMEOUT_MS = 10_000;

/** The served build a reload waits for, or null. */
let pending: string | null = null;

/** Fields whose text is never lost by a reload: the terminal's input sends each key at once. */
const KEPT_FIELDS = '.term-input, .xterm-helper-textarea';

/** The focus is in a text field whose text a reload would lose. */
function typingInField(): boolean {
  const el = document.activeElement;
  if (!(el instanceof HTMLElement) || el.matches(KEPT_FIELDS)) return false;
  if (el instanceof HTMLInputElement) return !['button', 'checkbox', 'color', 'file', 'hidden', 'image', 'radio', 'range', 'reset', 'submit'].includes(el.type);
  return el instanceof HTMLTextAreaElement || el.isContentEditable;
}

/**
 * Whether the owner has something a reload would lose: a file tab with unsaved changes, an
 * open dialog, panel, task detail, conversation or «Agentes» layer, a dictation, files on their way or being picked, or
 * the focus in a text field. Every signal is read each time, so an effect calling it follows
 * all of them.
 */
function unsavedWork(): boolean {
  const held = [
    editedTabs.value.size > 0,
    dialog.value !== null,
    sheet.value !== null,
    taskLayer.value !== null,
    taskDetail.value !== null,
    taskTalk.value !== null,
    unsentText(),
    dictating.value !== null,
    uploading.value > 0,
    pickingFiles.value,
  ];
  return held.includes(true) || typingInField();
}

/** The build this tab last reloaded for (null for none), or undefined when sessionStorage cannot be used. */
function reloadedFor(): string | null | undefined {
  try {
    return sessionStorage.getItem(RELOADED_KEY);
  } catch {
    return undefined;
  }
}

/** Reloads for the pending build when nothing holds it. Without sessionStorage it never reloads: it could not stop a loop. */
function settle(first = false): void {
  if (!pending) return;
  const when = reloadWhen({ first, hidden: document.visibilityState === 'hidden', unsaved: unsavedWork() });
  if (when !== 'now') return;
  const key = pending;
  pending = null;
  try {
    sessionStorage.setItem(RELOADED_KEY, key);
  } catch {
    return;
  }
  console.warn('[versión] el servidor sirve otra versión del panel: se recarga');
  location.reload();
}

/** Asks the hub for its page and, when it names another build, reloads now or later. */
async function check(first: boolean): Promise<void> {
  let html: string;
  try {
    const res = await fetch('/', { cache: 'no-store', signal: AbortSignal.timeout(CHECK_TIMEOUT_MS) });
    if (!res.ok) return;
    html = await res.text();
  } catch {
    return;
  }
  const reloaded = reloadedFor();
  if (reloaded === undefined) return;
  const served = builtFiles(html);
  const key = reloadFor(OWN, served, reloaded);
  if (!key) {
    // The hub's own build again (a deploy undone), or one already reloaded for: nothing to wait for.
    if (served.length > 0) pending = null;
    return;
  }
  pending = key;
  settle(first);
}

let connected = false;
effect(() => {
  if (wsStatus.value !== 'open') return;
  const first = !connected;
  connected = true;
  void check(first);
});

addEventListener('visibilitychange', () => settle());

// What held the reload is gone (changes saved or discarded, a dialog or panel closed, a dictation
// or an upload ended): a page already in the background reloads now. The focus leaving a field
// is read once it settles.
effect(() => {
  if (!unsavedWork()) settle();
});
addEventListener('focusout', () => setTimeout(() => settle(), 0));
