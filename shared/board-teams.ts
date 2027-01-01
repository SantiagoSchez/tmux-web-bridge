// Where the «Agentes» board draws each agent: with a card of its own in a column, or in the team of
// another card, as a row or, once it left it, as a gap. A pure reading of the cards the filter
// leaves and of the column each is shown in: nothing of it is stored, since both are each device's.

import { agentCount, boardColumn, familyCounts, familyState, taskWindow, type SettledColumn, type TaskMachine, type TaskState, type TaskStatus } from './board.js';
import type { BoardColumn, BoardTask } from './types.js';

/**
 * Where an agent is drawn: a card of its own in `column`, with `gapIn` the card whose team keeps a
 * gap for it; or a row in the team of `card`.
 */
export type BoardPlace = { in: 'column'; column: BoardColumn; gapIn?: string } | { in: 'team'; card: string };

/**
 * A line of a team, with those of the agents it opened: the row of an agent, `hidden` behind «Ver
 * hechos», or the gap of one that has a card of its own, in `column`.
 */
export type TeamNode =
  | { kind: 'row'; task: BoardTask; hidden: boolean; agents: TeamNode[] }
  | { kind: 'gap'; task: BoardTask; column: BoardColumn; agents: TeamNode[] };

export interface BoardPlaces {
  /** One place per task, by its id. */
  places: Map<string, BoardPlace>;
  /** The team of each card that holds one, by the card's id, in the order its lines are drawn. */
  teams: Map<string, TeamNode[]>;
}

/** As the lines of a team go: by when each was added, and by the id on a tie, so that every device orders them alike. */
const byAge = (tasks: readonly BoardTask[]) => [...tasks].sort((a, b) => a.addedAt - b.addedAt || a.id.localeCompare(b.id));

/**
 * The places of `tasks`, those the filter leaves. `shown` holds the column each card is in
 * (settleColumns); a task it does not name is in the one its state in `states` asks for
 * (boardColumn). An agent is a row of its orchestrator's card unless it waits for the owner, it
 * works and that card is not in «Trabajando», or that card is in «Hechas» and it is not: then it
 * has a card, and leaves a gap. Under one that waits, its agents stay under the gap; in the other
 * two cases they go with its card. A task whose orchestrator is not among `tasks`, or is in a loop
 * of orchestrators, has a card.
 */
export function boardPlaces(
  tasks: readonly BoardTask[],
  shown: ReadonlyMap<string, Pick<SettledColumn, 'column'>>,
  states: ReadonlyMap<string, TaskStatus | null> = new Map(),
): BoardPlaces {
  const columns = new Map(tasks.map((t) => [t.id, shown.get(t.id)?.column ?? boardColumn(t, states.get(t.id))]));
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const orchestrator = (id: string): string | undefined => {
    const up = byId.get(id)?.parent?.task;
    return up !== undefined && byId.has(up) ? up : undefined;
  };
  const looped = (id: string): boolean => {
    const seen = new Set<string>();
    for (let up = orchestrator(id); up !== undefined && !seen.has(up); up = orchestrator(up)) {
      if (up === id) return true;
      seen.add(up);
    }
    return false;
  };

  const tops: BoardTask[] = [];
  const below = new Map<string, BoardTask[]>();
  for (const t of byAge(tasks)) {
    const up = orchestrator(t.id);
    if (up === undefined || looped(t.id)) tops.push(t);
    else below.set(up, [...(below.get(up) ?? []), t]);
  }

  const places = new Map<string, BoardPlace>();
  const teams = new Map<string, TeamNode[]>();
  // The lines of the agents `of` opened, in the team of the card `card`.
  const lines = (card: string, of: string): TeamNode[] =>
    (below.get(of) ?? []).map((task): TeamNode => {
      const column = columns.get(task.id)!;
      const holder = columns.get(card);
      const closed = holder === 'done';
      // Out of a closed team it takes its own agents with it, or those at work would be hidden too;
      // and one at work does so too, or each of its agents at work would need a card apart from it.
      if ((closed && column !== 'done') || (column === 'working' && holder !== 'working')) {
        ownCard(task.id, card);
        return { kind: 'gap', task, column, agents: [] };
      }
      if (column === 'needsOwner') {
        places.set(task.id, { in: 'column', column, gapIn: card });
        return { kind: 'gap', task, column, agents: lines(card, task.id) };
      }
      places.set(task.id, { in: 'team', card });
      const agents = lines(card, task.id);
      // A done one stays in view while something below it does.
      const hidden = !closed && column === 'done' && agents.every((a) => a.kind === 'row' && a.hidden);
      return { kind: 'row', task, hidden, agents };
    });
  const ownCard = (id: string, gapIn?: string): void => {
    places.set(id, { in: 'column', column: columns.get(id)!, ...(gapIn !== undefined && { gapIn }) });
    const team = lines(id, id);
    if (team.length) teams.set(id, team);
  };
  for (const t of tops) ownCard(t.id);
  return { places, teams };
}

