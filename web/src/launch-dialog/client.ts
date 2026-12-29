// The conversation with the client, the program whose frame holds the page (shared/launch-dialog.ts).

import { signal } from '@preact/signals';
import { LAUNCH_DIALOG, type LaunchDialogInit, type LaunchDialogReady } from '../../../shared/launch-dialog';

/** What the client gave at `init`; null until then, and the page draws nothing. */
export const init = signal<LaunchDialogInit | null>(null);

/** Listens to the client and tells it the page is ready. */
export function connect(): void {
  addEventListener('message', (ev) => {
    if (ev.source !== window.parent) return;
    const message = ev.data;
    if (message?.twb !== LAUNCH_DIALOG || message.type !== 'init') return;
    document.documentElement.dataset.theme = message.theme === 'light' ? 'light' : 'dark';
    init.value = message;
  });
  // The client's origin is not known before its first message, and `ready` carries only the version.
  const ready: LaunchDialogReady = { twb: LAUNCH_DIALOG, type: 'ready', version: __TWB_VERSION__ };
  window.parent.postMessage(ready, '*');
}
