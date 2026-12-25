import { agentProblem, type AgentId, launchAgent, machineAgent } from '../../shared/agents.js';
import { baseName, childPath, DEFAULT_COMMAND, folderNameProblem, folderPathOk, MAX_FOLDERS, sameFolder } from '../../shared/folders.js';
import { spaceName } from '../../shared/launch.js';
import { bySpaceOrder, reindexed } from '../../shared/list-order.js';
import type { ActionOp, AddedFolderTarget, ProjectList, SavedFolder, WorktreeList } from '../../shared/types.js';
import { trustTempFolder } from './agent-trust.js';
import { shPath, tmuxArg, tmuxLiteral, TmuxError } from './exec.js';
import { WEB_SESSION_PREFIX, type HostMonitor } from './host.js';
import { setBrowserExtension, updateKit } from './kit.js';
import { openTempSpace } from './temp.js';
import { withEnvironment } from './tmux-env.js';
import { windowWorktrees } from './worktree-remove.js';

const SESSION_ID = /^\$\d+$/;
const WINDOW_ID = /^@\d+$/;
const PANE_ID = /^%\d+$/;

function check(value: string, re: RegExp, what: string): string {
  if (!re.test(value)) throw new Error(`${what} inválido: ${value}`);
  return value;
}

/** A space's name as typed by hand: without stray spaces. One taken from a folder keeps them (`spaceName`). */
function typedSpaceName(name: string): string {
  return spaceName(name.trim());
}

// Same contract as `prefix + r` in ~/.tmux.conf: a name typed by hand is pinned
// (@name_pinned) so the Claude hooks never overwrite it; an empty name unpins it.
/**
 * host-kit's tmux-window-title.sh, for tmux's if-shell and run-shell (both expand formats): in
 * the kit's clone, which its tmux.conf publishes in @twb_kit_dir, or, from kits before 1.22, its
 * link in ~/.scripts. `has` tells whether there is one; `run(args)` runs it.
 */
export const TITLE_SCRIPT = {
  has: 'test -x #{q:@twb_kit_dir}/host-kit/tmux-window-title.sh -o -x "$HOME/.scripts/tmux-window-title.sh"',
  run: (args: string) =>
    `s=#{q:@twb_kit_dir}/host-kit/tmux-window-title.sh; [ -x "$s" ] || s="$HOME/.scripts/tmux-window-title.sh"; exec "$s" ${args}`,
};

/** Runs host-kit's tmux-window-title.sh inside the host's tmux server, if installed there. */
export function runTitleScript(host: HostMonitor, ...args: string[]): Promise<string> {
  return host.exec.run(['if-shell', TITLE_SCRIPT.has, `run-shell -b '${TITLE_SCRIPT.run(args.join(' '))}'`]);
}

/**
 * Closes what the owner asked to close, and tells host-kit's tmux-spaces.sh in the same tmux command
 * (`closed`), so it forgets tmux-resurrect's save once no space is left. A close that fails stops
 * the command before the notice. An older kit exits 2 on a verb it does not know, which run-shell
 * would show: it is silenced.
 */
async function closeTarget(host: HostMonitor, kill: 'kill-session' | 'kill-window' | 'kill-pane', target: string): Promise<void> {
  const script = '#{q:@twb_kit_dir}/host-kit/tmux-spaces.sh';
  await host.exec.run([kill, '-t', target, ';', 'if-shell', `test -x ${script}`, `run-shell -b '${script} closed >/dev/null 2>&1 || true'`]);
}

/**
 * A project name, as `c --new-project` accepts it: no '/' and no leading '.'. It is given back as
 * it is, spaces included, since it may be a folder that is there: one typed is trimmed by its caller.
 */
function projectName(name: string): string {
  if (folderNameProblem(name)) throw new Error(`Nombre de proyecto inválido: ${name}`);
  return name;
}

/**
 * A host's folders for «Nuevo espacio» as they are now: whether each one is there and,
 * for those with subfolders, the folders inside (not hidden ones), read every time.
 */
export async function listProjects(host: HostMonitor, saved: SavedFolder[]): Promise<ProjectList> {
  const script = [`printf 'H\t%s\n' "$HOME"`]
    .concat(saved.map((f, i) => {
      const dir = shPath(f.path);
      const children = f.subfolders ? `; (cd ${dir} && for d in */; do [ -d "$d" ] && printf 'C\t${i}\t%s\n' "\${d%/}"; done)` : '';
      return `if [ -d ${dir} ]; then echo 'F\t${i}'${children}; fi`;
    }))
    .concat('true')
    .join('; ');
  const lines = (await host.exec.shell(script)).split('\n');
  const home = lines.find((l) => l.startsWith('H\t'))?.slice(2) ?? '';
  const folders = saved.map((f) => ({ ...f, missing: true, children: [] as string[] }));
  for (const line of lines) {
    // The name is the rest of the line: a folder's can hold a TAB.
    const [kind, i, ...rest] = line.split('\t');
    const name = rest.join('\t');
    const f = folders[Number(i)];
    if (!f) continue;
    if (kind === 'F') f.missing = false;
    else if (kind === 'C' && name) f.children.push(name);
  }
  for (const f of folders) f.children.sort((a, b) => a.localeCompare(b, 'es'));
  return { folders, home };
}


