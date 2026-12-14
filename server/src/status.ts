import { windowHref } from '../../shared/panel-links.js';
import type { BoardTask, HostInfo, HubStatus, PaneState, StatusMachine, StatusPane, StatusPaneState } from '../../shared/types.js';
import { PRIO } from '../../shared/window-details.js';

// The read-only status route (GET /api/status, Settings › Ruta de estado): which Claude Code panes wait
// for the owner or work on every machine, and how many tasks the «Tareas» board holds open, for
// a program outside the panel. Built from what the hub holds in memory: no machine is asked.

const REPORTED: readonly PaneState[] = ['question', 'attention', 'done', 'busy'] satisfies StatusPaneState[];
const reported = (s: PaneState | null): s is StatusPaneState => s !== null && REPORTED.includes(s);

/** A machine's reported panes, most urgent first, then by space number, window index and pane index (as the panel's pending list). */
function machinePanes(host: HostInfo): StatusPane[] {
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
          state: pane.state,
          ...(pane.since !== undefined && { since: pane.since }),
          link: windowHref(host.id, window.id, pane.id),
        });
      }
  return panes.sort(
    (a, b) => PRIO[b.state] - PRIO[a.state] || (a.spaceNum ?? 99) - (b.spaceNum ?? 99) || a.windowIndex - b.windowIndex || a.paneIndex - b.paneIndex,
  );
}

/** The status route's answer: `hosts` in the panel's order, the board's tasks, and the time of the answer. */
export function hubStatus(hosts: HostInfo[], tasks: BoardTask[], now: number): HubStatus {
  const machines = hosts.map(
    (h): StatusMachine => ({ id: h.id, name: h.name, status: h.status, ...(h.error !== undefined && { error: h.error }), panes: machinePanes(h) }),
  );
  const counts: Record<StatusPaneState, number> = { question: 0, attention: 0, done: 0, busy: 0 };
  for (const m of machines) for (const p of m.panes) counts[p.state]++;
  return {
    at: now,
    machines,
    counts,
    tasks: { inbox: tasks.filter((t) => t.column === 'inbox').length, doing: tasks.filter((t) => t.column === 'doing').length },
  };
}
