// The agents' messages, from the kit's twb-agent.sh to the receiving agent: takes a message
// from a machine (named by its agent token, never by the request), checks its sender is a pane of
// an agent that takes messages (Claude Code, Antigravity or Copilot CLI) and its receiver is one too,
// named by its pane or by its session and window, or a window twb can open. It lets it through by a
// rule between their spaces or by the sender's team permission (agent-teams.ts), or asks the owner
// (the panel and a push), and delivers it at once, even
// to a working agent and over whatever its input box holds, which is lost; only a pane that asks its
// owner something, in copy mode or with no input box holds it. For an accepted message whose window
// is not there, never opened or closed since, it opens one first (agent-window.ts), one at most per
// message, and starts the machine's agent in it with the message as its prompt (agent-start.ts):
// that one is never pasted, and is delivered once its agent is seen to take it. No look at what
// waits lasts as long as a start. A message that ends without delivery sends its sender a notice
// from twb, which never empties a box nor opens a window. An automation writes the same way, with
// nothing to ask, answer or notify: its message is accepted as it is added (sendFromAutomation),
// and it follows its agent (follow). The rules of the states live in shared/agent-messages.ts.

import {
  agentAddress,
  agentEnd,
  agentNamed,
  anotherAgents,
  checkAgentTarget,
  checkAgentText,
  decideMessage,
  deliveredText,
  endSearch,
  launchNoticeText,
  expireMessage,
  findAgentWindow,
  fromAutomation,
  noticeTo,
  openedLater,
  openedWorktree,
  otherServer,
  ownWindow,
  readWindows,
  receiverWindows,
  seenEnd,
  noticeText,
  pasteSafe,
  parseAgentAddress,
  plainName,
  ruleMatches,
  tooManyWaiting,
  AGENT_WAITING_MAX,
  AGENT_WAIT_MS,
  type WindowReading,
} from '../../shared/agent-messages.js';
import { agentById, agentOf, inputBoxFree, type AgentProvider } from '../../shared/agents.js';
import { stillOpens } from '../../shared/board-messages.js';
import { spaceName } from '../../shared/launch.js';
import type {
  ActivityEvent,
  AgentDecision,
  AgentFailure,
  AgentInfo,
  AgentLaunch,
  AgentList,
  AgentMessage,
  AgentNoticeStatus,
  AgentOpenedIn,
  AgentRef,
  AgentReplyRequest,
  AgentSendRequest,
  AgentSendResult,
  AgentStatusResult,
  AgentTarget,
  AgentTeam,
  AgentWindowOpening,
  AutomationSender,
  BoardTask,
  HostInfo,
  PaneInfo,
  PaneState,
  PushPayload,
  SessionInfo,
} from '../../shared/types.js';
import { closeWindow, type MachineFolders } from './actions.js';
import { holdsAgent, windowCountText } from '../../shared/vocabulary.js';
import { atNumber, numberOfWindow, parseSpaceNumber, spaceOfAgent, type ListedSpace, type SpaceNumber, type SpaceRef } from '../../shared/space-order.js';
import type { AgentLaunchStore, AgentMessageStore, AgentRuleStore, WindowRef } from './agent-store.js';
import { AgentStartError, startAgent, START_LIMITS, WINDOW_CLOSED, type StartOptions } from './agent-start.js';
import type { AgentTeams } from './agent-teams.js';
import type { PaneLocks } from './answers.js';
import { foldersNamed, openAgentWindow } from './agent-window.js';
import type { HostMonitor } from './host.js';
import { fittedPush, type PushService } from './push.js';
import { pasteIntoBox } from './paste.js';
import { hostTargets, taskCommand } from './tasks.js';

/** How often the messenger looks at what waits: expiries, deliveries and notices. */
const CHECK_MS = 2000;
/**
 * After a paste into a pane, the next one waits this long, one check: an agent that has not taken
 * the Enter yet still shows the message, and the next delivery would empty it.
 */
const COOLDOWN_MS = 2000;
/** How long a send waits for a machine's folders: under the 10 s the kit gives the whole request. */
const TARGETS_MS = 6000;
/** How long an agent may take to start in a window twb opened for a message: its shell, then itself. */
const START_MS = START_LIMITS.shell + START_LIMITS.agent;
/** The states only an agent given its prompt shows: one still asking whether it trusts the folder may show `idle`. */
const WORKING: (PaneState | null)[] = ['busy', 'question', 'attention', 'done'];
/** How long the windows of a restarted tmux server have to come back (tmux-continuum) before one is opened. */
const RESTORE_MS = 30_000;
/** How many open sessions and folders a refusal names. */
const NAMES_IN_REFUSAL = 40;
/** The most characters of a message its notification shows. */
const NOTICE_TEXT_MAX = 1000;
const NOT_STARTED = 'El terminal se abrió, pero su agente no arrancó';
const CLOSED = 'El agente que twb abrió para el mensaje se cerró';
const LEFT = 'El agente se cerró sin que se viera que tomaba el mensaje';

/** A refusal of a kit's request, with the HTTP status the route answers. */
export class AgentError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 404 | 409,
  ) {
    super(message);
  }
}

/** What the messenger needs from the rest of the hub. */
export interface MessengerDeps {
  hosts: Map<string, HostMonitor>;
  messages: AgentMessageStore;
  rules: AgentRuleStore;
  /** Which machines hold an agent token, so their agents can reply. */
  tokens: { has(host: string): boolean };
  /** A machine's added folders and command: where a window for a message opens, and what starts there. */
  machineFolders: (host: HostMonitor) => MachineFolders;
  push: Pick<PushService, 'send'>;
  activity: { add(e: Omit<ActivityEvent, 'id' | 'at'>): ActivityEvent };
  /** The panes the board is answering or writing to: a paste waits its turn. */
  locks: PaneLocks;
  /** The orchestrators' team permissions; without them every message asks, as with no permission. */
  teams?: Pick<AgentTeams, 'covers' | 'grant' | 'onGrant' | 'opened' | 'room'>;
  /** The agents' launches: their agents may reply to them, and a launch that opens nothing is told here. */
  launches?: Pick<AgentLaunchStore, 'get' | 'list' | 'update'>;
  /** A window was opened for a message of the agent in `parent`: the board ties their cards. */
  tie?: (child: WindowRef, parent: WindowRef) => void;
  /** twb opened a space for a message: it goes next to the sender's in the list (SpaceOrder.placeAfter). */
  placeSpace?: (space: SpaceRef, parent: SpaceRef) => void;
  /** Every machine's spaces as the panel lists and numbers them now (listSpaces). */
  listed: () => ListedSpace[];
  now?: () => number;
  /** The clock and the limits of the start of an agent (tests run them ahead). */
  start?: Pick<StartOptions, 'clock' | 'limits'>;
  /** How long a pane rests between two pastes (tests pass 0). */
  cooldownMs?: number;
}

/**
 * Where a delivery stands with its target: a pane to type into, not yet, or never. `waits` says its
 * agent waits or has finished, not working.
 */
type Reach = { host: HostMonitor; pane: string; agent: AgentProvider; waits: boolean } | 'wait' | 'gone';

/**
 * Why nothing can be written to `who`, a window with no agent to take it: it is a terminal, or,
 * when the panel still calls it an agent (`held`, holdsAgent), no agent there can be written to.
 */
const noAgent = (who: string, held: boolean) => (held ? `No queda ningún agente al que escribir en ${who}` : `${who} es un terminal: no ejecuta ningún agente`);
/** A name of a machine as a refusal writes it, in one line. */
const oneLine = (name: string) => name.replace(/[\p{Cc}\u2028\u2029]/gu, ' ');
const names = (r: AgentRef) => ({ hostName: r.hostName, space: r.space, windowName: r.windowName });
/** An end in a log line: its address, or its window while it is not open. */
const logged = (r: AgentRef) => (r.pane !== null ? agentAddress(r.host, r.pane) : `${r.host} «${r.windowName}»`);
/** The answer to the kit about a message of an agent, `from`: its state, its two ends and what twb does with the receiver's window. */
const answer = (m: AgentMessage, from: AgentRef): AgentSendResult => ({
  id: m.id,
  status: m.status,
  from: agentEnd(from),
  to: agentEnd(m.to),
  ...(stillOpens(m) ? { opens: m.opens } : {}),
  // `openedAt` is saved before the window is asked for: it has a pane only once it did open.
  ...(m.opens && m.openedAt !== undefined && m.to.pane !== null ? { opened: true, ...(m.openedIn && { folder: m.openedIn.folder }) } : {}),
  ...(m.opens === 'again' && m.to.pane === null && m.to.worktree && (m.status === 'pending' || m.status === 'accepted') ? { worktree: m.to.worktree.folder } : {}),
  ...(m.by === 'team' && { by: m.by }),
});

/** Where a message goes, as taken: `opens` only for a window that is not there. */
interface Receiver {
  ref: AgentRef;
  opens?: AgentWindowOpening;
  /** opens: the window would open in a folder the owner added; unset while nothing has looked. */
  addedFolder?: boolean;
}

