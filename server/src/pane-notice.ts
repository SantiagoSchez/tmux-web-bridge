// What a pane's notice depends on, and when it is resolved (see open-notices.ts).

import { markedAgentOf } from '../../shared/agents.js';
import type { HostInfo, PaneInfo, PaneState } from '../../shared/types.js';
import type { NoticeAbout, PaneNotice } from './push.js';

/** What a pane's notice can be about. */
export type AlertState = 'question' | 'attention' | 'done';

/**
 * The state the notice of `alert` waits on, from the reading of its pane taken as it is sent. It is
 * the alert's own, except for a finished turn whose pane already shows 🤖 in a good reading: tmux
 * had it in front, so it never gets the ✅ to wait on.
 */
export function noticeState(alert: AlertState, paneState: PaneState | null, status: HostInfo['status']): PaneState {
  return alert === 'done' && status === 'ok' && paneState === 'idle' ? 'idle' : alert;
}

/** A question and a permission request turn into each other while they wait for the same answer. */
const asks = (state: PaneState | null): boolean => state === 'question' || state === 'attention';

/**
 * A permission request whose pane shows 🔨: the kit marks that with any tool of the pane, a subagent's
 * included, while the menu still waits. The mark alone says nothing; the screen does.
 */
const inDoubt = (state: PaneState, shown: PaneState | null): boolean => state === 'attention' && shown === 'busy';

/** The notice's pane in a reading of its machine. A pane id names a pane only on the tmux server that gave it: on another one, the pane is gone. */
function paneOf(host: HostInfo, { pane, serverPid }: PaneNotice): PaneInfo | undefined {
  if (serverPid != null && host.serverPid != null && serverPid !== host.serverPid) return undefined;
  return host.sessions.flatMap((s) => s.windows.flatMap((w) => w.panes)).find((p) => p.id === pane);
}

/**
 * Whether a pane no longer waits for the owner: its machine left the panel (`host` undefined), the pane
 * is gone, or it shows another state than the notice's, unless both ask something or the state is in
 * doubt (PaneNoticeWatch reads the screen then). A machine without a good reading resolves nothing: the
 * hub does not know what it shows.
 */
export function paneResolved(about: PaneNotice, host: HostInfo | undefined): boolean {
  if (!host) return true;
  if (host.status !== 'ok') return false;
  const found = paneOf(host, about);
  if (!found) return true;
  return found.state !== about.state && !inDoubt(about.state, found.state) && !(asks(found.state) && asks(about.state));
}

/** How long a screen that still shows the menu, or cannot be read, waits to be read again. */
const LOOK_AGAIN = 5_000;

export interface PaneNoticeDeps {
  /** The hub's reading of a machine; undefined once it left the panel. */
  host(id: string): HostInfo | undefined;
  /** The screen of a pane, as `capture-pane -p -J` gives it. */
  capture(host: string, pane: string): Promise<string>;
  /** Resolves the open notices `resolved` names (PushService.settle). */
  settle(resolved: (about: NoticeAbout) => boolean): void;
  /** Whether the notice of this very `about` still waits. */
  isOpen(about: NoticeAbout): boolean;
  /** Runs `run` after `ms`, without holding the process open. */
  after?(ms: number, run: () => void): void;
}

/**
 * Applies the pane's rule to the open notices and, while one is in doubt, reads its screen until the
 * menu is gone. A doubt starts as the machine changes, or as the notice is recorded, since no later
 * change may come.
 */
export class PaneNoticeWatch {
  /** The notices in doubt, each with the check that looks at it: one that ends is taken out. */
  private readonly checks = new Map<PaneNotice, object>();

  constructor(private readonly deps: PaneNoticeDeps) {}

  /** A machine has a new reading: resolves what it answers. */
  hostChanged(info: HostInfo): void {
    this.deps.settle((about) => about.kind === 'pane' && about.host === info.id && this.follow(about, info));
  }

  /** Whether a notice just recorded is resolved already (PushService.resolvedPane). */
  resolved(about: PaneNotice): boolean {
    return this.follow(about, this.deps.host(about.host));
  }

  /** The pane's rule on a reading of its machine, starting or ending the check of its doubt. */
  private follow(about: PaneNotice, host: HostInfo | undefined): boolean {
    if (!this.doubted(about, host)) {
      this.checks.delete(about);
      return paneResolved(about, host);
    }
    if (!this.checks.has(about)) {
      const check = {};
      this.checks.set(about, check);
      void this.look(about, check);
    }
    return false;
  }

  /** Whether only the screen can say: a machine without a good reading is not asked. */
  private doubted(about: PaneNotice, host: HostInfo | undefined): boolean {
    if (host?.status !== 'ok') return false;
    const found = paneOf(host, about);
    return !!found && inDoubt(about.state, found.state);
  }

  /** Reads the screen of a notice in doubt: with no menu on it, the notice is resolved. */
  private async look(about: PaneNotice, check: object): Promise<void> {
    if (!this.stillLooking(about, check)) return;
    const screen = await this.deps.capture(about.host, about.pane).catch(() => null);
    // What was read says nothing of a doubt that ended meanwhile.
    if (!this.stillLooking(about, check)) return;
    const pane = paneOf(this.deps.host(about.host)!, about)!;
    const agent = markedAgentOf(pane);
    if (screen !== null && agent && !agent.parseChoices(screen)) {
      this.checks.delete(about);
      this.deps.settle((a) => a === about);
      return;
    }
    const after = this.deps.after ?? ((ms: number, run: () => void) => void setTimeout(run, ms).unref());
    after(LOOK_AGAIN, () => void this.look(about, check));
  }

  /** Whether `check` is still the one of a notice that waits in doubt; if not, it ends. */
  private stillLooking(about: PaneNotice, check: object): boolean {
    if (this.checks.get(about) !== check) return false;
    const still = this.deps.isOpen(about) && this.doubted(about, this.deps.host(about.host));
    if (!still) this.checks.delete(about);
    return still;
  }
}