/**
 * The command of a space opened from a folder, with the permission mode chosen in the panel, as the
 * agent launches (shared/agents.ts): the one asked for, else the one the command starts. A command
 * that starts no agent, with none asked for, is typed as is.
 */
export function projectCommand(command: string, skipPermissions: boolean, agent?: AgentId, trust?: string): string {
  if (!agent && !machineAgent(command)) return command;
  const launch = launchAgent(command, agent);
  return launch.provider.launch({ command: launch.command, skipPermissions, trust });
}

/** The folders a host offers in «Nuevo espacio» and what is typed into a space opened there. */
export interface MachineFolders {
  folders: SavedFolder[];
  command: string;
  /** Keeps a new list of the host's folders (a folder made with createFolder goes in). */
  save?: (folders: SavedFolder[]) => void;
  /** Its kit keeps the browser extension up to date: the folder it is in there. */
  browserExtension?: string;
  /** Keeps whether it does, once install.sh did it there: its folder, or null. */
  saveBrowserExtension?: (dir: string | null) => void;
  /** Gives the machine a new agent token, once its kit was updated (agent messaging). */
  issueAgentToken?: () => Promise<void>;
}

/**
 * Opens a space like `c <name>`: named after the folder, in it, running the host's
 * command (claude). The folder is an added one, or one inside an added folder with
 * subfolders (created first if asked). If a space of that name is open, the command
 * runs in a new window of it, in the folder: the owner asked for one more.
 */
async function openProject(
  host: HostMonitor,
  machine: MachineFolders,
  action: Extract<ActionOp, { op: 'openProject' }>,
): Promise<{ session: string } | { window: string; pane: string }> {
  const space = await openSpace(host, machine, action);
  if (!space.pane) return openFolderWindow(host, machine, { ...action, session: space.session });
  // The space starts in a shell (with its .zshrc) and the command is typed into it,
  // as `c` does: quitting claude leaves you in the project's folder.
  if (machine.command) await host.exec.run(['send-keys', '-t', space.pane, projectCommand(machine.command, action.skipPermissions === true, action.agent), 'Enter']);
  return { session: space.session };
}

/** A space of an added folder, as openSpace leaves it. */
export interface OpenedSpace {
  session: string;
  /** Its name (the folder's). */
  name: string;
  /** Its folder on the host, as an absolute path ('' if it is gone). */
  dir: string;
  /** Its first pane, with a bare shell, when the space was made now (missing: it was open already). */
  pane?: string;
}

/** An added folder, or `sub`, one inside an added folder with subfolders: its name and path. */
interface PickedFolder {
  name: string;
  /** As the host's folders give it (under ~ or absolute). */
  dir: string;
  /** The added folder it is (inside). */
  root: string;
  sub?: string;
}

function pickFolder(host: HostMonitor, machine: MachineFolders, action: { folder: string; sub?: string; create?: boolean }): PickedFolder {
  // A subfolder to be made was typed; any other is one that is there, named as it is.
  const given = action.sub === undefined ? undefined : String(action.sub);
  const sub = given === undefined ? undefined : projectName(action.create === true ? given.trim() : given);
  const folder = machine.folders.find((f) => sameFolder(f, String(action.folder), sub !== undefined));
  if (!folder) throw new Error(`Esa carpeta no está entre las de ${host.name}`);
  return { name: sub ?? folder.name, dir: sub ? childPath(folder.path, sub) : folder.path, root: folder.path, sub };
}

/**
 * The folder's absolute path on the host. Only inside a folder that is there (a disk not
 * mounted gets no folders made under it), and made first only with `create`, inside a
 * folder with subfolders.
 */
async function folderOnHost(host: HostMonitor, f: PickedFolder, create: boolean): Promise<string> {
  const state = (await host.exec.shell(`if [ -d ${shPath(f.dir)} ]; then echo ok; elif [ -d ${shPath(f.root)} ]; then echo new; else echo gone; fi`)).trim();
  if (state === 'gone') throw new Error(`La carpeta ${f.root} no está en ${host.name}`);
  if (state === 'new') {
    if (!f.sub || !create) throw new Error(`No existe la carpeta ${f.dir}`);
    await host.exec.shell(`mkdir ${shPath(f.dir)}`);
  }
  return folderLine(await host.exec.shell(`cd ${shPath(f.dir)} && pwd`));
}

