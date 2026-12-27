import { AGENTS, agentById, type AgentId } from '../../shared/agents';
import { githubOrigin, isTempTarget, loadLine, loadWarning, machineOption, trelloOrigin, type MachineLoad } from '../../shared/board';
import { optionText } from '../../shared/dropdown';
import { issueFromPath, renderIssueTemplate } from '../../shared/github';
import { renderTemplate } from '../../shared/trello';
import { startingChoice, targetKey, TEMP_KEY, type LaunchChoice, type LaunchFolder, type LoadOf, type RowPlace } from '../../shared/launch-choices';
import { itemWorktreeName } from '../../shared/worktree';
import type { CardInfo, ExtHostTargets, ExtTargets, GitHubIssue, LaunchItem, PlaceMemory, TaskRequest } from './types';

// What the dialog, the panel and the hub share lives in shared/: the choice of the folder and
// the machine in launch-choices.ts, the folders' keys and the comment in launch.ts, a task's
// origin and what adding it says in board.ts, Trello's template and Doing list in trello.ts,
// GitHub's in github.ts, the worktree names in worktree.ts, and the messages of «Abrir
// carpeta» on this computer in local-folder.ts. This extension bundles them.
export { addedNotices, isTempTarget, type AddedNotice } from '../../shared/board';
export { chooseFolder, folderNotes, launchFolders, placeOn, targetKey, TEMP_KEY } from '../../shared/launch-choices';
export { commentText, folderKey, spaceName } from '../../shared/launch';
export { DEFAULT_TEMPLATE, findDoingList, renderTemplate } from '../../shared/trello';
export { DEFAULT_GITHUB_TEMPLATE, issueFromPath, parseIssueRef, renderIssueTemplate } from '../../shared/github';
export { itemWorktreeName, pickBase, worktreeNameProblem, worktreeWindowName } from '../../shared/worktree';
export { isPanelToExt, localRevealResult } from '../../shared/local-folder';

/** A machine's tasks in course and its limit, as they were when the dialog opened; undefined with a hub that gives none. */
export function hostLoad(h: ExtHostTargets | undefined): MachineLoad | undefined {
  return h?.running === undefined || h.limit === undefined ? undefined : { running: h.running, limit: h.limit };
}

/** The machines' loads, as the choice of a launch place reads them to propose one. */
export function targetLoads(hosts: readonly ExtHostTargets[]): LoadOf {
  return (id) => hostLoad(hosts.find((h) => h.id === id));
}

/** The folder field: the rows of the list, each with its machine or how many have it, under its heading. */
export function folderChoices(rows: readonly LaunchFolder[]): { value: string; label: string; group?: string }[] {
  return rows.map((r) => ({ value: r.key, label: optionText(r), group: r.group }));
}

/** The machine field: the machines that have the folder, each with its load; with no folder, only the request to choose it. */
export function machineChoices(row: LaunchFolder | undefined, loadOf: LoadOf): { value: string; label: string; disabled?: true }[] {
  if (!row) return [{ value: '', label: 'Elige primero la carpeta', disabled: true }];
  return row.places.map((p) => ({ value: p.host, label: optionText(machineOption(p.hostName, p.connected, loadOf(p.host))) }));
}

/**
 * The folder and the machine the dialog opens with: the folder its place remembers, wherever a
 * connected machine has it, on the least loaded of those; nothing chosen otherwise.
 */
export function dialogStart(rows: readonly LaunchFolder[], remembered: PlaceMemory | undefined, loadOf: LoadOf): LaunchChoice {
  return startingChoice(rows, { remembered: remembered && { host: remembered.host, target: rememberedKey(remembered), name: remembered.name } }, loadOf);
}

