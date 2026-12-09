// Keeps the panel on the build the hub serves. A browser can hand back a copy of an older
// page (Chrome restoring an installed app's page did, with the hub several releases ahead),
// so each time the app websocket opens, the first time and after every reconnection (a hub
// restart is when a new build arrives), the panel asks the hub for its page without any
// cache and compares the hashed files it names with those of its own page. On another
// build it reloads itself as shared/panel-build.ts decides: never over unsaved file tabs,
// at once on the first connection or in the background, otherwise when the page goes to
// the background; and once per served build, remembered for the tab in sessionStorage.

import { effect } from '@preact/signals';
import { builtFiles, reloadFor, reloadWhen } from '../../shared/panel-build';
import { wsStatus } from './state';
import { editedTabs } from './windowTabs';

/** The built files this page named when it loaded, before any dynamic import added a link. */
const OWN = builtFiles(document.documentElement.outerHTML);

/** sessionStorage key of the served build this tab last reloaded for. */
const RELOADED_KEY = 'tmux-web-bridge:reloaded-for';

/** How long the hub's page may take to arrive before the check gives up. */
const CHECK_TIMEOUT_MS = 10_000;

/** The served build a reload waits for, or null. */
let pending: string | null = null;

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
  const when = reloadWhen({ first, hidden: document.visibilityState === 'hidden', edited: editedTabs.value.size > 0 });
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

// Unsaved changes saved or discarded: a page already in the background reloads now.
effect(() => {
  if (editedTabs.value.size === 0) settle();
});
