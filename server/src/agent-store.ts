import { randomBytes } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { AGENT_KEEP_MAX, AGENT_KEEP_MS, pruneMessages, samePair } from '../../shared/agent-messages.js';
import type { AgentLaunch, AgentMessage, AgentRule, AgentSpace, AgentTeam } from '../../shared/types.js';

// What the hub keeps of the agents' messages: the messages, waiting or on their way and the
// outcomes of the last 7 days (dataDir/agent-messages.json), and the owner's rules that let two
// spaces message each other (dataDir/agent-rules.json). A message found being pasted when the
// hub starts counts as delivered: a hub that stopped in the middle never pastes it twice. And the
// agents' launches (dataDir/agent-launches.json), numbered with the messages so that one number
// means one thing. And of the agents' families, what outlives a card of the board
// (dataDir/agent-teams.json).

function load<T>(file: string, tag: string): T | null {
  if (!existsSync(file)) return null;
  try {
    return JSON.parse(readFileSync(file, 'utf8')) as T;
  } catch {
    console.warn(`[agentes] ${tag} ilegible: se empieza de cero`);
    return null;
  }
}

function save(file: string, data: unknown): void {
  const tmp = `${file}.tmp`;
  writeFileSync(tmp, JSON.stringify(data), { mode: 0o600 });
  renameSync(tmp, file);
}

/** The agents' messages. Events: 'change' (AgentMessage[]). */
export class AgentMessageStore extends EventEmitter {
  private readonly file: string;
  private messages: AgentMessage[] = [];
  private nextId = 1;

  constructor(
    dataDir: string,
    private readonly now: () => number = Date.now,
  ) {
    super();
    this.file = join(dataDir, 'agent-messages.json');
    const data = load<{ nextId?: unknown; messages?: unknown }>(this.file, 'agent-messages.json');
    const list = Array.isArray(data?.messages) ? (data.messages as AgentMessage[]).filter((m) => typeof m?.id === 'number' && typeof m.status === 'string') : [];
    const at = this.now();
    this.messages = pruneMessages(
      list.map((m) => {
        if (m.status === 'delivering') m = { ...m, status: 'delivered', endedAt: at };
        if (m.notice === 'delivering') m = { ...m, notice: 'delivered' };
        return m;
      }),
      at,
    );
    this.nextId = Math.max(typeof data?.nextId === 'number' ? data.nextId : 1, ...this.messages.map((m) => m.id + 1));
  }

  get list(): AgentMessage[] {
    return [...this.messages];
  }

  get(id: number): AgentMessage | undefined {
    return this.messages.find((m) => m.id === id);
  }

  /** The next id, for a launch: kept at once, so that no message gets it after a restart. */
  takeId(): number {
    const id = this.nextId++;
    this.write();
    return id;
  }

  /** Keeps a new message under the next id. */
  add(m: Omit<AgentMessage, 'id'>): AgentMessage {
    const added = { ...m, id: this.nextId++ } as AgentMessage;
    this.messages.push(added);
    this.changed();
    return added;
  }

  /** Replaces the messages of the same ids, in one write. */
  update(...messages: AgentMessage[]): void {
    let found = false;
    for (const m of messages) {
      const i = this.messages.findIndex((x) => x.id === m.id);
      if (i < 0) continue;
      this.messages[i] = m;
      found = true;
    }
    if (found) this.changed();
  }

  private changed(): void {
    this.messages = pruneMessages(this.messages, this.now());
    this.write();
    this.emit('change', this.list);
  }

  private write(): void {
    save(this.file, { nextId: this.nextId, messages: this.messages });
  }
}

const isLaunch = (v: unknown): v is AgentLaunch => {
  const l = v as Partial<AgentLaunch> | null;
  return typeof l?.id === 'number' && isText(l.status) && isText(l.host) && isText(l.folder) && isText(l.title) && isText(l.prompt) && isText(l.from?.host) && isText((l.target as { folder?: unknown } | undefined)?.folder);
};

