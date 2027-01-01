// A board with a team, as rich as the ones in use: agents on two machines, one opened by an agent of
// the team, a long name, a worktree and the progress of a change.

import type { Page } from '@playwright/test';
import type { AgentId } from '../../shared/agents';
import type { BoardTask, HostInfo, PaneState } from '../../shared/types';
import { card, machine, space, win, type Fleet, type Panel } from './panel';

export const LONG = 'endpoints-and-contracts-of-the-checkout';

/** Each agent of the fleet by its card's id: its machine, window, name, the pane's state and who opened it. */
const AGENTS = {
  plan: { host: 'linux-box', window: '@1', name: 'plan', agent: 'claude', state: 'idle' },
  tests: { host: 'linux-box', window: '@2', name: 'tests', agent: 'claude', state: 'busy', by: 'plan' },
  endpoints: { host: 'mac', window: '@1', name: LONG, agent: 'claude', state: 'busy', by: 'plan' },
  review: { host: 'mac', window: '@2', name: 'review', agent: 'copilot', state: 'busy', by: 'endpoints' },
  docs: { host: 'linux-box', window: '@3', name: 'docs', agent: 'agy', state: 'busy', by: 'plan' },
  lint: { host: 'linux-box', window: '@4', name: 'lint', agent: 'claude', state: 'busy', by: 'plan' },
} as const;

export type Name = keyof typeof AGENTS;

/** What an agent does: its pane's state; `done` for a card in «Hechas» whose window is a shell now; `queued` for one not launched yet. */
export type Does = PaneState | 'done' | 'queued';

/** The agents of the usual board: an orchestrator at work, two it opened and one that one of those opened, all at work. */
const USUAL: Partial<Record<Name, Does>> = { plan: 'busy', tests: 'busy', endpoints: 'busy', review: 'busy' };

/** How long each agent has been as it is. */
const FOR_MS = 4 * 60_000;

/** The usual board, with what `does` says of each agent over it: one it names joins the board. */
export function teamBoard(does: Partial<Record<Name, Does>> = {}): Fleet & { tasks: BoardTask[] } {
  const all = { ...USUAL, ...does };
  const names = (Object.keys(AGENTS) as Name[]).filter((name) => all[name]);
  const since = Date.now() - FOR_MS;
  const windows = (host: string, spaceId: string) =>
    names
      .filter((name) => all[name] !== 'queued' && AGENTS[name].host === host && spaceOf(name) === spaceId)
      .map((name) => {
        const { window, name: title, agent } = AGENTS[name];
        const closed = all[name] === 'done';
        const made = win(window, Number(window.slice(1)), title, {
          agent: closed ? undefined : agent,
          state: closed ? undefined : (all[name] as PaneState),
          path: `/srv/demo/${title}`,
          worktree: name === 'tests' ? 'shop-tests' : name === 'endpoints' ? 'api-endpoints' : undefined,
          changes: name === 'tests' ? [{ name: 'checkout-flow', path: '/srv/demo/openspec/changes/checkout-flow', tasks: { done: 7, total: 23 }, proposal: true }] : undefined,
        });
        made.panes[0]!.since = since;
        return made;
      });
  const hosts: HostInfo[] = [
    machine('linux-box', 1111, [space('$1', 'shop', 1, windows('linux-box', '$1')), space('$2', 'web', 2, windows('linux-box', '$2'))]),
    machine('mac', 2222, [space('$3', 'api', 1, windows('mac', '$3'))]),
  ];
  const tasks = names.map((name, i): BoardTask => {
    const { host, window, name: title, agent } = AGENTS[name];
    const by = 'by' in AGENTS[name] ? (AGENTS[name] as { by: Name }).by : undefined;
    const tie = by && { parent: { task: by, host: AGENTS[by].host, space: AGENTS[by].host === 'mac' ? 'api' : 'shop', windowName: AGENTS[by].name } };
    if (all[name] === 'queued') {
      return { id: name, origin: { kind: 'agent', title }, host, target: { folder: `/srv/demo/${title}` }, prompt: '', skipPermissions: false, agent, column: 'inbox', addedAt: i + 1, warnings: [], ...tie };
    }
    const made = card(name, hosts.find((h) => h.id === host)!, window);
    const closed = all[name] === 'done';
    return {
      ...made,
      addedAt: i + 1,
      doingAt: i + 1,
      ...(closed && { column: 'done' as const, doneAt: since }),
      ...tie,
    };
  });
  return { hosts, order: [['linux-box', 'shop'], ['linux-box', 'web'], ['mac', 'api']], tasks };
}

