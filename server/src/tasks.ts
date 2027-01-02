import { type AgentId, agentProblem, AGENTS, defaultAgent, launchAgent, machineAgent } from '../../shared/agents.js';
import { isTempTarget, type MachineLoad } from '../../shared/board.js';
import type { BranchList, ExtHostTargets, ExtTargets, ExtLaunchRequest, ExtLaunchResult, HubSettings, WorkItemKind } from '../../shared/types.js';
import { branchNameProblem, worktreeNameProblem } from '../../shared/worktree.js';
import { folderLine, folderPath, folderWindow, listProjects, openSpace, type MachineFolders } from './actions.js';
import { startAgent, type StartOptions } from './agent-start.js';
import { trustTempFolder } from './agent-trust.js';
import { tmuxArg } from './exec.js';
import type { HostMonitor } from './host.js';
import { openTempSpace } from './temp.js';
import { branchesScript, hookLine, parseBranches, parsePrepare, prepareScript, worktreeHook, type Prepared } from './worktree-base.js';

// Tasks: a new window running an agent (Claude Code, Antigravity or Copilot CLI) with a prompt, in an
// open space or in the space of an added folder, optionally in a new git worktree. Launched by the
// board of «Agentes» (board.ts), «Nuevo worktree» of «Nuevo espacio», the automations and the
// scheduled messages.

/** The work item a task is about, as its rename instruction needs it. */
export interface TaskItem {
  kind: WorkItemKind;
  title: string;
}

/** How the rename instruction names each kind of work item, and its number (null when it has none). */
const ITEM_WORDS: Record<WorkItemKind, { item: string; number: string | null }> = {
  trello: { item: 'esta tarjeta de Trello', number: 'el número de la tarjeta' },
  github: { item: 'este issue de GitHub', number: 'el número del issue' },
  mail: { item: 'este correo', number: null },
  own: { item: 'esta tarea', number: null },
};

const MAX_PROMPT = 10_000;
const MAX_WINDOW_NAME = 30;
/** How much of a work item's title goes into the rename instruction (Trello allows 16 384 characters). */
const MAX_ITEM_TITLE = 200;

/** A work item's title, or any name, as a window name: one line, no control characters, cut to fit the list. */
export function taskWindowName(name: unknown): string {
  if (typeof name !== 'string') return '';
  const clean = name.replace(/[\x00-\x1f\x7f]+/g, ' ').replace(/\s+/g, ' ').trim();
  const chars = [...clean];
  return chars.length > MAX_WINDOW_NAME ? `${chars.slice(0, MAX_WINDOW_NAME - 1).join('').trimEnd()}…` : clean;
}

/**
 * What a task of the board (on a Trello card, a GitHub issue or an email, or written by hand) asks the
 * agent before anything else: to rename the tmux window it runs in with a summary of the task's title. `$TMUX_PANE`
 * stays literal in the prompt and is expanded by the agent's own shell, so it names the pane
 * the agent runs in, whichever window the owner is looking at. The window was pinned at launch,
 * so the kit keeps the new name.
 */
export function renameInstruction(item: TaskItem): string {
  const clean = [...item.title.replace(/[\x00-\x1f\x7f]+/g, ' ').replace(/\s+/g, ' ').trim()];
  const shown = clean.length > MAX_ITEM_TITLE ? `${clean.slice(0, MAX_ITEM_TITLE - 1).join('').trimEnd()}…` : clean.join('');
  const words = ITEM_WORDS[item.kind];
  return (
    `Antes de nada, cambia el nombre de la ventana de tmux en la que estás por un resumen del título de ${words.item}: «${shown}». ` +
    (words.number ? `Sin ${words.number} y de 30 caracteres como máximo. ` : 'De 30 caracteres como máximo. ') +
    `Ejecuta: tmux rename-window -t "$TMUX_PANE" '<resumen>'`
  );
}

/** The prompt of a task's agent: with a work item, the rename instruction and then the prompt, left out when empty; without one, the prompt alone. */
export function withInstructions(prompt: string, item: TaskItem | undefined): string {
  if (!item) return prompt;
  return [renameInstruction(item), prompt].filter(Boolean).join('\n\n');
}

/** What `taskCommand` needs to build a task's launch. */
export interface TaskCommandOptions {
  /** The machine's command (its «Comando al abrir»). */
  command: string;
  /** The agent to start: the machine's when missing. */
  agent?: AgentId;
  skipPermissions: boolean;
  prompt: string;
  /** A worktree the agent makes for itself, by name. */
  worktree?: string;
  /** A folder the hub prepared, where the agent starts. */
  cd?: string;
  /** A folder the agent trusts for its session without asking (a temporary folder). */
  trust?: string;
}

