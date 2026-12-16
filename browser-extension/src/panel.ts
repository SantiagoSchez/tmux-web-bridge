import { isPanelToExt, localRevealResult } from './logic';
import type { ExtToPanel, LocalRevealRequest, LocalRevealResult, Reply, Request } from './types';

// On the pages of the panel's own origin (the one of the options, registered at run time by
// background.ts): «Abrir carpeta» on this computer. The panel posts on its window and this
// answers there, only to messages of its own window and origin that are the panel's. Whether
// the native messaging helper answers is asked once per page; the panel learns it from
// `ready`, so a press never finds out too late that the helper is missing.

async function ask(msg: Request): Promise<LocalRevealResult> {
  let reply: Reply<unknown> | undefined;
  try {
    reply = await chrome.runtime.sendMessage(msg);
  } catch {
    return { ok: false, error: 'La extensión de twb se ha actualizado: recarga la página.' };
  }
  if (!reply) return { ok: false, error: 'La extensión de twb no ha contestado: recarga la página.' };
  return reply.ok ? localRevealResult(reply.data) : { ok: false, error: reply.error };
}

function post(msg: ExtToPanel): void {
  window.postMessage(msg, location.origin);
}

let helper: Promise<LocalRevealResult> | null = null;

/** Tells the panel whether folders open here, asking the helper the first time. */
function announce(): void {
  helper ??= ask({ type: 'helper' });
  void helper.then((r) => post(r.ok ? { twb: 'ext', type: 'ready', reveal: true, machine: r.machine } : { twb: 'ext', type: 'ready', reveal: false }));
}

window.addEventListener('message', (e: MessageEvent) => {
  if (e.source !== window || e.origin !== location.origin || !isPanelToExt(e.data)) return;
  const msg = e.data;
  if (msg.type === 'hello') return announce();
  const req: LocalRevealRequest = { path: msg.path };
  if (msg.home !== undefined) req.home = msg.home;
  if (msg.open) req.open = true;
  void ask({ type: 'reveal', req }).then((result) => post({ twb: 'ext', type: 'revealed', id: msg.id, result }));
});

announce();
