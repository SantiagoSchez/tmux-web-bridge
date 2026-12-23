// Which pane of a tmux window a cell of the panel's terminal belongs to. The terminal shows
// the whole window from its top left corner (the panel's tmux client has no status line),
// so a link in a split window belongs to the pane under it, not to the selected one.

import { agentOf, AGENTS, markedAgentOf, type AgentProvider } from './agents.js';
import type { PaneInfo, WindowInfo } from './types.js';

/**
 * The pane at a cell (0-based column and row of the screen) of a terminal of cols × rows:
 * the active pane of a zoomed window, else the pane whose rectangle holds the cell.
 * Nothing on a border, or when the window does not fit (tmux then shows part of it, at an
 * offset the panel does not know).
 */
export function paneAt(window: WindowInfo, col: number, row: number, cols: number, rows: number): PaneInfo | undefined {
  if (!windowFits(window, cols, rows)) return undefined;
  return shownPanes(window).find((p) => col >= p.left && col < p.left + p.width && row >= p.top && row < p.top + p.height);
}

/** The panes the terminal shows: the active one alone in a zoomed window. */
function shownPanes(window: WindowInfo): PaneInfo[] {
  const zoomed = window.zoomed ? window.panes.find((p) => p.active) : undefined;
  return zoomed ? [zoomed] : window.panes;
}

/**
 * Whether the window fits a terminal of cols × rows. When it does not, tmux shows part of it at
 * an offset the panel does not know, so nothing on screen can be placed by the panes' geometry.
 */
export function windowFits(window: WindowInfo, cols: number, rows: number): boolean {
  const { width, height } = windowSize(window);
  return width <= cols && height <= rows;
}

/**
 * The window's size as tmux last reported it: the right and bottom edge of the panes the terminal
 * shows. Right after the terminal changes size it is still the old one, until the hub polls again.
 */
export function windowSize(window: WindowInfo): { width: number; height: number } {
  const shown = shownPanes(window);
  return { width: Math.max(0, ...shown.map((p) => p.left + p.width)), height: Math.max(0, ...shown.map((p) => p.top + p.height)) };
}

/**
 * What floats over a pane's terminal, in its bottom right corner: nothing, or the 🎤 (when dictation
 * is on) with the 📎 only on an agent that takes files. Scrolled back, the page buttons take the corner; a dictation
 * of the pane in progress keeps its 🎤 beside them, alone, so it can still be stopped or discarded.
 */
export function terminalActions(o: {
  host: string;
  pane: Pick<PaneInfo, 'id' | 'agent'>;
  scrolledBack: boolean;
  dictating: { phase: 'recording' | 'sending'; host: string; pane: string } | null;
}): { attach: boolean; beside: boolean } | null {
  if (!o.scrolledBack) return { attach: agentOf(o.pane)?.attach === true, beside: false };
  const here = o.dictating?.host === o.host && o.dictating.pane === o.pane.id;
  return here ? { attach: false, beside: true } : null;
}

/** A session id that can be typed into a command as it is. */
const SESSION_ID = /^[A-Za-z0-9_.][A-Za-z0-9_.-]*$/;

/**
 * A pane's session id if it can be resumed by it. It comes from the agents' hooks and from tmux
 * options, which any program on the machine can write: with other characters it is none.
 */
export function resumableSession(id: string | undefined): string | undefined {
  return id !== undefined && SESSION_ID.test(id) ? id : undefined;
}

/** How to resume the agent of a pane once it is closed (its session when the kit gave one, else the folder's last), or null without one. */
export function resumeCommand(pane: Pick<PaneInfo, 'path' | 'agentSession' | 'agent' | 'agentMark' | 'state'>): string | null {
  return markedAgentOf(pane)?.resume({ path: pane.path, session: resumableSession(pane.agentSession) }) ?? null;
}

/** How many of each agent some panes hold, in the order the panel knows the agents; a pane with none (`null`) counts for nothing. */
export function countAgents(agents: readonly (AgentProvider | null)[]): { agent: AgentProvider; count: number }[] {
  return AGENTS.flatMap((agent) => {
    const count = agents.filter((a) => a?.id === agent.id).length;
    return count ? [{ agent, count }] : [];
  });
}

/** The counts as a person says them: «un Claude», «2 Claude», «un Claude, un Antigravity y un Copilot»; empty for none. */
export function agentsPhrase(counts: readonly { agent: AgentProvider; count: number }[]): string {
  const parts = counts.map(({ agent, count }) => `${count === 1 ? 'un' : count} ${agent.shortName}`);
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} y ${parts[parts.length - 1]}` : (parts[0] ?? '');
}
