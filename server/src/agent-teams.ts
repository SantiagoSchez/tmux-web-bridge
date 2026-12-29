// The team permissions of the agents (design D4): while an orchestrator's permission lives, what it
// opens and its messages with the agents it opened go without asking the owner. Here is when a
// permission lives (until its orchestrator's card goes to Done, its tmux server restarts or the
// owner revokes it; a restart of the hub keeps it) and whether there is room for what it opens
// (D6). What it covers is teamAllows, of shared/agent-messages.ts.

import { agentEnd, teamAllows, type TeamRequest } from '../../shared/agent-messages.js';
import { roomOn, type NoRoom, type QueueMachine } from '../../shared/board.js';
import type { AgentRef, AgentTeam, BoardTask, TaskSettings } from '../../shared/types.js';
import type { AgentTeamStore, WindowRef } from './agent-store.js';

export interface AgentTeamsDeps {
  store: AgentTeamStore;
  /** The board's cards. */
  tasks: () => readonly BoardTask[];
  settings: () => TaskSettings;
  machines: () => QueueMachine[];
  /** The pid of a machine's tmux server as last read; undefined while it is not connected or runs none. */
  serverPid: (host: string) => number | undefined;
}

const inWindow = (at: WindowRef) => (t: BoardTask) => t.host === at.host && t.window?.serverPid === at.serverPid && t.window.window === at.window;

/** The card of a window: the one still on the board outside Done, else the last that had it. */
export function cardIn(tasks: readonly BoardTask[], at: WindowRef): BoardTask | undefined {
  const cards = tasks.filter(inWindow(at));
  return cards.find((t) => t.column !== 'done') ?? cards.at(-1);
}

export class AgentTeams {
  private readonly granted: ((team: AgentTeam) => void)[] = [];

  constructor(private readonly deps: AgentTeamsDeps) {}

  /** The permissions that live, as of the last sync(). */
  get list(): AgentTeam[] {
    return this.deps.store.teams;
  }

  /** Calls `fn` with each permission given. */
  onGrant(fn: (team: AgentTeam) => void): void {
    this.granted.push(fn);
  }

  /** Whether a live permission covers the request. */
  covers(request: TeamRequest): boolean {
    this.sync();
    const tasks = [...this.deps.tasks()];
    return this.list.some((team) => teamAllows(team, request, tasks));
  }

  /** «Permitir a su equipo»: the permission of the sender's window; null when that window is gone. */
  grant(from: AgentRef): AgentTeam | null {
    const { host, window, serverPid } = from;
    if (window === null || serverPid === null) return null;
    const seen = this.deps.serverPid(host);
    if (seen !== undefined && seen !== serverPid) return null;
    const card = cardIn(this.deps.tasks(), { host, serverPid, window });
    const { hostName, space, windowName } = agentEnd(from);
    const names = { hostName, space, windowName };
    const team = this.deps.store.grant({ host, serverPid, window, ...(card && { task: card.id }), names });
    for (const fn of this.granted) fn(team);
    return team;
  }

  revoke(id: string): boolean {
    return this.deps.store.revoke(id);
  }

  /** Ends the permissions that are over and keeps each one on the card its window has now. */
  sync(): void {
    const tasks = this.deps.tasks();
    for (const team of this.list) {
      const pid = this.deps.serverPid(team.host);
      const card = tasks.find((t) => t.id === team.task);
      const current = card ?? tasks.filter(inWindow(team)).find((t) => t.column !== 'done');
      const done = current ?? tasks.filter(inWindow(team)).at(-1);
      if ((pid !== undefined && pid !== team.serverPid) || (done?.column === 'done' && (done.doneAt ?? 0) >= team.createdAt)) this.deps.store.revoke(team.id);
      else if (current && current.id !== team.task) this.deps.store.follow(team.id, current.id);
    }
  }

  /** The cards of the agents that the agent of a window opened. */
  opened(from: WindowRef): BoardTask[] {
    const tasks = this.deps.tasks();
    const own = new Set(tasks.filter(inWindow(from)).map((t) => t.id));
    return tasks.filter((t) => t.parent !== undefined && own.has(t.parent.task));
  }

  /**
   * Why an opening under a permission cannot start on a machine now, or null. `opening`: the
   * windows twb has just opened there, which may have no card yet. What waits in the queue for
   * that machine goes first.
   */
  room(host: string, opening: readonly WindowRef[]): NoRoom | null {
    const machine = this.deps.machines().find((m) => m.id === host);
    if (!machine) return { why: 'offline', text: `${host} no está conectada`, en: `${host} is not connected` };
    const tasks = [...this.deps.tasks()];
    const settings = this.deps.settings();
    const uncarded = new Set(opening.filter((w) => !tasks.some(inWindow(w))).map((w) => `${w.serverPid}:${w.window}`)).size;
    const queued = settings.paused ? 0 : tasks.filter((t) => t.host === host && t.column === 'inbox' && !t.launching && !t.error).length;
    const taken = Array.from({ length: uncarded + queued }, (_, i) => ({ id: `opening-${i}`, host, column: 'doing' }) as BoardTask);
    return roomOn([...tasks, ...taken], settings, machine);
  }
}
