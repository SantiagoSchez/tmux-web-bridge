import { launchHash, PROTOCOL_PARAM } from '../../shared/panel-links';
import { replaceEntry } from './historyEntry';
import { navigate } from './router';

// A link to the panel opened from outside it (a Stream Deck key, another program) while the panel
// is installed as an app: with the manifest's launch_handler (focus-existing), the browser brings the
// open window to the front and queues the launch here instead of opening a second window. The
// window goes to the link's place without reloading. The app's own icon names no place, and the
// window stays where it was. A `web+twb:` link reaches the app through the manifest's protocol
// handler, as the panel's address with that link in PROTOCOL_PARAM: the window goes to its place
// and the parameter leaves the address.

interface LaunchParams {
  targetURL?: string;
}

interface LaunchQueue {
  setConsumer(consumer: (params: LaunchParams) => void): void;
}

/** The Launch Handler API, not in TypeScript's DOM library yet; absent outside Chromium. */
function launchQueue(): LaunchQueue | null {
  const q: unknown = Reflect.get(window, 'launchQueue');
  return typeof q === 'object' && q !== null && typeof Reflect.get(q, 'setConsumer') === 'function' ? (q as LaunchQueue) : null;
}

/** Removes the protocol launch's parameter from the window's address, keeping its hash. */
function dropProtocolParam(): void {
  const u = new URL(location.href);
  if (!u.searchParams.has(PROTOCOL_PARAM)) return;
  u.searchParams.delete(PROTOCOL_PARAM);
  replaceEntry(history.state, `${u.pathname}${u.search}${u.hash}`);
}

function land(url: string, replace: boolean): void {
  const hash = launchHash(url, location.origin);
  dropProtocolParam();
  if (hash) navigate(hash, replace);
}

// A protocol launch that opened this window: it loaded at the handler's address, so it lands in
// place, with no entry for the list it would otherwise show first. The launch queue may hand the
// same launch over again; the window is then already there.
if (new URL(location.href).searchParams.has(PROTOCOL_PARAM)) land(location.href, true);

launchQueue()?.setConsumer((params) => {
  if (params.targetURL) land(params.targetURL, false);
});
