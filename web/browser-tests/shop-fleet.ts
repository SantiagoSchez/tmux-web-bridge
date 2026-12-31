// The fleet the tests of the messages between agents start from: the agents of a shop and what they
// write to each other.

import type { AgentMail, AgentMessage, AgentRef, BoardTask, HostInfo, PaneState } from '../../shared/types';
import { card, machine, space, win, type Fleet } from './panel';

/** The agents of the shop, each in a window of `linux-box` named after it, and a card for each but those in `without`. */
export function shop(does: Partial<Record<'checkout' | 'tests' | 'docs', PaneState>> = {}, without: string[] = []): Fleet & { tasks: BoardTask[] } {
  const states = { checkout: 'busy', tests: 'idle', docs: 'idle', ...does } as const;
  const windows = Object.entries(states).map(([name, state], i) => {
    const made = win(`@${i + 1}`, i + 1, name, { agent: 'claude', state });
    made.panes[0]!.since = Date.now() - 5 * 60_000;
    return made;
  });
  const linux = machine('linux-box', 1111, [space('$1', 'shop', 1, windows)]);
  const tasks = windows.filter((w) => !without.includes(w.name)).map((w) => card(w.name, linux, w.id));
  return { hosts: [linux], order: [['linux-box', 'shop']], tasks };
}

/** The agent in the window named `name` of one of `hosts`, as one end of a message. */
export function end({ hosts }: Fleet, name: string): AgentRef {
  const all = hosts.flatMap((host: HostInfo) => host.sessions.flatMap((s) => s.windows.map((w) => ({ host, s, w }))));
  const { host, s, w } = all.find((x) => x.w.name === name)!;
  return { host: host.id, hostName: host.name, space: s.name, window: w.id, windowName: w.name, pane: w.panes[0]!.id, agent: 'claude', serverPid: host.serverPid! };
}

/** A message that waits for the owner, sent a minute ago. */
export function message(fleet: Fleet, id: number, from: string, to: string, more: Partial<AgentMessage> = {}): AgentMessage {
  return { id, at: Date.now() - 60_000, from: end(fleet, from), to: end(fleet, to), text: `Un recado para ${to}`, status: 'pending', ...more };
}

/** The fleet with these messages waiting. */
export const writing = <T extends Fleet>(fleet: T, ...agentMessages: AgentMessage[]): T => ({ ...fleet, agentMessages });

/** A message delivered a little over three minutes ago, as the hub sends it to be shown: its text already without marks. */
export function mail(fleet: Fleet, id: number, from: string, to: string, more: Partial<AgentMail> = {}): AgentMail {
  return { id, at: Date.now() - 10 * 60_000, endedAt: Date.now() - 200_000, from: end(fleet, from), to: end(fleet, to), text: `Un recado para ${to}`, status: 'delivered', ...more };
}

/** One accepted and not delivered yet. */
export const accepted = (fleet: Fleet, id: number, from: string, to: string, more: Partial<AgentMail> = {}): AgentMail =>
  mail(fleet, id, from, to, { status: 'accepted', endedAt: undefined, decidedAt: Date.now() - 60_000, ...more });

/** The fleet with these messages on its agents. */
export const carrying = <T extends Fleet>(fleet: T, ...agentMail: AgentMail[]): T => ({ ...fleet, agentMail });
