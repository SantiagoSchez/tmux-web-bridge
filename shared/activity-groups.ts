import type { ActivityEvent } from './types.js';

/** One row of «Actividad»: an event, or the equal ones that follow each other. */
export interface ActivityGroup {
  /** Newest first. */
  events: ActivityEvent[];
  count: number;
  /** When the oldest one happened. */
  from: number;
  /** When the newest one happened. */
  to: number;
  /** All of them say the same. */
  sameText: boolean;
}

/**
 * What makes two events equal: the pane of a Claude's, the automation or the scheduled message
 * of a skip or an error. Null for an event that keeps a row of its own: any other kind, and
 * one without its pane or its name.
 */
function keyOf(e: ActivityEvent): string | null {
  switch (e.kind) {
    case 'question':
    case 'attention':
    case 'done':
      return e.pane ? JSON.stringify([e.kind, e.host, e.pane]) : null;
    case 'skipped':
    case 'error':
      return e.windowName ? JSON.stringify([e.kind, e.host, e.source, e.windowName]) : null;
    default:
      return null;
  }
}

/**
 * The rows of one day's events as the panel shows them (filtered, newest first): equal events
 * that follow each other share one. `textOf` gives the words the panel writes for an event.
 */
export function groupActivity(events: ActivityEvent[], textOf: (e: ActivityEvent) => string): ActivityGroup[] {
  const groups: ActivityGroup[] = [];
  let last: string | null = null;
  for (const e of events) {
    const key = keyOf(e);
    const group = key !== null && key === last ? groups[groups.length - 1] : undefined;
    last = key;
    if (!group) {
      groups.push({ events: [e], count: 1, from: e.at, to: e.at, sameText: true });
      continue;
    }
    group.events.push(e);
    group.count++;
    group.from = e.at;
    group.sameText &&= textOf(e) === textOf(group.events[0]);
  }
  return groups;
}

/**
 * How long a pane had worked when it last finished, from the events newest first. None once
 * something was launched there since: that finish was another task's.
 */
export function workedFor(events: ActivityEvent[], host: string, pane: string): number | undefined {
  return events.find((e) => e.host === host && e.pane === pane && (e.kind === 'done' || e.kind === 'launch' || e.kind === 'agentLaunch'))?.worked;
}
