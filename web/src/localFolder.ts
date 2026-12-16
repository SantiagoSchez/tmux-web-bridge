import { signal } from '@preact/signals';
import { isExtToPanel } from '../../shared/local-folder';
import type { LocalRevealRequest, LocalRevealResult, PanelToExt } from '../../shared/types';

// «Abrir carpeta» on this computer, through the twb extension loaded in this browser and the
// kit's native messaging helper (browser-extension/src/panel.ts, host-kit/twb-native-host.sh).
// The extension says at load whether its helper answers: only then does «Abrir carpeta» (the
// viewer's, the project tree's, the explorer tab's, all through reveal.ts) open here instead of
// on the entry's machine, so a press never falls back to the hub.

/** This computer's name when the extension's helper opens folders here ('' when it gave none); null otherwise. */
export const localFolders = signal<string | null>(null);

/** How long a reveal waits for the extension before it says so. */
const REVEAL_TIMEOUT = 10_000;

const pending = new Map<string, (result: LocalRevealResult) => void>();
let nextId = 0;

function post(msg: PanelToExt): void {
  window.postMessage(msg, location.origin);
}

window.addEventListener('message', (e: MessageEvent) => {
  if (e.source !== window || e.origin !== location.origin || !isExtToPanel(e.data)) return;
  const msg = e.data;
  if (msg.type === 'ready') {
    localFolders.value = msg.reveal ? (msg.machine ?? '') : null;
    return;
  }
  pending.get(msg.id)?.(msg.result);
  pending.delete(msg.id);
});

// The extension may have announced itself before this module loaded: ask again.
post({ twb: 'panel', type: 'hello' });

/** Opens on this computer the folder that holds a file or a folder, or with `open` that folder itself; rejects with the reason when nothing opened. */
export function revealHere(req: LocalRevealRequest): Promise<{ machine: string }> {
  const id = `r${++nextId}`;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error('La extensión de twb no ha contestado: recarga el panel.'));
    }, REVEAL_TIMEOUT);
    pending.set(id, (result) => {
      clearTimeout(timer);
      if (result.ok) resolve({ machine: result.machine });
      else reject(new Error(result.error));
    });
    post({ twb: 'panel', type: 'reveal', id, ...req });
  });
}
