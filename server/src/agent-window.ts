// The window the hub opens for a message of an agent whose receiver has none: in the open
// session of that name, or in a new one of a folder the owner added, with the machine's
// agent started in it. It types that command and nothing else: the message is pasted by
// the messenger once the agent's box is there.

import { findSession, plainName } from '../../shared/agent-messages.js';
import type { AgentId } from '../../shared/agents.js';
import { childPath } from '../../shared/folders.js';
import { spaceName } from '../../shared/launch.js';
import type { ProjectList } from '../../shared/types.js';
import { closeWindow, folderWindow, listProjects, openSpace, pinName, type MachineFolders } from './actions.js';
import { tmuxArg } from './exec.js';
import type { HostMonitor } from './host.js';
import { machineAgentId, taskCommand } from './tasks.js';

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

/** The window opened for a message, with the agent started in it. */
export interface AgentWindowOpened {
  window: string;
  pane: string;
  agent: AgentId;
  serverPid: number | null;
  /** The session opened for it, under the name tmux has it; missing when it was open. */
  newSpace?: string;
}

/** The folders named `space` that are there; with none, those that are not, to say which is gone. */
async function folderCandidates(host: HostMonitor, machine: MachineFolders, space: string): Promise<SessionFolder[]> {
  if (!machine.folders.length) return [];
  const named = foldersNamed(await listProjects(host, machine.folders), space);
  const there = named.filter((f) => !f.missing);
  return there.length ? there : named;
}

/**
 * A new window of an open session: in the folder of its name when there is one, else where the
 * session is, also when the folders cannot be read. A folder of its name that is gone opens
 * nothing: the agent would start somewhere else. `addedOnly`: in that folder or nowhere.
 */
async function windowIn(host: HostMonitor, machine: MachineFolders, session: string, space: string, windowName: string, addedOnly: boolean): Promise<string> {
  // The only folder of the name, there or gone: folderWindow refuses a gone one.
  const folders = await folderCandidates(host, machine, space).catch(() => []);
  if (folders.length === 1) return (await folderWindow(host, machine, { session, ...folders[0] }, windowName, true)).pane;
  if (addedOnly) throw new Error(`No hay una sola carpeta «${space}» añadida en ${host.name}`);
  const args = ['new-window', '-d', '-P', '-F', '#{pane_id}', '-t', `${session}:`, '-c', '#{pane_current_path}', '-n', tmuxArg(windowName)];
  const pane = (await host.exec.run(args)).trim();
  await pinName(host, pane);
  return pane;
}

/** A new session of the one folder of that name, its first window the receiver's. */
async function windowInNewSession(host: HostMonitor, machine: MachineFolders, space: string, windowName: string, addedOnly: boolean): Promise<{ pane: string; newSpace?: string }> {
  const folders = await folderCandidates(host, machine, space);
  if (!folders.length) throw new Error(`No hay ninguna carpeta «${space}» en ${host.name}`);
  if (folders.length > 1) throw new Error(`Hay varias carpetas «${space}» en ${host.name}`);
  const opened = await openSpace(host, machine, folders[0], windowName);
  // The session was opened meanwhile: its window goes beside the others.
  if (opened.pane) return { pane: opened.pane, newSpace: opened.name };
  return { pane: await windowIn(host, machine, opened.session, space, windowName, addedOnly) };
}

/**
 * Opens the window `windowName` of the session `space` on a machine, without moving any
 * client to it, and starts the machine's agent there with its usual permissions. The
 * name is pinned: the kit keeps it, and the next message finds the window by it.
 * It leaves no window behind when it throws: one with a bare shell would refuse every
 * later message to its name. `addedOnly`: only in the folder of that name the owner added.
 */
export async function openAgentWindow(
  host: HostMonitor,
  machine: MachineFolders,
  { space, windowName }: { space: string; windowName: string },
  { addedOnly = false }: { addedOnly?: boolean } = {},
): Promise<AgentWindowOpened> {
  const session = findSession(host.snapshot.sessions, space);
  const name = plainName(windowName);
  const { pane, newSpace } = session
    ? { pane: await windowIn(host, machine, session.id, space, name, addedOnly), newSpace: undefined }
    : await windowInNewSession(host, machine, space, name, addedOnly);
  try {
    // Read before the agent is started: nothing that can fail comes after it.
    const [window, pid] = (await host.exec.runFormat(['display-message', '-p', '-t', pane, '#{window_id}\t#{pid}'])).trim().split('\t');
    const command = taskCommand({ command: machine.command, skipPermissions: false, prompt: '' });
    await host.exec.run(['send-keys', '-t', pane, '-l', command]);
    await host.exec.run(['send-keys', '-t', pane, 'Enter']);
    return { window, pane, agent: machineAgentId(machine.command), serverPid: Number(pid) || null, ...(newSpace !== undefined && { newSpace }) };
  } catch (err) {
    await closeWindow(host, pane);
    throw err;
  }
}