/** The launches worth keeping: every one not ended, and the ones of the last 7 days, at most the last 500. */
function pruneLaunches(list: readonly AgentLaunch[], now: number): AgentLaunch[] {
  const recent = list.filter((l) => l.endedAt !== undefined && now - l.endedAt < AGENT_KEEP_MS);
  const kept = new Set(recent.sort((a, b) => b.endedAt! - a.endedAt!).slice(0, AGENT_KEEP_MAX));
  return list.filter((l) => l.endedAt === undefined || kept.has(l));
}

/** The agents' launches. Events: 'change' (AgentLaunch[]). */
export class AgentLaunchStore extends EventEmitter {
  private readonly file: string;
  private launches: AgentLaunch[];

  constructor(
    dataDir: string,
    private readonly ids: Pick<AgentMessageStore, 'takeId'>,
    private readonly now: () => number = Date.now,
  ) {
    super();
    this.file = join(dataDir, 'agent-launches.json');
    const data = load<{ launches?: unknown }>(this.file, 'agent-launches.json');
    // A notice being typed when the hub stopped may have got there: never typed twice.
    this.launches = pruneLaunches(
      entries(data?.launches, isLaunch).map((l): AgentLaunch => (l.notice === 'delivering' ? { ...l, notice: 'delivered' } : l)),
      this.now(),
    );
  }

  get list(): AgentLaunch[] {
    return [...this.launches];
  }

  get(id: number): AgentLaunch | undefined {
    return this.launches.find((l) => l.id === id);
  }

  /** Keeps a new launch under the next id. */
  add(launch: Omit<AgentLaunch, 'id'>): AgentLaunch {
    const added: AgentLaunch = { ...launch, id: this.ids.takeId() };
    this.launches.push(added);
    this.changed();
    return added;
  }

  /** Replaces the launches of the same ids, in one write. */
  update(...launches: AgentLaunch[]): void {
    let found = false;
    for (const launch of launches) {
      const i = this.launches.findIndex((x) => x.id === launch.id);
      if (i < 0) continue;
      this.launches[i] = launch;
      found = true;
    }
    if (found) this.changed();
  }

  private changed(): void {
    this.launches = pruneLaunches(this.launches, this.now());
    save(this.file, { launches: this.launches });
    this.emit('change', this.list);
  }
}

/** The owner's «Permitir siempre» rules. Events: 'change' (AgentRule[]). */
export class AgentRuleStore extends EventEmitter {
  private readonly file: string;
  private rules: AgentRule[] = [];

  constructor(
    dataDir: string,
    private readonly now: () => number = Date.now,
  ) {
    super();
    this.file = join(dataDir, 'agent-rules.json');
    const data = load<{ rules?: unknown }>(this.file, 'agent-rules.json');
    const ok = (s: unknown): s is AgentSpace => typeof (s as AgentSpace)?.host === 'string' && typeof (s as AgentSpace).space === 'string';
    if (Array.isArray(data?.rules)) this.rules = (data.rules as AgentRule[]).filter((r) => typeof r?.id === 'string' && ok(r.a) && ok(r.b));
  }

  get list(): AgentRule[] {
    return [...this.rules];
  }

  /** The rule between two spaces: the one there was for the pair, in either order, or a new one. */
  add(a: AgentSpace, b: AgentSpace): AgentRule {
    const existing = this.rules.find((r) => samePair([r.a, r.b], [a, b]));
    if (existing) return existing;
    const rule: AgentRule = { id: randomBytes(6).toString('hex'), a: { host: a.host, space: a.space }, b: { host: b.host, space: b.space }, createdAt: this.now() };
    this.rules.push(rule);
    this.changed();
    return rule;
  }

  /** Removes a rule; false when there was none with that id. */
  revoke(id: string): boolean {
    const before = this.rules.length;
    this.rules = this.rules.filter((r) => r.id !== id);
    if (this.rules.length === before) return false;
    this.changed();
    return true;
  }

  private changed(): void {
    save(this.file, { rules: this.rules });
    this.emit('change', this.list);
  }
}

/** A window of a machine, on one run of its tmux server: what a window id names something on. */
export interface WindowRef {
  host: string;
  serverPid: number;
  window: string;
}

/** A window opened for an agent, until the board has a card of both ends (design D2). */
export interface PendingTie {
  child: WindowRef;
  /** The window of the agent that opened it, its orchestrator. */
  parent: WindowRef;
  createdAt: number;
}

