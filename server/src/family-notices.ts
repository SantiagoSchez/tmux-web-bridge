// Who hears of a finished turn in a family of agents (design D11 and D12). The turn of an agent that
// another one opened is written into that one, its orchestrator, instead of being pushed to the
// owner: the agents that finish while its input box is occupied share one notice, and the owner gets
// the push only when the orchestrator cannot be told. The turn of an orchestrator waits for the
// agents below it: it is sent a minute after the last one stops, unless it starts another turn.
// Questions and permissions never come here. All of it is in memory: a hub that restarts tells
// nothing of the turns it held, which stay unseen on the board.

import { familyOf, taskState, taskWindow, withLaunching } from '../../shared/board.js';
import { finishedNoticeText } from '../../shared/agent-messages.js';
import { agentOf } from '../../shared/agents.js';
import type { BoardTask } from '../../shared/types.js';
import { markTurnsSeen } from './actions.js';
import type { AgentMessenger } from './agent-messenger.js';
import { cardIn } from './agent-teams.js';
import type { HostMonitor, PaneContext, PaneTransition } from './host.js';

/** How often the notices that wait are looked at. */
const CHECK_MS = 2000;
/** How long a notice waits for the orchestrator's empty input box before the owner is told instead. */
const NOTICE_WAIT_MS = 10 * 60_000;
/** How long an orchestrator has to start a turn once none of its agents works. */
const WAKE_WAIT_MS = 60_000;
/** A turn asked about again within this, as by the kit and by the reading of its pane, is one turn. */
const SAME_TURN_MS = 15_000;

/** Sends the owner the push of a finished turn, with everything that may hold one back. */
export type TellOwner = (ctx: PaneContext) => Promise<unknown>;

/** Why the family keeps a turn from the owner now: its orchestrator is told, or it is not the last of its own. */
export type FamilyKept = 'orchestrator' | 'agents';

export interface FamilyNoticesDeps {
  hosts: Map<string, HostMonitor>;
  /** The board's cards. */
  tasks: () => readonly BoardTask[];
  messenger: Pick<AgentMessenger, 'typeNotice' | 'opening' | 'undecided'>;
  now?: () => number;
}

/** A finished turn the family has something to do with. */
interface Turn {
  /** `held` while the agents below work, `queued` for its orchestrator, `over` once dealt with. */
  phase: 'held' | 'queued' | 'over';
  kept: FamilyKept;
  /** Its pane, as last read. */
  ctx: PaneContext;
  serverPid: number | null;
  /** The pane's `since` when it was first asked about. */
  since: number | undefined;
  askedAt: number;
  queuedAt: number;
  /** Since when nothing below it works; null while something does. */
  quietSince: number | null;
  /** How the log names it. */
  title: string;
  /** Null once the owner has seen it. */
  owner: TellOwner | null;
  /** Its `[push]` line is written: it gets no other. */
  logged?: true;
}

/** What a held turn waits for: its agents, or the owner's decision on an opening. */
type Waiting = 'agents' | 'decision';

/** What the `[push]` line of a held turn says after «no se envía, ». */
const HELD_LOG: Record<Waiting, string> = {
  agents: 'los agentes que abrió siguen trabajando',
  decision: 'una apertura que pidieron él o sus agentes espera tu decisión',
};

/** What the `[push]` line of a waiting turn says when its pane starts another one. */
const againLog = (state: string | null) => (state === 'busy' ? 'su agente vuelve a trabajar' : 'su agente pregunta');
const CLOSED_LOG = 'su ventana se ha cerrado';
const SEEN_LOG = 'ya se ha visto';

/** Where a notice is typed. */
type Orchestrator = { host: string; pane: string; serverPid: number };

const keyOf = (ctx: PaneContext) => `${ctx.host.id}:${ctx.pane.id}`;
const serverOf = (ctx: PaneContext) => ctx.host.snapshot.serverPid ?? null;
/** The states of a pane that started another turn. */
const worksAgain = (state: string | null) => state === 'busy' || state === 'question' || state === 'attention';

