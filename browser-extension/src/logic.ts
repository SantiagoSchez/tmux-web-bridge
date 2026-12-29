import { githubOrigin, trelloOrigin } from '../../shared/board';
import { issueFromPath, renderIssueTemplate } from '../../shared/github';
import { LAUNCH_DIALOG, type LaunchAnswer, type LaunchContext, type LaunchMemory, type LaunchNotice, type LaunchTheme } from '../../shared/launch-dialog';
import { renderTemplate } from '../../shared/trello';
import { itemWorktreeName } from '../../shared/worktree';
import type { CardInfo, DialogCard, ExtTargets, GitHubIssue, LaunchItem, Reply, StoredMemory } from './types';

// What the extension, the hub and the dialog share lives in shared/: a task's origin and what
// adding it says in board.ts, Trello's template and Doing list in trello.ts, GitHub's in
// github.ts, the worktree names in worktree.ts, the messages of «Abrir carpeta» on this computer
// in local-folder.ts, and the messages of the hub's dialog, with what is remembered of a task
// added, in launch-dialog.ts. This extension bundles them.
export { addedNotices, type AddedNotice } from '../../shared/board';
export { commentText, spaceName } from '../../shared/launch';
export { findDoingList, renderTemplate } from '../../shared/trello';
export { issueFromPath, parseIssueRef } from '../../shared/github';
export { isPanelToExt, localRevealResult } from '../../shared/local-folder';

/** The panel's address as the extension keeps it: http(s), origin and path, no trailing slash. */
export function normalizeHubUrl(value: string): string {
  const url = new URL(value.trim());
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('La dirección tiene que empezar por https://');
  return `${url.origin}${url.pathname}`.replace(/\/+$/, '');
}

/** A Trello card for the dialog: its choices are remembered per board. */
export function trelloItem(card: CardInfo, template: string): LaunchItem {
  return {
    origin: trelloOrigin(card),
    place: `trello:${card.board.id}`,
    title: card.name,
    prompt: renderTemplate(template, card),
    worktree: itemWorktreeName({ number: card.idShort, title: card.name, labels: card.labels }),
  };
}

/** A GitHub issue for the dialog: its choices are remembered per repository. */
export function githubItem(issue: GitHubIssue, template: string): LaunchItem {
  return {
    origin: githubOrigin(issue),
    place: `github:${issue.repo}`,
    title: issue.title,
    prompt: renderIssueTemplate(template, issue),
    worktree: itemWorktreeName(issue),
  };
}

/** The issue a link on github.com points to (its page, maybe at a comment), or null. */
export function issueFromHref(href: string): { repo: string; number: number } | null {
  let url: URL;
  try {
    url = new URL(href, 'https://github.com');
  } catch {
    return null;
  }
  return url.origin === 'https://github.com' ? issueFromPath(url.pathname) : null;
}

/** Whether a page of github.com is a repository's issue list, whose rows get a button. */
export function isIssueList(pathname: string): boolean {
  return /^\/[^/]+\/[^/]+\/issues\/?$/.test(pathname);
}

/** How long a button waits for an app of GitHub that never says it is loaded. */
const APP_WAIT_MS = 5000;

/**
 * Whether a button may go into a `react-app` of github.com: the app has said the page is its
 * own (hydration over), or has been waited for long enough. An element put in before that makes
 * React build the page again, and the button goes with it.
 */
export function mayAddButton(loaded: boolean, waitedMs: number): boolean {
  return loaded || waitedMs >= APP_WAIT_MS;
}

/** Whether a refusal is the hub saying the token only reads: a 403 whose body has `code: 'read-only'`. */
function isReadOnlyRefusal(status: number, body: string): boolean {
  if (status !== 403) return false;
  try {
    return (JSON.parse(body) as { code?: unknown } | null)?.code === 'read-only';
  } catch {
    return false;
  }
}

/** What a failed answer of the hub tells the owner: the hub's own words, or the options to fix. */
export function hubFailure(status: number, body: string): { message: string; setup: boolean } {
  if (status === 401) return { message: 'twb no acepta el token: genera otro en Ajustes › Tokens de acceso y pégalo en las opciones.', setup: true };
  if (isReadOnlyRefusal(status, body)) {
    return { message: 'El token de la extensión es de solo lectura y no puede añadir tareas: crea uno de lectura y escritura en Ajustes › Tokens de acceso y pégalo en las opciones.', setup: true };
  }
  try {
    const data = JSON.parse(body) as { error?: unknown; message?: unknown };
    const said = typeof data.error === 'string' ? data.error : typeof data.message === 'string' ? data.message : '';
    if (said) return { message: said, setup: false };
  } catch {
    // Not JSON: a proxy's page, say.
  }
  return { message: `twb: ${body.trim() || `HTTP ${status}`}`, setup: false };
}

