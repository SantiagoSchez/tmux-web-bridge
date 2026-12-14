import { launchHash } from '../../shared/panel-links';
import { navigate } from './router';

// A link to the panel opened from outside it (a Stream Deck key, another program) while the panel
// is installed as an app: with the manifest's launch_handler (focus-existing), the browser brings the
// open window to the front and queues the launch here instead of opening a second window. The
// window goes to the link's place without reloading. The app's own icon names no place, and the
// window stays where it was.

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

launchQueue()?.setConsumer((params) => {
  const hash = params.targetURL ? launchHash(params.targetURL, location.origin) : null;
  if (hash) navigate(hash);
});