/** A folder as `pwd` or tmux answer it: only the new line they end it with is removed, for its name may end in one, or in spaces. */
export function folderLine(out: string): string {
  return out.replace(/\n$/, '');
}

/** The absolute path on the host of an added folder (or `sub`, one inside it), which has to be there. */
export function folderPath(host: HostMonitor, machine: MachineFolders, action: { folder: string; sub?: string }): Promise<string> {
  return folderOnHost(host, pickFolder(host, machine, action), false);
}

/**
 * The space of an added folder (or of `sub`, a folder inside one with subfolders, made
 * first with `create`): the open one of that name, or a new one there with a bare shell.
 * `windowName` names (and pins) the first window of a new space.
 */
export async function openSpace(
  host: HostMonitor,
  machine: MachineFolders,
  action: { folder: string; sub?: string; create?: boolean },
  windowName?: string,
  /** Where a new space starts, if not in the folder (a worktree of it). */
  cwd?: string,
): Promise<OpenedSpace> {
  const f = pickFolder(host, machine, action);
  const space = spaceName(f.name);
  const existing = await host.exec.runFormat(['list-sessions', '-F', '#{session_id}\t#{session_name}']).catch(() => '');
  const open = existing.split('\n').find((l) => l.split('\t')[1] === space);
  if (open) {
    const abs = windowName === undefined ? '' : folderLine(await host.exec.shell(`cd ${shPath(f.dir)} 2>/dev/null && pwd || true`));
    return { session: open.split('\t')[0], name: space, dir: abs };
  }

  const abs = await folderOnHost(host, f, action.create === true);
  const args = ['new-session', '-d', '-E', '-P', '-F', '#{session_id} #{pane_id}', '-s', tmuxArg(space), '-c', tmuxArg(cwd ?? abs)];
  if (windowName) args.push('-n', tmuxArg(windowName));
  const [session, pane] = (await host.exec.run(await withEnvironment(host, args))).trim().split(' ');
  if (windowName) await pinName(host, pane);
  return { session, name: space, dir: abs, pane };
}

/**
 * Keeps the name a window was just opened with. A window whose name cannot be pinned is closed,
 * not left half made where the next one of its name would find it.
 */
export async function pinName(host: HostMonitor, target: string): Promise<void> {
  try {
    await host.exec.run(['set-option', '-w', '-t', target, '@name_pinned', '1']);
  } catch (err) {
    await closeWindow(host, target);
    throw err;
  }
}

/** Closes a window that was opened for nothing, if the machine still takes it. */
export async function closeWindow(host: HostMonitor, target: string): Promise<void> {
  await host.exec.run(['kill-window', '-t', target]).catch(() => {});
}

/**
 * A new window in an open space, in an added folder (or `sub`, made first with `create`),
 * with a bare shell. `windowName` names (and pins) it; without one, the kit names it.
 * `detached` leaves the window a client of the space is on as it is.
 */
export async function folderWindow(
  host: HostMonitor,
  machine: MachineFolders,
  action: { session: string; folder: string; sub?: string; create?: boolean },
  windowName?: string,
  detached = false,
): Promise<{ window: string; pane: string }> {
  const session = check(String(action.session), SESSION_ID, 'Espacio');
  const abs = await folderOnHost(host, pickFolder(host, machine, action), action.create === true);
  const args = ['new-window', ...(detached ? ['-d'] : []), '-P', '-F', '#{window_id} #{pane_id}', '-t', `${session}:`, '-c', tmuxArg(abs)];
  if (windowName) args.push('-n', tmuxArg(windowName));
  const [window, pane] = (await host.exec.run(args)).trim().split(' ');
  if (windowName) await pinName(host, window);
  return { window, pane };
}

/**
 * What `git worktree list --porcelain` printed, after the folder's own top and its place
 * in it (show-prefix): the other worktrees, but bare ones and those whose folder is gone.
 */