/** A window as it is looked for: by its names, and by its ids while the tmux server that gave them is there. */
type WindowQuery = Parameters<typeof findAgentWindow>[1];

export class AgentMessenger {
  private readonly now: () => number;
  private readonly cooldownMs: number;
  private readonly lastPaste = new Map<string, number>();
  /**
   * Each machine's tmux server as last read (null: none), when the hub first read it and when it
   * last saw it change: it stopped, or another one started.
   */
  private readonly servers = new Map<string, { pid: number | null; readAt: number; changedAt: number | null }>();
  /** Panes where an agent was seen, by machine, server pid and pane. */
  private readonly started = new Set<string>();
  /** The agents being started, each by its pane (paneKey). */
  private readonly starts = new Map<string, Promise<void>>();
  /** The messages a window is being opened for, until the start of its agent with them ends. */
  private readonly starting = new Set<number>();
  /** Why each message withdrawn while an agent was being given it ends, should it wait again. */
  private readonly withdrawals = new Map<number, string>();
  private running: Promise<void> | null = null;
  private again = false;
  private timer: NodeJS.Timeout | null = null;
  /** The acceptances a new team permission is still looking at. */
  private accepting: Promise<void> = Promise.resolve();

  constructor(private readonly deps: MessengerDeps) {
    this.now = deps.now ?? Date.now;
    this.cooldownMs = deps.cooldownMs ?? COOLDOWN_MS;
    deps.teams?.onGrant((team) => this.acceptCovered(team));
  }