export class FamilyNotices {
  private readonly now: () => number;
  /** By machine and pane: a pane has one finished turn at a time. */
  private readonly turns = new Map<string, Turn>();
  private running: Promise<void> | null = null;
  private again = false;
  private timer: NodeJS.Timeout | null = null;

  constructor(private readonly deps: FamilyNoticesDeps) {
    this.now = deps.now ?? Date.now;
  }

  /** Looks every few seconds until stop(). */
  start(): void {
    this.timer ??= setInterval(() => this.wake(), CHECK_MS);
    this.timer.unref?.();
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  /** Something changed: look now. A failure is logged, never left unhandled. */
  wake(): void {
    this.check().catch((err: Error) => console.warn(`[agentes] los avisos de fin de turno fallaron: ${err.message}`));
  }

  /** Resolves once no check is running. */
  async idle(): Promise<void> {
    while (this.running) await this.running.catch(() => {});
  }

  /** A pane that works again, or asks something, has no finished turn any more. */
  onTransition(t: PaneTransition): void {
    if (worksAgain(t.to)) this.drop(`${t.host.id}:${t.pane.id}`, againLog(t.to));
    if (this.turns.size) this.wake();
  }

  /**
   * Asked for each finished turn before it is pushed. Null: the family has nothing to do with it,
   * or cannot tell its orchestrator, and the caller pushes it as any other. Else the family has it,
   * and `owner` is called if the owner is to hear after all. A null `owner`: the owner saw it.
   */
  async finished(ctx: PaneContext, owner: TellOwner | null, title: string): Promise<FamilyKept | null> {
    const first = this.cardOf(ctx);
    // The agents below as they are now: one just given work may not have been read since.
    if (first) await this.refresh(this.below(first).map((t) => t.host).filter((h) => h !== ctx.host.id));

    const key = keyOf(ctx);
    const known = this.turns.get(key);
    const now = this.now();
    // Seen at the terminal: the caller writes the line of the notice that says so.
    if (known && !owner) known.logged = true;
    if (known && known.serverPid === serverOf(ctx) && now - known.askedAt < SAME_TURN_MS && (ctx.pane.state !== 'done' || ctx.pane.since === known.since)) {
      // The kit's words, when they come after the reading of the pane.
      if (owner && known.owner) known.owner = owner;
      return known.kept;
    }
    if (known && known.since !== ctx.pane.since) this.drop(key, known.serverPid === serverOf(ctx) ? 'su agente ha terminado otro turno' : CLOSED_LOG);
    else this.turns.delete(key);
    const card = this.cardOf(ctx);
    if (!card) return null;
    const turn = { ctx, serverPid: serverOf(ctx), since: ctx.pane.since, askedAt: now, queuedAt: now, quietSince: null, title, owner };
    // An orchestrator the owner saw has nothing to hold, unless it is to be told to one above.
    const wait = owner || card.parent ? this.awaited(card) : null;
    if (wait) {
      const held: Turn = { ...turn, phase: 'held', kept: 'agents' };
      this.turns.set(key, held);
      this.unsent(held, HELD_LOG[wait]);
      return 'agents';
    }
    if (!this.orchestratorOf(card)) return null;
    this.turns.set(key, { ...turn, phase: 'queued', kept: 'orchestrator' });
    this.wake();
    return 'orchestrator';
  }

  /** One look at what waits. Never two at a time. */
  check(): Promise<void> {
    if (this.running) {
      this.again = true;
      return this.running;
    }
    this.running = (async () => {
      do {
        this.again = false;
        await this.pass();
      } while (this.again);
    })().finally(() => {
      this.running = null;
    });
    return this.running;
  }

  private async pass(): Promise<void> {
    if (!this.turns.size) return;
    // Read before they are named: one may work again by now.
    await this.refresh([...this.turns.values()].filter((t) => t.phase === 'queued').map((t) => t.ctx.host.id));
    for (const [key, turn] of this.turns) {
      if (turn.phase !== 'over') this.look(key, turn);
      else if (this.now() - turn.askedAt >= SAME_TURN_MS) this.turns.delete(key);
    }
    for (const [key, turn] of [...this.turns]) if (turn.phase === 'held' && this.turns.get(key) === turn) await this.release(turn);
    await this.tellOrchestrators();
  }

  /** Takes what its pane shows now: another turn, a turn seen, or no pane. */
  private look(key: string, turn: Turn): void {
    const host = this.deps.hosts.get(turn.ctx.host.id);
    if (!host) return this.drop(key, 'su máquina ya no está en el panel');
    const { status, serverPid = null } = host.snapshot;
    if (status !== 'ok') return;
    // Another tmux server: its pane ids name other panes.
    if (serverPid !== turn.serverPid) return this.drop(key, CLOSED_LOG);
    const ctx = host.findPane(turn.ctx.pane.id);
    // A closed window leaves nothing to show the owner.
    if (!ctx) return this.spare(turn, CLOSED_LOG);
    turn.ctx = ctx;
    if (worksAgain(ctx.pane.state)) this.drop(key, againLog(ctx.pane.state));
    else if (ctx.pane.state === 'idle') this.spare(turn, SEEN_LOG);
  }

  /** The one `[push]` line of a turn the owner is not sent, by the first thing that keeps it from them. */
  private unsent(turn: Turn, why: string): void {
    if (!turn.owner || turn.logged || turn.phase === 'over') return;
    turn.logged = true;
    console.log(`[push] ${turn.title}: no se envía, ${why}`);
  }

  /** The owner is not to hear of a turn any more; its orchestrator may still be told. */
  private spare(turn: Turn, why: string): void {
    this.unsent(turn, why);
    turn.owner = null;
  }

  /** Forgets the turn of a pane, if it has one. */
  private drop(key: string, why: string): void {
    const turn = this.turns.get(key);
    if (turn) this.unsent(turn, why);
    this.turns.delete(key);
  }

  /** A held turn: sent on once nothing below it has worked for a minute. */
  private async release(turn: Turn): Promise<void> {
    const card = this.cardOf(turn.ctx);
    if (card && (turn.owner || card.parent)) {
      if (this.awaited(card)) {
        turn.quietSince = null;
        return;
      }
      turn.quietSince ??= this.now();
      if (this.now() - turn.quietSince < WAKE_WAIT_MS) return;
      if (this.orchestratorOf(card)) {
        turn.phase = 'queued';
        turn.queuedAt = this.now();
        return;
      }
    }
    await this.giveUp(turn);
  }

  private async tellOrchestrators(): Promise<void> {
    const waiting = new Map<string, { to: Orchestrator; turns: [string, Turn][] }>();
    for (const [key, turn] of [...this.turns]) {
      // One handled before it in this loop may have taken long enough for it to work again.
      if (turn.phase !== 'queued' || this.turns.get(key) !== turn) continue;
      const card = this.cardOf(turn.ctx);
      const to = card && this.orchestratorOf(card);
      if (!to || this.now() - turn.queuedAt >= NOTICE_WAIT_MS) {
        await this.giveUp(turn);
        continue;
      }
      const at = `${to.host}:${to.pane}`;
      const group = waiting.get(at) ?? { to, turns: [] };
      group.turns.push([key, turn]);
      waiting.set(at, group);
    }
    for (const { to, turns } of waiting.values()) await this.tell(to, turns);
  }

  /** One notice for all the agents of an orchestrator that finished; their turns then count as seen. */
  private async tell(to: Orchestrator, turns: [string, Turn][]): Promise<void> {
    const named = turns.map(([, { ctx }]) => ({ host: ctx.host.id, space: ctx.session.name, windowName: ctx.window.name, pane: ctx.pane.id }));
    const typed = await this.deps.messenger.typeNotice(to, finishedNoticeText(named));
    if (typed === 'waits') return;
    const seen = new Map<HostMonitor, string[]>();
    for (const [key, turn] of turns) {
      // It may work again since: its turn is no longer the one told.
      if (this.turns.get(key) !== turn) continue;
      if (typed === 'gone') {
        await this.giveUp(turn);
        continue;
      }
      this.unsent(turn, 'se ha avisado al agente que la abrió');
      turn.phase = 'over';
      const host = this.deps.hosts.get(turn.ctx.host.id);
      if (host && turn.ctx.pane.state === 'done') seen.set(host, [...(seen.get(host) ?? []), turn.ctx.pane.id]);
    }
    await Promise.all(
      [...seen].map(([host, panes]) => markTurnsSeen(host, panes).catch((err: Error) => console.warn(`[agentes] ${host.id} ${panes.join(' ')}: ${err.message}`))),
    );
  }

  /** The turn goes back to the owner, unless seen. */
  private async giveUp(turn: Turn): Promise<void> {
    turn.phase = 'over';
    try {
      await turn.owner?.(turn.ctx);
    } catch (err) {
      console.warn(`[push] ${turn.title}: ${(err as Error).message}`);
    }
  }

  private async refresh(hosts: string[]): Promise<void> {
    await Promise.all([...new Set(hosts)].map((id) => this.deps.hosts.get(id)?.refresh().catch(() => {})));
  }

  /** The card whose agent is in a pane; none for another agent of a launched card's window. */
  private cardOf({ host, window, pane }: PaneContext): BoardTask | undefined {
    const { serverPid } = host.snapshot;
    if (serverPid === undefined) return undefined;
    const card = cardIn(this.deps.tasks(), { host: host.id, serverPid, window: window.id });
    if (!card || card.origin.kind === 'session') return card;
    const own = window.panes.find((p) => p.id === card.window?.pane);
    return own && own.id !== pane.id && agentOf(own) ? undefined : card;
  }

  private below(card: BoardTask): BoardTask[] {
    return familyOf(this.deps.tasks(), card.id).filter((t) => t.id !== card.id);
  }

  /** The pane of the agent that opened a card's, while it can be told: connected, its window there with its agent. */
  private orchestratorOf(card: BoardTask): Orchestrator | null {
    const parent = card.parent && this.deps.tasks().find((t) => t.id === card.parent!.task);
    const host = parent && this.deps.hosts.get(parent.host);
    if (!parent || !host) return null;
    const found = taskWindow(parent, host.snapshot);
    const pane = found && [found.pane, ...found.window.panes].find((p) => p && agentOf(p)?.messages);
    return pane ? { host: parent.host, pane: pane.id, serverPid: parent.window!.serverPid! } : null;
  }

  /**
   * What is still to come below a card, or null. `agents`: an agent of its family works or is being
   * launched, a turn of one is not dealt with yet, or a window is being opened for a message of
   * theirs. `decision`, with none of that: an opening that it or one of them asked for waits for
   * the owner.
   */
  private awaited(card: BoardTask): Waiting | null {
    const below = this.below(card);
    const ids = new Set(below.map((t) => t.id));
    const pending = [...this.turns.values()].some((turn) => turn.phase !== 'over' && ids.has(this.cardOf(turn.ctx)?.id ?? ''));
    const family = [card, ...below].flatMap(({ host, window }) => (window?.serverPid == null ? [] : [{ host, serverPid: window.serverPid, window: window.window }]));
    if (pending || below.some((t) => this.works(t)) || family.some((from) => this.deps.messenger.opening(from))) return 'agents';
    return family.some((from) => this.deps.messenger.undecided(from)) ? 'decision' : null;
  }

  private works(card: BoardTask): boolean {
    const machine = this.deps.hosts.get(card.host)?.snapshot;
    const state = withLaunching(card, taskState(card, machine), this.now())?.state;
    if (state === 'working' || state === 'launching') return true;
    // Another agent of its window asks while its own works.
    return !!taskWindow(card, machine)?.window.panes.some((p) => agentOf(p) && p.state === 'busy');
  }
}
