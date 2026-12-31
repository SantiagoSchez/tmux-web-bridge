// The words twb uses for a tmux window, by what runs in it at that moment: «agente» or «terminal».
// Both are masculine, so the articles around them do not change. Plain functions: imported by
// server and web.

import { markedAgentOf } from './agents.js';
import type { PaneInfo } from './types.js';

type Panes = readonly Pick<PaneInfo, 'agent' | 'agentMark' | 'state'>[];

/** Whether a window holds an agent: one of its panes runs one or is marked with one, or shows an agent's state (any but ssh). */
export function holdsAgent(panes: Panes): boolean {
  return panes.some((p) => markedAgentOf(p) !== null || (p.state !== null && p.state !== 'ssh'));
}

/** What a text calls a window with those panes. */
export function windowNoun(panes: Panes): 'agente' | 'terminal' {
  return holdsAgent(panes) ? 'agente' : 'terminal';
}

/** How many of those windows are agents and how many terminals («2 agentes y 1 terminal»), leaving out the kind there is none of. */
export function windowCountText(windows: readonly { panes: Panes }[]): string {
  const agents = windows.filter((w) => holdsAgent(w.panes)).length;
  const terminals = windows.length - agents;
  const counted = (n: number, one: string, many: string) => (n ? [`${n} ${n === 1 ? one : many}`] : []);
  return [...counted(agents, 'agente', 'agentes'), ...counted(terminals, 'terminal', 'terminales')].join(' y ');
}