/**
 * The ids `inUse` and what their places in `places` (boardPlaces) depend on, up to the top: the card
 * that holds a row, or the card with the gap of one that has its own, and every orchestrator between
 * the two, since one that starts to work takes its agents to its own card. One of those that moved
 * would take an agent in use from under the owner. A card shown in «Te esperan» stays a card
 * whatever its orchestrator does, so it holds nobody: a half-written answer would keep the
 * orchestrator out of its column for as long as it lasts.
 */
export function withHolders(inUse: Iterable<string>, tasks: readonly BoardTask[], places: ReadonlyMap<string, BoardPlace>): Set<string> {
  const orchestrators = new Map(tasks.map((t) => [t.id, t.parent?.task]));
  const held = new Set(inUse);
  // A Set is iterated over what is added to it meanwhile: this walks up to the top.
  for (const id of held) {
    const place = places.get(id);
    const holder = place?.in === 'team' ? place.card : place?.column !== 'needsOwner' ? place?.gapIn : undefined;
    if (holder === undefined) continue;
    held.add(holder);
    const seen = new Set([id]);
    for (let up = orchestrators.get(id); up !== undefined && up !== holder && orchestrators.has(up) && !seen.has(up); up = orchestrators.get(up)) {
      seen.add(up);
      held.add(up);
    }
  }
  return held;
}

/**
 * The agents the card `id` opened, at every level, each as a row: what its detail lists, where none
 * is hidden and none has left.
 */
export function agentRows(tasks: readonly BoardTask[], id: string): TeamNode[] {
  const all = byAge(tasks);
  const seen = new Set([id]);
  const under = (of: string): TeamNode[] =>
    all
      .filter((t) => t.parent?.task === of && !seen.has(t.id))
      .map((task): TeamNode => {
        seen.add(task.id);
        return { kind: 'row', task, hidden: false, agents: under(task.id) };
      });
  return under(id);
}

/** Every line of a team, at every level, as they are drawn. */
export function teamNodes(team: readonly TeamNode[]): TeamNode[] {
  return team.flatMap((node) => [node, ...teamNodes(node.agents)]);
}

/**
 * Whether the windows of two cards are in one space: that of one machine, tmux server and session id,
 * whatever it is named. The session is the one each window is in now on `machine`, that of `b`; where
 * it is not found, the one its card keeps, which the hub writes only once for a launched agent. False
 * where the space of either is not known: a card with no window yet, with its window lost or with no
 * known server.
 */
export function sameSpace(a: BoardTask, b: BoardTask, machine: TaskMachine | undefined): boolean {
  if (!a.window || !b.window || a.windowLost || b.windowLost || a.window.serverPid === null) return false;
  if (a.host !== b.host || a.window.serverPid !== b.window.serverPid) return false;
  const session = (t: BoardTask) => taskWindow(t, machine)?.session.id ?? t.window!.session;
  return session(a) === session(b);
}

/** The head of a team: «5 agentes: 1 te espera, 4 trabajando», those with a gap included. `states`: each card's (taskState). */
export function teamText(team: readonly TeamNode[], states: ReadonlyMap<string, TaskStatus | null>): string {
  const all = teamNodes(team);
  return `${agentCount(all.length)}: ${familyCounts(all.map(({ task }) => familyState(task, states.get(task.id))))}`;
}

/** Why an agent waits, as its gap says it. */
const GAP_REASONS: Partial<Record<TaskState, string>> = {
  question: 'te pregunta',
  permission: 'pide permiso',
  finished: 'ha terminado',
  failed: 'no se ha podido lanzar',
  lost: 'no se encuentra el agente',
  offline: 'sin conexión',
};

/**
 * What a gap says of why its agent left, from its status: the reason of its state and, for one that
 * waits for nothing else, the message it writes. Undefined for a status that waits for nothing,
 * which the card can show for a moment, and while in use, in «Te esperan».
 */
export function gapReason(status: TaskStatus | null | undefined): string | undefined {
  if (!status) return undefined;
  return GAP_REASONS[status.state] ?? (status.writes === undefined ? undefined : 'quiere enviar un mensaje');
}