/**
 * The command that starts a task's agent: the one asked for, else the machine's, else Claude Code,
 * with the permission mode chosen, the worktree it makes, the prompt and the folder the hub prepared.
 * The machine's command is used when it starts that agent, else the agent's own command.
 */
export function taskCommand(o: TaskCommandOptions): string {
  const { provider, command } = launchAgent(o.command, o.agent);
  return provider.launch({ command, skipPermissions: o.skipPermissions, prompt: o.prompt, worktree: o.worktree, cd: o.cd, trust: o.trust });
}

/** The agent a machine starts when a launch names none: the one its «Comando al abrir» starts, else Claude Code. */
export function machineAgentId(command: string): AgentId {
  return (machineAgent(command) ?? defaultAgent).id;
}

/**
 * A body that stores a launch (a task, an automation, a scheduled message), with the machine's
 * agent in it when it names none: a request that chose nothing (an extension not updated yet) is
 * launched by the machine's agent. Any other body, and one that names an agent (valid or not: the
 * store refuses what it does not know), goes on as it is.
 */
export function withMachineAgent(body: unknown, command: string): unknown {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return body;
  if ((body as { agent?: unknown }).agent !== undefined) return body;
  return { ...body, agent: machineAgentId(command) };
}

/** `ExtHostTargets` with the HOME read with the folders, by which `~/x` and its absolute path are one. */
export interface HostTargets extends ExtHostTargets {
  home?: string;
}

/** Where tasks can go on a machine: its open spaces, and its folders if it answers in time. */
export async function hostTargets(host: HostMonitor, machine: MachineFolders, timeoutMs = 8000): Promise<HostTargets> {
  const info = host.snapshot;
  const out: HostTargets = {
    id: info.id,
    name: info.name,
    status: info.status,
    error: info.error,
    spaces: info.sessions.map((s) => ({ id: s.id, name: s.name, windows: s.windows.length })),
    agent: machineAgentId(machine.command),
  };
  if (info.status !== 'ok') return out;
  if (!machine.folders.length) {
    out.folders = [];
    return out;
  }
  let timer: NodeJS.Timeout | undefined;
  try {
    const list = await Promise.race([
      listProjects(host, machine.folders),
      new Promise<never>((_, reject) => (timer = setTimeout(() => reject(new Error('La máquina no ha contestado a tiempo')), timeoutMs))),
    ]);
    out.folders = list.folders;
    out.home = list.home;
  } catch (err) {
    out.foldersError = (err as Error).message;
  } finally {
    clearTimeout(timer);
  }
  return out;
}

/**
 * What GET /api/ext/targets and GET /api/targets answer: where a task can go on every machine,
 * and each one's tasks in course against its limit (`loadOf`).
 */
export async function extTargets(hosts: HostMonitor[], machineOf: (host: HostMonitor) => MachineFolders, loadOf: (id: string) => MachineLoad): Promise<ExtTargets> {
  const targets = await Promise.all(hosts.map((h) => hostTargets(h, machineOf(h))));
  // The machine's HOME is for the hub alone. The loads are read once the machines have answered.
  return { hosts: targets.map(({ home: _, ...t }) => ({ ...t, ...loadOf(t.id) })), tempTasks: true, agents: AGENTS.map((a) => a.id) };
}

/**
 * What GET /api/ext/targets offers to dictate into a prompt: nothing with dictation off, or with no
 * permit (`AccessTokenStore.dictationPermit` gives none to a read-only token).
 */
export function dictationOffer(settings: Pick<HubSettings, 'dictation' | 'dictationButton' | 'dictationShortcut'>, permit: string | null): ExtTargets['dictation'] {
  if (!settings.dictation || !permit) return undefined;
  return { permit, button: settings.dictationButton, shortcut: settings.dictationShortcut };
}

const SESSION_ID = /^\$\d+$/;

/**
 * Preparing a worktree fetches (bounded on the machine) and may check out a large tree;
 * reading the branches fetches too. Both answer before Chrome drops the extension's call (30 s).
 */
const PREPARE_TIMEOUT = 25_000;
const BRANCHES_TIMEOUT = 25_000;

/** The branches of origin of a target's repository, after a fetch, to pick a new worktree's base. */
export async function listBranches(host: HostMonitor, machine: MachineFolders, target: unknown): Promise<BranchList> {
  return parseBranches(await host.exec.shell(branchesScript(await targetFolder(host, machine, target), host.exec.tmuxCommand), BRANCHES_TIMEOUT));
}

/**
 * The folder a task of this target starts in: the added folder (or `sub`) when there is one,
 * else where a new window of the open space starts (its current pane's folder).
 */