/**
 * What the options page says once the hub accepts the token. The hub tells the permission in
 * `access`; an older hub does not, and its token is taken as one that can add tasks.
 */
export function pingReport(body: unknown): [ok: boolean, text: string] {
  const access = body && typeof body === 'object' ? (body as { access?: unknown }).access : undefined;
  if (access === 'read') {
    return [false, 'twb: conectado, pero el token es de solo lectura y la extensión no puede añadir tareas. Crea uno de lectura y escritura en ⚙️ Ajustes › Tokens de acceso.'];
  }
  return [true, 'twb: conectado.'];
}

// ---------------------------------------------------------------- the client of the hub's dialog

/**
 * The dialog's theme from the site's `data-color-mode`: dark when the site shows itself dark,
 * the system's when it follows it, light otherwise.
 */
export function siteTheme(colorMode: string | null, systemDark: boolean): LaunchTheme {
  return colorMode === 'dark' || (colorMode === 'auto' && systemDark) ? 'dark' : 'light';
}

function record(raw: unknown): Record<string, unknown> | undefined {
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : undefined;
}

/**
 * What was kept for a board or a repository, as the dialog reads it (`LaunchMemory`). The
 * place and the agents go as they are stored: the dialog checks them, and it may know more
 * than this extension (an agent added since).
 */
export function rememberedFor(stored: StoredMemory, place: string) {
  const saved = record(stored.places)?.[place];
  return {
    ...(saved !== undefined && { place: saved }),
    agents: record(stored.agents) ?? {},
    worktree: stored.worktree === true,
    skipPermissions: stored.skipPermissions === true,
  };
}

/** What to store after a task added, from what the dialog hands back: the other places stay as they were. */
export function storedAfter(stored: StoredMemory, place: string, remember: LaunchMemory): StoredMemory {
  const kept = record(remember.place);
  return {
    places: { ...record(stored.places), ...(kept && { [place]: kept }) },
    agents: { ...record(stored.agents), ...record(remember.agents) },
    worktree: remember.worktree === true,
    skipPermissions: remember.skipPermissions === true,
  };
}

/** What the dialog is filled with for a card or an issue. */
export function dialogContext(item: LaunchItem, targets: ExtTargets, stored: StoredMemory): LaunchContext {
  return {
    targets,
    item: { subtitle: item.title, prompt: item.prompt, worktree: item.worktree },
    remembered: rememberedFor(stored, item.place),
  };
}

/** Why the hub's dialog cannot open. */
export type DialogFailure =
  /** No address, token or permission for it. */
  | { kind: 'setup'; message: string }
  /** The answer of the hub's /launch-dialog.html; null when none came. */
  | { kind: 'page'; status: number | null }
  /** The frame never said it was ready. */
  | { kind: 'silent' };

/** The card shown in place of the dialog; null when the dialog opens, and says what fails inside. */
export function dialogCard(failure: DialogFailure): DialogCard | null {
  if (failure.kind === 'setup') return { text: failure.message, options: true };
  if (failure.kind === 'page' && failure.status !== null) {
    // Every hub that serves the dialog has the page: without it, the hub is older.
    if (failure.status === 404) return { text: 'Actualiza twb para usar esta versión de la extensión' };
    if (failure.status >= 200 && failure.status < 300) return null;
    // The page takes no token: the hub refuses who asks for it, at an address that does not say who.
    if (failure.status === 401 || failure.status === 403) {
      return { text: 'twb no ha admitido este navegador. Comprueba en las opciones que la dirección es la misma con la que abres el panel.', options: true };
    }
  }
  return { text: 'No se ha podido conectar con twb' };
}

/** The ids of the buttons the extension gives the dialog. */
export const OPEN_OPTIONS = 'openOptions';
export const RELOAD = 'reload';

/** The answer to the dialog's request: what the options fix comes with the button that opens them. */
export function dialogAnswer(id: number, reply: Reply<unknown>): LaunchAnswer {
  if (reply.ok) return { twb: LAUNCH_DIALOG, type: 'answer', id, ok: true, data: reply.data };
  return { twb: LAUNCH_DIALOG, type: 'answer', id, ok: false, error: reply.error, ...(reply.setup && { action: { id: OPEN_OPTIONS, label: 'Abrir opciones' } }) };
}

/** What the dialog says of a newer version of the extension waiting on disk. */
export function updateNotice(version: string | null): LaunchNotice | undefined {
  if (!version) return undefined;
  return { text: `Versión ${version} de la extensión lista: recárgala en chrome://extensions.`, action: { id: RELOAD, label: 'Recargar' } };
}
