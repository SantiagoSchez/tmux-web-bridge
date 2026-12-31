// The launches: an agent asks twb to open another one with a task of its own (`twb-agent.sh
// launch`). The hub checks what it asks for before anything waits, and keeps it until the owner or
// the orchestrator's team permission decides. An accepted launch becomes a task of the Inbox, which
// the queue launches as any other: this follows that task, tells the launching agent how a launch
// that opens nothing ended, and records in «Actividad» how each one ended. The board knows nothing
// of approvals.

import { AGENT_WAIT_MS, agentAddress, agentEnd, checkAgentText, launchedPrompt, launchStateText } from '../../shared/agent-messages.js';
import { AGENTS, agentById, agentProblem, type AgentId } from '../../shared/agents.js';
import { machineLoad, rankMachines, repoKey, roomOn, type MachineRank, type QueueMachine, type RankCandidate } from '../../shared/board.js';
import { childPath } from '../../shared/folders.js';
import { atNumber, parseSpaceNumber, spaceOfAgent, type ListedSpace, type SpaceRef } from '../../shared/space-order.js';
import type {
  ActivityAgentLaunch,
  ActivityEvent,
  AgentDecision,
  AgentLaunch,
  AgentLaunchResult,
  AgentLaunchStatus,
  AgentMachine,
  AgentMachines,
  AgentRef,
  BoardTask,
  ExtLaunchResult,
  MachineStats,
  ProjectList,
  PushPayload,
  TaskSettings,
  TaskTarget,
} from '../../shared/types.js';
import { branchNameProblem, worktreeNameProblem } from '../../shared/worktree.js';
import type { MachineFolders } from './actions.js';
import { AgentError, kitCommand } from './agent-messenger.js';
import type { AgentLaunchStore } from './agent-store.js';
import type { AgentTeams } from './agent-teams.js';
import { foldersNamed, type SessionFolder } from './agent-window.js';
import { BoardError, type TaskBoard } from './board.js';
import { EXTRA_PATH, shPath } from './exec.js';
import { originCommand, repositories } from './git.js';
import type { HostMonitor } from './host.js';
import { fittedPush, type PushService } from './push.js';
import { hostTargets, machineAgentId } from './tasks.js';

/** How many launches of one agent may wait for the owner or in the queue. */
const LAUNCH_WAITING_MAX = 20;
/** The longest title of a task, as one written by hand. */
const TITLE_MAX = 500;
/** How long a machine has to say what it has: `twb-agent.sh` waits 30 s for the whole answer, which may read them twice and then waits START_WAIT_MS. */
const PROBE_MS = 6000;
/** How long an accepted launch is waited for, to start or to fail, before its state is answered. */
const START_WAIT_MS = 10_000;
/** How often the pending launches are looked at for their expiry. */
const CHECK_MS = 60_000;
/** How much of a launch's prompt a push shows. */
const PUSH_PROMPT_MAX = 600;

const CONTROL = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/;

/** Where the CLI of each agent keeps its settings, under HOME: with it, the machine has that agent. */
const AGENT_DIRS: Record<AgentId, string> = { claude: '.claude', agy: '.gemini/antigravity-cli', copilot: '.copilot' };

export interface LauncherDeps {
  hosts: Map<string, HostMonitor>;
  launches: AgentLaunchStore;
  board: Pick<TaskBoard, 'list' | 'addFromAgent' | 'check' | 'tie' | 'on'>;
  teams: Pick<AgentTeams, 'covers' | 'grant' | 'onGrant'>;
  settings(): TaskSettings;
  /** The machines in the panel's order, as the queue sees them. */
  machines(): QueueMachine[];
  stats(host: string): MachineStats | undefined;
  machineFolders(host: HostMonitor): MachineFolders;
  /** Every machine's spaces as the panel lists and numbers them now (listSpaces). */
  listed: () => ListedSpace[];
  /** The agent in a pane of a machine, as the messenger reads it; throws why there is none. */
  sender(host: string, from: unknown): AgentRef;
  /** Which machines hold an agent token, so their agents can reply. */
  tokens: { has(host: string): boolean };
  push: Pick<PushService, 'send'>;
  activity: { add(e: Omit<ActivityEvent, 'id' | 'at'>): ActivityEvent };
  /** A launch has a notice to type into its agent's pane: the messenger types it. */
  wake?: () => void;
  /** twb opened a space for a launched agent: it goes next to the orchestrator's (SpaceOrder.placeAfter). */
  placeSpace?: (space: SpaceRef, parent: SpaceRef) => void;
  now?: () => number;
}