export async function targetFolder(host: HostMonitor, machine: MachineFolders, target: unknown): Promise<string> {
  const t = target as Partial<{ session: unknown; folder: unknown; sub: unknown }> | undefined;
  if (!t || typeof t !== 'object') throw new Error('Falta el destino');
  if (typeof t.folder === 'string') return folderPath(host, machine, { folder: t.folder, sub: typeof t.sub === 'string' ? t.sub : undefined });
  if (typeof t.session !== 'string') throw new Error('Falta el destino');
  if (!SESSION_ID.test(t.session)) throw new Error(`Espacio inválido: ${t.session}`);
  if (!host.snapshot.sessions.some((s) => s.id === t.session)) throw new Error(`Ese espacio ya no está abierto en ${host.name}`);
  const dir = folderLine(await host.exec.runFormat(['display-message', '-p', '-t', `${t.session}:`, '#{pane_current_path}']));
  if (!dir) throw new Error(`No se sabe en qué carpeta está ese espacio de ${host.name}`);
  return dir;
}

/** The window a launch typed its line into, and the pid of the tmux server those ids are of (null when tmux did not say). */
export type LaunchedAt = Pick<ExtLaunchResult, 'session' | 'window' | 'pane'> & { serverPid: number | null };

/**
 * Launches a task: a new window running the agent (Claude Code, Antigravity or Copilot CLI) with
 * the prompt, in an open space or in the space of an added folder. A folder without a space gets one,
 * and the task goes in its first window; with one open, in a new window there, in the folder. An open
 * space with a folder gets a new window in that folder. With `{ temp: true }`, a new temporary folder
 * with a new space tmp-xxxx in it (`openTempSpace`), the folder trusted by the agent (see
 * agent-trust.ts and the `trust` of its launch line); never in a worktree. With `worktree`, the agent
 * starts in a new git worktree of that name, and the prompt may be left out. Claude Code makes its own
 * with `--worktree`; the hub prepares Antigravity's and Copilot CLI's, directly or through the repository's
 * WorktreeCreate hook run in the window. When the hub prepares it, it does so on the
 * machine first, from origin/<base> when `base` is given (see worktree-base.ts), and
 * nothing opens if that fails. With `opts.item`, a task on a work item
 * (a Trello card, a GitHub issue, an email), the agent is first asked to rename its window after it (see
 * renameInstruction); without one, a named window is marked as a generated title (@name_auto),
 * which the kit replaces with a summary of the first prompt.
 *
 * It answers once the agent runs, and throws with the reason when it did not start, leaving the
 * window open (see startAgent, which takes `attended`, `limits` and `clock`). `opts.onTyped` is told
 * where it is once the line that starts the agent is typed into it.
 */
