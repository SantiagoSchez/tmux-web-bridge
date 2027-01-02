// The window the hub opens for a message of an agent whose receiver has none: in the open
// session of that name, or in a new one of a folder the owner added. Nothing is typed into
// it: the messenger starts the machine's agent there with the message as its prompt.

import { findSession, plainName } from '../../shared/agent-messages.js';
import type { AgentId } from '../../shared/agents.js';
import { childPath } from '../../shared/folders.js';
import { spaceName } from '../../shared/launch.js';
import type { AgentOpenedIn, ProjectList, WorktreeAt } from '../../shared/types.js';
import { closeWindow, folderLine, folderPath, folderWindow, listProjects, openSpace, pinName, type MachineFolders } from './actions.js';
import { tmuxArg } from './exec.js';
import { gitScript, parseGit } from './git.js';
import type { HostMonitor } from './host.js';
import { machineAgentId } from './tasks.js';

/** A folder that opens a session: an added one, or `sub`, one inside an added folder with subfolders. */
export interface SessionFolder {
  folder: string;
  sub?: string;
  /** The added folder is not on the machine now (a disk not mounted). */
  missing: boolean;
}

/**
 * The folders of a machine that open the session `space`, those «Nuevo espacio» offers: an
 * added folder of that name, or one inside an added folder with subfolders (which opens
 * nothing itself). One folder added twice counts once.
 */
export function foldersNamed(list: ProjectList, space: string): SessionFolder[] {
  const named = plainName(spaceName(space));
  const found = new Map<string, SessionFolder>();
  const add = (path: string, f: SessionFolder) => {
    const key = path.replace(/^~(?=\/|$)/, list.home).replace(/(?<=.)\/+$/, '');
    if (!found.has(key) || !f.missing) found.set(key, f);
  };
  for (const f of list.folders) {
    if (!f.subfolders) {
      if (plainName(spaceName(f.name)) === named) add(f.path, { folder: f.path, missing: f.missing });
      continue;
    }
    for (const sub of f.children) if (plainName(spaceName(sub)) === named) add(childPath(f.path, sub), { folder: f.path, sub, missing: false });
  }
  return [...found.values()];
}

/** The window opened for a message. */
export interface AgentWindowOpened {
  window: string;
  pane: string;
  agent: AgentId;
  serverPid: number | null;
  /** The session opened for it, under the name tmux has it; missing when it was open. */
  newSpace?: string;
  /** The folder it starts in. */
  folder: string;
  /** What became of the worktree it was asked to start in; missing when none was. */
  worktree?: AgentOpenedIn['worktree'];
}

/** How long a machine has to say whether a worktree is there. */
const WORKTREE_MS = 10_000;

/**
 * Whether a window may start in the worktree where the agent that closed worked: the folder is
 * still that worktree of its repository and, with `added`, one of the repository of that added
 * folder. A machine that does not say throws: a window opened elsewhere would put the agent to
 * work on another branch.
 */
async function worktreeState(host: HostMonitor, machine: MachineFolders, { folder, repo }: WorktreeAt, added?: SessionFolder): Promise<NonNullable<AgentOpenedIn['worktree']>> {
  const root = added && (await folderPath(host, machine, added));
  const out = await host.exec.shell(gitScript([folder, ...(root === undefined ? [] : [root])], { changes: false }), WORKTREE_MS).catch((err: Error) => {
    console.warn(`[agentes] worktree «${folder}» en ${host.name}: ${err.message}`);
    return '';
  });
  // Half a line, of an answer that was cut, says nothing.
  const { git, worktrees, gitDirs, failed } = parseGit(out.slice(0, out.lastIndexOf('\n') + 1));
  const unanswered = (path: string) => !git.has(path) || failed.has(path);
  if (unanswered(folder) || (root !== undefined && unanswered(root))) throw new Error(`${host.name} no contesta si el worktree «${folder}» sigue ahí`);
  const there = worktrees.get(folder);
  if (there?.folder !== folder || there.repo !== repo) return 'gone';
  return root === undefined || gitDirs.get(root) === repo ? 'its' : 'not-added';
}

/** The folders named `space` that are there; with none, those that are not, to say which is gone. */
async function folderCandidates(host: HostMonitor, machine: MachineFolders, space: string): Promise<SessionFolder[]> {
  if (!machine.folders.length) return [];
  const named = foldersNamed(await listProjects(host, machine.folders), space);
  const there = named.filter((f) => !f.missing);
  return there.length ? there : named;
}

