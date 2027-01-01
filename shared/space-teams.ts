// The cards of the side list: each space with the windows that hang from no other and, under the
// window of an orchestrator, the windows of the agents it opened. A pure reading of the list
// (listSpaces) and the board's cards: the order of the spaces and their numbers do not change.

import { agentCount, familyCounts, familyState, PANE_STATES, type FamilyState } from './board.js';
import type { ListedSpace } from './space-order.js';
import type { BoardTask, WindowInfo } from './types.js';

/** A window of an agent under the row of the one that opened it. */
export interface TeamRow extends ListedSpace {
  window: WindowInfo;
  /** The id of the window's card on the board. */
  card: string;
  /** Whether its space has a card of its own: without one, its row is the only place of that space. */
  spaceCarded: boolean;
  /** Whether it is on the same machine as the window it hangs from directly. */
  sameMachine: boolean;
  /** Whether it is listed in the same space as that window. */
  sameSpace: boolean;
  /** The windows of the agents it opened, by the number of their space and then their own. */
  rows: TeamRow[];
}

/** A window of a card's space that hangs from no other. */
export interface OwnWindow {
  window: WindowInfo;
  card?: string;
  rows: TeamRow[];
}

/** The line of a card for its windows that hang from another space: how many, under which orchestrator. */
export interface TeamFoot extends ListedSpace {
  /** The window at the top of the tree they hang in, the one that shows in a card, in its space. */
  window: WindowInfo;
  count: number;
}

export interface SpaceCard extends ListedSpace {
  windows: OwnWindow[];
  feet: TeamFoot[];
}

/** A window of the list, in the first space that lists it. */
interface Placed {
  listed: ListedSpace;
  window: WindowInfo;
}

const keyOf = (host: string, window: string) => `${host} ${window}`;

/**
 * The cards to draw for the list `spaces`, in its order, given the board's `tasks`. A window hangs
 * from the window of the nearest card above its own that is in the list; with none, or in a loop of
 * cards that name each other, it stays in its space. A space with no window left has no card.
 */
export function spaceCards(spaces: readonly ListedSpace[], tasks: readonly BoardTask[]): SpaceCard[] {
  const placed = new Map<string, Placed>();
  for (const listed of spaces)
    for (const window of listed.session.windows) {
      const key = keyOf(listed.host.id, window.id);
      if (!placed.has(key)) placed.set(key, { listed, window });
    }

  // The listed window of a card. Its host's status is not asked for: while the list still shows the
  // spaces of a machine that stopped answering, their rows stay where they were.
  const windowOfTask = (t: BoardTask): string | null => {
    if (!t.window || t.windowLost) return null;
    const key = keyOf(t.host, t.window.window);
    const pid = placed.get(key)?.listed.host.serverPid;
    return pid !== undefined && pid === t.window.serverPid ? key : null;
  };

  // Each window's card: the open one, else the one that reached «Hechas» last.
  const cards = new Map<string, BoardTask>();
  const rank = (t: BoardTask) => (t.column === 'done' ? (t.doneAt ?? 0) : Infinity);
  for (const t of tasks) {
    const key = windowOfTask(t);
    if (key === null) continue;
    const other = cards.get(key);
    if (!other || rank(t) > rank(other)) cards.set(key, t);
  }

  const byId = new Map(tasks.map((t) => [t.id, t]));
  const above = new Map<string, string>();
  for (const [key, card] of cards) {
    const seen = new Set([card.id]);
    for (let id = card.parent?.task; id !== undefined && !seen.has(id); ) {
      seen.add(id);
      const parent = byId.get(id);
      if (!parent) break;
      const up = windowOfTask(parent);
      if (up !== null && up !== key) {
        above.set(key, up);
        break;
      }
      id = parent.parent?.task;
    }
  }
  // Windows that hang from each other would show nowhere: all of a loop stay in their spaces.
  const looped = [...above.keys()].filter((key) => {
    const seen = new Set<string>();
    for (let up = above.get(key); up !== undefined && !seen.has(up); up = above.get(up)) {
      if (up === key) return true;
      seen.add(up);
    }
    return false;
  });
  for (const key of looped) above.delete(key);

  const order = (a: string, b: string) => {
    const [x, y] = [placed.get(a)!, placed.get(b)!];
    return x.listed.num - y.listed.num || x.window.index - y.window.index;
  };
  const below = new Map<string, string[]>();
  for (const key of [...above.keys()].sort(order)) {
    const up = above.get(key)!;
    below.set(up, [...(below.get(up) ?? []), key]);
  }
  const carded = new Set(spaces.filter((s) => s.session.windows.some((w) => !above.has(keyOf(s.host.id, w.id)))));
  const rowsUnder = (key: string): TeamRow[] =>
    (below.get(key) ?? []).map((child) => {
      const { listed, window } = placed.get(child)!;
      const above = placed.get(key)!.listed;
      const sameMachine = listed.host.id === above.host.id;
      return { ...listed, window, card: cards.get(child)!.id, spaceCarded: carded.has(listed), sameMachine, sameSpace: listed === above, rows: rowsUnder(child) };
    });

  const top = (key: string): string => {
    const up = above.get(key);
    return up === undefined ? key : top(up);
  };

  return [...carded].map((listed) => {
    const keys = listed.session.windows.map((window) => ({ window, key: keyOf(listed.host.id, window.id) }));
    const windows = keys
      .filter(({ key }) => !above.has(key))
      // A window linked into several spaces shows in each, with its team in the first.
      .map(({ window, key }): OwnWindow => ({ window, card: cards.get(key)?.id, rows: placed.get(key)!.listed === listed ? rowsUnder(key) : [] }));
    const counts = new Map<string, number>();
    for (const { key } of keys) {
      const root = top(key);
      // Under a window of its own space, the windows show right there: no line.
      if (root !== key && !keys.some((k) => k.key === root)) counts.set(root, (counts.get(root) ?? 0) + 1);
    }
    const feet = [...counts].sort(([a], [b]) => order(a, b)).map(([root, count]): TeamFoot => ({ ...placed.get(root)!.listed, window: placed.get(root)!.window, count }));
    return { ...listed, windows, feet };
  });
}

