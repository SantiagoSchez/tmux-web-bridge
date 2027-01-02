import { issueFromHref, issueFromPath, isIssueList, mayAddButton, siteTheme } from './logic';
import type { FromShell, Reply, Request, ShellHello, Source, ToShell } from './types';
import { GITHUB_PAGE_CSS, OVERLAY_CSS, TRELLO_PAGE_CSS } from './styles';

// On trello.com, a button on every card of the board (shown on hover); on github.com, one
// beside an issue's title and one on each row of a repository's issue list (shown on hover).
// Each opens the task dialog, which adds the card or the issue to twb's «Agentes» board, to
// the queue or run now. The dialog is the hub's own, shown by the extension's page (shell.ts);
// everything that takes the token happens in the service worker. One adapter per site.

const ICON = `<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M2.5 3.5h11a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1Zm0 1.5v6.5h11V5h-11Zm1.7 1.2 2.3 1.8-2.3 1.8-.9-1.1L4.5 8l-1.2-.9.9-.9ZM7.5 9.5h3.5V11H7.5V9.5Z"/></svg>`;

async function ask<T>(msg: Request): Promise<T> {
  let reply: Reply<T> | undefined;
  try {
    reply = await chrome.runtime.sendMessage(msg);
  } catch {
    throw new Error('La extensión se ha actualizado: recarga la página.');
  }
  if (!reply) throw new Error('La extensión no ha contestado: recarga la página.');
  if (!reply.ok) throw new Error(reply.error);
  return reply.data;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> & { class?: string } = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  const { class: cls, ...rest } = props;
  if (cls) node.className = cls;
  Object.assign(node, rest);
  node.append(...children);
  return node;
}

// ---------------------------------------------------------------- shadow root (dialog and toasts)

let root: ShadowRoot | null = null;

/** Closed: no script of the site reaches the dialog's frame, nor reads what is said of a task. */
function shadow(): ShadowRoot {
  if (root?.host.isConnected) return root;
  const host = el('div', { id: 'twb-launcher-root' });
  document.body.append(host);
  root = host.attachShadow({ mode: 'closed' });
  root.append(el('style', { textContent: OVERLAY_CSS }), el('div', { class: 'toasts', role: 'status', popover: 'manual' }));
  return root;
}

function toast(text: string, kind: 'ok' | 'warn' | 'error' = 'ok'): void {
  const box = shadow().querySelector<HTMLElement>('.toasts')!;
  const t = el('div', { class: `toast ${kind}` }, text);
  box.append(t);
  // Shown again, to be over an open dialog.
  if (box.matches(':popover-open')) box.hidePopover();
  box.showPopover();
  setTimeout(() => t.remove(), kind === 'ok' ? 6000 : 12000);
  t.addEventListener('click', () => t.remove());
}

// ---------------------------------------------------------------- dialog

// The dialog is the hub's page, in a frame of the extension's page (shell.ts) inside a modal
// <dialog>: the top layer keeps the site from taking the focus back, and the keys pressed in the
// frame never reach the site. What the two scripts say to each other goes over a MessageChannel.

interface Dialog {
  box: HTMLDialogElement;
  frame: HTMLIFrameElement;
  /** Where the focus was before. */
  previous: HTMLElement | null;
  key?: string;
  port?: MessagePort;
  /** A task is on its way. */
  busy: boolean;
  /** A list or a sheet of the dialog is open. */
  listOpen: boolean;
  /** An Escape that reached this page is down: its release closes the dialog. */
  leaving: boolean;
}

/** The dialog shown. One hidden while its task is on its way is no longer it, and lives until its `done`. */
let current: Dialog | null = null;

const systemDark = matchMedia('(prefers-color-scheme: dark)');
const theme = () => siteTheme(document.documentElement.getAttribute('data-color-mode'), systemDark.matches);

function tell(d: Dialog, msg: ToShell): void {
  d.port?.postMessage(msg);
}

function focusDialog(d: Dialog): void {
  d.frame.focus();
  tell(d, { type: 'focus' });
}

/** No longer the dialog shown: hidden or gone, the focus goes back where it was. */
function leave(d: Dialog): void {
  if (current !== d) return;
  current = null;
  const was = d.previous;
  // A task button shows on hover only: the one the focus goes back to stays until it loses it.
  if (was?.matches('[class*="twb-launch"]')) {
    was.classList.add('twb-return');
    was.addEventListener('blur', () => was.classList.remove('twb-return'), { once: true });
  }
  d.box.close();
  was?.focus?.();
}

function remove(d: Dialog): void {
  leave(d);
  d.port?.close();
  d.box.remove();
  if (d.key) void ask({ type: 'discard', key: d.key }).catch(() => {});
}