  /** Checks every few seconds until stop(). */
  start(): void {
    this.timer ??= setInterval(() => this.wake(), CHECK_MS);
    this.timer.unref?.();
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  /** Something changed (a pane's state, a decision): check now. A failure is logged, never left unhandled. */
  wake(): void {
    this.check().catch((err: Error) => console.warn(`[agentes] la revisión de los mensajes falló: ${err.message}`));
  }

  /** Resolves once no check is running. */
  async idle(): Promise<void> {
    await this.accepting;
    while (this.running) await this.running.catch(() => {});
  }

  /**
   * The agents a pane of `host` can message: the agent panes of the connected machines, but its own.
   * Those it opened are marked, also the ones of a machine that does not answer now. Agents, sessions
   * and the caller come with their number in the panel's list.
   */
  list(host: string, from: string | null): AgentList {
    const opened = this.openedBy(host, from);
    const listed = this.deps.listed();
    const caller = from !== null ? this.deps.hosts.get(host)?.findPane(from) : null;
    const you = caller ? numberOfWindow(listed, host, caller.window.id) : null;
    const agents: AgentList['agents'] = [];
    const machines: AgentList['machines'] = [];
    for (const h of this.deps.hosts.values()) {
      const snap = h.snapshot;
      if (snap.status !== 'ok') {
        agents.push(...opened.filter((t) => t.host === h.id && t.column !== 'done').flatMap((t) => unreachable(h, t)));
        continue;
      }
      // The list holds every session of a connected machine.
      const spaceNums = snap.sessions.map((s) => listed.find((l) => l.host.id === h.id && l.session.name === s.name)!.num);
      machines.push({ host: h.id, hostName: h.name, spaces: snap.sessions.map((s) => s.name), spaceNums });
      for (const session of snap.sessions)
        for (const window of session.windows)
          for (const pane of window.panes) {
            const agent = agentOf(pane);
            if (!agent?.messages || (h.id === host && pane.id === from)) continue;
            const mine = opened.some((t) => t.host === h.id && t.window?.serverPid === snap.serverPid && t.window?.window === window.id);
            const num = numberOfWindow(listed, h.id, window.id);
            agents.push({ address: agentAddress(h.id, pane.id), host: h.id, hostName: h.name, space: session.name, windowName: window.name, pane: pane.id, agent: agent.name, state: pane.state, ...(num !== null && { num }), ...(mine && { openedByYou: true }) });
          }
    }
    return { agents, machines, ...(you !== null && { you }) };
  }

  /** The cards of the agents the caller opened. */
  private openedBy(host: string, from: string | null): BoardTask[] {
    const h = this.deps.hosts.get(host);
    const ctx = from !== null ? h?.findPane(from) : null;
    const serverPid = h?.snapshot.serverPid;
    return ctx && serverPid !== undefined ? (this.deps.teams?.opened({ host, serverPid, window: ctx.window.id }) ?? []) : [];
  }

  /** Takes a message from a pane of `host`, the machine its agent token names. */
  async send(host: string, body: Partial<AgentSendRequest>): Promise<AgentSendResult> {
    const from = this.sender(host, body.from);
    const text = this.text(body.text);
    // Only an address has a colon, so what reads as a number is one.
    const number = typeof body.to === 'string' ? parseSpaceNumber(body.to) : null;
    const to = number ? this.numbered(number) : typeof body.to === 'object' ? await this.named(body.to) : this.addressed(body.to);
    if (to.ref.host === host && to.ref.pane === from.pane) throw new AgentError('No puedes enviarte un mensaje a ti mismo', 400);
    return this.take(from, await this.withFolder(from, to), text);
  }

  /**
   * Writes the message of an automation to `to`, accepted as it is added since the owner set it up:
   * no rule, team permission or push. Its receiver is looked for as a reply looks for the one it
   * answers, and its window is opened when it is closed. Answers the message's number; throws why
   * there is nowhere to write it.
   */
  async sendFromAutomation(sender: AutomationSender, to: AgentRef, text: string): Promise<number> {
    this.text(text);
    const h = this.machine(to.host);
    // Its window may have closed since the last pass.
    const back = this.sight()(to);
    const { ref, opens } = await this.inWindow(h, this.search(back, h.snapshot), 'again', back);
    const receiver = this.sight()(ref);
    this.refuseOverLimit();
    const now = this.now();
    const m = this.deps.messages.add({ at: now, from: sender, to: receiver, text, ...(opens && { opens }), status: 'accepted', by: 'automation', decidedAt: now });
    console.log(`[agentes] mensaje ${m.id} de la automatización «${oneLine(sender.name)}» a ${logged(receiver)}`);
    this.wake();
    return m.id;
  }

  /**
   * Ends message `id` of an automation its owner paused or deleted, as rejected with `reason`, while
   * it waits. One being typed, or that an agent was or is being started with, goes on, and ends that
   * way only if it waits again.
   */
  withdraw(automation: string, id: number, reason: string): void {
    const m = this.deps.messages.get(id);
    // The number alone is not enough: a store that lost its file numbers from the start again.
    if ((m?.status !== 'accepted' && m?.status !== 'delivering') || !fromAutomation(m.from) || m.from.automation !== automation) return;
    if (m.status === 'delivering' || m.prompted || this.starting.has(id)) this.withdrawals.set(id, reason);
    else this.reject(m, reason);
  }

  private reject(m: AgentMessage, reason: string): void {
    this.deps.messages.update({ ...m, status: 'rejected', endedAt: this.now(), reason });
    this.withdrawals.delete(m.id);
    console.log(`[agentes] mensaje ${m.id} anulado: ${reason}`);
  }

  /**
   * `ref` as its machine is read now: closed or not and its worktree (seenEnd) and, while a message
   * to it would go to an agent, that agent's pane and window and the names they have now. The same
   * object when nothing changed, and while its machine does not answer or may still be restoring
   * its windows.
   */
  follow(ref: AgentRef): AgentRef {
    const host = this.deps.hosts.get(ref.host);
    if (!host || host.snapshot.status !== 'ok') return ref;
    const snap = host.snapshot;
    const seen = this.sight()(ref);
    const serverPid = snap.serverPid ?? null;
    if (this.restoring(snap, otherServer(seen, serverPid))) return seen;
    const found = this.find(host, this.search(seen, snap));
    if (found.kind !== 'agent') return seen;
    const { pane, window, session } = host.findPane(found.pane)!;
    const now = { ...placed(seen, { window: window.id, pane: pane.id, agent: agentOf(pane)!.id, serverPid }), hostName: host.name, space: session.name, windowName: window.name };
    const same = (['hostName', 'space', 'windowName', 'window', 'pane', 'agent', 'serverPid'] as const).every((key) => now[key] === seen[key]);
    return same ? seen : now;
  }

  /**
   * Answers message `id` from the pane it was delivered to, or launch `id` from the pane it was
   * launched in, as a new message to the window of the one that sent or launched.
   */
  async reply(host: string, id: number, body: Partial<AgentReplyRequest>): Promise<AgentSendResult> {
    const replied = this.repliedTo(host, id, body.from);
    const from = this.sender(host, body.from);
    const text = this.text(body.text);
    const h = this.machine(replied.host);
    // Its window may have closed since the last pass.
    const back = this.sight()(replied);
    // The one replying is not who the reply is for, even alone in the window looked for.
    const except = back.host === host ? from.pane : null;
    const query = { ...this.search(back, h.snapshot), except };
    return this.take(from, await this.withFolder(from, await this.inWindow(h, query, 'again', back)), text, id);
  }

  /** Whom a reply to `id` from the pane `from` of `host` is for; refuses whoever may not reply to it. */
  private repliedTo(host: string, id: number, from: unknown): AgentRef {
    const m = this.deps.messages.get(id);
    if (m) {
      // The agent started with a message may answer it before the hub has seen it take it.
      const prompted = m.status === 'accepted' && m.prompted === true && m.to.serverPid === (this.deps.hosts.get(host)?.snapshot.serverPid ?? null);
      if ((m.status !== 'delivered' && !prompted) || m.to.host !== host || m.to.pane !== from)
        throw new AgentError('Solo el panel al que se entregó el mensaje puede responderlo, y una vez entregado', 409);
      if (prompted) this.delivered(m);
      if (fromAutomation(m.from)) throw new AgentError('Ese mensaje lo escribió una automatización: no hay nadie a quien contestar', 409);
      return m.from;
    }
    const launch = this.deps.launches?.get(id);
    if (!launch) throw new AgentError(`No existe el mensaje ${id}`, 404);
    const window = launch.status === 'launched' && launch.host === host ? launch.window : undefined;
    // A pane id names another pane on another run of tmux.
    const server = this.deps.hosts.get(host)?.snapshot.serverPid;
    if (!window || window.pane !== from || (window.serverPid !== null && window.serverPid !== server))
      throw new AgentError('Solo el panel lanzado puede responder a un lanzamiento, y una vez lanzado', 409);
    return launch.from;
  }

  /** Where a message `host` sent is. */
  status(host: string, id: number): AgentStatusResult {
    const m = this.deps.messages.get(id);
    if (!m || fromAutomation(m.from) || m.from.host !== host) throw new AgentError(`No existe el mensaje ${id}`, 404);
    return { ...answer(m, m.from), ...this.waitingOf(m), ...(m.reason ? { reason: m.reason } : {}) };
  }

  /** Why the window of a message is not open yet, while it still is, as the kit's answers say it. */
  private waitingOf(m: AgentMessage): { waiting?: string } {
    if (m.status !== 'accepted' || m.waiting === undefined) return {};
    const noRoom = this.deps.teams?.room(m.to.host, this.openings(m.to.host));
    return noRoom ? { waiting: noRoom.en } : {};
  }

  /** The windows twb has just opened on a machine for a message, which may have no card yet. */
  private openings(host: string): WindowRef[] {
    const now = this.now();
    return this.deps.messages.list.flatMap(({ to, openedAt, status }) =>
      to.host === host && openedAt !== undefined && now - openedAt < START_MS && to.window !== null && to.serverPid !== null && status !== 'failed' ? [{ host, serverPid: to.serverPid, window: to.window }] : [],
    );
  }

  /**
   * The owner's decision on a waiting message; false when it no longer waits for one. `team` is
   * for a message that opens a window: it accepts it and gives its sender's window the permission.
   */
  decide(id: number, decision: AgentDecision): boolean {
    const m = this.deps.messages.get(id);
    const decided = m ? decideMessage(m, decision, this.now()) : null;
    // The message of an automation never waits for the owner.
    if (!m || !decided || fromAutomation(m.from)) return false;
    if (decision === 'team' && (!m.opens || !this.deps.teams)) return false;
    if (decision === 'always') this.deps.rules.add({ host: m.from.host, space: m.from.space }, { host: m.to.host, space: m.to.space });
    this.deps.messages.update(decided);
    if (decision === 'team') this.deps.teams!.grant(m.from);
    if (decided.status === 'rejected') this.ended(decided);
    this.wake();
    console.log(`[agentes] mensaje ${id}: ${DECIDED[decision]}`);
    return true;
  }

  /** Accepts the other openings of a window that has just been given the permission, those it covers. */
  private acceptCovered(team: AgentTeam): void {
    const waits = (m: AgentMessage) => m.status === 'pending' && m.opens !== undefined && !fromAutomation(m.from) && m.from.host === team.host && m.from.serverPid === team.serverPid && m.from.window === team.window;
    this.accepting = this.accepting
      .then(async () => {
        for (const { id, to } of this.deps.messages.list.filter(waits)) {
          const h = this.deps.hosts.get(to.host);
          if (!h || h.snapshot.status !== 'ok') continue;
          const addedFolder = await this.addedFolder(h, to.space);
          // Read again: the owner may have decided on it meanwhile.
          const m = this.deps.messages.get(id);
          if (!m || fromAutomation(m.from) || !waits(m) || !this.deps.teams!.covers({ kind: 'open', from: m.from, addedFolder })) continue;
          this.deps.messages.update({ ...m, status: 'accepted', by: 'team', decidedAt: this.now() });
          console.log(`[agentes] mensaje ${id}: aceptado por el permiso de equipo`);
        }
        this.wake();
      })
      .catch((err: Error) => console.warn(`[agentes] permiso de equipo: ${err.message}`));
  }

  /** Whether a window of the session `space` would open in a folder the owner added: the one of that name. */
  private async addedFolder(h: HostMonitor, space: string): Promise<boolean> {
    const targets = await hostTargets(h, this.deps.machineFolders(h), TARGETS_MS);
    if (!targets.folders) return false;
    return foldersNamed({ home: targets.home ?? '', folders: targets.folders }, space).filter((f) => !f.missing).length === 1;
  }

  /** The receiver with its folder looked at, when a permission of the sender could cover its opening. */
  private async withFolder(from: AgentRef, to: Receiver): Promise<Receiver> {
    if (!to.opens || to.addedFolder !== undefined || !this.deps.teams?.covers({ kind: 'open', from, addedFolder: true })) return to;
    return { ...to, addedFolder: await this.addedFolder(this.machine(to.ref.host), to.ref.space) };
  }

  /** «Revocar»: false when there was no such rule. */
  revokeRule(id: string): boolean {
    return this.deps.rules.revoke(id);
  }

  /** One look at what waits: expiries first, then deliveries and notices. Never two at a time. */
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

  /** Resolves once no agent is being started and no look at what waits is under way. */
  async settled(): Promise<void> {
    await this.idle();
    while (this.starts.size) {
      await Promise.all(this.starts.values());
      await this.idle();
    }
  }

  // ------------------------------------------------------------ taking

  /** The agent in a pane of a machine, which sends; throws why there is none. */
  sender(host: string, from: unknown): AgentRef {
    if (typeof from !== 'string' || !/^%\d+$/.test(from)) throw new AgentError('Falta el panel que envía (TMUX_PANE)', 400);
    const h = this.deps.hosts.get(host);
    if (!h || h.snapshot.status !== 'ok') throw new AgentError('El hub no ve ahora esta máquina: prueba en un momento', 409);
    const ctx = h.findPane(from);
    if (!ctx) throw new AgentError(`No existe el panel ${from} en esta máquina`, 400);
    if (!agentOf(ctx.pane)?.messages) throw new AgentError(`El panel ${from} no ejecuta ningún agente`, 400);
    return this.ref(h, from);
  }

  private machine(host: string): HostMonitor {
    const h = this.deps.hosts.get(host);
    if (!h) throw new AgentError(`No existe la máquina ${host}`, 404);
    if (h.snapshot.status !== 'ok') throw new AgentError(`La máquina ${host} no está conectada`, 404);
    return h;
  }

  /** The receiver an address names, as `twb-agent.sh list` prints it. */
  private addressed(raw: unknown): Receiver {
    const to = parseAgentAddress(typeof raw === 'string' ? raw : '');
    if (!to) throw new AgentError('La dirección del destino no es válida: usa máquina:%panel, como la da «twb-agent.sh list»', 400);
    const h = this.machine(to.host);
    const ctx = h.findPane(to.pane);
    if (!ctx) throw new AgentError(`No existe el panel ${agentAddress(to.host, to.pane)}`, 404);
    if (agentOf(ctx.pane)?.messages) return { ref: this.ref(h, to.pane) };
    // A window twb has just opened, whose agent is starting: its message waits like the one that opened it.
    const opening = this.recentOpening(h, { space: ctx.session.name, windowName: ctx.window.name, window: ctx.window.id, pane: to.pane });
    if (opening?.to.pane !== to.pane) throw new AgentError(`${agentAddress(to.host, to.pane)} no ejecuta ningún agente`, 409);
    return { ref: this.ref(h, to.pane, opening.to.agent) };
  }

  /**
   * The receiver in the window a number of the panel's list names now. The number is only read here:
   * the message keeps the machine, window and pane, and a number never opens a window.
   */
  private numbered(n: SpaceNumber): Receiver {
    const at = atNumber(this.deps.listed(), n);
    if (at.kind === 'no-space') throw new AgentError(`No hay ningún espacio abierto con el número ${n.space}`, 404);
    const h = this.machine(at.host.id);
    const space = `«${oneLine(at.session.name)}», en ${h.name}`;
    if (at.kind !== 'found') {
      if (at.kind === 'no-window') throw new AgentError(`El espacio ${n.space} (${space}) no tiene ningún agente o terminal con el número ${n.window}`, 404);
      const windows = at.session.windows.map((w) => `${n.space}.${w.index} «${oneLine(w.name)}»`).join(', ');
      throw new AgentError(`El espacio ${n.space} (${space}) tiene ${windowCountText(at.session.windows)}: ${windows}. Envía a uno de ellos`, 409);
    }
    const { window } = at;
    const where = `${n.space}.${window.index} («${oneLine(window.name)}» de ${space})`;
    const agents = window.panes.filter((p) => agentOf(p)?.messages);
    if (agents.length > 1) {
      const addresses = agents.map((p) => agentAddress(h.id, p.id)).join(', ');
      throw new AgentError(`Hay más de un agente en ${where}: ${addresses}. Envía a una de esas direcciones`, 409);
    }
    if (agents.length) return { ref: this.ref(h, agents[0].id) };
    // A window twb has just opened, whose agent is starting: as in a message to its address.
    const opening = this.recentOpening(h, { space: at.session.name, windowName: window.name, window: window.id });
    const starting = opening && window.panes.find((p) => p.id === opening.to.pane);
    if (!starting) throw new AgentError(noAgent(where, holdsAgent(window.panes)), 409);
    return { ref: this.ref(h, starting.id, opening.to.agent) };
  }

  /** The receiver a session and a window name. */
  private async named(raw: unknown): Promise<Receiver> {
    const given = (raw ?? {}) as Partial<Record<keyof AgentTarget, unknown>>;
    const text = (v: unknown) => (typeof v === 'string' ? v : '');
    const target = { machine: text(given.machine), session: text(given.session), window: text(given.window) };
    const why = checkAgentTarget(target);
    if (why) throw new AgentError(why, 400);
    return this.inWindow(this.machine(target.machine), { space: target.session, windowName: target.window }, 'new');
  }

  /**
   * The receiver in a window of a machine, as the hub sees it now: the agent that runs there,
   * or, when the window is not there, the one twb opens once the message is accepted, in the
   * open session of that name or of the added folder that has it.
   */
  private async inWindow(h: HostMonitor, query: WindowQuery, opens: AgentWindowOpening, end?: AgentRef): Promise<Receiver> {
    const { space, windowName } = query;
    const found = this.find(h, query);
    // The worktree of the one answered stands until its pane says another.
    if (found.kind === 'agent') return { ref: { ...this.ref(h, found.pane), ...(end?.worktree && { worktree: end.worktree }) } };
    if (found.kind === 'several') {
      const addresses = found.panes.map((p) => agentAddress(h.id, p)).join(', ');
      throw new AgentError(`Hay más de un agente «${windowName}» en el espacio «${space}» de ${h.name}: ${addresses}. Envía a una de esas direcciones`, 409);
    }
    if (found.kind === 'unsure') {
      const address = agentAddress(h.id, found.pane);
      throw new AgentError(`tmux se ha reiniciado en ${h.name} y otro agente se llamaba «${windowName}» en el espacio «${space}»: si buscas a ${address}, envía a esa dirección`, 409);
    }
    if (found.kind === 'no-agent') {
      const opening = this.recentOpening(h, query);
      const held = receiverWindows(h.snapshot.sessions, query).windows.some((w) => holdsAgent(w.panes));
      if (!opening) throw new AgentError(noAgent(`«${windowName}» de «${space}» en ${h.name}`, held), 409);
      return { ref: { ...opening.to } };
    }
    const session = found.session?.name ?? (await this.folderSession(h, space));
    // A session to open is opened by the one folder of its name.
    const ref: AgentRef = { host: h.id, hostName: h.name, space: session, window: null, windowName, pane: null, serverPid: null };
    // What is known of the window that closed goes with the message that opens it again.
    const kept = end && emptied(end);
    if (kept?.closed) ref.closed = kept.closed;
    if (kept?.namesake) ref.namesake = true;
    if (kept?.worktree) ref.worktree = kept.worktree;
    return { ref, opens, ...(!found.session && { addedFolder: true }) };
  }

  /** The session the one folder of that name would open; refuses none, several, or folders that cannot be read. */
  private async folderSession(h: HostMonitor, space: string): Promise<string> {
    const targets = await hostTargets(h, this.deps.machineFolders(h), TARGETS_MS);
    if (!targets.folders) throw new AgentError(`No hay ningún espacio «${space}» abierto en ${h.name} y no se han podido leer sus carpetas: ${targets.foldersError ?? targets.error ?? 'la máquina no está conectada'}`, 409);
    const list = { home: targets.home ?? '', folders: targets.folders };
    const named = foldersNamed(list, space).filter((f) => !f.missing);
    if (named.length > 1) throw new AgentError(`Hay varias carpetas «${space}» en ${h.name}: abre el espacio en el panel o usa otro nombre`, 409);
    if (named.length) return spaceName(named[0].sub ?? list.folders.find((f) => f.path === named[0].folder)!.name);
    const sessions = h.snapshot.sessions.map((s) => s.name);
    const folders = [...new Set(list.folders.filter((f) => !f.missing).flatMap((f) => (f.subfolders ? f.children : [f.name])))];
    // One line of at most so many names, whatever they hold.
    let left = NAMES_IN_REFUSAL;
    const names = (all: string[], none: 'ninguno' | 'ninguna') => {
      const shown = all.slice(0, left);
      left -= shown.length;
      const line = shown.map(oneLine).join(', ') || (all.length ? '' : none);
      return shown.length < all.length ? `${line}…` : line;
    };
    throw new AgentError(`No hay ningún espacio abierto ni carpeta «${space}» en ${h.name}. Espacios abiertos: ${names(sessions, 'ninguno')}. Carpetas: ${names(folders, 'ninguna')}`, 404);
  }

  /**
   * The latest message twb opened that window for, or is opening it for, while its agent may still
   * be starting. A window that is there takes only its own opening; a closed one, none of a window
   * that was open beside it, nor one of another agent of its name.
   */
  private recentOpening(h: HostMonitor, query: WindowQuery): AgentMessage | undefined {
    const { except, after } = query;
    const own = ownWindow(h.snapshot.sessions, query);
    const mayBe = ({ window, pane }: AgentRef) =>
      own ? window === own.id || own.panes.some((p) => p.id === pane) : after === undefined || openedLater(window!, after);
    return this.openingsNamed(h, query)
      .filter((m) => (m.to.pane === null ? !own : m.to.pane !== except && m.to.serverPid === (h.snapshot.serverPid ?? null) && mayBe(m.to) && !this.failedAt(m.to)))
      .filter((m) => own || query.unsure || !anotherAgents(query, { worktreeAt: openedWorktree(m) }))
      .sort((a, b) => b.openedAt! - a.openedAt!)[0];
  }

  /** The messages twb opened a window of that name for, or is opening it for, within the time of a start. */
  private openingsNamed(h: HostMonitor, { space, windowName }: WindowQuery): AgentMessage[] {
    const now = this.now();
    return this.deps.messages.list.filter(
      (m) =>
        m.openedAt !== undefined &&
        now - m.openedAt < START_MS &&
        m.to.host === h.id &&
        plainName(spaceName(m.to.space)) === plainName(spaceName(space)) &&
        plainName(m.to.windowName) === plainName(windowName) &&
        m.status !== 'failed',
    );
  }

  /** What finds an end again in a reading of its machine, which says of each window twb opened whose it is. */
  private search(end: AgentRef, snap: HostInfo): WindowQuery {
    const pid = snap.serverPid ?? null;
    const opened = new Map(this.deps.messages.list.flatMap((m) => (m.openedAt !== undefined && m.to.pane !== null && m.to.host === snap.id && m.to.serverPid === pid ? [[m.to.pane, openedWorktree(m)] as const] : [])));
    return { ...endSearch(end, pid), opened };
  }

  /**
   * Where the window looked for is. One there with no agent is missing when twb is opening one of
   * that name for another agent and has not saved its pane yet, and in doubt when nothing tells
   * the agents of the name apart and the one starting there is another.
   */
  private find(h: HostMonitor, query: WindowQuery): ReturnType<typeof findAgentWindow<SessionInfo>> {
    const { sessions } = h.snapshot;
    const found = findAgentWindow(sessions, query);
    const anothers = (m: AgentMessage) => anotherAgents({ worktree: query.worktree, namesake: query.namesake || query.unsure }, { worktreeAt: openedWorktree(m) });
    if (found.kind !== 'no-agent' || ownWindow(sessions, query)) return found;
    const opening = this.recentOpening(h, query);
    if (opening) return query.unsure && opening.to.pane !== null && anothers(opening) ? { kind: 'unsure', pane: opening.to.pane } : found;
    return this.openingsNamed(h, query).some((m) => m.to.pane === null && anothers(m)) ? { kind: 'missing', session: receiverWindows(sessions, query).session } : found;
  }

  /** Whether a message to that pane has failed: of a window twb has just opened, no agent is coming to it. */
  private failedAt(to: AgentRef): boolean {
    return this.deps.messages.list.some((m) => m.status === 'failed' && m.to.pane !== null && paneKey(m.to) === paneKey(to));
  }

  private text(raw: unknown): string {
    const text = typeof raw === 'string' ? raw : '';
    const why = checkAgentText(text);
    if (why) throw new AgentError(why, 400);
    return text;
  }

  private ref(h: HostMonitor, pane: string, starting?: AgentRef['agent']): AgentRef {
    const ctx = h.findPane(pane)!;
    return { host: h.id, hostName: h.name, space: ctx.session.name, window: ctx.window.id, windowName: ctx.window.name, pane, agent: agentOf(ctx.pane)?.id ?? starting, serverPid: h.snapshot.serverPid ?? null };
  }

  private take(sender: AgentRef, { ref: receiver, opens, addedFolder }: Receiver, text: string, replyTo?: number): AgentSendResult {
    // Seen from the start: tmux may restart before any pass.
    const see = this.sight();
    const from = see(sender);
    const to = see(receiver);
    this.refuseOverLimit();
    const now = this.now();
    const fromSpace = { host: from.host, space: from.space };
    const toSpace = { host: to.host, space: to.space };
    const ruled = this.deps.rules.list.some((r) => ruleMatches(r, fromSpace, toSpace));
    const request = opens ? ({ kind: 'open', from, addedFolder: addedFolder === true } as const) : ({ kind: 'message', from, to } as const);
    // A rule comes first: what it lets through waits for no room, as ever.
    const allowed = ruled ? 'rule' : this.deps.teams?.covers(request) ? 'team' : null;
    const noRoom = allowed === 'team' && opens ? this.deps.teams!.room(to.host, this.openings(to.host)) : null;
    const m = this.deps.messages.add({
      at: now,
      from,
      to,
      text,
      ...(replyTo !== undefined ? { replyTo } : {}),
      ...(opens ? { opens } : {}),
      ...(allowed ? { status: 'accepted', by: allowed, decidedAt: now } : { status: 'pending' }),
      ...(noRoom && { waiting: noRoom.text }),
    });
    console.log(`[agentes] mensaje ${m.id} de ${logged(from)} a ${logged(to)}${allowed === 'rule' ? ': permitido por una regla' : allowed ? ': permitido por el permiso de equipo' : ': espera tu decisión'}`);
    if (allowed) this.wake();
    else void this.deps.push.send(this.pushOf(m, from), { about: { kind: 'message', id: m.id } }).catch((err: Error) => console.warn(`[agentes] push del mensaje ${m.id}: ${err.message}`));
    return { ...answer(m, from), ...this.waitingOf(m) };
  }

  private refuseOverLimit(): void {
    if (tooManyWaiting(this.deps.messages.list)) throw new AgentError(`Ya hay ${AGENT_WAITING_MAX} mensajes sin entregar, esperando a que el dueño decida o a que su destino pueda recibirlos`, 409);
  }

  private pushOf(m: AgentMessage, from: AgentRef): PushPayload {
    const where = (r: AgentRef) => {
      const { hostName, space, windowName } = agentEnd(r);
      return `${hostName} › ${space} › ${windowName}`;
    };
    // What accepting it opens, when the receiver's window is not there.
    const opening = m.to.pane !== null || !m.opens ? '' : m.opens === 'new' ? ' (agente nuevo)' : ' (se volverá a abrir)';
    const title = `📨 Mensaje de ${where(from)}`;
    const to = `Para ${where(m.to)}${opening}: `;
    // The names are cut to a length of their own (agentEnd), so some of the text always fits.
    return fittedPush(m.text, NOTICE_TEXT_MAX, (text) => ({
      title,
      body: `${to}${text}`,
      tag: `agent-${m.id}`,
      url: '/',
      actions: [
        { action: 'agent:accept', title: 'Aceptar' },
        { action: 'agent:reject', title: 'Rechazar' },
      ],
      agentMessage: { id: m.id },
    }));
  }

  // ------------------------------------------------------------ delivering

  private async pass(): Promise<void> {
    const now = this.now();
    // Each check looks at every tmux server, so that a restart is seen with nothing waiting too.
    for (const h of this.deps.hosts.values()) if (h.snapshot.status === 'ok') this.server(h.snapshot);
    for (const m of this.deps.messages.list) {
      const expired = expireMessage(m, now);
      if (!expired) continue;
      this.deps.messages.update(expired);
      this.ended(expired);
    }
    this.look();
    // One paste per pane per pass, the oldest first: the next one waits for the agent to take the Enter.
    const touched = new Set<string>();
    const claim = (key: string) => {
      if (touched.has(key) || this.resting(key, now)) return false;
      touched.add(key);
      return true;
    };
    const byId = (a: AgentMessage, b: AgentMessage) => a.id - b.id;
    for (const m of this.deps.messages.list.filter((x) => x.status === 'accepted').sort(byId)) await this.deliver(m, claim);
    for (const m of this.deps.messages.list.filter((x) => x.notice === 'pending').sort(byId)) {
      if (!fromAutomation(m.from) && claim(`${m.from.host}:${m.from.pane}`)) await this.notify(m, m.from);
    }
    for (const l of (this.deps.launches?.list ?? []).filter((x) => x.notice === 'pending')) {
      if (claim(`${l.from.host}:${l.from.pane}`)) await this.notifyLaunch(l);
    }
  }

  /**
   * Gives each end as the last reading of its machine leaves it (seenEnd), reading the windows of
   * each machine once. One that does not answer says nothing.
   */
  private sight(): (ref: AgentRef) => AgentRef {
    const readings = new Map<string, WindowReading | null>();
    return (ref) => {
      let read = readings.get(ref.host);
      if (read === undefined) {
        const snap = this.deps.hosts.get(ref.host)?.snapshot;
        readings.set(ref.host, (read = snap?.status === 'ok' ? readWindows(snap.sessions, snap.serverPid ?? null) : null));
      }
      return read ? seenEnd(ref, read) : ref;
    };
  }

  /** A message with both its ends as they are seen now. */
  private seenMessage(m: AgentMessage, see = this.sight()): AgentMessage {
    const from = fromAutomation(m.from) ? m.from : see(m.from);
    const to = see(m.to);
    return from === m.from && to === m.to ? m : { ...m, from, to };
  }

  /**
   * Keeps the ends of the stored messages and launches in step with their machines, and each
   * message the owner has not decided on with its receiver's window: one write for what changed.
   */
  private look(): void {
    const see = this.sight();
    const messages = this.deps.messages.list.flatMap((m) => {
      const seen = this.seenMessage(m, see);
      const next = seen.status === 'pending' ? this.followWaiting(seen) : seen;
      return next === m ? [] : [next];
    });
    if (messages.length) this.deps.messages.update(...messages);
    const launches = (this.deps.launches?.list ?? []).flatMap((l) => {
      const from = see(l.from);
      return from === l.from ? [] : [{ ...l, from }];
    });
    if (launches.length) this.deps.launches!.update(...launches);
  }

  private resting(key: string, now: number): boolean {
    return now - (this.lastPaste.get(key) ?? -Infinity) < this.cooldownMs;
  }

  /** Whether a notice may be typed into its sender's pane now: read again, the same tmux server, its agent asking nothing. */
  private async reach(ref: Pick<AgentRef, 'host' | 'pane' | 'serverPid'>): Promise<Reach> {
    const host = this.deps.hosts.get(ref.host);
    if (!host) return 'gone';
    if (host.snapshot.status !== 'ok') return 'wait';
    await host.refresh().catch(() => {});
    const snap = host.snapshot;
    if (snap.status !== 'ok') return 'wait';
    if (ref.pane === null || changedServer(ref, snap.serverPid)) return 'gone';
    const ctx = host.findPane(ref.pane);
    const agent = ctx ? agentOf(ctx.pane) : null;
    if (!ctx || !agent?.messages) return 'gone';
    if (!inputBoxFree(ctx.pane)) return 'wait';
    return { host, pane: ctx.pane.id, agent, waits: ctx.pane.state !== 'busy' };
  }

  /**
   * One step of a message its window's agent was started with: delivered once that agent is seen
   * to take it, and nothing is ever typed. With no start of this hub under way (it stopped during
   * one), the message ends only once a start has had its time.
   */
  private async awaitPrompted(m: AgentMessage, host: HostMonitor, snap: HostInfo): Promise<void> {
    const restarted = changedServer(m.to, snap.serverPid);
    const ctx = !restarted && m.to.pane !== null ? host.findPane(m.to.pane) : undefined;
    const agent = ctx ? agentOf(ctx.pane) : null;
    if (ctx && agent) {
      this.started.add(paneKey(m.to));
      if (await this.tookPrompt(host, ctx.pane, agent)) {
        // Read again: its agent may have replied to it meanwhile.
        const now = this.deps.messages.get(m.id);
        if (now?.status === 'accepted') this.delivered(now);
      }
      return;
    }
    if (this.starts.has(paneKey(m.to))) return;
    if (restarted) {
      if (this.restoring(snap, true)) return;
    } else if (!this.hasStarted(m) && this.now() - m.openedAt! < START_MS) {
      return;
    }
    const windowThere = !restarted && snap.sessions.some((s) => s.windows.some((w) => w.id === m.to.window));
    if (!windowThere) return this.fail(m, 'closed', CLOSED);
    this.fail(m, 'not-started', this.hasStarted(m) ? LEFT : NOT_STARTED);
  }

  /** Whether the agent of a pane has taken its prompt: it works on it, or shows its input box. */
  private async tookPrompt(host: HostMonitor, pane: PaneInfo, agent: AgentProvider): Promise<boolean> {
    if (WORKING.includes(pane.state)) return true;
    const screen = await host.exec.run(['capture-pane', '-p', '-e', '-J', '-t', pane.id]).catch(() => '');
    return agent.readBox(screen) !== null;
  }

  private delivered(m: AgentMessage): void {
    const { waiting: _, ...rest } = m;
    const done: AgentMessage = { ...rest, status: 'delivered', endedAt: this.now() };
    this.deps.messages.update(done);
    // The pane rests: what waits for it goes in once its agent has had a check to take this.
    this.lastPaste.set(`${done.to.host}:${done.to.pane}`, this.now());
    this.ended(done);
    console.log(`[agentes] mensaje ${m.id} entregado en ${logged(m.to)}`);
  }

  /**
   * One step of an accepted message: typed into the agent of its receiver's window when that
   * one can take it; else it waits, its window is opened, or it ends. `claim` gives the pane
   * to the oldest message of this pass.
   */
  private async deliver({ id, to }: AgentMessage, claim: (pane: string) => boolean): Promise<void> {
    const host = this.deps.hosts.get(to.host);
    // Read right before looking for the window by name, so none is opened that is there already.
    if (host?.snapshot.status === 'ok') await host.refresh().catch(() => {});
    // Read again: a start under way, or a reply, may have changed it since the pass chose it.
    const stored = this.deps.messages.get(id);
    if (stored?.status !== 'accepted') return;
    // This reading may be the first without one of its windows.
    const waiting = this.seenMessage(stored);
    if (waiting !== stored) this.deps.messages.update(waiting);
    if (!host) return this.fail(waiting, waiting.to.pane === null ? 'not-opened' : 'no-agent', 'La máquina del destino ya no está en el panel');
    const snap = host.snapshot;
    if (snap.status !== 'ok') return;
    if (waiting.prompted) return this.awaitPrompted(waiting, host, snap);
    const { found, except, restarted, restoring } = this.lookFor(waiting, host);
    if (found.kind !== 'agent') {
      // The restored windows have their time to come back.
      if (restoring) return;
      if (found.kind === 'several') return this.fail(waiting, 'several', 'Hay más de un agente con ese nombre');
      if (found.kind === 'unsure') return this.fail(waiting, 'unsure', 'tmux se ha reiniciado y otro agente tenía ese nombre');
      if (found.kind === 'no-agent') return this.awaitAgent(waiting, host, restarted, except);
      return this.openWindow(waiting, host);
    }
    const { pane, window } = host.findPane(found.pane)!;
    const agent = agentOf(pane)!;
    const serverPid = snap.serverPid ?? null;
    this.started.add(paneKey({ host: host.id, serverPid, pane: pane.id }));
    const m = this.moved(waiting, { window: window.id, pane: pane.id, agent: agent.id, serverPid }, this.openingAt(waiting, pane.id, serverPid));
    // Nothing goes in before the agent has taken the message it was started with.
    if (this.deps.messages.list.some((o) => o.status === 'accepted' && o.prompted && paneKey(o.to) === paneKey(m.to))) return;
    if (!claim(`${host.id}:${pane.id}`)) return;
    // Without the kit an agent has no state: in a window twb opened, its empty box is enough.
    if (!inputBoxFree(pane) && !(pane.state === null && !pane.inMode && m.openedAt !== undefined)) return;
    const command = this.deps.tokens.has(host.id) ? await kitCommand(host) : null;
    const release = this.deps.locks.take(host.id, pane.id);
    // Something is being typed into it: the next pass.
    if (!release) return;
    // A notice of a finished turn may have gone in since this pass chose the pane.
    if (this.resting(`${host.id}:${pane.id}`, this.now())) return release();
    const { waiting: _, ...ready } = m;
    const delivering: AgentMessage = { ...ready, status: 'delivering' };
    let current = m;
    let sent: boolean;
    try {
      sent = await pasteIntoBox(host.exec, pane.id, agent, pasteSafe(deliveredText(m, command)), {
        // No key goes to a box of an agent in no known state: it takes the paste only if it is empty.
        empty: pane.state !== null,
        waits: pane.state !== 'busy',
        pasting: () => {
          // Withdrawn while the kit or the box was read: nothing goes in.
          if (this.deps.messages.get(id)?.status !== 'accepted') return false;
          // Saved right before the paste: a hub that stops in the middle never pastes it twice.
          this.deps.messages.update((current = delivering));
          return true;
        },
      });
    } catch (err) {
      if (current === m && this.deps.messages.get(id)?.status !== 'accepted') return;
      return this.fail(current, 'not-typed', `No se pudo escribir en el destino: ${(err as Error).message}`);
    } finally {
      release();
    }
    if (!sent) {
      // Nothing went in: it is as it was.
      if (current === m) return;
      // No Enter went: it waits again, unless it was withdrawn while it was being typed, and then it
      // goes straight to its end, so that no pass takes it.
      const why = this.withdrawals.get(id);
      if (why === undefined) this.deps.messages.update(m);
      else this.reject(m, why);
      return;
    }
    this.delivered(delivering);
  }

  /**
   * Where the window of a message's receiver stands in a reading of its machine: by its ids, or
   * by its names and its worktree once the tmux server that gave them is gone (endSearch).
   * `except`: the sender's pane, when this server has it. `restoring`: the windows of this server
   * may still be coming back.
   */
  private lookFor({ from, to }: AgentMessage, host: HostMonitor) {
    const snap = host.snapshot;
    const pid = snap.serverPid ?? null;
    const restarted = otherServer(to, pid);
    const except = !fromAutomation(from) && from.host === to.host && from.serverPid === pid ? from.pane : null;
    const found = this.find(host, { ...this.search(to, snap), except });
    return { found, except, restarted, restoring: this.restoring(snap, restarted) };
  }

  /**
   * Keeps a message the owner has not decided on in step with its receiver's window, as the hub
   * last read it, so that its card says what accepting it does. Nothing is asked of the machine
   * and nothing is opened.
   */
  private followWaiting(m: AgentMessage): AgentMessage {
    const host = this.deps.hosts.get(m.to.host);
    if (!host || host.snapshot.status !== 'ok') return m;
    const snap = host.snapshot;
    const { found, restoring } = this.lookFor(m, host);
    if (found.kind === 'agent') {
      const { pane, window } = host.findPane(found.pane)!;
      const serverPid = snap.serverPid ?? null;
      this.started.add(paneKey({ host: host.id, serverPid, pane: pane.id }));
      return this.place(m, { window: window.id, pane: pane.id, agent: agentOf(pane)!.id, serverPid }, undefined);
    }
    // With no agent in it, one may be starting.
    if (restoring || found.kind === 'no-agent') return m;
    if (found.kind !== 'missing') {
      // A window of the name is there and it cannot tell which: accepting it opens none.
      if (m.opens === undefined) return m;
      const { opens: _, ...rest } = m;
      return rest;
    }
    // A window twb is opening, or has just opened, may not be in this reading yet.
    const opening = this.recentOpening(host, this.search(m.to, snap));
    if (opening && !this.hasStarted(opening)) return m;
    return this.place(m, { window: null, pane: null, agent: m.to.agent, serverPid: null }, openingFor(m));
  }

  /** The pending message with where its receiver stands and what accepting it opens; itself when neither changed. */
  private place(m: AgentMessage, at: Pick<AgentRef, 'window' | 'pane' | 'agent' | 'serverPid'>, opens: AgentWindowOpening | undefined): AgentMessage {
    if (m.to.window === at.window && m.to.pane === at.pane && m.to.agent === at.agent && m.to.serverPid === at.serverPid && m.opens === opens) return m;
    const { opens: _, ...rest } = m;
    return { ...rest, to: placed(m.to, at), ...(opens ? { opens } : {}) };
  }

  /** Takes a reading of a machine's tmux server, and gives what is known of it. */
  private server(snap: HostInfo) {
    const pid = snap.serverPid ?? null;
    let seen = this.servers.get(snap.id);
    // The first reading is not a change.
    if (!seen) this.servers.set(snap.id, (seen = { pid, readAt: this.now(), changedAt: null }));
    else if (seen.pid !== pid) Object.assign(seen, { pid, changedAt: this.now() });
    return seen;
  }

  /**
   * Whether a machine's tmux server stopped or restarted so lately that its windows may still be
   * coming back. `restarted`: the receiver is from another server, which counts from the first
   * reading when the hub saw no change since.
   */
  private restoring(snap: HostInfo, restarted: boolean): boolean {
    const { readAt, changedAt } = this.server(snap);
    const since = changedAt ?? (restarted ? readAt : null);
    return since !== null && this.now() - since < RESTORE_MS;
  }

  /** Whether an agent was ever there in the pane a message points at. */
  private hasStarted({ to }: AgentMessage): boolean {
    if (to.pane === null) return false;
    return (
      this.started.has(paneKey(to)) ||
      this.deps.messages.list.some((m) => m.status === 'delivered' && m.to.host === to.host && m.to.pane === to.pane && m.to.serverPid === to.serverPid)
    );
  }

  /** The window of a message is there with no agent: its agent may be starting; else the message ends. */
  private awaitAgent(m: AgentMessage, host: HostMonitor, restarted: boolean, except: string | null): void {
    const query = this.search(m.to, host.snapshot);
    const opening = this.recentOpening(host, { ...query, except });
    if (opening) {
      // Opened for another message: this one takes where it is, so that its header says so too.
      const { window, pane, agent, serverPid } = opening.to;
      if (pane !== null) this.moved(m, { window, pane, agent, serverPid }, opening);
      return;
    }
    // The start of its window's agent is still under way.
    if (this.starts.has(paneKey(m.to))) return;
    // With no pane the hub stopped while opening it, whichever server the ids it had were of.
    if (m.openedAt !== undefined && (m.to.pane === null || !restarted) && !this.hasStarted(m)) return this.fail(m, 'not-started', NOT_STARTED);
    const { windows } = receiverWindows(host.snapshot.sessions, query);
    const held = windows.some((w) => holdsAgent(w.panes));
    this.fail(m, 'no-agent', held ? 'No queda ningún agente al que escribir en el destino' : 'El destino es ahora un terminal: ya no ejecuta ningún agente');
  }

  /** Opens the window of a message that has none, and starts its agent there with the message. */
  private async openWindow(m: AgentMessage, host: HostMonitor): Promise<void> {
    // twb opened a window for it already, and opens one per message at most: the owner closes it to
    // cancel the message. One not seen with its agent waits the time of a start, since this reading
    // may be older than the window. With no pane, a hub stopped before it could open it.
    if (m.openedAt !== undefined && m.to.pane !== null) {
      if (!this.hasStarted(m) && !this.failedAt(m.to) && this.now() - m.openedAt < START_MS) return;
      return this.fail(m, 'closed', CLOSED);
    }
    const opening = this.recentOpening(host, this.search(m.to, host.snapshot));
    // Opened a moment ago for another message and not seen with its agent yet: it may not be read yet.
    if (opening && opening.to.pane !== null && !this.hasStarted(opening)) return;
    // Under a permission nobody is asked, so an opening keeps to the added folders and the limits.
    const underTeam = m.by === 'team';
    if (underTeam) {
      // Let through as a message between two open windows: opening one was not covered.
      if (m.opens === undefined) return this.fail(m, 'no-agent', 'El destino ya no ejecuta ningún agente');
      const noRoom = this.deps.teams?.room(host.id, this.openings(host.id));
      if (noRoom) {
        if (m.waiting !== noRoom.text) this.deps.messages.update({ ...m, waiting: noRoom.text });
        return;
      }
    }
    const { waiting: _, ...rest } = m;
    const next: AgentMessage = { ...rest, to: emptied(m.to), opens: openingFor(m), openedAt: this.now() };
    // Saved before the call: a hub that stops right after finds the window by its name and opens no other.
    this.deps.messages.update(next);
    this.starting.add(m.id);
    try {
      const machine = this.deps.machineFolders(host);
      const kept = next.opens === 'again' ? next.to.worktree : undefined;
      const { newSpace, folder, worktree, ...at } = await openAgentWindow(host, machine, next.to, { addedOnly: underTeam, worktree: kept });
      const others = worktree === 'its' ? this.agentsIn(host, kept!.folder, at.pane) : [];
      const openedIn: AgentOpenedIn = { folder, ...(worktree && { worktree }), ...(kept && worktree !== 'its' && { left: kept }), ...(others.length && { others }) };
      // An agent that starts elsewhere works in the worktree no more.
      const opened: AgentMessage = { ...next, to: inWorktree(placed(next.to, at), worktree === 'its' ? kept : undefined), openedIn };
      this.deps.messages.update(opened);
      console.log(`[agentes] mensaje ${m.id}: agente abierto en ${logged(opened.to)}`);
      // An automation has no space to put the new one next to, nor a window to tie it to.
      if (!fromAutomation(m.from)) {
        const { host: from, serverPid, window } = m.from;
        // The sender's space may have been renamed, or its window moved, since it asked.
        const sender = spaceOfAgent(this.deps.hosts.get(from)?.snapshot, m.from, m.at);
        if (newSpace !== undefined && sender) this.deps.placeSpace?.({ host: host.id, name: newSpace }, sender);
        if (at.serverPid !== null && serverPid !== null && window !== null) this.deps.tie?.({ host: host.id, serverPid: at.serverPid, window: at.window }, { host: from, serverPid, window });
      }
      this.startWith(opened, host, machine.command);
    } catch (err) {
      this.starting.delete(m.id);
      this.fail(next, 'not-opened', `No se pudo abrir el agente: ${(err as Error).message}`);
    }
  }

  /**
   * The agents open in a worktree, but the one of `except`, as a header names them: those a reading of
   * its machine places there, and those of the windows twb opened there that it says nothing of yet.
   */
  private agentsIn(h: HostMonitor, folder: string, except: string): string[] {
    const pid = h.snapshot.serverPid ?? null;
    const opened = this.deps.messages.list.filter((m) => m.openedIn?.folder === folder && m.openedIn.worktree === 'its' && m.to.host === h.id && m.to.serverPid === pid);
    const panes = h.snapshot.sessions.flatMap((s) => s.windows.flatMap((w) => w.panes));
    return panes.flatMap(({ id, worktreeAt }) => {
      if (id === except || (worktreeAt !== undefined && worktreeAt?.folder !== folder)) return [];
      const m = opened.find((o) => o.to.pane === id);
      const ref = this.ref(h, id);
      if (ref.agent) return worktreeAt || m ? [agentNamed(ref)] : [];
      // No agent: it is still to come, unless one was seen there, which has left, or its start failed.
      return m && !this.hasStarted(m) && !this.failedAt(m.to) ? [agentNamed({ ...ref, agent: m.to.agent })] : [];
    });
  }

  /**
   * Starts the agent of the window just opened for a message, with the message as its prompt. No
   * pass waits for it, and the pane is locked until it ends.
   */
  private startWith(m: AgentMessage, host: HostMonitor, machineCommand: string): void {
    const pane = m.to.pane!;
    const key = paneKey(m.to);
    // A window just opened: nothing else types into it yet.
    const release = this.deps.locks.take(host.id, pane);
    const start = (async () => {
      try {
        const reply = this.deps.tokens.has(host.id) ? await kitCommand(host) : null;
        const command = taskCommand({ command: machineCommand, skipPermissions: false, prompt: pasteSafe(deliveredText(m, reply)) });
        const { notice } = await startAgent(host, pane, { ...this.deps.start, command, onTyping: () => this.prompted(m.id) });
        if (!notice) {
          this.started.add(key);
          return;
        }
        // twb does not know what runs there, so it could never see it take the message.
        const now = this.deps.messages.get(m.id);
        if (now?.status === 'accepted') this.fail(now, 'not-started', notice);
      } catch (err) {
        await this.startFailed(m.id, host, pane, err as Error);
      } finally {
        release?.();
        this.starts.delete(key);
        this.starting.delete(m.id);
        this.wake();
      }
    })();
    this.starts.set(key, start);
  }

  /** Saved right before the line that starts the agent is typed: from here on the message is never pasted. */
  private prompted(id: number): void {
    const m = this.deps.messages.get(id);
    if (m?.status !== 'accepted') throw new Error('el mensaje ya no espera');
    this.deps.messages.update({ ...m, prompted: true });
  }

  /** Ends the message of a start that failed. With nothing typed its window is closed again, for a next message to open. */
  private async startFailed(id: number, host: HostMonitor, pane: string, err: Error): Promise<void> {
    const typed = err instanceof AgentStartError && err.typed;
    if (!typed) await closeWindow(host, pane);
    const m = this.deps.messages.get(id);
    // Already ended: its agent took it, or it expired.
    if (m?.status !== 'accepted') return;
    if (!typed) return this.fail({ ...m, to: emptied(m.to) }, 'not-opened', `No se pudo abrir el agente: ${err.message}`);
    if (err.message === WINDOW_CLOSED) return this.fail(m, 'closed', CLOSED);
    this.fail(m, 'not-started', err.message);
  }

  /**
   * The message twb opened the window of a waiting one for, when that one found its agent in `pane`:
   * itself, wherever its pane is by now, or another whose window it shares. It shares it when it
   * was taken with the window missing, or before anything was delivered there.
   */
  private openingAt(m: AgentMessage, pane: string, serverPid: number | null): AgentMessage | undefined {
    if (m.openedAt !== undefined) return m;
    const here = ({ to }: AgentMessage) => to.host === m.to.host && to.pane === pane && to.serverPid === serverPid;
    const list = this.deps.messages.list;
    if (!m.opens && list.some((o) => o.status === 'delivered' && here(o) && o.endedAt! <= m.at)) return undefined;
    return list.find((o) => o.openedAt !== undefined && here(o));
  }

  /**
   * Keeps where the window of a waiting message stands now, and how twb opened it when it did, for
   * the message `opening`; the message as it is then. One that shares the window of another works
   * where that one does.
   */
  private moved(m: AgentMessage, at: Pick<AgentRef, 'window' | 'pane' | 'agent' | 'serverPid'>, opening: AgentMessage | undefined): AgentMessage {
    const there = m.to.window === at.window && m.to.pane === at.pane && m.to.serverPid === at.serverPid;
    if (there && m.to.agent === at.agent && m.openedAt === opening?.openedAt && m.openedIn === opening?.openedIn) return m;
    const { openedAt: _, openedIn: __, ...rest } = m;
    const to = placed(m.to, at);
    const next: AgentMessage = {
      ...rest,
      to: opening && opening !== m ? inWorktree(to, opening.to.worktree) : to,
      // Taken before that window opened, for one that has closed since: its agent starts again too.
      ...(opening?.opens && m.at < opening.openedAt! && { opens: m.opens ?? opening.opens }),
      ...(opening && { openedAt: opening.openedAt, ...(opening.openedIn && { openedIn: opening.openedIn }) }),
    };
    this.deps.messages.update(next);
    return next;
  }

  private fail(m: AgentMessage, failure: AgentFailure, reason: string): void {
    const failed: AgentMessage = { ...m, status: 'failed', endedAt: this.now(), ...noticeTo(m.from), failure, reason };
    this.deps.messages.update(failed);
    this.ended(failed);
    console.log(`[agentes] mensaje ${m.id} sin entregar: ${reason}`);
  }

  /**
   * Whether twb is opening a window for a message of the agent in `from`, whose agent may still
   * be starting. One that waits for room is not: it may wait for hours.
   */
  opening(from: WindowRef): boolean {
    const now = this.now();
    return this.deps.messages.list.some(
      (m) =>
        (m.status === 'accepted' || m.status === 'delivering') &&
        m.opens !== undefined &&
        m.openedAt !== undefined &&
        now - m.openedAt < START_MS &&
        !fromAutomation(m.from) &&
        m.from.host === from.host &&
        m.from.serverPid === from.serverPid &&
        m.from.window === from.window,
    );
  }

  /** Whether the owner has yet to decide on something the agent in `from` asked for that opens a window: a launch, or such a message. */
  undecided(from: WindowRef): boolean {
    const here = (by: AgentRef) => by.host === from.host && by.serverPid === from.serverPid && by.window === from.window;
    return (
      this.deps.messages.list.some((m) => m.status === 'pending' && m.opens !== undefined && !fromAutomation(m.from) && here(m.from)) ||
      (this.deps.launches?.list ?? []).some((l) => l.status === 'pending' && here(l.from))
    );
  }

  /** The notice to the sender of a message, `to`, that ended without delivery. */
  private notify(m: AgentMessage, to: AgentRef): Promise<void> {
    return this.tell(to, m.endedAt ?? m.at, noticeText(m), (notice) => this.deps.messages.update({ ...m, notice }));
  }

  /** The notice to the agent of a launch: it ended with nothing opened, or opened after that. */
  private notifyLaunch(l: AgentLaunch): Promise<void> {
    return this.tell(l.from, l.endedAt ?? l.at, launchNoticeText(l), (notice) => {
      // The owner may retry it while this is typed: what became of it since has a notice of its own.
      const now = this.deps.launches!.get(l.id);
      if (now?.status === l.status && now.endedAt === l.endedAt) this.deps.launches!.update({ ...now, notice });
    });
  }

  /**
   * Types a notice of twb into the pane of `to`, or gives it up once its agent is gone or a day
   * after `since`. `keep` saves how far it got.
   */
  private async tell(to: AgentRef, since: number, text: string, keep: (notice: AgentNoticeStatus) => void): Promise<void> {
    const late = this.now() - since >= AGENT_WAIT_MS;
    let pasting = false;
    const typed = await this.typeNotice(to, text, () => {
      pasting = true;
      keep('delivering');
    });
    if (typed === 'written') return keep('delivered');
    if (typed === 'gone' || late) return keep('dropped');
    if (pasting) keep('pending');
  }

  /**
   * Types a notice of twb into the pane of `to`, only into an empty input box, so that nothing
   * typed there is lost. `waits`: not now (the box is occupied, its agent asks something, the
   * machine does not answer...). `gone`: never, its agent is not there, or typing failed.
   * `pasting` is called right before the paste.
   */
  async typeNotice(to: Pick<AgentRef, 'host' | 'pane' | 'serverPid'>, text: string, pasting: () => void = () => {}): Promise<'written' | 'waits' | 'gone'> {
    const reach = await this.reach(to);
    if (reach === 'gone') return 'gone';
    if (reach === 'wait') return 'waits';
    const { host, pane, agent, waits } = reach;
    const key = `${host.id}:${pane}`;
    // An agent that has not taken the last Enter yet still shows what was pasted before.
    if (this.resting(key, this.now())) return 'waits';
    const release = this.deps.locks.take(host.id, pane);
    if (!release) return 'waits';
    try {
      if (!(await pasteIntoBox(host.exec, pane, agent, pasteSafe(text), { empty: false, waits, pasting }))) return 'waits';
    } catch {
      return 'gone';
    } finally {
      release();
    }
    this.lastPaste.set(key, this.now());
    return 'written';
  }

  /** The activity event of a message that reached its end, on its receiver's window; none for an automation's, which tells its own run. */
  private ended(m: AgentMessage): void {
    // Delivered, failed or expired: it will not wait again.
    this.withdrawals.delete(m.id);
    if (m.status !== 'delivered' && m.status !== 'rejected' && m.status !== 'expired' && m.status !== 'failed') return;
    const { from, by } = m;
    if (fromAutomation(from)) return;
    this.deps.activity.add({
      kind: 'message',
      host: m.to.host,
      hostName: m.to.hostName,
      space: m.to.space,
      // None for a window that never opened.
      ...(m.to.window !== null ? { window: m.to.window } : {}),
      windowName: m.to.windowName,
      ...(m.to.pane !== null ? { pane: m.to.pane } : {}),
      message: {
        id: m.id,
        from: names(from),
        to: names(m.to),
        outcome: m.status,
        ...(by && by !== 'automation' ? { by } : {}),
        ...(m.opens && m.openedAt !== undefined && m.to.pane !== null ? { opened: m.opens } : {}),
      },
    });
  }
}

const DECIDED: Record<AgentDecision, string> = { accept: 'aceptado', reject: 'rechazado', always: 'aceptado y permitido siempre', team: 'aceptado, con permiso para su equipo' };

/** What a card knows of an agent on a machine that does not answer. */
function unreachable(h: HostMonitor, t: BoardTask): AgentInfo[] {
  if (!t.window?.pane) return [];
  const { space, windowName, pane } = t.window;
  return [{ address: agentAddress(h.id, pane), host: h.id, hostName: h.name, space, windowName, pane, agent: agentById(t.agent)?.name ?? t.agent, state: null, openedByYou: true, unreachable: true }];
}

/** How a window is opened for a message with none left: «again» when its receiver had one. */
function openingFor({ to, opens }: AgentMessage): AgentWindowOpening {
  return to.pane !== null || to.closed ? 'again' : (opens ?? 'new');
}

/**
 * An end without the ids of its window: it keeps which window they named (`closed`, the one it
 * has when it has it), so that another one that had its name is never taken for it.
 */
function emptied(end: AgentRef): AgentRef {
  const { window, serverPid, closed } = end;
  return { ...end, window: null, pane: null, serverPid: null, ...(!closed && window !== null && { closed: { serverPid, window } }) };
}

/**
 * An end that takes where its window is: with the ids of another, what was known of the closed one
 * goes. `namesake` stays until the next reading says it of the new one (seenEnd).
 */
function placed(to: AgentRef, at: Pick<AgentRef, 'window' | 'pane' | 'agent' | 'serverPid'>): AgentRef {
  if (at.window === null) return { ...emptied(to), ...at };
  if (at.window === to.window && at.serverPid === to.serverPid) return { ...to, ...at };
  const { closed: _, ...rest } = to;
  return { ...rest, ...at };
}

/** An end whose agent works in that worktree, or in none. */
function inWorktree(end: AgentRef, worktree: AgentRef['worktree']): AgentRef {
  const { worktree: _, ...rest } = end;
  return { ...rest, ...(worktree && { worktree }) };
}

/** A pane of a run of tmux, as the starts under way and the agents seen are kept by. */
const paneKey = ({ host, serverPid, pane }: Pick<AgentRef, 'host' | 'serverPid' | 'pane'>) => `${host}:${serverPid}:${pane}`;

/** Whether the machine's tmux server is no longer the one a pane id was taken on. */
function changedServer(ref: Pick<AgentRef, 'serverPid'>, serverPid: number | undefined): boolean {
  return ref.serverPid !== null && serverPid !== undefined && serverPid !== ref.serverPid;
}

/** The receiving machine's twb-agent.sh, from where its tmux says the kit is. */
export async function kitCommand(host: HostMonitor): Promise<string> {
  const dir = (await host.exec.run(['show-options', '-gqv', '@twb_kit_dir']).catch(() => '')).trim() || '~/tmux-web-bridge';
  return `${dir}/host-kit/twb-agent.sh`;
}