export function parseWorktrees(out: string): WorktreeList {
  if (!out.startsWith('T\t')) return { repo: false };
  const [head, ...blocks] = out.split(/\n(?=worktree )/);
  const lines = head.split('\n');
  const top = lines[0].slice(2);
  const prefix = (lines.find((l) => l.startsWith('P\t')) ?? 'P\t').slice(2).replace(/\/+$/, '');
  const inside = new Set(lines.filter((l) => l.startsWith('I\t')).map((l) => l.slice(2)));
  const list: WorktreeList = { repo: true, worktrees: [] };
  for (const block of blocks) {
    const fields = new Map(block.split('\n').filter(Boolean).map((l) => [l.split(' ', 1)[0], l.slice(l.indexOf(' ') + 1)] as const));
    const path = fields.get('worktree');
    if (!path || fields.has('bare') || fields.has('prunable')) continue;
    const branch = fields.get('branch')?.replace(/^refs\/heads\//, '');
    if (path === top) {
      list.branch = branch;
      continue;
    }
    const at = prefix && inside.has(path) ? `${path}/${prefix}` : path;
    list.worktrees.push({ name: path.split('/').pop() || path, path: at, branch });
  }
  return list;
}

/** The git worktrees of an added folder's repo, for «Nuevo espacio» (see WorktreeList). */
async function listWorktrees(host: HostMonitor, machine: MachineFolders, action: { folder: string; sub?: string }): Promise<WorktreeList> {
  const f = pickFolder(host, machine, action);
  // I: the worktrees that have the folder's place inside them too (a subfolder of the repo).
  const out = await host.exec.shell(
    `cd ${shPath(f.dir)} 2>/dev/null || exit 0; top=$(git rev-parse --show-toplevel 2>/dev/null) || exit 0; ` +
      `prefix=$(git rev-parse --show-prefix); printf 'T\t%s\nP\t%s\n' "$top" "$prefix"; ` +
      `git worktree list --porcelain | sed -n 's/^worktree //p' | while IFS= read -r w; do [ -n "$prefix" ] && [ -d "$w/$prefix" ] && printf 'I\t%s\n' "$w"; done; ` +
      `git worktree list --porcelain`,
  );
  return parseWorktrees(out);
}

/**
 * Opens a worktree of a folder's repo (one listWorktrees gives, nothing else) running the
 * host's command: a new window named after it, in the folder's space or in `session`'s. The
 * name is marked as a generated title (@name_auto): the first prompt of Claude there replaces it.
 */
async function openWorktree(
  host: HostMonitor,
  machine: MachineFolders,
  action: Extract<ActionOp, { op: 'openWorktree' }>,
): Promise<{ session: string; window: string; pane: string }> {
  const list = await listWorktrees(host, machine, action);
  const wt = list.repo ? list.worktrees.find((w) => w.path === action.path) : undefined;
  if (!wt) throw new Error(`Ese worktree ya no está en ${host.name}`);
  const name = tmuxArg(wt.name);
  let session: string;
  let pane: string | undefined;
  if (action.session !== undefined) session = check(String(action.session), SESSION_ID, 'Espacio');
  else {
    const space = await openSpace(host, machine, action, wt.name, wt.path);
    session = space.session;
    pane = space.pane;
  }
  if (!pane) {
    pane = (await host.exec.run(['new-window', '-P', '-F', '#{pane_id}', '-t', `${session}:`, '-c', tmuxArg(wt.path), '-n', name])).trim();
    await host.exec.run(['set-option', '-w', '-t', pane, '@name_pinned', '1']);
  }
  // The worktree's name is the hub's choice: a generated title, which the first prompt replaces.
  await host.exec.run(['set-option', '-w', '-t', pane, '@name_auto', '1']);
  if (machine.command) await host.exec.run(['send-keys', '-t', pane, projectCommand(machine.command, action.skipPermissions === true, action.agent), 'Enter']);
  const window = (await host.exec.runFormat(['display-message', '-p', '-t', pane, '#{window_id}'])).trim();
  return { session, window, pane };
}

/** «Nueva ventana» in a folder: like openProject, in a new window of an open space. */
async function openFolderWindow(
  host: HostMonitor,
  machine: MachineFolders,
  action: { session: string; folder: string; sub?: string; create?: boolean; skipPermissions?: boolean; agent?: AgentId },
): Promise<{ window: string; pane: string }> {
  const win = await folderWindow(host, machine, action);
  if (machine.command) await host.exec.run(['send-keys', '-t', win.pane, projectCommand(machine.command, action.skipPermissions === true, action.agent), 'Enter']);
  return win;
}

/**
 * «Nueva carpeta» of «Nuevo espacio»: makes a folder inside `parent` and opens a space in it.
 * Inside a folder with subfolders it is one more of them (opened if it is there already);
 * anywhere else it has to be new, and goes into the host's folders, named like it. One
 * added with subfolders opens nothing: there is nothing inside to open yet.
 */
async function createFolder(
  host: HostMonitor,
  machine: MachineFolders,
  action: Extract<ActionOp, { op: 'createFolder' }>,
): Promise<{ session: string } | { window: string; pane: string } | { folder: string }> {
  const name = projectName(String(action.name).trim());
  const parent = String(action.parent).trimStart().replace(/(.)\/+$/, '$1');
  if (!folderPathOk(parent)) throw new Error('La ruta tiene que empezar por / o por ~');
  // Opened as a space of its own, or, from «Nueva ventana», in a new window of that space.
  const open = (m: MachineFolders, target: { folder: string; sub?: string; create?: boolean }) =>
    action.session === undefined
      ? openProject(host, m, { op: 'openProject', skipPermissions: action.skipPermissions, agent: action.agent, ...target })
      : openFolderWindow(host, m, { session: action.session, skipPermissions: action.skipPermissions, agent: action.agent, ...target });
  if (machine.folders.some((f) => sameFolder(f, parent, true))) return open(machine, { folder: parent, sub: name, create: true });

  const path = childPath(parent, name);
  if (machine.folders.some((f) => f.name === name)) throw new Error(`Ya hay una carpeta llamada «${name}» en ${host.name}`);
  if (machine.folders.length >= MAX_FOLDERS) throw new Error(`${host.name} ya tiene ${MAX_FOLDERS} carpetas`);
  const state = (await host.exec.shell(`if [ -e ${shPath(path)} ]; then echo there; elif [ -d ${shPath(parent)} ]; then echo ok; else echo gone; fi`)).trim();
  if (state === 'gone') throw new Error(`No existe la carpeta ${parent} en ${host.name}`);
  if (state === 'there') throw new Error(`Ya existe ${path} en ${host.name}`);
  await host.exec.shell(`mkdir ${shPath(path)}`);
  const subfolders = action.subfolders === true;
  const folders = [...machine.folders, subfolders ? { name, path, subfolders } : { name, path }];
  machine.save?.(folders);
  return subfolders ? { folder: path } : open({ ...machine, folders }, { folder: path });
}

/**
 * «Abrir esta» of «Otra carpeta»: a folder already on the disk becomes one of the host's
 * folders, named like it, and is answered as the panel opens it (see AddedFolderTarget).
 */
async function addFolder(host: HostMonitor, machine: MachineFolders, action: Extract<ActionOp, { op: 'addFolder' }>): Promise<AddedFolderTarget> {
  const path = String(action.path).trimStart().replace(/(.)\/+$/, '$1');
  if (!folderPathOk(path)) throw new Error('La ruta tiene que empezar por / o por ~');
  const subfolders = action.subfolders === true;
  if (!subfolders) {
    const loose = machine.folders.find((f) => sameFolder(f, path, false));
    if (loose) return { name: loose.name, folder: loose.path };
    const sub = baseName(path);
    const parent = path.slice(0, path.lastIndexOf('/'));
    // A group never offers its hidden folders: one of those goes in on its own, below.
    if (!sub.startsWith('.') && machine.folders.some((f) => sameFolder(f, parent, true))) return { name: sub, folder: parent, sub };
  }
  // A group (also its own folder without subfolders: it cannot open as a space) is shown, not opened.
  const group = machine.folders.find((f) => sameFolder(f, path, true));
  if (group) return { name: group.name, folder: group.path, group: true };

  // A name of the list cannot start with a dot: ~/.claude is «claude». The root has no name.
  const own = baseName(path);
  const bare = own.replace(/^\.+/, '');
  // The folder's own name is kept whole; one made up from it loses its stray spaces.
  const name = projectName(bare === own ? own : bare.trim());
  if (machine.folders.some((f) => f.name === name)) throw new Error(`Ya hay una carpeta llamada «${name}» en ${host.name}`);
  if (machine.folders.length >= MAX_FOLDERS) throw new Error(`${host.name} ya tiene ${MAX_FOLDERS} carpetas`);
  const there = (await host.exec.shell(`if [ -d ${shPath(path)} ]; then echo ok; fi`)).trim();
  if (there !== 'ok') throw new Error(`No existe la carpeta ${path} en ${host.name}`);
  machine.save?.([...machine.folders, subfolders ? { name, path, subfolders } : { name, path }]);
  return subfolders ? { name, folder: path, group: true } : { name, folder: path };
}

/**
 * «Carpeta temporal»: `openTempSpace` (a new folder, a space tmp-xxxx or, with `session`, a
 * window of that space, marked for TempFolders) and the host's command typed there.
 */
async function tempSpace(
  host: HostMonitor,
  machine: MachineFolders,
  action: Extract<ActionOp, { op: 'tempSpace' }>,
): Promise<{ session: string } | { window: string; pane: string }> {
  const session = action.session === undefined ? undefined : check(String(action.session), SESSION_ID, 'Espacio');
  const { dir, parent, pane, session: sid, window } = await openTempSpace(host, session);
  if (machine.command) {
    // Claude Code and Copilot CLI are trusted in a file of their own before they start, Antigravity on its launch line; a command that starts no agent is typed as it is.
    if (action.agent || machineAgent(machine.command)) await trustTempFolder(host, parent, launchAgent(machine.command, action.agent).provider.id);
    await host.exec.run(['send-keys', '-t', pane, projectCommand(machine.command, action.skipPermissions === true, action.agent, dir), 'Enter']);
  }
  return session ? { window, pane } : { session: sid };
}

/** Reboots the machine. The SSH connection may drop (or hang) before shutdown answers: that is a success. */
async function reboot(host: HostMonitor): Promise<void> {
  if (host.hostConfig.local) throw new Error('El servidor central no se reinicia desde el panel');
  try {
    await host.exec.shell('sudo -n shutdown -r now');
  } catch (err) {
    if (err instanceof TmuxError && (err.transport || err.code === 'timeout')) return;
    if (err instanceof TmuxError && /password|contraseña/i.test(err.stderr)) {
      throw new Error(`sudo pide contraseña en ${host.name}: permite «shutdown» sin contraseña en sudoers`);
    }
    throw err;
  }
}

/** Ids from a client, each checked with `re`; anything but an array of strings is refused. */
function checkIds(ids: unknown, re: RegExp, what: string, list: string): string[] {
  if (!Array.isArray(ids)) throw new Error(`Lista de ${list} inválida`);
  return ids.map((id) => check(String(id), re, what));
}

/** Whether `ids` holds exactly the ids of `current`, each once, in any order (as many, and every one there). */
function sameIds(ids: string[], current: string[]): boolean {
  return ids.length === current.length && current.every((id) => ids.includes(id));
}

/** The last reorder queued on each machine. */
const reorders = new WeakMap<HostMonitor, Promise<unknown>>();

/**
 * Runs a reorder of `host` once the ones before it have finished, failed or not: each reads
 * tmux and computes its change from what it read, so two at once (two «Subir» in a row)
 * would both start from the order before the first.
 */
function inTurn<T>(host: HostMonitor, run: () => Promise<T>): Promise<T> {
  const next = (reorders.get(host) ?? Promise.resolve()).catch(() => {}).then(run);
  reorders.set(host, next);
  return next;
}

/** One tmux call for several commands, separated by ';'. */
function chain(commands: string[][]): string[] {
  return commands.flatMap((c, i) => (i ? [';', ...c] : c));
}

/**
 * Numbers the machine's spaces 1…n in the order of `sessions`, which must be all of them
 * (the panel's own `_tw-` sessions aside), so a list made before one opened or closed
 * changes nothing. The kit's renumber keeps this order from then on.
 */
async function orderSpaces(host: HostMonitor, sessions: unknown): Promise<void> {
  const ids = checkIds(sessions, SESSION_ID, 'sesión', 'sesiones');
  // In the list's order; tmux lists them by name.
  const current = (await host.exec.runFormat(['list-sessions', '-F', '#{session_id}\t#{@space_num}\t#{session_name}']))
    .split('\n')
    .map((l) => l.split('\t'))
    .filter(([id, , name]) => id && !name?.startsWith(WEB_SESSION_PREFIX))
    .map(([id, num]) => ({ id, num: num ? Number(num) : undefined }))
    .sort(bySpaceOrder)
    .map((s) => s.id);
  if (!sameIds(ids, current)) throw new Error('La lista de espacios ha cambiado: vuelve a intentarlo');
  if (ids.every((id, i) => id === current[i])) return;
  await host.exec.run(chain(ids.map((id, i) => ['set-option', '-t', id, '@space_num', String(i + 1)])));
}

/**
 * The swaps (tmux's `swap-window`, which trades two windows' indices) that put the windows
 * of `current` in the order of `order`, on the indices the space has (`reindexed`). An id
 * not in `current` is skipped.
 */
export function windowSwaps(current: { id: string; index: number }[], order: string[]): [string, string][] {
  const at = new Map(current.map((w) => [w.index, w.id]));
  const where = new Map(current.map((w) => [w.id, w.index]));
  const swaps: [string, string][] = [];
  for (const { id, index } of reindexed(current, order)) {
    const here = at.get(index);
    const there = where.get(id);
    if (here === undefined || there === undefined || here === id) continue;
    swaps.push([id, here]);
    at.set(index, id);
    at.set(there, here);
    where.set(id, index);
    where.set(here, there);
  }
  return swaps;
}

/**
 * Puts the windows of a space in the order of `windows`, which must be all of them, by
 * swapping indices: ids do not change, so a window open in the panel stays open. Each swap
 * names the space (a bare window id resolves in whichever session holding it was used last,
 * so a window linked elsewhere would swap there). tmux keeps a session's current window by
 * index, so every session showing one of these windows (the space, its grouped `_tw-`
 * terminals) selects it again by id in the same call.
 */
async function orderWindows(host: HostMonitor, session: string, windows: unknown): Promise<void> {
  const target = check(session, SESSION_ID, 'sesión');
  const ids = checkIds(windows, WINDOW_ID, 'ventana', 'ventanas');
  const current = (await host.exec.runFormat(['list-windows', '-t', target, '-F', '#{window_id}\t#{window_index}']))
    .split('\n')
    .filter(Boolean)
    .map((l) => {
      const [id, index] = l.split('\t');
      return { id, index: Number(index) };
    });
  if (!sameIds(ids, current.map((w) => w.id))) throw new Error('La lista de ventanas ha cambiado: vuelve a intentarlo');
  const swaps = windowSwaps(current, ids);
  if (!swaps.length) return;
  const showing = (await host.exec.runFormat(['list-sessions', '-F', '#{session_id}\t#{window_id}']))
    .split('\n')
    .map((l) => l.split('\t'))
    .filter(([s, w]) => s && ids.includes(w));
  await host.exec.run(
    chain([
      ...swaps.map(([a, b]) => ['swap-window', '-d', '-s', `${target}:${a}`, '-t', `${target}:${b}`]),
      ...showing.map(([s, w]) => ['select-window', '-t', `${s}:${w}`]),
    ]),
  );
}

/** Actions that only read: the tree needs no refresh after them. */
export const READ_ONLY_OPS: ReadonlySet<ActionOp['op']> = new Set(['listProjects', 'listWorktrees', 'listBranches', 'browserExtension', 'windowWorktrees']);

/**
 * Runs one tree action on a host. Returns data for the client, if any. `latestRelease`
 * is the version updateKit moves the kit to (the hub's last check, never the client's);
 * `machine`, the host's folders for «Nuevo espacio».
 */
export async function runAction(
  host: HostMonitor,
  action: ActionOp,
  latestRelease: string | null = null,
  machine: MachineFolders = { folders: [], command: DEFAULT_COMMAND },
): Promise<unknown> {
  const run = (args: string[]) => host.exec.run(args);
  // An agent the hub does not know is refused before anything opens: launchAgent would fall back to the machine's.
  if ('agent' in action) {
    const problem = agentProblem(action.agent);
    if (problem) throw new Error(problem);
  }
  switch (action.op) {
    case 'newSession': {
      const name = action.name ? typedSpaceName(action.name) : '';
      // -E: do not copy the hub's SSH environment (no agent) into the new space.
      const out = await run(await withEnvironment(host, ['new-session', '-d', '-E', '-P', '-F', '#{session_id}', ...(name ? ['-s', tmuxArg(name)] : [])]));
      return { session: out.trim() };
    }
    case 'listProjects':
      return listProjects(host, machine.folders);
    case 'openProject':
      return openProject(host, machine, action);
    case 'createFolder':
      return createFolder(host, machine, action);
    case 'addFolder':
      return addFolder(host, machine, action);
    case 'listWorktrees':
      return listWorktrees(host, machine, action);
    case 'openWorktree':
      if (typeof action.path !== 'string') throw new Error('Falta el worktree');
      return openWorktree(host, machine, action);
    case 'renameSession':
      await run(['rename-session', '-t', check(action.session, SESSION_ID, 'sesión'), '--', tmuxArg(typedSpaceName(action.name))]);
      return;
    case 'killSession':
      await closeTarget(host, 'kill-session', check(action.session, SESSION_ID, 'sesión'));
      return;
    case 'orderSpaces':
      return inTurn(host, () => orderSpaces(host, action.sessions));
    case 'orderWindows':
      return inTurn(host, () => orderWindows(host, action.session, action.windows));
    case 'newWindow': {
      if (action.folder !== undefined) return openFolderWindow(host, machine, { ...action, folder: action.folder });
      const session = check(action.session, SESSION_ID, 'sesión');
      const name = action.name?.trim();
      const args = ['new-window', '-P', '-F', '#{window_id} #{pane_id}', '-t', `${session}:`, '-c', '#{pane_current_path}'];
      if (name) args.push('-n', tmuxArg(name));
      const [window, pane] = (await run(args)).trim().split(' ');
      if (name) await run(['set-option', '-w', '-t', window, '@name_pinned', '1']);
      return { window, pane };
    }
    case 'tempSpace':
      return tempSpace(host, machine, action);
    case 'renameWindow': {
      const win = check(action.window, WINDOW_ID, 'ventana');
      const name = action.name.trim();
      // A name set or cleared by hand is no longer a title the kit asked Claude for (@name_auto).
      const manual = [';', 'set-option', '-w', '-t', win, '-u', '@name_auto'];
      if (name) {
        await run(['rename-window', '-t', win, '--', tmuxArg(name), ';', 'set-option', '-w', '-t', win, '@name_pinned', '1', ...manual]);
      } else {
        await run(['set-option', '-w', '-t', win, '-u', '@name_pinned', ';', 'set-window-option', '-t', win, 'automatic-rename', 'on', ...manual]);
      }
      await runTitleScript(host, 'refresh', win).catch(() => {});
      return;
    }
    case 'windowWorktrees':
      return windowWorktrees(host, check(action.window, WINDOW_ID, 'ventana'));
    case 'killWindow':
      await closeTarget(host, 'kill-window', check(action.window, WINDOW_ID, 'ventana'));
      return;
    case 'splitPane': {
      const out = await run(['split-window', action.direction === 'h' ? '-h' : '-v', '-P', '-F', '#{pane_id}', '-t', check(action.pane, PANE_ID, 'panel'), '-c', '#{pane_current_path}']);
      return { pane: out.trim() };
    }
    case 'killPane':
      await closeTarget(host, 'kill-pane', check(action.pane, PANE_ID, 'panel'));
      return;
    case 'selectPane':
      await run(['select-pane', '-t', check(action.pane, PANE_ID, 'panel')]);
      return;
    case 'reloadWindow': {
      const win = check(action.window, WINDOW_ID, 'ventana');
      const panes = (await run(['list-panes', '-t', win, '-F', '#{pane_id}'])).split('\n').filter((id) => PANE_ID.test(id));
      for (const pane of panes) {
        // Asked by the pane's id and never listed: a folder's name may hold new lines and TABs.
        const path = folderLine(await host.exec.runFormat(['display-message', '-p', '-t', pane, '#{pane_current_path}']));
        // With host-kit, the script also resumes Claude (a kit older than 1.8 ignores the
        // permission mode); without it, a fresh shell is all we can do.
        const mode = action.skipPermissions ? 'skip' : 'auto';
        // Quoted for tmux's parser, which reads the command; respawn-pane then expands -c. A new line
        // goes as `\n`: after a real one the parser skips blanks and takes a '#' for a comment, quoted too.
        const quoted = `"${tmuxLiteral(path || '~').replace(/["\\$]/g, '\\$&').replace(/\n/g, '\\n')}"`;
        await run([
          'if-shell',
          TITLE_SCRIPT.has,
          `run-shell -b '${TITLE_SCRIPT.run(`reload ${pane} ${mode}`)}'`,
          `respawn-pane -k -t ${pane} -c ${quoted}`,
        ]);
      }
      // Give the new shells a moment before the tree is refreshed.
      await new Promise((r) => setTimeout(r, 800));
      return;
    }
    case 'zoomPane':
      await run(['resize-pane', '-Z', '-t', check(action.pane, PANE_ID, 'panel')]);
      return;
    case 'scrollToEnd': {
      // The wheel put tmux in copy mode, or went to a full-screen program that reads the
      // mouse (tmux's WheelUpPane): undo whichever it was.
      const pane = check(action.pane, PANE_ID, 'panel');
      const [inMode, alt] = (await run(['display-message', '-p', '-t', pane, '#{pane_in_mode} #{alternate_on}'])).trim().split(' ');
      if (inMode === '1') await run(['send-keys', '-X', '-t', pane, 'cancel']);
      else if (alt === '1') await run(['send-keys', '-t', pane, 'C-End']);
      return;
    }
    case 'page': {
      // In copy mode, a page there (down to the end leaves it). A full-screen program
      // scrolls itself (Page Up/Down). A plain shell goes into copy mode a page up
      // (copy-mode -u); a page down from its live end goes nowhere.
      const pane = check(action.pane, PANE_ID, 'panel');
      const up = action.dir === 'up';
      const [inMode, alt] = (await run(['display-message', '-p', '-t', pane, '#{pane_in_mode} #{alternate_on}'])).trim().split(' ');
      if (inMode === '1') await run(['send-keys', '-X', '-t', pane, up ? 'page-up' : 'page-down-and-cancel']);
      else if (alt === '1') await run(['send-keys', '-t', pane, up ? 'PPage' : 'NPage']);
      else if (up) await run(['copy-mode', '-u', '-t', pane]);
      return;
    }
    case 'reboot':
      await reboot(host);
      return;
    case 'updateKit': {
      // The kit says where the extension is: a new folder after the Trello extension was renamed.
      const { extensionDir, ...res } = await updateKit(host, latestRelease, !!machine.browserExtension);
      if (extensionDir && extensionDir !== machine.browserExtension) machine.saveBrowserExtension?.(extensionDir);
      await machine.issueAgentToken?.();
      return res;
    }
    case 'browserExtension': {
      const res = await setBrowserExtension(host, action.on === true);
      machine.saveBrowserExtension?.(res.dir);
      return res;
    }
    default:
      throw new Error(`Operación desconocida: ${(action as { op: string }).op}`);
  }
}