/** What goes under the machine field: the chosen one's count, `full` (shown in red) at its limit or over it; empty with no count. */
export function hostLoadNote(h: ExtHostTargets | undefined): { text: string; full: boolean } {
  const load = hostLoad(h);
  return load ? { text: loadLine(load), full: loadWarning(load) !== null } : { text: '', full: false };
}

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
  const r = raw as { host?: unknown; folder?: unknown; destination?: unknown; base?: unknown; temp?: unknown; name?: unknown };
  if (typeof r.host !== 'string') return undefined;
  const key = typeof r.folder === 'string' ? r.folder : typeof r.destination === 'string' ? r.destination : '';
  const m: PlaceMemory = { host: r.host, folder: /^(folder|sub):/.test(key) ? key : '' };
  if (r.temp === true) m.temp = true;
  if (typeof r.base === 'string') m.base = r.base;
  if (typeof r.name === 'string' && r.name) m.name = r.name;
  return m;
}

/** The folder-list key a place's memory proposes again: the temporary folder, a folder's key, or '' when none. */
export function rememberedKey(m: PlaceMemory): string {
  return m.temp ? TEMP_KEY : m.folder;
}

/** The task the dialog adds: a temporary folder never carries a worktree or a base, whatever the fields held. */
export function taskRequest(choice: Omit<TaskRequest, 'origin' | 'worktree' | 'base'> & { worktree?: string; base?: string }): Omit<TaskRequest, 'origin'> {
  const { worktree, base, ...rest } = choice;
  return isTempTarget(choice.target) ? rest : { ...rest, worktree, base };
}

/** A place's memory after a task added there: a temporary folder is kept as `temp` beside an empty folder, and a task without a worktree keeps the base remembered for the next one. */
export function rememberPlace(prev: PlaceMemory | undefined, choice: { host: string; folder: string; name: string; temp?: boolean; worktree: boolean; base?: string }): PlaceMemory {
  const base = choice.worktree && choice.base ? choice.base : prev?.base;
  const place: PlaceMemory = { host: choice.host, folder: choice.temp ? '' : choice.folder, name: choice.name };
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

/** What the dialog's agent choice offers: the agents the hub launches, with a note when one of this extension is left out. */
export interface AgentChoices {
  options: { id: AgentId; name: string }[];
  note?: string;
}

/**
 * The agents the dialog offers: those this extension knows among the ones the hub launches, since a hub asked
 * for another refuses the task or starts another agent. A hub that does not list them launches Claude Code and
 * Antigravity when a machine says its agent, and only Claude Code otherwise.
 */
export function agentChoices({ hosts, agents }: ExtTargets): AgentChoices {
  const launched: AgentId[] = agents ?? (hosts.some((h) => h.agent) ? ['claude', 'agy'] : ['claude']);
  const options = AGENTS.filter((a) => launched.includes(a.id)).map((a) => ({ id: a.id, name: a.name }));
  const missing = AGENTS.filter((a) => !launched.includes(a.id)).map((a) => a.name);
  if (!missing.length) return { options };
  return { options, note: `Actualiza el hub para lanzar ${new Intl.ListFormat('es').format(missing)}` };
}

/** Where the last agent of a machine's folder is remembered. */
function agentKey(host: string, folder: string): string {
  return `${host}\t${folder}`;
}

/** `wanted` while the hub launches it, else Claude Code, which every hub does. */
function offeredAgent(targets: ExtTargets, wanted: AgentId = 'claude'): AgentId {
  return agentChoices(targets).options.some((o) => o.id === wanted) ? wanted : 'claude';
}

/** The agent the dialog proposes for a machine's folder: the one of the last task added there, else the machine's, within what the hub offers. */
export function proposedAgent(targets: ExtTargets, host: ExtHostTargets, agents: Record<string, AgentId>, folder: string): AgentId {
  return offeredAgent(targets, agents[agentKey(host.id, folder)] ?? host.agent);
}

/** The agent proposed for the folder and the machine shown (`proposedAgent`): `place` is one of `targets`. */
export function placeAgent(targets: ExtTargets, place: RowPlace, agents: Record<string, AgentId>): AgentId {
  return proposedAgent(targets, targets.hosts.find((h) => h.id === place.host)!, agents, targetKey(place.target));
}

/**
 * The agent the dialog shows with no folder chosen: that of the first connected machine that says one,
 * as the extension knows no open window. A hub says Claude Code for a machine whose command starts none.
 */
export function unplacedAgent(targets: ExtTargets): AgentId {
  return offeredAgent(targets, targets.hosts.find((h) => h.status === 'ok' && h.agent)?.agent);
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
