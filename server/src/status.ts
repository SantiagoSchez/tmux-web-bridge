import { spacePalette, type SpacePalettes } from '../../shared/mascot-palettes.js';
import { stateAgent } from '../../shared/mascots.js';
import { windowHref } from '../../shared/panel-links.js';
import { accountLimits } from '../../shared/limits.js';
import { diskUse, memUse } from '../../shared/machine-stats.js';
import type { BoardTask, ClaudeAccount, HostInfo, HubStatus, MachineStats, PaneState, SavedFolder, StatusFolder, StatusLoad, StatusMachine, StatusPane, StatusPaneState } from '../../shared/types.js';
import { PRIO } from '../../shared/window-details.js';

// The read-only status route (GET /api/status, Settings › Ruta de estado): which agents' panes wait
// for the owner or work on every machine, how loaded each machine is, how much of each Claude
// account's limits is used, and how many tasks the «Tareas» board holds open, for a program outside
// the panel. Built from what the hub holds in memory: no machine is asked.

const REPORTED: readonly PaneState[] = ['question', 'attention', 'done', 'busy'] satisfies StatusPaneState[];
const reported = (s: PaneState | null): s is StatusPaneState => s !== null && REPORTED.includes(s);

/** A machine's reported panes, most urgent first, then by space number, window index and pane index (as the panel's pending list). */
function machinePanes(host: HostInfo, palettes: SpacePalettes): StatusPane[] {
  if (host.status !== 'ok') return [];
  const panes: StatusPane[] = [];
  for (const session of host.sessions)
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
    (a, b) => PRIO[b.state] - PRIO[a.state] || (a.spaceNum ?? 99) - (b.spaceNum ?? 99) || a.windowIndex - b.windowIndex || a.paneIndex - b.paneIndex,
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
 */
const statusFolder = (f: SavedFolder): StatusFolder => ({ name: f.name, path: f.path, ...(f.subfolders && { subfolders: true }) });

export function hubStatus(
  hosts: HostInfo[],
  tasks: BoardTask[],
  now: number,
  stats: ReadonlyMap<string, MachineStats> = new Map(),
  accounts: ClaudeAccount[] = [],
  folders: Readonly<Record<string, readonly SavedFolder[]>> = {},
  palettes: SpacePalettes = {},
): HubStatus {
  const machines = hosts.map((h): StatusMachine => {
    const s = h.status === 'ok' ? stats.get(h.id) : undefined;
    // The first window of its first space, as the panel lists them: where a press on its key goes.
    const first = h.status === 'ok' ? h.sessions[0]?.windows[0] : undefined;
    return {
      id: h.id,
      name: h.name,
      status: h.status,
      ...(h.error !== undefined && { error: h.error }),
      panes: machinePanes(h, palettes),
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
    accounts: accountLimits(accounts, hosts, Math.floor(now / 1000)),
  };
}
