import { folderKey, githubItem, hubFailure, olderHub, parseIssueRef, rememberPlace, trelloItem } from './logic';
import { hubPattern, loadMemory, loadSettings, saveMemory } from './settings';
import type { GitHubIssueContext, TrelloCardContext } from '../../shared/types';
import type { BranchList, ExtTargets, LaunchContext, LaunchItem, Reply, Request, Settings, Source, TaskAddResult } from './types';

/** A problem the options page fixes: the dialog offers to open it. */
class SetupError extends Error {}

/** The hub's refusal, with its HTTP status. */
class HubRefusal extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly setup: boolean,
  ) {
    super(message);
  }
}

const BOARD_TOO_OLD = 'El panel de twb es anterior al tablero de tareas: actualízalo.';

// ---------------------------------------------------------------- twb

async function hub<T>(s: Settings, path: string, body?: unknown, tooOld = 'El panel de twb es anterior a la versión 1.18 de la extensión: actualízalo.'): Promise<T> {
  if (!s.hubUrl || !s.hubToken) throw new SetupError('Falta la dirección o el token de twb en las opciones.');
  if (!(await chrome.permissions.contains({ origins: [hubPattern(s.hubUrl)] }))) {
    throw new SetupError('La extensión no tiene permiso para llegar al panel de twb: vuelve a guardar las opciones.');
  }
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
    const failure = hubFailure(res.status, await res.text().catch(() => ''), tooOld);
    throw new HubRefusal(failure.message, res.status, failure.setup);
  }
  return (await res.json()) as T;
}

// ---------------------------------------------------------------- requests

// Trello and GitHub are the panel's business: it reads the card or the issue and keeps the
// task on its «Tareas» board; once the task runs, it moves the card to Doing or assigns the
// issue, and comments, with the accounts of its Settings › Trello and Settings › GitHub.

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
  const { issue, promptTemplate } = await hub<GitHubIssueContext>(s, `/api/ext/issue?${q}`, undefined, 'El panel de twb es anterior a los issues de GitHub: actualízalo.');
  return githubItem(issue, promptTemplate);
}

async function context(source: Source): Promise<LaunchContext> {
  const s = await loadSettings();
  const [item, targets, memory] = await Promise.all([readItem(s, source), hub<ExtTargets>(s, '/api/ext/targets'), loadMemory()]);
  return { item, targets, remembered: memory.places[item.place], skipPermissions: memory.skipPermissions, worktree: memory.worktree };
}

/** A task on the board, to the queue or run now; the place remembers where it went once the hub has it. */
async function add(req: Extract<Request, { type: 'add' }>): Promise<TaskAddResult> {
  const s = await loadSettings();
  let result: TaskAddResult;
  try {
    result = await hub<TaskAddResult>(s, '/api/ext/tasks', { ...req.req, origin: req.item.origin }, BOARD_TOO_OLD);
  } catch (err) {
    // A released hub before the board answers a 401 or a 403 here: older, if the token still works.
    if (err instanceof HubRefusal && (err.status === 401 || err.status === 403)) {
      const tokenWorks = await hub<ExtTargets>(s, '/api/ext/targets').then(
        () => true,
        () => false,
      );
      if (olderHub(err.status, tokenWorks)) throw new Error(BOARD_TOO_OLD);
    }
    throw err;
  }
  const memory = await loadMemory();
  const place = req.item.place;
  memory.places[place] = rememberPlace(memory.places[place], { host: req.req.host, folder: folderKey(req.req.target), worktree: req.worktree, base: req.req.base });
  memory.skipPermissions = req.req.skipPermissions === true;
  memory.worktree = req.worktree;
  await saveMemory(memory);
  return result;
}

/** The branches of origin of the target's repository, read by the hub on the machine after a fetch. */
async function branches(msg: Extract<Request, { type: 'branches' }>): Promise<BranchList> {
  const s = await loadSettings();
  const t: { session?: string; folder?: string; sub?: string } = msg.target;
  const q = new URLSearchParams({ host: msg.host });
  if (t.session) q.set('session', t.session);
  if (t.folder) q.set('folder', t.folder);
  if (t.sub) q.set('sub', t.sub);
  return hub<BranchList>(s, `/api/ext/branches?${q}`, undefined, 'El panel de twb es anterior a la elección de la rama base: actualízalo para elegirla.');
}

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

async function handle(msg: Request): Promise<unknown> {
  switch (msg.type) {
    case 'context':
      return context(msg.source);
    case 'add':
      return add(msg);
    case 'branches':
      return branches(msg);
    case 'openOptions':
      await chrome.runtime.openOptionsPage();
      return null;
    case 'update':
      return { version: await markUpdate() };
    case 'openExtensions':
      await chrome.tabs.create({ url: `chrome://extensions/?id=${chrome.runtime.id}` });
      return null;
  }
}

chrome.runtime.onMessage.addListener((msg: Request, _sender, sendResponse: (r: Reply<unknown>) => void) => {
  handle(msg).then(
    (data) => sendResponse({ ok: true, data }),
    (err: Error) => sendResponse({ ok: false, error: err.message, setup: err instanceof SetupError || (err instanceof HubRefusal && err.setup) }),
  );
  return true;
});

chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  if (reason !== 'install') return;
  const s = await loadSettings();
  if (!s.hubUrl || !s.hubToken) await chrome.runtime.openOptionsPage();
});

chrome.action.onClicked.addListener(() => void chrome.runtime.openOptionsPage());
