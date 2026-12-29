import { dialogCard, dialogContext, githubItem, hubFailure, localRevealResult, parseIssueRef, storedAfter, trelloItem } from './logic';
import { createOpenings } from './openings';
import { hubPattern, loadMemory, loadSettings, saveMemory } from './settings';
import type { GitHubIssueContext, TrelloCardContext } from '../../shared/types';
import type { BranchList, DialogCard, ExtTargets, LaunchItem, LocalHelperRequest, LocalRevealResult, Reply, Request, Settings, Source, TaskAddResult } from './types';

/** A problem the options page fixes: the dialog offers to open it. */
class SetupError extends Error {}

/** A card in place of the dialog: why it cannot open. */
class CardError extends Error {
  constructor(readonly card: DialogCard) {
    super(card.text);
  }
}

// ---------------------------------------------------------------- twb

/** The options, once they hold what a request to the panel takes. */
async function configured(): Promise<Settings> {
  const s = await loadSettings();
  if (!s.hubUrl || !s.hubToken) throw new SetupError('Falta la dirección o el token de twb en las opciones.');
  if (!(await chrome.permissions.contains({ origins: [hubPattern(s.hubUrl)] }))) {
    throw new SetupError('La extensión no tiene permiso para llegar al panel de twb: vuelve a guardar las opciones.');
  }
  return s;
}