/**
 * `fleet` with the card of `name` as that of a launched task, and another agent the owner opened beside
 * its own in the window, in `state`.
 */
export function beside(fleet: Fleet & { tasks: BoardTask[] }, name: Name, agent: AgentId, state: PaneState): typeof fleet {
  const t = launched(fleet, name).tasks.find((x) => x.id === name)!;
  const host = fleet.hosts.find((h) => h.id === t.host)!;
  const window = host.sessions.flatMap((s) => s.windows).find((w) => w.id === t.window!.window)!;
  const index = window.panes.length;
  window.panes.push({ ...window.panes[0]!, id: `%9${index}`, index, active: false, command: agent, agent, state, changes: undefined });
  return fleet;
}

/** `fleet` with the card of `name` as that of a launched task, whose space the hub writes only once. */
export function launched(fleet: Fleet & { tasks: BoardTask[] }, name: Name): typeof fleet {
  fleet.tasks.find((x) => x.id === name)!.origin = { kind: 'agent', title: AGENTS[name].name };
  return fleet;
}

/**
 * `fleet` with the agent of `name` launched and its window moved since, with tmux, to the space `to`
 * of its machine: its card keeps the one it opened in.
 */
export function moved(fleet: Fleet & { tasks: BoardTask[] }, name: Name, to: string): typeof fleet {
  const { host, window } = AGENTS[name];
  const sessions = fleet.hosts.find((h) => h.id === host)!.sessions;
  const from = sessions.find((s) => s.windows.some((w) => w.id === window))!;
  sessions.find((s) => s.id === to)!.windows.push(...from.windows.splice(from.windows.findIndex((w) => w.id === window), 1));
  return launched(fleet, name);
}

/** `fleet` with the agent of `name` as one that the agent of `by` opened, whatever opened it before. */
export function under(fleet: Fleet & { tasks: BoardTask[] }, name: Name, by: Name): typeof fleet {
  const t = fleet.tasks.find((x) => x.id === name)!;
  t.parent = { task: by, host: AGENTS[by].host, space: AGENTS[by].host === 'mac' ? 'api' : 'shop', windowName: AGENTS[by].name };
  return fleet;
}

/** `fleet` with the turn of `name` finished and not seen, which takes it to «Te esperan». */
export function finished(fleet: Fleet & { tasks: BoardTask[] }, name: Name): typeof fleet {
  const t = fleet.tasks.find((x) => x.id === name)!;
  const host = fleet.hosts.find((h) => h.id === t.host)!;
  host.sessions.flatMap((s) => s.windows).find((w) => w.id === t.window!.window)!.panes[0]!.state = 'done';
  return fleet;
}

/**
 * `fleet` with `n` more agents that wait for an answer, whose cards go above the others that wait:
 * what it takes for a card to be out of view in its column.
 */
export function crowd(fleet: Fleet & { tasks: BoardTask[] }, n: number): typeof fleet {
  const linux = fleet.hosts[0]!;
  const windows = Array.from({ length: n }, (_, i) => win(`@${20 + i}`, 20 + i, `asks-${i + 1}`, { agent: 'claude', state: 'question' }));
  linux.sessions.push(space('$9', 'other', 3, windows));
  // The last that got there, which is what a column shows first.
  fleet.tasks.push(...windows.map((w) => ({ ...card(w.name, linux, w.id), doingAt: 100 })));
  return fleet;
}

function spaceOf(name: Name): string {
  return AGENTS[name].host === 'mac' ? '$3' : name === 'lint' ? '$2' : '$1';
}

/** The panel on the board, showing `fleet`. */
export async function openBoard(panel: Panel, page: Page, fleet: Fleet, options?: Parameters<Panel['open']>[1]): Promise<void> {
  await panel.open(fleet, options);
  await page.evaluate(() => (location.hash = '#/tasks'));
  await page.locator('.tb-columns').waitFor();
}