/** The rows of a team at every level, as they are drawn. */
const everyRow = (rows: readonly TeamRow[]): TeamRow[] => rows.flatMap((row) => [row, ...everyRow(row.rows)]);

/**
 * What holds the rows of a window in the list, so that all of it can be unfolded: its spaces and
 * those of the cards that draw it, and the teams it hangs from, by the id of each orchestrator's
 * card. A window linked into several spaces is held by each.
 */
export function rowHolders(cards: readonly SpaceCard[], host: string, window: string): { spaces: ListedSpace[]; teams: string[] } {
  const spaces = new Map<string, ListedSpace>();
  const teams = new Set<string>();
  const hold = (space: ListedSpace) => spaces.set(keyOf(space.host.id, space.session.id), space);
  const is = (space: ListedSpace, w: WindowInfo) => space.host.id === host && w.id === window;
  /** Whether one of these rows, or of those under them, is the window's, holding what leads to it. */
  const under = (card: SpaceCard, team: string, rows: readonly TeamRow[]): boolean => {
    let found = false;
    for (const row of rows) {
      const own = is(row, row.window);
      if (own) hold(row);
      // A row with rows under it has a card, and so has the window those hang from.
      if (!under(card, row.card, row.rows) && !own) continue;
      teams.add(team);
      found = true;
    }
    return found;
  };
  for (const card of cards)
    for (const own of card.windows) {
      const mine = is(card, own.window);
      // Without a card, a window has no rows.
      if (under(card, own.card ?? '', own.rows) || mine) hold(card);
    }
  return { spaces: [...spaces.values()], teams: [...teams] };
}

/** The first of `items` for each agent and state: the mascots a folded line or space shows. */
function stateMascots<T extends { window: WindowInfo }>(items: readonly T[]): T[] {
  const first = new Map<string, T>();
  for (const item of items) {
    const { agent, state } = item.window;
    const key = `${agent}:${state}`;
    if (state && !first.has(key)) first.set(key, item);
  }
  return [...first.values()];
}

/** A window's state as the board reads an agent's card in Doing that speaks for that state. */
function windowState({ state }: WindowInfo): FamilyState {
  const task = state ? PANE_STATES[state] : undefined;
  return familyState({ column: 'doing' }, task && { state: task });
}

/** What the line of a team says of its rows, at every level. */
export interface TeamSummary {
  /** Unfolded: «1 te espera, 1 ha terminado, 1 trabajando». */
  states: string;
  /** Folded: «3 agentes», with the mascot of each state they are in. */
  agents: string;
  mascots: TeamRow[];
}

export function teamSummary(rows: readonly TeamRow[]): TeamSummary {
  const all = everyRow(rows);
  return {
    states: familyCounts(all.map((row) => windowState(row.window))),
    agents: agentCount(all.length),
    mascots: stateMascots(all),
  };
}

/** The mascots of a folded space: those of its card's windows and of the teams under them. */
export function spaceMascots({ host, session, num, windows }: SpaceCard): (ListedSpace & { window: WindowInfo })[] {
  return stateMascots(windows.flatMap(({ window, rows }) => [{ host, session, num, window }, ...everyRow(rows)]));
}

/**
 * The whole number a window's row shows, «2.3», from its space's number and tmux's window index;
 * only the space's when the space shows as a single row (`solo`).
 */
export function windowNumber(num: number, window: Pick<WindowInfo, 'index'>, solo: boolean): string {
  return solo ? `${num}` : `${num}.${window.index}`;
}
