import { addedNotices, agentChoices, agentToShow, chooseFolder, dialogStart, folderChoices, folderNotes, hostLoadNote, isTempTarget, issueFromHref, issueFromPath, isIssueList, launchFolders, machineChoices, pickBase, placeAgent, placeOn, targetLoads, taskRequest, unplacedAgent, worktreeNameProblem } from './logic';
import type { AgentId } from '../../shared/agents';
import { optionText } from '../../shared/dropdown';
import type { BranchList, ExtHostTargets, LaunchContext, Reply, Request, Source, TaskAddResult } from './types';
import { DIALOG_CSS, GITHUB_PAGE_CSS, TRELLO_PAGE_CSS } from './styles';

// On trello.com, a button on every card of the board (shown on hover); on github.com, one
// beside an issue's title and one on each row of a repository's issue list (shown on hover).
// Each opens the task dialog, which adds the card or the issue to twb's «Agentes» board, to
// the queue or run now. Everything else (twb, and through it Trello and GitHub) happens in
// the service worker. One dialog for both sites, one adapter per site.

const ICON = `<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M2.5 3.5h11a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1Zm0 1.5v6.5h11V5h-11Zm1.7 1.2 2.3 1.8-2.3 1.8-.9-1.1L4.5 8l-1.2-.9.9-.9ZM7.5 9.5h3.5V11H7.5V9.5Z"/></svg>`;

class AskError extends Error {
  constructor(
    message: string,
    readonly setup = false,
  ) {
    super(message);
  }
}

async function ask<T>(msg: Request): Promise<T> {
  let reply: Reply<T> | undefined;
  try {
    reply = await chrome.runtime.sendMessage(msg);
  } catch {
    throw new AskError('La extensión se ha actualizado: recarga la página.');
  }
  if (!reply) throw new AskError('La extensión no ha contestado: recarga la página.');
  if (!reply.ok) throw new AskError(reply.error, reply.setup);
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

function shadow(): ShadowRoot {
  if (root?.host.isConnected) return root;
  const host = el('div', { id: 'twb-launcher-root' });
  document.body.append(host);
  root = host.attachShadow({ mode: 'open' });
  root.append(el('style', { textContent: DIALOG_CSS }), el('div', { class: 'toasts', role: 'status' }));
  return root;
}

function toast(text: string, kind: 'ok' | 'warn' | 'error' = 'ok'): void {
  const box = shadow().querySelector('.toasts')!;
  const t = el('div', { class: `toast ${kind}` }, text);
  box.append(t);
  setTimeout(() => t.remove(), kind === 'ok' ? 6000 : 12000);
  t.addEventListener('click', () => t.remove());
}

// ---------------------------------------------------------------- dialog

let open: { close: () => void } | null = null;
const KEY_EVENTS = ['keydown', 'keypress', 'keyup'] as const;

function openDialog(source: Source, fallbackName: string): void {
  open?.close();
  const r = shadow();
  const body = el('div', { class: 'body' }, el('p', { class: 'muted' }, source.kind === 'trello' ? 'Cargando máquinas y tarjeta…' : 'Cargando máquinas e issue…'));
  const footer = el('footer');
  const title = el('h2', { id: 'twb-title' }, 'Añadir una tarea a twb');
  const sub = el('p', { class: 'card-name' }, fallbackName);
  const dialog = el('div', { class: 'dialog', role: 'dialog' }, el('header', {}, title, sub), body, footer);
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-labelledby', 'twb-title');
  const backdrop = el('div', { class: 'backdrop' }, dialog);
  r.append(backdrop);

  const previous = document.activeElement as HTMLElement | null;
  const close = () => {
    backdrop.remove();
    for (const type of KEY_EVENTS) document.removeEventListener(type, onKey, true);
    open = null;
    previous?.focus?.();
  };
  open = { close };
  let submit: (() => void) | null = null;
  // Captured before the site's own shortcuts: while the dialog is open, keys are its own.
  // Trello answers keypress and keyup on document too, and sees this shadow root's host as
  // the target, not a text field, so all three are stopped; GitHub's listen to keydown on
  // document, stopped as well. Stopping keeps the typing.
  const onKey = (e: KeyboardEvent) => {
    if (e.type === 'keydown') {
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
        // Closed on keydown: this Escape's keyup is still to come, and is the dialog's too.
        document.addEventListener('keyup', (up) => up.stopPropagation(), { capture: true, once: true });
      } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && submit) {
        e.preventDefault();
        submit();
      }
    }
    e.stopPropagation();
  };
  for (const type of KEY_EVENTS) document.addEventListener(type, onKey, true);
  backdrop.addEventListener('mousedown', (e) => {
    if (e.target === backdrop) close();
  });

  const cancel = el('button', { type: 'button', class: 'btn' }, 'Cancelar');
  cancel.addEventListener('click', close);
  footer.append(cancel);
  cancel.focus();

  const fail = (err: unknown) => {
    const e = err instanceof AskError ? err : new AskError((err as Error).message);
    body.replaceChildren(el('p', { class: 'error' }, e.message));
    if (e.setup) {
      const opts = el('button', { type: 'button', class: 'btn primary' }, 'Abrir opciones');
      opts.addEventListener('click', () => {
        void ask({ type: 'openOptions' });
        close();
      });
      footer.append(opts);
    }
  };

  // A newer version on disk: said above the form, with the way to load it.
  ask<{ version: string | null }>({ type: 'update' }).then(({ version }) => {
    if (!version || open?.close !== close) return;
    const reload = el('button', { type: 'button', class: 'btn' }, 'Recargar');
    reload.addEventListener('click', () => void ask({ type: 'openExtensions' }));
    dialog.insertBefore(el('div', { class: 'update' }, el('span', {}, `Versión ${version} de la extensión lista: recárgala en chrome://extensions.`), reload), body);
  }, () => {});

  ask<LaunchContext>({ type: 'context', source }).then((ctx) => {
    if (open?.close !== close) return;
    sub.textContent = ctx.item.title;
    submit = buildForm(ctx, body, footer, close, fail);
  }, fail);
}