/** A folder an agent may name, and what a task in it takes. */
interface NamedFolder {
  name: string;
  target: TaskTarget;
  path: string;
}

/** What a connected machine says it has. */
interface Probe {
  folders: NamedFolder[];
  /** The added folders as the machine reads them, and its HOME. */
  list: ProjectList;
  agents: AgentId[];
}

interface Place {
  host: HostMonitor;
  folder: NamedFolder;
  agent: AgentId;
  /** The session the launch's window opens in, for a launch in a space by its number. */
  space?: string;
  chosen?: AgentLaunch['chosen'];
}

const bad = (message: string) => new AgentError(message, 400);
const agentName = (id: AgentId) => agentById(id)?.name ?? id;
const names = (r: AgentRef) => ({ hostName: r.hostName, space: r.space, windowName: r.windowName });
const windowOf = (r: { host: string; serverPid: number | null; window: string | null }) =>
  r.serverPid !== null && r.window !== null ? { host: r.host, serverPid: r.serverPid, window: r.window } : null;

/** A text the agent may give as one line: a title or a name. */
function line(value: unknown, missing: string): string {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text || CONTROL.test(text)) throw bad(missing);
  return text;
}

/** An optional field checked as the board checks it in a task written by hand. */
function optional(value: unknown, problem: (v: string) => string | null): string | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value !== 'string') throw bad('Datos del lanzamiento no válidos');
  const wrong = problem(value);
  if (wrong) throw bad(wrong);
  return value;
}

/** A path of a machine as it is compared: its HOME written out, and no slash at its end. */
const normalPath = (home: string, path: string) => path.replace(/^~(?=\/|$)/, home).replace(/(?<=.)\/+$/, '');
const inside = (path: string, dir: string) => path === dir || path.startsWith(`${dir.replace(/\/$/, '')}/`);
const quoted = (folders: readonly NamedFolder[]) => folders.map((f) => `«${f.name}»`).join(', ');

/** Events of the launches themselves are the store's 'change'. */
export class AgentLauncher {
  private timer: NodeJS.Timeout | null = null;
  private busy = new Set<Promise<void>>();
  /** What waits for a task to leave launching, told of every change of the board. */
  private waiting = new Set<() => void>();

  constructor(private readonly deps: LauncherDeps) {
    deps.teams.onGrant(() => this.acceptCovered());
    deps.board.on('change', () => {
      this.sync();
      for (const settle of this.waiting) settle();
    });
    deps.board.on('launch', (task: BoardTask, r: ExtLaunchResult) => this.launched(task, r));
  }

  private get now(): number {
    return (this.deps.now ?? Date.now)();
  }

  /** The launches the owner has yet to decide on. */
  get pending(): AgentLaunch[] {
    return this.deps.launches.list.filter((l) => l.status === 'pending');
  }

  has(id: number): boolean {
    return this.deps.launches.get(id) !== undefined;
  }