export async function launchTask(
  host: HostMonitor,
  machine: MachineFolders,
  req: Omit<ExtLaunchRequest, 'host'>,
  opts: { item?: Promise<TaskItem | null>; onTyped?: (at: LaunchedAt) => void } & Pick<StartOptions, 'attended' | 'limits' | 'clock'> = {},
): Promise<ExtLaunchResult> {
  const unknownAgent = agentProblem(req.agent);
  if (unknownAgent) throw new Error(unknownAgent);
  const prompt = typeof req.prompt === 'string' ? req.prompt.trim() : '';
  const worktree = typeof req.worktree === 'string' ? req.worktree.trim() : '';
  const temp = isTempTarget(req.target);
  if (temp && worktree) throw new Error('Una tarea en una carpeta temporal no va en un worktree');
  const base = worktree && typeof req.base === 'string' ? req.base.trim() : '';
  if (worktree) {
    const problem = worktreeNameProblem(worktree);
    if (problem) throw new Error(problem);
  }
  if (base) {
    const problem = branchNameProblem(base);
    if (problem) throw new Error(problem);
  }
  if (!prompt && !worktree) throw new Error('Falta el prompt');
  if (prompt.length > MAX_PROMPT) throw new Error('El prompt es demasiado largo');
  const name = taskWindowName(req.name || worktree);
  const target = req.target as Partial<{ session: unknown; folder: unknown; sub: unknown }> | undefined;
  if (!target || typeof target !== 'object') throw new Error('Falta el destino');
  const run = (args: string[]) => host.exec.run(args);

  let prepared: Prepared | undefined;
  let hook: string | undefined;
  if (worktree) {
    const folder = await targetFolder(host, machine, target);
    // An agent that cannot make its worktree starts in the one the hub made; with a hook to make it, the window runs the hook (design D4).
    const own = launchAgent(machine.command, req.agent).provider.worktrees;
    const out = await host.exec.shell(prepareScript(folder, worktree, base, host.exec.tmuxCommand, !own), PREPARE_TIMEOUT);
    prepared = parsePrepare(out, worktree, base);
    const left = prepared.kind === 'native' || prepared.kind === 'hook' || (prepared.kind === 'reused' && !prepared.path);
    if (!own && left) hook = hookLine(worktreeHook(out), folder, worktree);
  }
  const cd = prepared?.kind === 'created' || prepared?.kind === 'reused' ? prepared.path : undefined;

  let session: string;
  let space: string;
  let pane: string | undefined;
  let dir = '#{pane_current_path}';
  let createdSpace = false;
  // The temporary folder the agent starts in and trusts for its session (Antigravity; Claude Code and Copilot CLI are trusted in a file of their own).
  let trust: string | undefined;
  if (temp) {
    const opened = await openTempSpace(host);
    session = opened.session;
    space = opened.name;
    pane = opened.pane;
    createdSpace = true;
    trust = opened.dir;
    await trustTempFolder(host, opened.parent, launchAgent(machine.command, req.agent).provider.id);
    // The window takes the task's title and keeps it, as one opened in a folder does.
    if (name) {
      await run(['rename-window', '-t', pane, tmuxArg(name)]);
      await run(['set-option', '-w', '-t', pane, '@name_pinned', '1']);
    }
  } else if (typeof target.session === 'string') {
    if (!SESSION_ID.test(target.session)) throw new Error(`Espacio inválido: ${target.session}`);
    const found = host.snapshot.sessions.find((s) => s.id === target.session);
    if (!found) throw new Error(`Ese espacio ya no está abierto en ${host.name}`);
    session = found.id;
    space = found.name;
    // With a folder too: a new window of that space, in the folder.
    if (typeof target.folder === 'string') {
      const sub = typeof target.sub === 'string' ? target.sub : undefined;
      pane = (await folderWindow(host, machine, { session, folder: target.folder, sub }, name)).pane;
    }
  } else if (typeof target.folder === 'string') {
    const sub = typeof target.sub === 'string' ? target.sub : undefined;
    const opened = await openSpace(host, machine, { folder: target.folder, sub }, name);
    session = opened.session;
    space = opened.name;
    pane = opened.pane;
    createdSpace = !!opened.pane;
    if (opened.dir) dir = tmuxArg(opened.dir);
  } else {
    throw new Error('Falta el destino');
  }

  if (!pane) {
    const args = ['new-window', '-P', '-F', '#{pane_id}', '-t', `${session}:`, '-c', dir];
    if (name) args.push('-n', tmuxArg(name));
    pane = (await run(args)).trim();
    if (name) await run(['set-option', '-w', '-t', pane, '@name_pinned', '1']);
  }
  // A name the hub chose (an automation's, a scheduled message's, a worktree's), not a card's or
  // an issue's: marked as a generated title before the agent starts, so its first prompt titles it.
  if (name && !opts.item) await run(['set-option', '-w', '-t', pane, '@name_auto', '1']);
  // The item was read while the worktree was prepared: waiting for it only now keeps the launch as long as the slower of the two.
  const { item: itemRead, onTyped, ...start } = opts;
  const item = itemRead ? await itemRead : null;
  const command = taskCommand({ command: machine.command, agent: req.agent, skipPermissions: req.skipPermissions === true, prompt: withInstructions(prompt, item ?? undefined), worktree: worktree || undefined, cd, trust });
  // Read before the agent is started: nothing that can fail comes after it.
  const [window, pid, windowName] = (await host.exec.runFormat(['display-message', '-p', '-t', pane, '#{window_id}\t#{pid}\t#{window_name}'])).trim().split('\t');
  // Run by the window's shell, as «Nuevo espacio» does: quitting the agent leaves you there.
  const started = await startAgent(host, pane, { ...start, command, hookLine: hook, onTyped: () => onTyped?.({ session, window: window ?? '', pane, serverPid: Number(pid) || null }) });
  const result: ExtLaunchResult = { host: host.id, hostName: host.name, session, space, window: window ?? '', windowName: windowName ?? name, pane, createdSpace };
  const notice = [prepared && prepareNotice(prepared, worktree, base), started.notice].filter(Boolean).join('. ');
  if (notice) result.notice = notice;
  return result;
}

/** What the user is told about a prepared worktree: a base not applied, an origin not updated. */
function prepareNotice(prepared: Prepared, worktree: string, base: string): string | undefined {
  const notes: string[] = [];
  if (prepared.kind === 'reused' && base && !prepared.atBase) notes.push(`La rama ${worktree} ya existía: se usa tal cual, sin partir de ${base}`);
  if (prepared.stale) {
    const from = base ? `origin/${base}` : 'la rama base del proyecto';
    notes.push(`No se ha podido actualizar origin: el worktree parte de la copia local de ${from}`);
  }
  return notes.length ? notes.join('. ') : undefined;
}