/** Escape, or a close request of the browser (the back button of a phone), that reached this page and not the frame. */
function back(d: Dialog): void {
  if (d.listOpen) tell(d, { type: 'closeList' });
  else if (!d.busy) remove(d);
  else focusDialog(d);
}

/** What the dialog's page says. */
function hear(d: Dialog, msg: FromShell): void {
  switch (msg.type) {
    case 'list':
      d.listOpen = msg.open;
      return;
    case 'busy':
      d.busy = msg.busy;
      return;
    case 'close':
      // With a task on its way, its `done` still has something to say.
      return msg.pending ? leave(d) : remove(d);
    case 'done':
      remove(d);
      for (const n of msg.notices) toast(n.text, n.kind);
  }
}

function connect(d: Dialog, name: string): void {
  const channel = new MessageChannel();
  d.port = channel.port1;
  channel.port1.onmessage = ({ data }: MessageEvent<FromShell>) => hear(d, data);
  const hello: ShellHello = { twb: 'launch-shell', theme: theme(), name };
  // To the extension's origin: the frame's dynamic address redirects to it.
  d.frame.contentWindow!.postMessage(hello, `chrome-extension://${chrome.runtime.id}`, [channel.port2]);
  d.frame.focus();
}

function openDialog(source: Source, name: string): void {
  if (current) remove(current);
  // The dictation's microphone, for the hub's page two frames down. With `*`: the dynamic address
  // of shell.html redirects to the extension's origin, which a plain `microphone` does not name.
  const frame = el('iframe', { title: 'Añadir una tarea a twb', allow: 'microphone *' });
  const box = el('dialog', { class: 'dialog' }, frame);
  const d: Dialog = { box, frame, previous: document.activeElement as HTMLElement | null, busy: false, listOpen: false, leaving: false };
  shadow().append(box);
  // Shown at once: from here on the keys are the dialog's.
  box.showModal();
  current = d;
  fit();
  box.addEventListener('cancel', (e) => {
    e.preventDefault();
    back(d);
  });
  // The browser closes it all the same after a second close request with no press in between.
  box.addEventListener('close', () => {
    if (current === d) remove(d);
  });
  void ask<string>({ type: 'open', source })
    .then((key) => {
      d.key = key;
      if (current !== d) return remove(d);
      frame.addEventListener('load', () => connect(d, name), { once: true });
      frame.src = chrome.runtime.getURL(`shell.html?key=${key}`);
    })
    .catch((err: Error) => {
      remove(d);
      toast(err.message, 'error');
    });
}

// Captured before the site's own shortcuts: while the dialog is open, keys are its own. Those
// pressed in the frame never come here; these are what a script simulates, and what is pressed
// if the focus left the frame, which takes it back. One press of Escape closes the open list, on
// the press, or else the dialog, on the release: closed on the press, its repeats and its release
// would reach the site. The repeats of a key held down do nothing.
const KEY_EVENTS = ['keydown', 'keypress', 'keyup'] as const;

function onKey(e: KeyboardEvent): void {
  const d = current;
  if (!d) return;
  // The site replaced its page, and the dialog with it.
  if (!d.box.isConnected) return remove(d);
  e.stopPropagation();
  if (!e.isTrusted) return;
  if (e.key !== 'Escape') {
    if (e.type === 'keydown') focusDialog(d);
  } else if (e.type === 'keydown') {
    e.preventDefault();
    if (e.repeat) return;
    // Each press decides anew: the release of an earlier one may have gone to another window.
    d.leaving = !d.listOpen;
    if (d.listOpen) back(d);
  } else if (e.type === 'keyup' && d.leaving) {
    d.leaving = false;
    back(d);
  }
}
for (const type of KEY_EVENTS) window.addEventListener(type, onKey, true);

/** The frame is as high as what shows of the page, which an on-screen keyboard shortens. */
function fit(): void {
  if (!current || !window.visualViewport) return;
  current.box.style.height = `${window.visualViewport.height}px`;
  current.box.style.top = `${window.visualViewport.offsetTop}px`;
}
window.visualViewport?.addEventListener('resize', fit);
window.visualViewport?.addEventListener('scroll', fit);

function themeChanged(): void {
  if (current) tell(current, { type: 'theme', theme: theme() });
}
systemDark.addEventListener('change', themeChanged);
new MutationObserver(themeChanged).observe(document.documentElement, { attributeFilter: ['data-color-mode'] });

// ---------------------------------------------------------------- the buttons on the page

/** A task button. The site opens what is under it (or starts dragging it) on these: the button keeps them. */
function launchButton(cls: string, onLaunch: () => void): HTMLButtonElement {
  const btn = el('button', { type: 'button', class: cls, title: 'Añadir una tarea a twb', innerHTML: ICON });
  btn.setAttribute('aria-label', 'Añadir una tarea a twb');
  btn.draggable = false;
  for (const type of ['pointerdown', 'mousedown', 'mouseup', 'pointerup', 'dragstart']) {
    btn.addEventListener(type, (e) => e.stopPropagation());
  }
  btn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    onLaunch();
  });
  return btn;
}