  start(): void {
    this.sync();
    this.timer ??= setInterval(() => this.sync(), CHECK_MS);
    this.timer.unref?.();
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  /** Resolves once nothing accepted is being started. */
  async idle(): Promise<void> {
    while (this.busy.size) await Promise.all(this.busy);
  }

  // ------------------------------------------------------------ asking

  /** Takes the launch an agent of `host` asks for; refuses it, keeping nothing, when it would not do. */
  async launch(host: string, body: unknown): Promise<AgentLaunchResult> {
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw bad('Datos del lanzamiento no válidos');
    const b = body as Record<string, unknown>;
    // Refused and not ignored: an agent that asks for it must learn that it cannot.
    if ('skipPermissions' in b) throw bad('Un lanzamiento no puede saltarse los permisos');
    const from = this.deps.sender(host, b.from);
    const title = line(b.title, 'Falta el título, en una sola línea');
    if (title.length > TITLE_MAX) throw bad(`El título pasa de ${TITLE_MAX} caracteres`);
    const text = typeof b.prompt === 'string' ? b.prompt : '';
    const wrong = checkAgentText(text);
    if (wrong) throw bad(wrong.replace('El mensaje', 'El encargo').replace('del mensaje', 'del encargo'));
    const worktree = optional(b.worktree, worktreeNameProblem);
    const base = worktree === undefined ? undefined : optional(b.base, branchNameProblem);
    const problem = agentProblem(b.agent);
    if (problem) throw bad(problem);
    const asked = b.agent as AgentId | undefined;
    const place = await this.place(b, asked);

    // Checked right before it is kept, with nothing to wait for in between.
    if (this.waitingOf(from) >= LAUNCH_WAITING_MAX) throw new AgentError(`Ya tienes ${LAUNCH_WAITING_MAX} lanzamientos esperando al dueño o en la cola`, 409);
    const covered = this.deps.teams.covers({ kind: 'launch', from });
    const launch = this.deps.launches.add({
      at: this.now,
      from,
      host: place.host.id,
      hostName: place.host.name,
      folder: place.folder.name,
      target: place.folder.target,
      title,
      prompt: text.trim(),
      ...(worktree !== undefined && { worktree }),
      ...(base !== undefined && { base }),
      agent: place.agent,
      ...(place.space !== undefined && { space: place.space }),
      status: 'pending',
      ...(place.chosen && { chosen: place.chosen }),
    });
    console.log(`[agentes] lanzamiento ${launch.id} de ${agentAddress(from.host, from.pane!)} en ${launch.host}: ${covered ? 'permitido por el permiso de equipo' : 'espera tu decisión'}`);
    if (covered) await this.accept(launch, 'team');
    else void this.deps.push.send(this.pushOf(launch), undefined, { about: { kind: 'launch', id: launch.id } }).catch((err: Error) => console.warn(`[agentes] push del lanzamiento ${launch.id}: ${err.message}`));
    return this.result(this.deps.launches.get(launch.id)!);
  }

  private waitingOf(from: AgentRef): number {
    const tasks = this.deps.board.list;
    return this.deps.launches.list.filter(
      (l) =>
        l.from.host === from.host &&
        l.from.serverPid === from.serverPid &&
        l.from.pane === from.pane &&
        (l.status === 'pending' || (l.status === 'accepted' && tasks.some((t) => t.id === l.task && t.column === 'inbox'))),
    ).length;
  }

  // ------------------------------------------------------------ what each machine has

  /** Where a launch goes: the space of a number, or a machine (or «auto») and a folder. */
  private place(b: Record<string, unknown>, asked: AgentId | undefined): Promise<Place> {
    if (b.space !== undefined) {
      if (b.machine !== undefined || b.folder !== undefined) throw bad('Un lanzamiento va a un espacio o a una máquina y una carpeta, no a las dos cosas');
      return this.placeInSpace(b.space, asked);
    }
    const folder = line(b.folder, 'Falta la carpeta, con el nombre que da «twb-agent.sh machines»');
    const machine = line(b.machine, 'Falta la máquina, o «auto»');
    return machine === 'auto' ? this.placeAuto(folder, asked) : this.placeOn(machine, folder, asked);
  }

  /** The added folders of a machine, by the names an agent gives them, and the agents it has. */
  private async probe(host: HostMonitor): Promise<Probe> {
    const machine = this.deps.machineFolders(host);
    const [targets, agents] = await Promise.all([hostTargets(host, machine, PROBE_MS), this.agentsOf(host, machine)]);
    if (!targets.folders) throw new Error(targets.foldersError ?? 'La máquina no está conectada');
    const home = targets.home ?? '';
    const found = new Map<string, NamedFolder>();
    const add = (name: string, path: string, target: TaskTarget) => {
      // A name that could not be printed as one line is not offered.
      if (CONTROL.test(name)) return;
      // One folder added twice counts once.
      const key = `${name}\0${normalPath(home, path)}`;
      if (!found.has(key)) found.set(key, { name, path, target });
    };
    for (const f of targets.folders) {
      if (f.missing) continue;
      if (!f.subfolders) add(f.name, f.path, { folder: f.path });
      else for (const sub of f.children) add(`${f.name}/${sub}`, childPath(f.path, sub), { folder: f.path, sub });
    }
    return { folders: [...found.values()], list: { home, folders: targets.folders }, agents };
  }

  private probeOn(host: HostMonitor): Promise<Probe> {
    return this.probe(host).catch((err: Error) => {
      throw new AgentError(`No se han podido leer las carpetas de ${host.name}: ${err.message}`, 409);
    });
  }

  /**
   * The agents a machine has: the one it launches by default, those running in its panes, and those
   * whose command is on its PATH or that keep their settings there, as install.sh tells them.
   */
  private async agentsOf(host: HostMonitor, machine: MachineFolders): Promise<AgentId[]> {
    const script = [`PATH="$PATH:$HOME/.local/bin:${EXTRA_PATH}"`, ...AGENTS.map((a) => `if command -v ${a.defaultCommand} >/dev/null 2>&1 || [ -d "$HOME/${AGENT_DIRS[a.id]}" ]; then echo ${a.id}; fi`)].join('\n');
    const out = await host.exec.shell(script, PROBE_MS).catch(() => '');
    const found = new Set<string>(out.split('\n'));
    found.add(machineAgentId(machine.command));
    for (const s of host.snapshot.sessions) for (const w of s.windows) for (const p of w.panes) if (p.agent) found.add(p.agent);
    return AGENTS.map((a) => a.id).filter((id) => found.has(id));
  }

  /** The repository of each of those folders, from its remote `origin`; none for one that has none. */
  private async reposOf(host: HostMonitor, folders: readonly NamedFolder[]): Promise<Map<NamedFolder, string>> {
    if (!folders.length) return new Map();
    const script = folders.map((f, i) => `printf '%s\\t%s\\n' ${i} "$(${originCommand(shPath(f.path))})"`).join('\n');
    const out = await host.exec.shell(script, PROBE_MS).catch(() => '');
    const urls = new Map<NamedFolder, string>();
    for (const row of out.split('\n')) {
      const [i, url] = row.split('\t');
      const folder = i ? folders[Number(i)] : undefined;
      if (folder && url) urls.set(folder, url);
    }
    return repositories(host.exec, urls);
  }

  /** The folder of that name among a machine's, or why there is not exactly one. */
  private folderIn(probe: Probe, name: string, hostName: string): NamedFolder {
    const [folder, another] = probe.folders.filter((f) => f.name === name);
    if (!folder) throw new AgentError(`No hay una carpeta «${name}» añadida en ${hostName}: mira «twb-agent.sh machines»`, 404);
    if (another) throw new AgentError(`En ${hostName} hay dos carpetas «${name}»: cambia el nombre de una en «Nuevo espacio»`, 409);
    return folder;
  }

  private lacks(hostName: string, agent: AgentId, has: readonly AgentId[]): AgentError {
    return new AgentError(`${hostName} no tiene ${agentName(agent)}: tiene ${has.map(agentName).join(', ')}`, 409);
  }

  private async placeOn(id: string, name: string, asked: AgentId | undefined): Promise<Place> {
    const host = this.deps.hosts.get(id);
    if (!host) throw new AgentError(`No existe la máquina «${id}»`, 404);
    if (host.snapshot.status !== 'ok') throw new AgentError(`La máquina ${host.name} no está conectada`, 409);
    const probe = await this.probeOn(host);
    const folder = this.folderIn(probe, name, host.name);
    return { host, folder, agent: this.agentOn(host, probe, asked) };
  }

  /** The agent a launch runs on a machine: the one asked for, else the machine's, when it has it. */
  private agentOn(host: HostMonitor, probe: Probe, asked: AgentId | undefined): AgentId {
    const agent = asked ?? machineAgentId(this.deps.machineFolders(host).command);
    if (!probe.agents.includes(agent)) throw this.lacks(host.name, agent, probe.agents);
    return agent;
  }

  /**
   * The space of the side list a number names, as it is numbered now: its machine, its session and
   * the added folder the launch works in (design D22). That folder is the one that opens a session
   * of its name; with none of that name, the one its panes work in, when they agree on one.
   */
  private async placeInSpace(number: unknown, asked: AgentId | undefined): Promise<Place> {
    const n = typeof number === 'string' ? parseSpaceNumber(number) : null;
    if (!n || n.window !== undefined) throw bad('El número del espacio no es válido: es el que da «twb-agent.sh list», sin el del agente o terminal');
    const at = atNumber(this.deps.listed(), n);
    const host = at.kind === 'no-space' ? undefined : this.deps.hosts.get(at.host.id);
    if (at.kind === 'no-space' || !host) throw new AgentError(`No hay ningún espacio abierto con el número ${n.space}`, 404);
    const probe = await this.probeOn(host);
    const folder = this.folderNamed(probe, at.session.name, host.name) ?? (await this.folderOfPanes(host, probe, at));
    return { host, folder, agent: this.agentOn(host, probe, asked), space: at.session.name };
  }

  /** The folder that opens a session of that name; null when no added folder has it. */
  private folderNamed(probe: Probe, space: string, hostName: string): NamedFolder | null {
    const named = foldersNamed(probe.list, space);
    if (!named.length) return null;
    const pathOf = (f: SessionFolder) => normalPath(probe.list.home, f.sub === undefined ? f.folder : childPath(f.folder, f.sub));
    const there = new Set(named.filter((f) => !f.missing).map(pathOf));
    const [folder, ...others] = probe.folders.filter((f) => there.has(normalPath(probe.list.home, f.path)));
    if (!folder) throw new AgentError(`La carpeta ${named[0]!.folder} no está en ${hostName}`, 409);
    if (there.size > 1) throw new AgentError(`En ${hostName} hay varias carpetas «${folder.name}» (${[folder, ...others].map((f) => f.name).join(', ')}): lanza con la máquina y el nombre de una de ellas`, 409);
    return folder;
  }

  /** The one added folder the panes of a space work in; those that work outside every one say nothing. */
  private async folderOfPanes(host: HostMonitor, probe: Probe, { session, num }: ListedSpace): Promise<NamedFolder> {
    const panes = session.windows.flatMap((w) => w.panes).flatMap((p) => p.path ?? []);
    const real = await this.realPaths(host, probe.list.home, [...probe.folders.map((f) => f.path), ...panes]);
    const holding = new Map<string, NamedFolder>();
    for (const path of panes.map(real)) {
      // The deepest of those that hold it.
      let best: { dir: string; folder: NamedFolder } | undefined;
      for (const folder of probe.folders) {
        const dir = real(folder.path);
        if (inside(path, dir) && (!best || dir.length > best.dir.length)) best = { dir, folder };
      }
      if (best && !holding.has(best.dir)) holding.set(best.dir, best.folder);
    }
    const [folder, another] = holding.values();
    const space = `del espacio ${num} («${session.name.replace(new RegExp(CONTROL, 'g'), ' ')}», en ${host.name})`;
    if (!folder) throw new AgentError(`Ningún agente o terminal ${space} trabaja en una carpeta añadida: lanza con la máquina y una carpeta de «twb-agent.sh machines»`, 409);
    if (another) throw new AgentError(`Los agentes y terminales ${space} trabajan en varias carpetas añadidas (${quoted([...holding.values()])}): lanza con la máquina y una de ellas`, 409);
    return folder;
  }

  /** Each of those paths of a machine with its links followed; one that cannot be followed stays as written. */
  private async realPaths(host: HostMonitor, home: string, paths: readonly string[]): Promise<(path: string) => string> {
    const asked = [...new Set(paths)];
    const script = asked.map((path, i) => `printf '%s\\t%s\\n' ${i} "$(cd -P -- ${shPath(path)} 2>/dev/null && pwd -P)"`).join('\n');
    const out = asked.length ? await host.exec.shell(script, PROBE_MS).catch(() => '') : '';
    const found = new Map<string, string>();
    for (const row of out.split('\n')) {
      const tab = row.indexOf('\t');
      const real = row.slice(tab + 1);
      if (tab > 0 && real) found.set(asked[Number(row.slice(0, tab))]!, real);
    }
    return (path) => found.get(path) ?? normalPath(home, path);
  }

  /** The best machine that has the folder and the agent, counting what already waits on each. */
  private async placeAuto(name: string, asked: AgentId | undefined): Promise<Place> {
    const probed = await this.probeAll();
    const having = probed.flatMap(({ host, probe }) => {
      const folders = probe?.folders.filter((f) => f.name === name) ?? [];
      return folders.length ? [{ host, probe: probe!, folders }] : [];
    });
    if (!having.length) throw new AgentError(`Ninguna máquina conectada tiene una carpeta «${name}»: mira «twb-agent.sh machines»`, 404);
    // Every folder of that name, also the two of a machine that is not chosen: they say what the name stands for.
    const found = await Promise.all(
      having.map(async (h) => {
        const repos = await this.reposOf(h.host, h.folders);
        return h.folders.flatMap((f) => (repos.has(f) ? [{ host: h.host.name, repo: repos.get(f)! }] : []));
      }),
    );
    const known = found.flat();
    if (new Set(known.map((r) => repoKey(r.repo))).size > 1) {
      const where = [...new Set(known.map((r) => `${r.host}: ${r.repo}`))];
      throw new AgentError(`«${name}» no es el mismo repositorio en todas las máquinas (${where.join(', ')}): di en cuál`, 409);
    }
    const single = having.filter((h) => h.folders.length === 1);
    if (!single.length) this.folderIn(having[0]!.probe, name, having[0]!.host.name);
    const able = single.flatMap((h) => {
      const agent = asked ?? machineAgentId(this.deps.machineFolders(h.host).command);
      return h.probe.agents.includes(agent) ? [{ host: h.host, folder: h.folders[0]!, agent }] : [];
    });
    if (!able.length) {
      const agent = asked ?? machineAgentId(this.deps.machineFolders(single[0]!.host).command);
      throw new AgentError(`Ninguna máquina con la carpeta «${name}» tiene ${agentName(agent)}`, 409);
    }
    const [best] = this.rank(able.map((a) => a.host.id));
    const place = able.find((a) => a.host.id === best!.machine.id)!;
    const { running, waiting, limit, cpu, mem } = best!;
    return { ...place, chosen: { running, waiting, limit, ...(cpu !== undefined && { cpu }), ...(mem !== undefined && { mem }) } };
  }

  private async probeAll(): Promise<{ host: HostMonitor; probe: Probe | null }[]> {
    const hosts = this.deps.machines().flatMap((m) => this.deps.hosts.get(m.id) ?? []);
    return Promise.all(hosts.map(async (host) => ({ host, probe: host.snapshot.status === 'ok' ? await this.probe(host).catch(() => null) : null })));
  }

  /** Those machines in the order a launch prefers them. */
  private rank(ids: readonly string[]): MachineRank<RankCandidate>[] {
    const machines = this.deps
      .machines()
      .filter((m) => ids.includes(m.id))
      .map((m) => ({ ...m, stats: this.deps.stats(m.id) }));
    return rankMachines<RankCandidate>(this.deps.board.list, this.deps.settings(), this.deps.launches.list, machines);
  }

  /** The machines an agent can launch on, best first: all of them, or those that have `folder`. */
  async machines(folder?: string): Promise<AgentMachines> {
    const probed = new Map((await this.probeAll()).map((p) => [p.host.id, p]));
    const unread = (r: MachineRank<RankCandidate>) => r.machine.connected && !probed.get(r.machine.id)!.probe;
    // One connected whose folders could not be read takes nothing: it goes last, whatever its load.
    const ranked = this.rank([...probed.keys()]).sort((a, b) => Number(unread(a)) - Number(unread(b)));
    const listed = await Promise.all(
      ranked.map(async (r): Promise<AgentMachine | null> => {
        const { host, probe } = probed.get(r.machine.id)!;
        if (folder !== undefined && !probe?.folders.some((f) => f.name === folder)) return null;
        const repos = probe ? await this.reposOf(host, probe.folders) : new Map<NamedFolder, string>();
        const why = unread(r) ? 'twb could not read its folders' : r.noRoom?.en;
        return {
          host: host.id,
          hostName: host.name,
          folders: (probe?.folders ?? []).map((f) => ({ name: f.name, ...(repos.has(f) && { repo: repos.get(f)! }) })),
          agents: probe?.agents ?? [],
          running: r.running,
          waiting: r.waiting,
          limit: r.limit,
          ...(r.cpu !== undefined && { cpu: r.cpu }),
          ...(r.mem !== undefined && { mem: r.mem }),
          ...(why !== undefined && { why }),
        };
      }),
    );
    return { machines: listed.filter((m) => m !== null) };
  }

  // ------------------------------------------------------------ deciding

  /** The owner's decision; false when the launch no longer waits for it. */
  decide(id: number, decision: AgentDecision): boolean {
    const launch = this.deps.launches.get(id);
    // A rule accepts the messages between two spaces, never a launch.
    if (launch?.status !== 'pending' || decision === 'always') return false;
    if (decision === 'reject') this.end(launch, 'rejected', { by: 'owner', decidedAt: this.now });
    else {
      this.follow(this.accept(launch, 'owner'));
      // With it accepted already: granting accepts the others of this orchestrator.
      if (decision === 'team') this.deps.teams.grant(launch.from);
    }
    return true;
  }

  private follow(work: Promise<void>): void {
    const done: Promise<void> = work.catch((err: Error) => console.warn(`[agentes] lanzamiento: ${err.message}`)).finally(() => this.busy.delete(done));
    this.busy.add(done);
  }

  private acceptCovered(): void {
    for (const l of this.pending) {
      if (this.deps.teams.covers({ kind: 'launch', from: l.from })) this.follow(this.accept(l, 'team'));
    }
  }

  /** Makes the accepted launch a task of the queue, and waits a while for the queue to start it. */
  private async accept(launch: AgentLaunch, by: 'owner' | 'team'): Promise<void> {
    const { host, target, title, prompt, worktree, base, agent, space, from } = launch;
    const decided = { by, decidedAt: this.now };
    let task: BoardTask;
    try {
      task = this.deps.board.addFromAgent({ host, target, title, prompt, agent, ...(worktree !== undefined && { worktree }), ...(base !== undefined && { base }), ...(space !== undefined && { space }) }, windowOf(from));
    } catch (err) {
      if (!(err instanceof BoardError)) throw err;
      return this.end(launch, 'failed', { ...decided, reason: err.message });
    }
    this.deps.launches.update({ ...launch, ...decided, status: 'accepted', task: task.id });
    await this.started(task.id);
    this.sync();
  }

  /**
   * Resolves once the queue has checked and the task is no longer being launched (its agent runs,
   * it failed, or it waits), or after START_WAIT_MS.
   */
  private async started(task: string): Promise<void> {
    let checked = false;
    let settle!: () => void;
    let timer: NodeJS.Timeout | undefined;
    const done = new Promise<void>((resolve, reject) => {
      settle = () => {
        if (checked && !this.deps.board.list.some((t) => t.id === task && t.launching)) resolve();
      };
      timer = setTimeout(resolve, START_WAIT_MS);
      this.waiting.add(settle);
      // The check answers once the line is typed; the board's changes say the rest.
      this.deps.board.check().then(() => {
        checked = true;
        settle();
      }, reject);
    });
    try {
      await done;
    } finally {
      clearTimeout(timer);
      this.waiting.delete(settle);
    }
  }

  // ------------------------------------------------------------ following

  /** Brings each launch up to where its task stands, and expires those not decided in time. */
  sync(): void {
    const tasks = this.deps.board.list;
    for (const l of this.deps.launches.list) {
      if (l.status === 'pending') {
        if (this.now - l.at >= AGENT_WAIT_MS) this.end(l, 'expired');
        continue;
      }
      if ((l.status !== 'accepted' && l.status !== 'failed') || l.task === undefined) continue;
      const task = tasks.find((t) => t.id === l.task);
      if (!task || (task.column !== 'inbox' && !task.window)) {
        if (l.status === 'accepted') this.end(l, 'removed');
      } else if (task.column !== 'inbox') this.opened(l, task);
      else if (task.error !== undefined) {
        if (l.status === 'accepted') this.end(l, 'failed', { reason: task.error });
      } else if (l.status === 'failed') {
        // Retried by the owner: it waits in the queue again.
        const { reason: _reason, endedAt: _endedAt, notice: _notice, ...rest } = l;
        this.deps.launches.update({ ...rest, status: 'accepted', failedBefore: true });
      }
    }
  }

  private opened(launch: AgentLaunch, task: BoardTask): void {
    const { reason: _reason, notice: _notice, failedBefore, space: _space, ...rest } = launch;
    // Its agent was told that nothing was opened, or was about to be: it is told where this one is.
    const told = launch.status === 'failed' || failedBefore === true;
    // The owner may have moved the task to another machine while it waited.
    // A launch in a space reads where its window opened: the folder's own once that space has closed.
    const next: AgentLaunch = { ...rest, host: task.host, hostName: this.deps.hosts.get(task.host)?.name ?? task.host, ...(task.space !== undefined && { space: task.window!.space }), status: 'launched', window: task.window!, endedAt: this.now, ...(told && { notice: 'pending' as const }) };
    this.deps.launches.update(next);
    this.record(next, 'launched', task);
    if (told) this.deps.wake?.();
  }

  /** A launch that ended with nothing opened: its agent is told. */
  private end(launch: AgentLaunch, status: Exclude<AgentLaunchStatus, 'pending' | 'accepted' | 'launched'>, over: Partial<AgentLaunch> = {}): void {
    const next: AgentLaunch = { ...launch, ...over, status, endedAt: this.now, notice: 'pending' };
    this.deps.launches.update(next);
    console.log(`[agentes] lanzamiento ${next.id}: ${launchStateText({ status, reason: next.reason })}`);
    // The owner removed it themself: nothing to record.
    if (status !== 'removed') this.record(next, status);
    this.deps.wake?.();
  }

  private record(l: AgentLaunch, outcome: ActivityAgentLaunch['outcome'], task?: BoardTask): void {
    const w = task?.window;
    this.deps.activity.add({
      kind: 'agentLaunch',
      host: l.host,
      hostName: l.hostName,
      ...(w && { space: w.space, window: w.window, windowName: w.windowName, pane: w.pane }),
      agentLaunch: { id: l.id, title: l.title, folder: l.folder, from: names(l.from), outcome, ...(l.by && { by: l.by }), ...(l.reason !== undefined && { reason: l.reason }) },
    });
  }

  /** The queue has just opened a window: a launched agent's is tied to its orchestrator's. */
  private launched(task: BoardTask, r: ExtLaunchResult): void {
    if (task.origin.kind !== 'agent') return;
    const launch = this.deps.launches.list.find((l) => l.task === task.id);
    if (!launch) return;
    const child = task.window && windowOf({ host: task.host, ...task.window });
    const parent = windowOf(launch.from);
    if (child && parent) this.deps.board.tie(child, parent);
    // Its space may have been renamed, or its window moved, since it asked.
    const orchestrator = spaceOfAgent(this.deps.hosts.get(launch.from.host)?.snapshot, launch.from, launch.at);
    if (r.createdSpace && orchestrator) this.deps.placeSpace?.({ host: task.host, name: r.space }, orchestrator);
  }

  // ------------------------------------------------------------ telling

  /** The prompt the agent of a launch's task is started with: who sent it and how to reply, then the task's. */
  async agentPrompt(task: BoardTask): Promise<string> {
    const launch = this.deps.launches.list.find((l) => l.task === task.id);
    const host = this.deps.hosts.get(task.host);
    if (!launch || !host) return task.prompt;
    const command = this.deps.tokens.has(task.host) ? await kitCommand(host) : null;
    return launchedPrompt({ id: launch.id, from: launch.from, by: launch.by, prompt: task.prompt }, command);
  }

  /** The state of a launch, for the machine that asked for it. */
  status(host: string, id: number): AgentLaunchResult {
    this.sync();
    const launch = this.deps.launches.get(id);
    if (!launch || launch.from.host !== host) throw new AgentError(`No existe el lanzamiento ${id}`, 404);
    return this.result(launch);
  }

  private result(l: AgentLaunch): AgentLaunchResult {
    const address = l.window ? agentAddress(l.host, l.window.pane) : null;
    const task = l.status === 'accepted' ? this.deps.board.list.find((t) => t.id === l.task) : undefined;
    const waiting = task && task.column === 'inbox' && !task.launching ? this.waitingFor(task) : undefined;
    const { chosen } = l;
    // The owner may have edited its task, which then no longer goes to that space.
    const space = task ? task.space : l.space;
    const percent = (name: string, value: number | undefined) => (value === undefined ? '' : `, ${name} ${value}%`);
    return {
      kind: 'launch',
      id: l.id,
      status: l.status,
      state: launchStateText({ status: l.status, address, waiting, reason: l.reason }),
      host: l.host,
      hostName: l.hostName,
      folder: l.folder,
      ...(space !== undefined && { space }),
      address,
      ...(chosen && { why: `the best of the machines with that folder: ${chosen.running} of ${chosen.limit} tasks running, ${chosen.waiting} waiting${percent('CPU', chosen.cpu)}${percent('memory', chosen.mem)}` }),
    };
  }

  /** Why the queue has not started a task yet, in English; undefined when it is about to. */
  private waitingFor(task: BoardTask): string | undefined {
    const tasks = this.deps.board.list;
    const settings = this.deps.settings();
    const machine = this.deps.machines().find((m) => m.id === task.host);
    if (!machine) return undefined;
    const noRoom = roomOn(tasks, settings, machine);
    if (noRoom) return noRoom.en;
    const { running, limit } = machineLoad(tasks, settings, task.host);
    const ahead = tasks.filter((t) => t.host === task.host && t.column === 'inbox' && !t.error && t.addedAt < task.addedAt).length;
    return running + ahead >= limit ? `what already waits on ${machine.name} fills its limit of tasks (${running} running, ${ahead} waiting, limit ${limit})` : undefined;
  }

  private pushOf(l: AgentLaunch): PushPayload {
    const from = agentEnd(l.from);
    const end = (space: string) => agentEnd({ ...l.from, host: l.host, hostName: l.hostName, space, windowName: l.title });
    const to = end(l.space ?? l.folder);
    // A space named unlike its folder says both.
    const where = l.space === undefined || l.space === l.folder ? to.space : `${to.space} (carpeta ${end(l.folder).space})`;
    return fittedPush(l.prompt, PUSH_PROMPT_MAX, (prompt) => ({
      title: `🤖 ${from.hostName} › ${from.space} › ${from.windowName} quiere abrir un agente`,
      body: `${to.windowName} en ${to.hostName} › ${where}: ${prompt}`,
      tag: `agent-${l.id}`,
      url: '/',
      actions: [
        { action: 'agent:accept', title: 'Aceptar' },
        { action: 'agent:reject', title: 'Rechazar' },
      ],
      agentMessage: { id: l.id },
    }));
  }
}
