import { AGENTS, agentById, type AgentId } from '../../shared/agents';
import { githubOrigin, isTempTarget, trelloOrigin } from '../../shared/board';
import { issueFromPath, renderIssueTemplate } from '../../shared/github';
import { renderTemplate } from '../../shared/trello';
import { folderGroups, folderTarget, type DestinationGroup } from '../../shared/launch';
import { itemWorktreeName } from '../../shared/worktree';
import type { CardInfo, ExtHostTargets, ExtTargets, GitHubIssue, LaunchItem, PlaceMemory, TaskRequest } from './types';

// What the dialog, the panel and the hub share lives in shared/: the folders and the comment
// in launch.ts, a task's origin and what adding it says in board.ts, Trello's template and
// Doing list in trello.ts, GitHub's in github.ts, the worktree names in worktree.ts, and the
// messages of «Abrir carpeta» on this computer in local-folder.ts.
// This extension bundles them.
export { addedNotices, isTempTarget, type AddedNotice } from '../../shared/board';
export { commentText, folderGroups, folderKey, folderTarget, spaceName, type Destination, type DestinationGroup } from '../../shared/launch';
export { DEFAULT_TEMPLATE, findDoingList, renderTemplate } from '../../shared/trello';
export { DEFAULT_GITHUB_TEMPLATE, issueFromPath, parseIssueRef, renderIssueTemplate } from '../../shared/github';
export { itemWorktreeName, pickBase, worktreeNameProblem, worktreeWindowName } from '../../shared/worktree';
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

/** A place's memory as saved: one of before (a folder key in `destination`, an open space in `space` or `destination`) still reads, its space left out. */
export function placeMemory(raw: unknown): PlaceMemory | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as { host?: unknown; folder?: unknown; destination?: unknown; base?: unknown; temp?: unknown };
  if (typeof r.host !== 'string') return undefined;
  const key = typeof r.folder === 'string' ? r.folder : typeof r.destination === 'string' ? r.destination : '';
  const m: PlaceMemory = { host: r.host, folder: /^(folder|sub):/.test(key) ? key : '' };
  if (r.temp === true) m.temp = true;
  if (typeof r.base === 'string') m.base = r.base;
  return m;
}

/** The key of «Carpeta temporal» in the dialog's folder list (a folder's key starts with `folder:` or `sub:`); it also keys the agent remembered for the machine's temporary tasks. */
export const TEMP_KEY = 'temp';

/** The folder-list key a place's memory proposes again: the temporary folder, a folder's key, or '' when none. */
export function rememberedKey(m: PlaceMemory): string {
  return m.temp ? TEMP_KEY : m.folder;
}

/** What the folder list of a machine offers: «Carpeta temporal» (first, only when the hub accepts temporary tasks), then its folders. */
export interface FolderChoices {
  temp: boolean;
  groups: DestinationGroup[];
}

/** The choices for a machine: «Carpeta temporal» needs only the hub's `tempTasks`, not a folder of the machine. */
export function folderChoices(targets: ExtTargets, host: ExtHostTargets): FolderChoices {
  return { temp: targets.tempTasks === true, groups: folderGroups(host, false) };
}

/** The target a choice of the folder list stands for; undefined when it is not offered (a temporary folder the hub does not accept, a folder the machine lost). */
export function choiceTarget(targets: ExtTargets, host: ExtHostTargets, key: string): TaskRequest['target'] | undefined {
  if (key === TEMP_KEY) return targets.tempTasks ? { temp: true } : undefined;
  return folderTarget(host, key);
}

/** The task the dialog adds: a temporary folder never carries a worktree or a base, whatever the fields held. */
export function taskRequest(choice: Omit<TaskRequest, 'origin' | 'worktree' | 'base'> & { worktree?: string; base?: string }): Omit<TaskRequest, 'origin'> {
  const { worktree, base, ...rest } = choice;
  return isTempTarget(choice.target) ? rest : { ...rest, worktree, base };
}