/** Fills the dialog with the form. Returns what runs it at once («Ejecutar ya»), for Ctrl+Enter. */
function buildForm(ctx: LaunchContext, body: HTMLElement, footer: HTMLElement, close: () => void, fail: (err: unknown) => void): () => void {
  const hosts = ctx.targets.hosts;
  const rows = launchFolders(hosts, ctx.targets.tempTasks === true);
  const loadOf = targetLoads(hosts);
  /** The folder and the machine chosen: the task's target is that folder's on that machine. */
  let choice = dialogStart(rows, ctx.remembered, loadOf);
  const destSel = el('select', { id: 'twb-dest' });
  destSel.append(el('option', { value: '', disabled: true }, 'Elige una carpeta…'));
  const folders = folderChoices(rows);
  for (const group of new Set(folders.map((f) => f.group))) {
    const parent = group ? el('optgroup', { label: group }) : destSel;
    for (const f of folders.filter((x) => x.group === group)) parent.append(el('option', { value: f.value }, f.label));
    if (group) destSel.append(parent);
  }
  destSel.value = choice.row;
  /** The folders the list lacks, and why. */
  const notes = folderNotes(hosts, 'Ajustes › Carpetas de twb').map((text) => el('p', { class: 'muted small' }, text));
  const hostSel = el('select', { id: 'twb-host' });
  /** Where the chosen machine keeps the folder. */
  const path = el('p', { class: 'muted small path' });
  /** The chosen machine's count, under the field: an option cannot be coloured. */
  const loadNote = el('p', { class: 'muted small', ariaLive: 'polite' });
  const showLoad = (host: ExtHostTargets | undefined) => {
    const { text, full } = hostLoadNote(host);
    loadNote.textContent = text;
    loadNote.classList.toggle('full', full);
  };
  const choices = agentChoices(ctx.targets);
  const agentSel = el('select', { id: 'twb-agent' });
  for (const a of choices.options) agentSel.append(el('option', { value: a.id }, a.name));
  /** The agent the owner picked by hand: once set, a change of machine or folder keeps it. */
  let pickedAgent: AgentId | null = null;
  const agentNote = el('p', { class: 'muted small' }, choices.note ?? '');
  const prompt = el('textarea', { id: 'twb-prompt', rows: 3, value: ctx.item.prompt });
  const skip = el('input', { type: 'checkbox', id: 'twb-skip', checked: ctx.skipPermissions });
  const inWorktree = el('input', { type: 'checkbox', id: 'twb-wt', checked: ctx.worktree });
  const wtRow = el('label', { class: 'check' }, inWorktree, el('span', {}, 'En un worktree nuevo'));
  const wtName = el('input', { type: 'text', id: 'twb-wt-name', value: ctx.item.worktree, spellcheck: false, autocomplete: 'off' });
  const wtNote = el('p', { class: 'error small' });
  const wtField = el('label', { class: 'field' }, el('span', {}, 'Worktree (y rama)'), wtName, wtNote);
  const baseSel = el('select', { id: 'twb-base' });
  const baseNote = el('p', { class: 'muted small' });
  const baseAgain = el('button', { type: 'button', class: 'btn' }, 'Volver a leer');
  const baseField = el('div', {}, el('label', { class: 'field' }, el('span', {}, 'Rama base (de origin)'), baseSel, baseNote), baseAgain);
  const queueBtn = el('button', { type: 'button', class: 'btn' }, 'A la cola');
  const nowBtn = el('button', { type: 'button', class: 'btn primary', title: 'Ctrl+Enter' }, 'Ejecutar ya');

  const row = () => rows.find((r) => r.key === choice.row);
  const place = () => placeOn(row(), choice.host);
  const target = () => place()?.target;
  /** «Carpeta temporal» chosen: no worktree, so its fields go and the task adds none. */
  const temp = () => isTempTarget(target());
  /** Whether the task goes in a new worktree: the box, unless the temporary folder is chosen. */
  const worktreeOn = () => inWorktree.checked && !temp();
  /** The base branch choice follows the folder: read again from the hub when it changes. */
  let branchesKey = '';
  let baseReady = false;
  const loadBranches = () => {
    const dest = target();
    const host = choice.host;
    const key = worktreeOn() && dest && !isTempTarget(dest) ? `${host}\n${JSON.stringify(dest)}` : '';
    if (key === branchesKey) return;
    branchesKey = key;
    baseReady = false;
    baseNote.textContent = '';
    baseAgain.hidden = true;
    baseSel.disabled = true;
    baseSel.replaceChildren(el('option', {}, key ? 'Cargando ramas…' : 'Elige primero la carpeta'));
    if (!key || !dest || isTempTarget(dest)) return;
    const settle = (note: string) => {
      baseNote.textContent = note;
      update();
    };
    /** No branch to pick: the task runs without a base, and the list can be read again. */
    const withoutBase = (note: string) => {
      baseSel.append(el('option', { value: '' }, 'Sin rama base'));
      baseReady = true;
      baseAgain.hidden = false;
      settle(`${note} Puedes añadirla igualmente, sin rama base.`);
    };
    ask<BranchList>({ type: 'branches', host, target: dest }).then(
      (list) => {
        if (branchesKey !== key) return;
        baseSel.replaceChildren();
        if (!list.repo) return settle('La carpeta no es un repositorio git: la tarea no puede ir en un worktree.');
        if (!list.branches.length) {
          return withoutBase(list.fetchError ? `No hay ramas de origin: ${list.fetchError.replace(/\.$/, '')}.` : 'origin no tiene ramas de las que partir.');
        }
        for (const b of list.branches) baseSel.append(el('option', { value: b }, optionText({ label: b, detail: b === list.base ? 'base del proyecto' : undefined })));
        baseSel.value = pickBase(ctx.remembered?.base, list) ?? list.branches[0];
        baseSel.disabled = false;
        baseReady = true;
        settle(list.fetchError ? `No se han podido actualizar las ramas: ${list.fetchError}` : '');
      },
      (err: Error) => {
        if (branchesKey !== key) return;
        baseSel.replaceChildren();
        withoutBase(`No se han podido leer las ramas: ${err.message.replace(/\.$/, '')}.`);
      },
    );
  };
  let busy = false;
  const update = () => {
    loadBranches();
    const wt = worktreeOn();
    const problem = wt ? worktreeNameProblem(wtName.value.trim()) : null;
    wtField.hidden = !wt;
    baseField.hidden = !wt;
    wtRow.hidden = temp();
    wtNote.textContent = problem ?? '';
    const blocked = busy || !target() || (!prompt.value.trim() && !wt) || !!problem || (wt && !baseReady);
    queueBtn.disabled = blocked;
    nowBtn.disabled = blocked;
  };
  /** The machine field, what goes under it and the agent, for the folder and the machine chosen. */
  const showPlace = () => {
    const shown = place();
    hostSel.replaceChildren(...machineChoices(row(), loadOf).map((m) => el('option', { value: m.value, disabled: m.disabled === true }, m.label)));
    hostSel.value = choice.host;
    hostSel.disabled = !shown;
    path.textContent = shown?.path ?? '';
    showLoad(hosts.find((h) => h.id === shown?.host));
    // The last agent added there, else the machine's; with no folder yet, the first machine's.
    agentSel.value = agentToShow(pickedAgent, shown ? placeAgent(ctx.targets, shown, ctx.agents) : unplacedAgent(ctx.targets));
  };
  showPlace();

  destSel.addEventListener('change', () => {
    choice = chooseFolder(rows, choice, destSel.value, loadOf);
    showPlace();
    update();
  });
  hostSel.addEventListener('change', () => {
    choice = { ...choice, host: hostSel.value, byHand: true };
    showPlace();
    update();
  });
  agentSel.addEventListener('change', () => {
    pickedAgent = agentSel.value as AgentId;
  });
  baseAgain.addEventListener('click', () => {
    branchesKey = '';
    update();
  });
  prompt.addEventListener('input', update);
  inWorktree.addEventListener('change', update);
  wtName.addEventListener('input', update);
  update();

  body.replaceChildren(
    el('label', { class: 'field' }, el('span', {}, 'Carpeta'), destSel),
    ...notes,
    el('div', { class: 'field' }, el('label', { class: 'field' }, el('span', {}, 'Máquina'), hostSel), path, loadNote),
    el('label', { class: 'field' }, el('span', {}, 'Agente'), agentSel),
    agentNote,
    el('label', { class: 'field' }, el('span', {}, 'Prompt'), prompt),
    wtRow,
    wtField,
    baseField,
    el('label', { class: 'check' }, skip, el('span', {}, 'Saltar permisos ', el('code', {}, '--dangerously-skip-permissions'))),
  );
  footer.append(queueBtn, nowBtn);
  (target() ? nowBtn : destSel).focus();

  const add = async (run: 'queue' | 'now') => {
    const at = place();
    const folderName = row()?.name;
    if (!at || !folderName || nowBtn.disabled) return;
    const btn = run === 'now' ? nowBtn : queueBtn;
    const label = btn.textContent;
    busy = true;
    update();
    btn.textContent = run === 'now' ? 'Lanzando…' : 'Añadiendo…';
    try {
      const worktree = worktreeOn() ? wtName.value.trim() : undefined;
      const r = await ask<TaskAddResult>({
        type: 'add',
        item: ctx.item,
        worktree: worktreeOn(),
        folderName,
        req: taskRequest({
          host: at.host,
          target: at.target,
          prompt: prompt.value.trim(),
          skipPermissions: skip.checked,
          agent: agentSel.value as AgentId,
          worktree,
          base: worktree && baseSel.value ? baseSel.value : undefined,
          run,
        }),
      });
      close();
      for (const n of addedNotices(r, at.hostName)) toast(n.text, n.kind);
    } catch (err) {
      busy = false;
      btn.textContent = label;
      update();
      if (err instanceof AskError && err.setup) fail(err);
      else toast((err as Error).message, 'error');
    }
  };
  queueBtn.addEventListener('click', () => void add('queue'));
  nowBtn.addEventListener('click', () => void add('now'));
  return () => void add('now');
}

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
    if (!issue || !row || row.querySelector(':scope > .twb-launch-row')) continue;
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
