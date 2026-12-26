// A pane that waits for a permission, as the hub reads its machine. The kit goes from 💬 to 🔨 with
// any tool of the pane, a subagent's included, while the menu still waits: there the screen decides,
// not the mark, and HostMonitor corrects the reading before it publishes it.

import { markedAgentOf } from '../../shared/agents.js';
import type { HostInfo, PaneInfo, SessionInfo } from '../../shared/types.js';

/** How long until a pane whose screen shows no menu is looked at again: its agent may be redrawing it. */
export const REDRAW_MS = 150;
export const redraw = () => new Promise<void>((resolve) => setTimeout(resolve, REDRAW_MS));

/** A reading of a machine's tmux, not published yet. */
export interface Reading {
  sessions: SessionInfo[];
  serverPid?: number;
}

/** What the hub knows of a machine's panes besides what it last published of it. */
export interface Known {
  /** The panes whose permission request the kit told of since the last reading. */
  asked?: ReadonlySet<string>;
  /** The panes with a permission notice open for this reading's tmux server: a first reading holds them. */
  noticed?: Iterable<string>;
  /** The panes whose screen could not tell the readings before (Held.unread). */
  unread?: ReadonlySet<string>;
}

/** What a reading left once its panes were looked at. */
export interface Held {
  /** Whether any pane went back to 💬: the windows' and spaces' states are then stale. */
  changed: boolean;
  /** The panes published as the kit marked them because their screen could not tell, for the next reading. */
  unread: Set<string>;
  /** Those of `unread` now found waiting: they did already, so it is no change to tell of. */
  late: Set<string>;
}

/** A pane of a reading whose screen says whether it still waits. */
export interface PaneToRead {
  /** The pane as each space that shows its window lists it. */
  copies: PaneInfo[];
  /** The hub knows it waited: what it keeps when the screen cannot say. */
  held: boolean;
  /** Read only because an earlier reading could not tell. */
  late: boolean;
}

const panesOf = (sessions: SessionInfo[]): PaneInfo[] => sessions.flatMap((s) => s.windows.flatMap((w) => w.panes));

/**
 * The panes marked 🔨 to look at: those the hub last published as 💬 on the same tmux server, those
 * whose request the kit told of since and, after the hub starts or the machine comes back with no
 * sessions held, every one with an agent or a permission notice open, so that a restart loses no
 * waiting permission. Plus those an earlier reading could not tell of.
 */
export function panesToRead(reading: Reading, published: HostInfo, { asked, noticed = [], unread }: Known = {}): PaneToRead[] {
  const first = published.status !== 'ok' && !published.sessions.length;
  const sameServer = published.serverPid == null || reading.serverPid == null || published.serverPid === reading.serverPid;
  const held = new Set(asked);
  if (sameServer) for (const pane of panesOf(published.sessions)) if (pane.state === 'attention') held.add(pane.id);
  // Not by `sameServer`: the notices are already those of this reading's server.
  if (first) for (const id of noticed) held.add(id);
  const found = new Map<string, PaneToRead>();
  for (const pane of panesOf(reading.sessions)) {
    const left = sameServer && !!unread?.has(pane.id);
    if (pane.state !== 'busy' || !(held.has(pane.id) || left || (first && markedAgentOf(pane)))) continue;
    const entry = found.get(pane.id);
    if (entry) entry.copies.push(pane);
    else found.set(pane.id, { copies: [pane], held: held.has(pane.id), late: left && !held.has(pane.id) });
  }
  return [...found.values()];
}

/**
 * Sets back to 💬, in the reading, the panes that still wait: their agent's menu is on the screen
 * (`capture`: the pane's, as `capture-pane -p -J` gives it), or the screen cannot say and the pane
 * is held (PaneToRead). One is let go only after a second look without the menu.
 */
export async function holdPermissions(
  reading: Reading,
  published: HostInfo,
  capture: (pane: string) => Promise<string>,
  { pause = redraw, ...known }: Known & { pause?: () => Promise<void> } = {},
): Promise<Held> {
  const result: Held = { changed: false, unread: new Set(), late: new Set() };
  await Promise.all(
    panesToRead(reading, published, known).map(async ({ copies, held, late }) => {
      const { id } = copies[0]!;
      const agent = markedAgentOf(copies[0]!);
      /** Whether the menu is on the screen; null when it cannot be told. */
      const look = async () => (agent ? capture(id).then((screen) => !!agent.parseChoices(screen), () => null) : null);
      let menu = await look();
      if (menu === false) {
        await pause();
        menu = await look();
      }
      if (menu === null && !held) result.unread.add(id);
      if (!(menu ?? held)) return;
      for (const pane of copies) Object.assign(pane, { state: 'attention', icon: '💬' });
      result.changed = true;
      if (late) result.late.add(id);
    }),
  );
  return result;
}