/** A place's memory after a task added there: a temporary folder is kept as `temp` beside an empty folder, and a task without a worktree keeps the base remembered for the next one. */
export function rememberPlace(prev: PlaceMemory | undefined, choice: { host: string; folder: string; temp?: boolean; worktree: boolean; base?: string }): PlaceMemory {
  const base = choice.worktree && choice.base ? choice.base : prev?.base;
  const place: PlaceMemory = { host: choice.host, folder: choice.temp ? '' : choice.folder };
  if (choice.temp) place.temp = true;
  if (base) place.base = base;
  return place;
}

/**
 * Whether the answer to a new endpoint means a hub older than it. A released hub answers a
 * route it does not know with a 404, or, before it knows it as the extension's, with a 401
 * or a 403 of its panel's own checks: those are an older hub only while the same token still
 * reads `/api/ext/targets`, and a token problem otherwise.
 */
export function olderHub(status: number, tokenWorks: boolean): boolean {
  return status === 404 || ((status === 401 || status === 403) && tokenWorks);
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

/**
 * Whether a refused addition may be a hub older than the board, and so is worth the probe of
 * a read that still works. A read-only token is not: the hub knows the route and refuses the token.
 */
export function probesOlderHub(status: number, body: string): boolean {
  return (status === 401 || status === 403) && !isReadOnlyRefusal(status, body);
}

/** What a failed answer of the hub tells the owner: the hub's own words, or a hub older than the call, or the options to fix. */
export function hubFailure(status: number, body: string, tooOld: string): { message: string; setup: boolean } {
  if (status === 401) return { message: 'twb no acepta el token: genera otro en Ajustes › Tokens de acceso y pégalo en las opciones.', setup: true };
  if (isReadOnlyRefusal(status, body)) {
    return { message: 'El token de la extensión es de solo lectura y no puede añadir tareas: crea uno de lectura y escritura en Ajustes › Tokens de acceso y pégalo en las opciones.', setup: true };
  }
  if (status === 404) return { message: tooOld, setup: false };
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

/** What the dialog's agent choice offers: every agent, or only Claude Code with a note when the hub is older than the choice. */
export interface AgentChoices {
  options: { id: AgentId; name: string }[];
  note?: string;
}

/**
 * The agents the dialog offers. A hub that launches Antigravity says each machine's agent in its targets: with
 * none saying it, the hub is older and would start Claude Code whatever the task asks, so only Claude Code is offered.
 */
export function agentChoices(hosts: ExtHostTargets[]): AgentChoices {
  if (hosts.some((h) => h.agent)) return { options: AGENTS.map((a) => ({ id: a.id, name: a.name })) };
  return { options: [{ id: 'claude', name: agentById('claude')!.name }], note: 'Actualiza el hub para lanzar Antigravity' };
}

/** Where the last agent of a machine's folder is remembered. */
function agentKey(host: string, folder: string): string {
  return `${host}\t${folder}`;
}

/** The agent the dialog proposes for a machine's folder: the one of the last task added there, else the machine's, within what the hub offers. */
export function proposedAgent(hosts: ExtHostTargets[], host: ExtHostTargets, agents: Record<string, AgentId>, folder: string): AgentId {
  const offered = agentChoices(hosts).options.map((o) => o.id);
  const wanted = agents[agentKey(host.id, folder)] ?? host.agent ?? 'claude';
  return offered.includes(wanted) ? wanted : 'claude';
}

/** The agent the dialog shows: the one the owner picked by hand, else the proposal for the machine and folder chosen. */
export function agentToShow(picked: AgentId | null, proposal: AgentId): AgentId {
  return picked ?? proposal;
}

/** The agents memory after a task added on a machine's folder. */
export function rememberAgent(agents: Record<string, AgentId>, host: string, folder: string, agent: AgentId): Record<string, AgentId> {
  return { ...agents, [agentKey(host, folder)]: agent };
}

/** The agents memory as saved: absent in a memory of before, and an agent this version does not know is dropped. */
export function agentMemory(raw: unknown): Record<string, AgentId> {
  const agents: Record<string, AgentId> = {};
  if (!raw || typeof raw !== 'object') return agents;
  for (const [key, id] of Object.entries(raw)) {
    const agent = typeof id === 'string' ? agentById(id) : null;
    if (agent) agents[key] = agent.id;
  }
  return agents;
}