/** A card whose tmux server ended, so the window restored for it takes its family ties (design D3). */
export interface RestartedCard {
  host: string;
  /** The card's id. */
  task: string;
  /** The pid of the server that ended. */
  serverPid: number;
  /** The names of its space and window, as plainName() reads them. */
  space: string;
  windowName: string;
}

const isText = (v: unknown): v is string => typeof v === 'string';
const isRef = (v: unknown): v is WindowRef => {
  const r = v as Partial<WindowRef> | null | undefined;
  return isText(r?.host) && typeof r.serverPid === 'number' && isText(r.window);
};
const isTeam = (v: unknown): v is AgentTeam => {
  const t = v as Partial<AgentTeam> | null;
  return isText(t?.id) && isText(t.names?.space) && isText(t.names.windowName) && typeof t.createdAt === 'number' && isRef(t);
};
const isTie = (v: unknown): v is PendingTie => {
  const t = v as Partial<PendingTie> | null;
  return isRef(t?.child) && isRef(t.parent) && typeof t.createdAt === 'number';
};
const isRestarted = (v: unknown): v is RestartedCard => {
  const c = v as Partial<RestartedCard> | null;
  return isText(c?.host) && isText(c.task) && typeof c.serverPid === 'number' && isText(c.space) && isText(c.windowName);
};
const entries = <T>(v: unknown, is: (x: unknown) => x is T): T[] => (Array.isArray(v) ? v.filter(is) : []);

/**
 * The families of the agents, in dataDir/agent-teams.json: the orchestrators' team permissions,
 * and what the board has pending of its cards' ties. The hub builds one: each write is the whole file.
 * Events: 'change' (AgentTeam[]), when a permission is given, taken or moves to another card.
 */
export class AgentTeamStore extends EventEmitter {
  private readonly file: string;
  private data: { teams: AgentTeam[]; ties: PendingTie[]; restarted: RestartedCard[] };

  constructor(
    dataDir: string,
    private readonly now: () => number = Date.now,
  ) {
    super();
    this.file = join(dataDir, 'agent-teams.json');
    const data = load<{ teams?: unknown; ties?: unknown; restarted?: unknown }>(this.file, 'agent-teams.json');
    this.data = { teams: entries(data?.teams, isTeam), ties: entries(data?.ties, isTie), restarted: entries(data?.restarted, isRestarted) };
  }

  get teams(): AgentTeam[] {
    return [...this.data.teams];
  }

  get ties(): PendingTie[] {
    return [...this.data.ties];
  }

  get restarted(): RestartedCard[] {
    return [...this.data.restarted];
  }

  /** The permission of a window: the one it had, or a new one. */
  grant(team: Omit<AgentTeam, 'id' | 'createdAt'>): AgentTeam {
    const existing = this.data.teams.find((t) => t.host === team.host && t.serverPid === team.serverPid && t.window === team.window);
    if (existing) return existing;
    const added: AgentTeam = { ...team, id: randomBytes(6).toString('hex'), createdAt: this.now() };
    this.keepTeams([...this.data.teams, added]);
    return added;
  }

  /** The card a permission's window has now. */
  follow(id: string, task: string): void {
    this.keepTeams(this.data.teams.map((t) => (t.id === id ? { ...t, task } : t)));
  }

  /** Removes a permission; false when there was none with that id. */
  revoke(id: string): boolean {
    const teams = this.data.teams.filter((t) => t.id !== id);
    if (teams.length === this.data.teams.length) return false;
    this.keepTeams(teams);
    return true;
  }

  private keepTeams(teams: AgentTeam[]): void {
    if (this.keep({ teams })) this.emit('change', this.teams);
  }

  setTies(ties: PendingTie[]): void {
    this.keep({ ties });
  }

  setRestarted(restarted: RestartedCard[]): void {
    this.keep({ restarted });
  }

  /** Writes what changed, if anything did. */
  private keep(change: Partial<AgentTeamStore['data']>): boolean {
    const next = { ...this.data, ...change };
    if (JSON.stringify(next) === JSON.stringify(this.data)) return false;
    this.data = next;
    save(this.file, next);
    return true;
  }
}
