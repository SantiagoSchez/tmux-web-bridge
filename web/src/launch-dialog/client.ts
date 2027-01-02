// The conversation with the client, the program whose frame holds the page (shared/launch-dialog.ts).
// Only that window is heard, and only at the origin of its first `init`, where everything after
// `ready` goes.

import { signal } from '@preact/signals';
import {
  LAUNCH_DIALOG,
  type ClientMessage,
  type LaunchAction,
  type LaunchDialogInit,
  type LaunchRequest,
  type LaunchUpdate,
  type PageMessage,
} from '../../../shared/launch-dialog';
import { prefs } from '../prefs';
import { cancelDictation, dictating, dictationInto } from '../recorder';
import { openDropdown } from '../state';

/** What the client gave at `init`, with what it has updated since; null until then, and the page draws nothing. */
export const init = signal<LaunchDialogInit | null>(null);

/** Why a request has no data, with the button the client offers for it. */
export class ClientError extends Error {
  constructor(
    message: string,
    readonly action?: LaunchAction,
  ) {
    super(message);
  }
}

/** The client's origin, once its `init` has said it. */
let origin: string | undefined;

/** A message without what `post` and `request` add to it. */
type Without<T, K extends string> = T extends unknown ? Omit<T, K> : never;

export function post(message: Without<PageMessage, 'twb'>): void {
  // Before `init` the client's origin is not known: only `ready`, which carries the version, goes then.
  window.parent.postMessage({ twb: LAUNCH_DIALOG, ...message }, origin ?? '*');
}

/** The requests with no answer yet. */
const waiting = new Map<number, { resolve: (data: unknown) => void; reject: (err: ClientError) => void }>();
let asked = 0;

/** Asks the client for something; fails with what it says, or never answers. */
export function request<T>(message: Without<LaunchRequest, 'twb' | 'type' | 'id'>): Promise<T> {
  const id = ++asked;
  return new Promise<T>((resolve, reject) => {
    waiting.set(id, { resolve: resolve as (data: unknown) => void, reject });
    post({ type: 'request', id, ...message });
  });
}

/**
 * The client's back button: a recording dictation is discarded, else the open list closes, and a
 * dictation the hub is finishing goes on. The client may count the press as one open thing less,
 * so what stays open is said again.
 */
function closeList(): void {
  const recording = !!dictationInto.peek() && dictating.peek()?.phase !== 'sending';
  if (recording) cancelDictation();
  // A list closed here leaves `openDropdown` at the next render: it is not said again.
  else openDropdown.peek()?.();
  if (dictationInto.peek() || (recording && openDropdown.peek())) post({ type: 'list', open: true });
}

/** Shows the theme and the mascots of `init` or of an update; nothing is stored. */
function draw({ theme, mascots }: Pick<LaunchUpdate, 'theme' | 'mascots'>): void {
  if (theme) document.documentElement.dataset.theme = theme === 'light' ? 'light' : 'dark';
  if (mascots !== undefined) prefs.value = { ...prefs.peek(), mascots };
}

function take(message: ClientMessage): void {
  if (message.type === 'answer') {
    const pending = waiting.get(message.id);
    if (!pending) return;
    waiting.delete(message.id);
    if (message.ok) pending.resolve(message.data);
    else pending.reject(new ClientError(String(message.error), message.action));
  } else if (message.type === 'update' && init.value) {
    const { theme, mascots, notice } = message;
    draw({ theme, mascots });
    if (notice !== undefined) init.value = { ...init.value, notice: notice ?? undefined };
  } else if (message.type === 'closeList') {
    closeList();
  }
}

/** Listens to the client and tells it the page is ready. */
export function connect(): void {
  addEventListener('message', (ev) => {
    if (ev.source !== window.parent || (origin !== undefined && ev.origin !== origin)) return;
    const message = ev.data as ClientMessage | undefined;
    if (message?.twb !== LAUNCH_DIALOG) return;
    if (origin !== undefined) return take(message);
    // An opaque origin cannot be written back to: such a page is no client.
    if (message.type !== 'init' || ev.origin === 'null') return;
    origin = ev.origin;
    draw({ theme: message.theme, mascots: message.mascots ?? true });
    init.value = message;
  });
  post({ type: 'ready', version: __TWB_VERSION__ });
}