/** A site: its page CSS, and what puts the buttons on its page (run again on every change). */
interface Adapter {
  css: string;
  scan(): void;
}

// ---------------------------------------------------------------- Trello: each card of a board

const CARD = 'li[data-testid="list-card"]';

function cardId(li: Element): string | null {
  return li.querySelector('[data-card-id]')?.getAttribute('data-card-id') ?? li.getAttribute('data-card-drop-card-id');
}

const trello: Adapter = {
  css: TRELLO_PAGE_CSS,
  scan() {
    for (const li of document.querySelectorAll<HTMLElement>(CARD)) {
      if (li.querySelector(':scope > .twb-launch')) continue;
      li.append(
        launchButton('twb-launch', () => {
          const id = cardId(li);
          const name = li.querySelector('[data-testid="card-name"]')?.textContent?.trim() ?? '';
          if (id) openDialog({ kind: 'trello', cardId: id }, name);
          else toast('No se reconoce esta tarjeta', 'error');
        }),
      );
    }
  },
};

// ---------------------------------------------------------------- GitHub: an issue's page and the issue list

// Issues are found by their address (the page's, and each link's), never by GitHub's class
// names, which change with each redesign. Pull requests have other addresses: no button.

/** When each app of GitHub still being built was first waited for. */
const waitingSince = new WeakMap<Element, number>();

/**
 * Whether a button may go into this place now: GitHub sends its pages built, and nothing is
 * added to one of its apps until React has made it its own (the class only says when). If not
 * yet, the page is scanned again shortly: the observer does not see a class change.
 */
function ready(place: Element): boolean {
  const app = place.closest('react-app');
  if (!app) return true;
  const since = waitingSince.get(app) ?? performance.now();
  waitingSince.set(app, since);
  if (mayAddButton(app.classList.contains('loaded'), performance.now() - since)) return true;
  schedule();
  return false;
}

/** The issue page's button, where it was put, and for which issue. */
let issueButton: { btn: HTMLElement; key: string; anchor: Element | null } | null = null;

/** The issue's title on its page, beside which the button goes; null puts it floating. */
function issueTitle(): Element | null {
  return document.querySelector('[data-testid="issue-title"]') ?? document.querySelector('main h1');
}

function scanIssuePage(): void {
  const here = issueFromPath(location.pathname);
  const key = here ? `${here.repo}#${here.number}` : '';
  const anchor = here ? issueTitle() : null;
  const b = issueButton;
  if (b && b.btn.isConnected && b.key === key && b.anchor === anchor && (!anchor || anchor.isConnected)) return;
  b?.btn.remove();
  issueButton = null;
  if (!here) return;
  // With no title, an app still being built may be the one that brings it: no floating button yet.
  const place = anchor ?? document.querySelector('react-app:not(.loaded)');
  if (place && !ready(place)) return;
  const btn = launchButton(`twb-launch-issue${anchor ? '' : ' floating'}`, () => openDialog({ kind: 'github', ...here }, issueTitle()?.textContent?.trim() ?? ''));
  if (!anchor) document.body.append(btn);
  else if (anchor.matches('[data-testid="issue-title"]')) anchor.after(btn);
  else anchor.append(btn);
  issueButton = { btn, key, anchor };
}

function scanIssueList(): void {
  if (!isIssueList(location.pathname)) return;
  for (const a of document.querySelectorAll<HTMLAnchorElement>('a[href*="/issues/"]')) {
    const issue = issueFromHref(a.getAttribute('href') ?? '');
    const row = issue && a.closest('li, [role="row"], [role="listitem"]');
    if (!issue || !row || row.querySelector(':scope > .twb-launch-row') || !ready(row)) continue;
    row.setAttribute('data-twb-row', '');
    row.append(launchButton('twb-launch-row', () => openDialog({ kind: 'github', ...issue }, a.textContent?.trim() ?? '')));
  }
}

const github: Adapter = {
  css: GITHUB_PAGE_CSS,
  scan() {
    scanIssuePage();
    scanIssueList();
  },
};

// ---------------------------------------------------------------- start

const site = location.hostname === 'github.com' ? github : trello;

// A timer, not requestAnimationFrame: that one waits while the tab is in the background. It
// also catches GitHub's navigation inside the page, which changes the address without a load.
let queued = false;
function schedule(): void {
  if (queued) return;
  queued = true;
  setTimeout(() => {
    queued = false;
    site.scan();
  }, 50);
}

document.head.append(el('style', { id: 'twb-launcher-style', textContent: site.css }));
new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
site.scan();
