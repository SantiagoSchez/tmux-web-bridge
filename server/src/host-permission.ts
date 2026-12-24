// A pane that waits for a permission, as the hub reads its machine. The kit goes from 💬 to 🔨 with
// any tool of the pane, a subagent's included, while the menu still waits: there the screen decides,
// not the mark, and HostMonitor corrects the reading before it publishes it.

import { markedAgentOf } from '../../shared/agents.js';
import type { HostInfo, PaneInfo, SessionInfo } from '../../shared/types.js';

/** How long until a held pane whose screen shows no menu is looked at again: its agent may be redrawing it. */
export const REDRAW_MS = 150;
const redraw = () => new Promise<void>((resolve) => setTimeout(resolve, REDRAW_MS));

/** A reading of a machine's tmux, not published yet. */
export interface Reading {
  sessions: SessionInfo[];
  serverPid?: number;
}

/** A pane of a reading whose screen says whether it still waits. */
export interface PaneToRead {
  /** The pane as each space that shows its window lists it. */
  copies: PaneInfo[];
  /** The hub last published it as 💬, or the kit just told of its request: what it keeps when the screen cannot say. */
  held: boolean;
}

const panesOf = (sessions: SessionInfo[]): PaneInfo[] => sessions.flatMap((s) => s.windows.flatMap((w) => w.panes));

/**
 * The panes marked 🔨 to look at: those the hub last published as 💬 on the same tmux server, those
 * whose request the kit told of since (`asked`) and, after the hub starts or the machine comes back
 * with no sessions held, every one with an agent, so that a restart loses no waiting permission.
 */
export function panesToRead(reading: Reading, published: HostInfo, asked: ReadonlySet<string> = new Set()): PaneToRead[] {
  const first = published.status !== 'ok' && !published.sessions.length;
  const sameServer = published.serverPid == null || reading.serverPid == null || published.serverPid === reading.serverPid;
  const held = new Set(asked);
  if (sameServer) for (const pane of panesOf(published.sessions)) if (pane.state === 'attention') held.add(pane.id);
  const found = new Map<string, PaneToRead>();
  for (const pane of panesOf(reading.sessions)) {
    if (pane.state !== 'busy' || !(held.has(pane.id) || (first && markedAgentOf(pane)))) continue;
    const entry = found.get(pane.id);
    if (entry) entry.copies.push(pane);
    else found.set(pane.id, { copies: [pane], held: held.has(pane.id) });
  }
  return [...found.values()];
}

/**
 * Sets back to 💬, in the reading, the panes that still wait: their agent's menu is on the screen
 * (`capture`: the pane's, as `capture-pane -p -J` gives it), or the screen cannot say and the pane
 * is held (PaneToRead). A held one is let go only after a second look without the menu. Resolves with
 * whether any changed; the windows' and spaces' states are then stale.
 */
export async function holdPermissions(
  reading: Reading,
  published: HostInfo,
  capture: (pane: string) => Promise<string>,
  { asked, pause = redraw }: { asked?: ReadonlySet<string>; pause?: () => Promise<void> } = {},
): Promise<boolean> {
  const changed = await Promise.all(
    panesToRead(reading, published, asked).map(async ({ copies, held }) => {
      const agent = markedAgentOf(copies[0]!);
      /** Whether the menu is on the screen; null when it cannot be told. */
      const look = async () => (agent ? capture(copies[0]!.id).then((screen) => !!agent.parseChoices(screen), () => null) : null);
      let menu = await look();
      if (menu === false && held) {
        await pause();
        menu = await look();
      }
      const waits = menu ?? held;
      if (waits) for (const pane of copies) Object.assign(pane, { state: 'attention', icon: '💬' });
      return waits;
    }),
  );
  return changed.includes(true);
}
