// The extension's page between the site and the hub's dialog (shell.html), in the modal dialog
// the content script opens. The site's policy does not stop a frame of the extension, so the
// hub's page can be shown inside it. The site's upgrade-insecure-requests still reaches what that
// page loads apart: the hub serves it as one file, and with a hub on http:// only its fonts are
// missed, which fall back to the system's. This is the client of the hub's dialog (the messages
// of shared/launch-dialog.ts), with the service worker doing what takes the token, and draws a
// card of its own when there is no dialog to show. It never posts to the window that holds it:
// what it has to say to the content script goes over the channel that script gave it.
import { LAUNCH_DIALOG, type ClientMessage, type LaunchContext, type LaunchNotice, type PageMessage } from '../../shared/launch-dialog';
import { dialogAnswer, dialogCard, OPEN_OPTIONS, RELOAD, updateNotice } from './logic';
import { SHELL_CSS } from './styles';
import type { BranchList, DialogCard, FromShell, Reply, Request, ShellHello, TaskAddResult, ToShell } from './types';

/** How long the hub's dialog has to say it is ready. */
const READY_MS = 8000;

async function ask<T>(msg: Request): Promise<Reply<T>> {
  try {
    return (await chrome.runtime.sendMessage(msg)) ?? { ok: false, error: 'La extensión no ha contestado: recarga la página.' };
  } catch {
    return { ok: false, error: 'La extensión se ha actualizado: recarga la página.' };
  }
}

async function connect(hello: ShellHello, port: MessagePort): Promise<void> {
  const key = new URLSearchParams(location.search).get('key') ?? '';
  let theme = hello.theme;
  /** The frame of the hub's dialog, while there is one. */
  let hub: { frame: HTMLIFrameElement; origin: string } | null = null;
  /** The dialog has been told to draw itself. */
  let drawn = false;
  let notice: LaunchNotice | undefined;
  let waiting: ReturnType<typeof setTimeout> | undefined;

  const toSite = (msg: FromShell) => port.postMessage(msg);
  const toHub = (msg: ClientMessage) => hub?.frame.contentWindow?.postMessage(msg, hub.origin);
  const close = () => toSite({ type: 'close', pending: false });
  const openOptions = async () => {
    await ask({ type: 'openOptions' });
    close();
  };

  function button(label: string, onClick: () => void, cls = ''): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.textContent = label;
    b.addEventListener('click', onClick);
    return b;
  }

  /** The card in place of the dialog. */
  function show({ text, options }: DialogCard): void {
    clearTimeout(waiting);
    hub = null;
    const veil = document.createElement('div');
    veil.className = 'veil';
    veil.dataset.theme = theme;
    const card = document.createElement('div');
    card.className = 'card';
    card.setAttribute('role', 'alertdialog');
    card.setAttribute('aria-modal', 'true');
    card.setAttribute('aria-label', 'twb');
    const said = document.createElement('p');
    said.textContent = text;
    const buttons = document.createElement('div');
    buttons.className = 'buttons';
    buttons.append(button('Cerrar', close));
    if (options) buttons.append(button('Abrir opciones', () => void openOptions(), 'primary'));
    card.append(said, buttons);
    veil.append(card);
    veil.addEventListener('mousedown', (e) => {
      if (e.target === veil) close();
    });
    document.body.replaceChildren(veil);
    (buttons.lastElementChild as HTMLButtonElement).focus();
  }

  // While no dialog of the hub has the keys, Escape closes this one.
  addEventListener('keydown', () => {
    if (drawn) hub?.frame.focus();
  });
  addEventListener('keyup', (e) => {
    if (e.key === 'Escape' && !(drawn && hub)) close();
  });

  port.onmessage = ({ data }: MessageEvent<ToShell>) => {
    if (data.type === 'theme') {
      theme = data.theme;
      const veil = document.querySelector<HTMLElement>('.veil');
      if (veil) veil.dataset.theme = theme;
      if (drawn) toHub({ twb: LAUNCH_DIALOG, type: 'update', theme });
    } else if (data.type === 'closeList') {
      toHub({ twb: LAUNCH_DIALOG, type: 'closeList' });
    } else {
      hub?.frame.focus();
    }
  };

  const started = await ask<{ hub: string }>({ type: 'start', key });
  if (!started.ok) return show(started.card ?? { text: started.error });
  // The dialog loads while the panel is asked: the machines, and the card or the issue.
  const context = ask<LaunchContext>({ type: 'context', key });
  const update = ask<{ version: string | null }>({ type: 'update' });

  /** What the dialog's page posts (only its frame, from the hub's origin). */
  async function fromHub(msg: PageMessage): Promise<void> {
    switch (msg.type) {
      case 'ready':
        clearTimeout(waiting);
        hub!.frame.focus();
        drawn = true;
        toHub({ twb: LAUNCH_DIALOG, type: 'init', title: 'Añadir una tarea a twb', theme, subtitle: hello.name || undefined, notice, microphone: true });
        return;
      case 'request':
        if (msg.what === 'context') {
          toHub(dialogAnswer(msg.id, await context));
        } else if (msg.what === 'branches') {
          toHub(dialogAnswer(msg.id, await ask<BranchList>({ type: 'branches', key, host: msg.host, target: msg.target })));
        } else if (msg.what === 'add') {
          toSite({ type: 'busy', busy: true });
          const reply = await ask<TaskAddResult>({ type: 'add', key, request: msg.request, remember: msg.remember });
          toSite({ type: 'busy', busy: false });
          toHub(dialogAnswer(msg.id, reply));
        }
        return;
      case 'list':
        return toSite({ type: 'list', open: msg.open });
      case 'action':
        if (msg.id === OPEN_OPTIONS) await openOptions();
        else if (msg.id === RELOAD) await ask({ type: 'openExtensions' });
        return;
      case 'close':
        return toSite({ type: 'close', pending: msg.pending });
      case 'done':
        return toSite({ type: 'done', notices: msg.notices });
    }
  }
  addEventListener('message', (e: MessageEvent<PageMessage>) => {
    if (!hub || e.source !== hub.frame.contentWindow || e.origin !== hub.origin || e.data?.twb !== LAUNCH_DIALOG) return;
    void fromHub(e.data);
  });

  const frame = document.createElement('iframe');
  frame.title = 'twb';
  frame.allow = 'microphone';
  frame.src = `${started.data.hub}/launch-dialog.html`;
  hub = { frame, origin: new URL(started.data.hub).origin };
  document.body.append(frame);
  waiting = setTimeout(() => show(dialogCard({ kind: 'silent' })!), READY_MS);
  void context.then((reply) => {
    if (!reply.ok && reply.card) show(reply.card);
  });
  void update.then((reply) => {
    notice = updateNotice(reply.ok ? reply.data.version : null);
    if (drawn && notice) toHub({ twb: LAUNCH_DIALOG, type: 'update', notice });
  });
}

const style = document.createElement('style');
style.textContent = SHELL_CSS;
document.head.append(style);

// The content script's first message, with its end of the channel. Only the first one counts.
function greet(e: MessageEvent<ShellHello>): void {
  if (e.source !== window.parent || e.data?.twb !== 'launch-shell' || !e.ports[0]) return;
  removeEventListener('message', greet);
  void connect(e.data, e.ports[0]);
}
addEventListener('message', greet);
