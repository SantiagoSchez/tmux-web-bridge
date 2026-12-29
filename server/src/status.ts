import { createHash } from 'node:crypto';
import { shownBucketUse } from '../../shared/gemini.js';
import { accountLimits, geminiReadings } from '../../shared/limits.js';
import { spacePalette, type SpacePalettes } from '../../shared/mascot-palettes.js';
import { stateAgent } from '../../shared/mascots.js';
import { windowHref } from '../../shared/panel-links.js';
import { listSpaces, type ListedSpace, type SpaceRef } from '../../shared/space-order.js';
import { diskUse, memUse } from '../../shared/machine-stats.js';
import type { BoardTask, ClaudeAccount, GeminiAccount, GeminiBucket, HostInfo, HubStatus, MachineStats, PaneState, SavedFolder, StatusAccount, StatusFolder, StatusLimit, StatusLoad, StatusMachine, StatusPane, StatusPaneState } from '../../shared/types.js';
import { PRIO } from '../../shared/window-details.js';

// The read-only status route (GET /api/status, opened by an access token of Settings › Tokens de acceso): which agents' panes wait
// for the owner or work on every machine, how loaded each machine is, how much of each
// account's limits is used, and how many tasks the «Agentes» board holds open, for a program outside
// the panel. Built from what the hub holds in memory: no machine is asked.

const REPORTED: readonly PaneState[] = ['question', 'attention', 'done', 'busy'] satisfies StatusPaneState[];
const reported = (s: PaneState | null): s is StatusPaneState => s !== null && REPORTED.includes(s);

/** A machine's reported panes, most urgent first, then by their space's place in `spaces` (the panel's list), window index and pane index (as the panel's pending list). */
function machinePanes(host: HostInfo, spaces: ListedSpace[], palettes: SpacePalettes): StatusPane[] {
  if (host.status !== 'ok') return [];
  const panes: StatusPane[] = [];
  const place = new Map(spaces.map((s) => [s.session.name, s.num]));
  for (const { session } of spaces)
    for (const window of session.windows)
      for (const pane of window.panes) {
        if (!reported(pane.state)) continue;
        panes.push({
          host: host.id,
          hostName: host.name,
          space: session.name,
          spaceNum: session.num,
          window: window.id,
          windowIndex: window.index,
          windowName: window.name,
          pane: pane.id,
          paneIndex: pane.index,
          agent: stateAgent(pane),
          palette: spacePalette(palettes, host.id, session.name),
          state: pane.state,
          ...(pane.since !== undefined && { since: pane.since }),
          link: windowHref(host.id, window.id, pane.id),
        });
      }
  return panes.sort(
    (a, b) => PRIO[b.state] - PRIO[a.state] || (place.get(a.space) ?? 0) - (place.get(b.space) ?? 0) || a.windowIndex - b.windowIndex || a.paneIndex - b.paneIndex,
  );
}

const whole = (n: number | undefined): number | undefined => (n === undefined ? undefined : Math.round(n));

/** A machine's load as the panel shows it under its name (statsItems of shared/machine-stats.ts), in whole numbers; a value it lacks stays absent. */
export function statusLoad(s: MachineStats): StatusLoad {
  const main = s.disks?.find((d) => d.main);
  const load: StatusLoad = { cpu: whole(s.cpu), mem: whole(memUse(s)), temp: whole(s.temp), disk: whole(main && diskUse(main)) };
  for (const k of Object.keys(load) as (keyof StatusLoad)[]) if (load[k] === undefined) delete load[k];
  return load;
}

/**
 * The status route's answer: `hosts` in the panel's order (its tree view, which holds only the
 * statusline readings the hub accepts), each connected machine's first window, every machine's folders of «Nuevo espacio», the board's tasks, the time of the answer (epoch ms), the
 * machines' latest load (only of those the panel shows it for) and the hub's accounts. Each pane carries its space's mascot palette (`palettes`, by machine and space name).
 * A machine's panes and its first window follow `order`, the panel's list of every machine's spaces.
 */
const statusFolder = (f: SavedFolder): StatusFolder => ({ name: f.name, path: f.path, ...(f.subfolders && { subfolders: true }) });

/**
 * A Gemini account's id in the route: `agy:` and a digest of its email, since the route never carries
 * an email and `GeminiAccount.id` is `agy:<email>`. Stable, so a program that keeps an account's id finds it again.
 */
const statusId = (email: string): string => `agy:${createHash('sha256').update(email.toLowerCase()).digest('hex').slice(0, 16)}`;

const geminiLimit = (b: GeminiBucket | undefined, now: number): StatusLimit | undefined => (b ? { pct: shownBucketUse(b, now) ?? 0, resetsAt: b.reset } : undefined);

/** The hub's Gemini accounts for the status route, by alias, with their Gemini 5-hour and weekly buckets as the usage strip shows them and no email. `now` in epoch seconds. */
export function geminiStatusAccounts(accounts: GeminiAccount[], hosts: HostInfo[], now: number): StatusAccount[] {
  return geminiReadings(accounts, hosts)
    .sort((a, b) => a.acc.alias.localeCompare(b.acc.alias))
    .map(({ acc, buckets }) => {
      const fiveHour = geminiLimit(buckets.g5, now);
      const sevenDay = geminiLimit(buckets.gw, now);
      return {
        id: statusId(acc.email),
        agent: 'agy',
        alias: acc.alias,
        ...(acc.plan !== undefined && { plan: acc.plan }),
        ...(fiveHour && { fiveHour }),
        ...(sevenDay && { sevenDay }),
      };
    });
}

export function hubStatus(
  hosts: HostInfo[],
  tasks: BoardTask[],
  now: number,
  stats: ReadonlyMap<string, MachineStats> = new Map(),
  accounts: ClaudeAccount[] = [],
  folders: Readonly<Record<string, readonly SavedFolder[]>> = {},
  gemini: GeminiAccount[] = [],
  palettes: SpacePalettes = {},
  order: readonly SpaceRef[] = [],
): HubStatus {
  const listed = listSpaces(order, hosts);
  const machines = hosts.map((h): StatusMachine => {
    const spaces = listed.filter((s) => s.host === h);
    const s = h.status === 'ok' ? stats.get(h.id) : undefined;
    // The first window of its first space, as the panel lists them: where a press on its key goes.
    const first = h.status === 'ok' ? spaces[0]?.session.windows[0] : undefined;
    return {
      id: h.id,
      name: h.name,
      status: h.status,
      ...(h.error !== undefined && { error: h.error }),
      panes: machinePanes(h, spaces, palettes),
      ...(s && { load: statusLoad(s) }),
      ...(first && { link: windowHref(h.id, first.id) }),
      folders: (folders[h.id] ?? []).map(statusFolder),
    };
  });
  const counts: Record<StatusPaneState, number> = { question: 0, attention: 0, done: 0, busy: 0 };
  for (const m of machines) for (const p of m.panes) counts[p.state]++;
  return {
    at: now,
    machines,
    counts,
    tasks: { inbox: tasks.filter((t) => t.column === 'inbox').length, doing: tasks.filter((t) => t.column === 'doing').length },
    accounts: [...accountLimits(accounts, hosts, Math.floor(now / 1000)), ...geminiStatusAccounts(gemini, hosts, Math.floor(now / 1000))],
  };
}