const notOne = (host: HostMonitor, space: string) => new Error(`No hay una sola carpeta «${space}» añadida en ${host.name}`);

/** Where a window may start: `addedOnly`, in the added folder of the space's name or nowhere; `cwd`, in that folder, already checked. */
interface StartsIn {
  addedOnly: boolean;
  cwd?: string;
}

/**
 * A new window of an open session: in `cwd`, or in the folder of its name when there is one, else
 * where the session is, also when the folders cannot be read. A folder of its name that is gone
 * opens nothing: the agent would start somewhere else.
 */
async function windowIn(host: HostMonitor, machine: MachineFolders, session: string, space: string, windowName: string, { addedOnly, cwd }: StartsIn): Promise<string> {
  if (cwd === undefined) {
    // The only folder of the name, there or gone: folderWindow refuses a gone one.
    const folders = await folderCandidates(host, machine, space).catch(() => []);
    if (folders.length === 1) return (await folderWindow(host, machine, { session, ...folders[0] }, windowName, true)).pane;
    if (addedOnly) throw notOne(host, space);
  }
  const args = ['new-window', '-d', '-P', '-F', '#{pane_id}', '-t', `${session}:`, '-c', cwd === undefined ? '#{pane_current_path}' : tmuxArg(cwd), '-n', tmuxArg(windowName)];
  const pane = (await host.exec.run(args)).trim();
  await pinName(host, pane);
  return pane;
}

/** A new session of the one folder of that name, its first window the receiver's. */
async function windowInNewSession(host: HostMonitor, machine: MachineFolders, space: string, windowName: string, startsIn: StartsIn): Promise<{ pane: string; newSpace?: string }> {
  const folders = await folderCandidates(host, machine, space);
  if (!folders.length) throw new Error(`No hay ninguna carpeta «${space}» en ${host.name}`);
  if (folders.length > 1) throw new Error(`Hay varias carpetas «${space}» en ${host.name}`);
  const opened = await openSpace(host, machine, folders[0], windowName, startsIn.cwd);
  // The session was opened meanwhile: its window goes beside the others.
  if (opened.pane) return { pane: opened.pane, newSpace: opened.name };
  return { pane: await windowIn(host, machine, opened.session, space, windowName, startsIn) };
}

/**
 * Opens the window `windowName` of the session `space` on a machine, without moving any
 * client to it. `agent` is the one the machine starts, whose start is the caller's. The
 * name is pinned: the kit keeps it, and the next message finds the window by it.
 * It leaves no window behind when it throws: one with a bare shell would refuse every
 * later message to its name. `addedOnly`: only in the folder of that name the owner added.
 * `worktree`: where the agent that closed worked, which the window starts in while it is there;
 * with `addedOnly`, only one of the repository of that folder. A machine that does not say
 * whether it is there opens nothing.
 */
export async function openAgentWindow(
  host: HostMonitor,
  machine: MachineFolders,
  { space, windowName }: { space: string; windowName: string },
  { addedOnly = false, worktree }: { addedOnly?: boolean; worktree?: WorktreeAt } = {},
): Promise<AgentWindowOpened> {
  const session = findSession(host.snapshot.sessions, space);
  const name = plainName(windowName);
  let state: AgentOpenedIn['worktree'];
  if (worktree) {
    const added = addedOnly ? await folderCandidates(host, machine, space) : undefined;
    if (added && added.length !== 1) throw notOne(host, space);
    state = await worktreeState(host, machine, worktree, added?.[0]);
  }
  const startsIn = { addedOnly, cwd: state === 'its' ? worktree!.folder : undefined };
  const { pane, newSpace } = session
    ? { pane: await windowIn(host, machine, session.id, space, name, startsIn), newSpace: undefined }
    : await windowInNewSession(host, machine, space, name, startsIn);
  try {
    const [window, pid] = (await host.exec.runFormat(['display-message', '-p', '-t', pane, '#{window_id}\t#{pid}'])).trim().split('\t');
    // Alone in its call: a folder's name may hold what separates the fields of a line.
    const folder = folderLine(await host.exec.run(['display-message', '-p', '-t', pane, '#{?pane_start_path,#{pane_start_path},#{pane_current_path}}']));
    return { window, pane, agent: machineAgentId(machine.command), serverPid: Number(pid) || null, folder, ...(newSpace !== undefined && { newSpace }), ...(state && { worktree: state }) };
  } catch (err) {
    await closeWindow(host, pane);
    throw err;
  }
}