async function hub<T>(s: Settings, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${s.hubUrl}${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { Authorization: `Bearer ${s.hubToken}`, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error(`No se pudo conectar con twb en ${s.hubUrl}. ¿Estás en la tailnet o en la LAN?`);
  }
  if (!res.ok) {
    const failure = hubFailure(res.status, await res.text().catch(() => ''));
    throw failure.setup ? new SetupError(failure.message) : new Error(failure.message);
  }
  return (await res.json()) as T;
}

/** The status of the panel's dialog page, public as the panel's own; null when nothing answers. */
async function dialogPage(hubUrl: string): Promise<number | null> {
  try {
    return (await fetch(`${hubUrl}/launch-dialog.html`, { cache: 'no-store' })).status;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------- requests

// Trello and GitHub are the panel's business: it reads the card or the issue and keeps the
// task on its «Agentes» board; once the task runs, it moves the card to Doing or assigns the
// issue, and comments, with the accounts of its Settings › Trello and Settings › GitHub.

// Each dialog the content script opens has a key, and only the dialog's page is answered by it.
const openings = createOpenings(chrome.storage.session, chrome.runtime.id);

/** The card or issue a button is about, as the panel reads it. */
async function readItem(s: Settings, source: Source): Promise<LaunchItem> {
  if (source.kind === 'trello') {
    if (!/^[0-9a-f]{24}$/i.test(source.cardId)) throw new Error('No se reconoce la tarjeta');
    const { card, promptTemplate } = await hub<TrelloCardContext>(s, `/api/ext/card/${source.cardId}`);
    return trelloItem(card, promptTemplate);
  }
  const ref = parseIssueRef(source.repo, source.number);
  if (!ref) throw new Error('No se reconoce el issue');
  const q = new URLSearchParams({ repo: ref.repo, number: String(ref.number) });
  const { issue, promptTemplate } = await hub<GitHubIssueContext>(s, `/api/ext/issue?${q}`);
  return githubItem(issue, promptTemplate);
}

/** The panel's address, for the dialog's page to load its dialog; or the card saying what is missing. */
async function start(key: string, sender: chrome.runtime.MessageSender) {
  await openings.admit(key, sender);
  try {
    return { hub: (await configured()).hubUrl };
  } catch (err) {
    if (err instanceof SetupError) throw new CardError(dialogCard({ kind: 'setup', message: err.message })!);
    throw err;
  }
}

/** What fills the dialog. A panel that does not answer, or is older than the dialog, gets a card instead. */
async function context(key: string, sender: chrome.runtime.MessageSender) {
  const opening = await openings.admit(key, sender);
  const s = await configured();
  const data = Promise.all([readItem(s, opening.source), hub<ExtTargets>(s, '/api/ext/targets'), loadMemory()]);
  data.catch(() => {}); // Awaited below, unless there is no dialog to say it in.
  const card = dialogCard({ kind: 'page', status: await dialogPage(s.hubUrl) });
  if (card) throw new CardError(card);
  const [item, targets, memory] = await data;
  await openings.keep(key, { ...opening, item });
  return dialogContext(item, targets, memory);
}

/** A task on the board, to the queue or run now; what the dialog remembers is kept once the hub has it. */
async function add(req: Extract<Request, { type: 'add' }>, sender: chrome.runtime.MessageSender): Promise<TaskAddResult> {
  const { source, item: read } = await openings.admit(req.key, sender);
  const s = await configured();
  // The origin is that of the card or issue as read when the dialog opened.
  const item = read ?? (await readItem(s, source));
  const result = await hub<TaskAddResult>(s, '/api/ext/tasks', { ...req.request, origin: item.origin });
  await saveMemory(storedAfter(await loadMemory(), item.place, req.remember));
  return result;
}

/** The branches of origin of the target's repository, read by the hub on the machine after a fetch. */
async function branches(msg: Extract<Request, { type: 'branches' }>, sender: chrome.runtime.MessageSender): Promise<BranchList> {
  await openings.admit(msg.key, sender);
  const s = await configured();
  // The dialog asks for none of a temporary folder, which has no repository.
  const t = msg.target as { session?: string; folder?: string; sub?: string };
  const q = new URLSearchParams({ host: msg.host });
  if (t.session) q.set('session', t.session);
  if (t.folder) q.set('folder', t.folder);
  if (t.sub) q.set('sub', t.sub);
  return hub<BranchList>(s, `/api/ext/branches?${q}`);
}

// ---------------------------------------------------------------- «Abrir carpeta» on this computer

// The kit's native messaging helper (host-kit/twb-native-host.sh), registered under this name
// by install.sh --browser-extension for this extension only. One process per message.
const HELPER = 'tmux_web_bridge.host';

const NO_HELPER =
  'El ayudante de la extensión de twb no está en este ordenador: activa la extensión para esta máquina en ⚙️ Ajustes › Extensión del panel, con el kit al día.';

async function askHelper(req: LocalHelperRequest): Promise<LocalRevealResult> {
  try {
    return localRevealResult(await chrome.runtime.sendNativeMessage(HELPER, req));
  } catch (err) {
    const message = (err as Error).message ?? '';
    return { ok: false, error: /not found/i.test(message) ? NO_HELPER : `El ayudante de la extensión de twb ha fallado: ${message}` };
  }
}

/** Only the panel's pages (the origin of the options) and this extension's own pages talk to the helper. */
async function mayUseHelper(sender: chrome.runtime.MessageSender, panelOnly: boolean): Promise<boolean> {
  if (!panelOnly && sender.url?.startsWith(chrome.runtime.getURL(''))) return true;
  const { hubUrl } = await loadSettings();
  return !!hubUrl && sender.origin === new URL(hubUrl).origin;
}

// The content script of the panel's pages (panel.js) is registered for the panel's origin at
// run time: the origin is the one typed in the options, which a manifest cannot name. It
// follows the options and the permission, one change at a time.
const PANEL_SCRIPT = 'twb-panel';
let panelScriptQueue: Promise<void> = Promise.resolve();

function syncPanelScript(): Promise<void> {
  panelScriptQueue = panelScriptQueue.then(async () => {
    const registered = await chrome.scripting.getRegisteredContentScripts({ ids: [PANEL_SCRIPT] });
    if (registered.length) await chrome.scripting.unregisterContentScripts({ ids: [PANEL_SCRIPT] });
    const { hubUrl } = await loadSettings();
    if (!hubUrl) return;
    const pattern = hubPattern(hubUrl);
    if (!(await chrome.permissions.contains({ origins: [pattern] }))) return;
    await chrome.scripting.registerContentScripts([{ id: PANEL_SCRIPT, matches: [pattern], js: ['panel.js'], runAt: 'document_start' }]);
  }).catch((err: Error) => console.error('twb: no se pudo preparar «Abrir carpeta» en el panel', err));
  return panelScriptQueue;
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.settings) void syncPanelScript();
});
chrome.permissions.onAdded.addListener(() => void syncPanelScript());
chrome.permissions.onRemoved.addListener(() => void syncPanelScript());

// ---------------------------------------------------------------- updates

/**
 * A newer version on disk than the one running: the kit put it in this extension's folder
 * (install.sh --browser-extension). Chrome reads it on a reload, or when it starts again.
 */
async function waitingVersion(): Promise<string | null> {
  try {
    const disk = (await (await fetch(chrome.runtime.getURL('manifest.json'), { cache: 'no-store' })).json()) as { version?: string };
    return disk.version && disk.version !== chrome.runtime.getManifest().version ? disk.version : null;
  } catch {
    return null;
  }
}

/** The icon tells it too, so it shows without opening a dialog. */
async function markUpdate(): Promise<string | null> {
  const version = await waitingVersion();
  await chrome.action.setBadgeText({ text: version ? '↑' : '' });
  await chrome.action.setTitle({ title: version ? `twb: versión ${version} lista, recárgala en chrome://extensions` : 'twb: opciones' });
  return version;
}
void markUpdate();

async function handle(msg: Request, sender: chrome.runtime.MessageSender): Promise<unknown> {
  switch (msg.type) {
    case 'open':
      return openings.open(msg.source);
    case 'discard':
      await openings.drop(msg.key);
      return null;
    case 'start':
      return start(msg.key, sender);
    case 'context':
      return context(msg.key, sender);
    case 'add':
      return add(msg, sender);
    case 'branches':
      return branches(msg, sender);
    case 'openOptions':
      await chrome.runtime.openOptionsPage();
      return null;
    case 'update':
      return { version: await markUpdate() };
    case 'openExtensions':
      await chrome.tabs.create({ url: `chrome://extensions/?id=${chrome.runtime.id}` });
      return null;
    case 'helper':
      if (!(await mayUseHelper(sender, false))) throw new Error('Solo el panel de twb puede abrir carpetas en este ordenador');
      return askHelper({ type: 'ping' });
    case 'reveal':
      if (!(await mayUseHelper(sender, true))) throw new Error('Solo el panel de twb puede abrir carpetas en este ordenador');
      return askHelper({ type: 'reveal', ...msg.req });
  }
}

chrome.runtime.onMessage.addListener((msg: Request, sender, sendResponse: (r: Reply<unknown>) => void) => {
  handle(msg, sender).then(
    (data) => sendResponse({ ok: true, data }),
    (err: Error) => sendResponse({ ok: false, error: err.message, setup: err instanceof SetupError, ...(err instanceof CardError && { card: err.card }) }),
  );
  return true;
});

chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  // Installed, updated or reloaded: the panel's content script follows the saved options.
  await syncPanelScript();
  if (reason !== 'install') return;
  const s = await loadSettings();
  if (!s.hubUrl || !s.hubToken) await chrome.runtime.openOptionsPage();
});

chrome.action.onClicked.addListener(() => void chrome.runtime.openOptionsPage());
