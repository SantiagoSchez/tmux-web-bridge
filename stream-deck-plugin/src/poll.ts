import type { HubStatus, StatusAccount, StatusMachine, StatusPane } from '../../shared/types.js';

// What the keys know of the hub, from the answers of GET /api/status. Pure: the poller
// (poller.ts) feeds it its events and re-renders the keys when the view changes.

/** Without a good answer for this long, the keys say the hub cannot be reached. */
export const OFFLINE_AFTER_MS = 5_000;

/** A pane as the plugin takes it: a hub older than the plugin does not name its agent nor give its palette. */
export type PluginPane = Omit<StatusPane, 'agent' | 'palette'> & { agent?: StatusPane['agent']; palette?: StatusPane['palette'] };
export type PluginMachine = Omit<StatusMachine, 'panes'> & { panes: PluginPane[] };
/** An account as the plugin takes it: a hub older than the plugin does not name its agent, and the account is Claude Code's. */
export type PluginAccount = Omit<StatusAccount, 'agent'> & { agent?: StatusAccount['agent'] };

/**
 * A status answer as the plugin takes it: a hub older than the plugin leaves out fields it added
 * (`accounts`, each account's and each pane's `agent`, and each machine's `load`, which is optional already).
 */
export type PluginStatus = Omit<HubStatus, 'accounts' | 'machines'> & { accounts?: PluginAccount[]; machines: PluginMachine[] };

export type PollView =
  | { kind: 'unset' } // no address or no token
  | { kind: 'connecting' } // set up, no answer yet
  | { kind: 'unauthorized' } // the hub answered 401
  | { kind: 'offline' } // no good answer for OFFLINE_AFTER_MS
  | { kind: 'ok'; status: PluginStatus };

export type PollEvent = { t: 'answer'; status: PluginStatus } | { t: 'unauthorized' } | { t: 'failed' };

export interface Poll {
  view: PollView;
  /** The last good answer, or when the keys were set up (epoch ms). */
  lastGood: number;
}

/** The poll when the plugin starts or its global settings change. */
export function startPoll(configured: boolean, now: number): Poll {
  return { view: configured ? { kind: 'connecting' } : { kind: 'unset' }, lastGood: now };
}

export function nextPoll(p: Poll, ev: PollEvent, now: number): Poll {
  switch (ev.t) {
    case 'answer':
      return { view: { kind: 'ok', status: ev.status }, lastGood: now };
    case 'unauthorized':
      return { ...p, view: { kind: 'unauthorized' } };
    case 'failed':
      // A lost request does not hide the status, and a refused token stays the reason.
      if (p.view.kind === 'unauthorized' || now - p.lastGood < OFFLINE_AFTER_MS) return p;
      return { ...p, view: { kind: 'offline' } };
  }
}
