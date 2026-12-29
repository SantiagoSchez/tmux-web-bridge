// The agents' messages, from the kit's twb-agent.sh to the receiving agent: takes a message
// from a machine (named by its agent token, never by the request), checks its sender is a pane of
// an agent that takes messages (Claude Code, Antigravity or Copilot CLI) and its receiver is one too,
// named by its pane or by its session and window, or a window twb can open. It lets it through by a
// rule between their spaces or asks the owner (the panel and a push), and delivers it at once, even
// to a working agent and over whatever its input box holds, which is lost; only a pane that asks its
// owner something, in copy mode or with no input box holds it. For an accepted message whose window
// is not there, never opened or closed since, it opens one first (agent-window.ts), one at most per
// message. A message that ends without delivery sends its sender a notice from twb, which never
// empties a box nor opens a window. The rules of the states live in shared/agent-messages.ts.

import {
  agentAddress,
  agentEnd,
  checkAgentTarget,
  checkAgentText,
  decideMessage,
  deliveredText,
  expireMessage,
  findAgentWindow,
  noticeText,
  pasteSafe,
  parseAgentAddress,
  plainName,
  ruleMatches,
  tooManyWaiting,
  AGENT_WAITING_MAX,
  AGENT_WAIT_MS,
} from '../../shared/agent-messages.js';
import { agentOf, inputBoxFree, type AgentProvider } from '../../shared/agents.js';
import { spaceName } from '../../shared/launch.js';
import type {
  ActivityEvent,
  AgentDecision,
  AgentFailure,
  AgentList,
  AgentMessage,
  AgentRef,
  AgentReplyRequest,
  AgentSendRequest,
  AgentSendResult,
  AgentStatusResult,
  AgentTarget,
  AgentWindowOpening,
  HostInfo,
  PushPayload,
} from '../../shared/types.js';
import type { MachineFolders } from './actions.js';
import type { SpaceRef } from '../../shared/space-order.js';
import type { AgentMessageStore, AgentRuleStore, WindowRef } from './agent-store.js';
import type { PaneLocks } from './answers.js';
import { foldersNamed, openAgentWindow } from './agent-window.js';
import type { HostMonitor } from './host.js';
import type { PushService } from './push.js';
import { pasteIntoBox } from './paste.js';
import { hostTargets } from './tasks.js';

/** How often the messenger looks at what waits: expiries, deliveries and notices. */
const CHECK_MS = 2000;
/**
 * After a paste into a pane, the next one waits this long, one check: an agent that has not taken
 * the Enter yet still shows the message, and the next delivery would empty it.
 */
const COOLDOWN_MS = 2000;
/** How long a send waits for a machine's folders: under the 10 s the kit gives the whole request. */
const TARGETS_MS = 6000;
/** How long an agent has to start in a window twb opened for a message. */
const START_MS = 60_000;
/** How long the windows of a restarted tmux server have to come back (tmux-continuum) before one is opened. */
const RESTORE_MS = 30_000;
/** How many open sessions and folders a refusal names. */
const NAMES_IN_REFUSAL = 40;
/** The most characters of a message its notification shows. */
const NOTICE_TEXT_MAX = 1000;
/** The most its payload takes in JSON: Web Push carries 4096 bytes, and the rest is for what is added to it. */
const NOTICE_BYTES_MAX = 3800;
const NOT_STARTED = 'La ventana se abrió, pero su agente no arrancó';
const CLOSED = 'La ventana que twb abrió para el mensaje se cerró';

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
  /** A window was opened for a message of the agent in `parent`: the board ties their cards. */
  tie?: (child: WindowRef, parent: WindowRef) => void;
  /** twb opened a space for a message: it goes next to the sender's in the list (SpaceOrder.placeAfter). */
  placeSpace?: (space: SpaceRef, parent: SpaceRef) => void;
  now?: () => number;
  /** How long a pane rests between two pastes (tests pass 0). */
  cooldownMs?: number;
}

/**
 * Where a delivery stands with its target: a pane to type into, not yet, or never. `waits` says its
 * agent waits or has finished, not working.
 */
type Reach = { host: HostMonitor; pane: string; agent: AgentProvider; waits: boolean } | 'wait' | 'gone';

const names = (r: AgentRef) => ({ hostName: r.hostName, space: r.space, windowName: r.windowName });
/** An end in a log line: its address, or its window while it is not open. */
const logged = (r: AgentRef) => (r.pane !== null ? agentAddress(r.host, r.pane) : `${r.host} «${r.windowName}»`);
/** The answer to the kit about a message: its state, its two ends and what twb does with the receiver's window. */
const answer = (m: AgentMessage): AgentSendResult => ({
  id: m.id,
  status: m.status,
  from: agentEnd(m.from),
  to: agentEnd(m.to),
  // `opens` with a pane and no `openedAt`: the window was there after all.
  ...(m.opens && (m.openedAt !== undefined || m.to.pane === null) ? { opens: m.opens } : {}),
  // `openedAt` is saved before the window is asked for: it has a pane only once it did open.
  ...(m.opens && m.openedAt !== undefined && m.to.pane !== null ? { opened: true } : {}),
});

/** Where a message goes, as taken: `opens` only for a window that is not there. */
interface Receiver {
  ref: AgentRef;
  opens?: AgentWindowOpening;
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
  private running: Promise<void> | null = null;
  private again = false;
  private timer: NodeJS.Timeout | null = null;

  constructor(private readonly deps: MessengerDeps) {
    this.now = deps.now ?? Date.now;
    this.cooldownMs = deps.cooldownMs ?? COOLDOWN_MS;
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
    while (this.running) await this.running.catch(() => {});
  }

  /** The agents a pane of `host` can message: the agent panes of the connected machines, but its own. */
  list(host: string, from: string | null): AgentList {
    const agents: AgentList['agents'] = [];
    const machines: AgentList['machines'] = [];
    for (const h of this.deps.hosts.values()) {
      const snap = h.snapshot;
      if (snap.status !== 'ok') continue;
      machines.push({ host: h.id, hostName: h.name, spaces: snap.sessions.map((s) => s.name) });
      for (const session of snap.sessions)
        for (const window of session.windows)
          for (const pane of window.panes) {
            const agent = agentOf(pane);
            if (!agent?.messages || (h.id === host && pane.id === from)) continue;
            agents.push({ address: agentAddress(h.id, pane.id), host: h.id, hostName: h.name, space: session.name, windowName: window.name, pane: pane.id, agent: agent.name, state: pane.state });
          }
    }
    return { agents, machines };
  }

  /** Takes a message from a pane of `host`, the machine its agent token names. */
  async send(host: string, body: Partial<AgentSendRequest>): Promise<AgentSendResult> {
    const from = this.sender(host, body.from);
    const text = this.text(body.text);
    const to = typeof body.to === 'object' ? await this.named(body.to) : this.addressed(body.to);
    if (to.ref.host === host && to.ref.pane === from.pane) throw new AgentError('No puedes enviarte un mensaje a ti mismo', 400);
    return this.take(from, to, text);
  }

  /** Answers message `id` from the pane it was delivered to, as a new message to its sender's window. */
  async reply(host: string, id: number, body: Partial<AgentReplyRequest>): Promise<AgentSendResult> {
    const original = this.deps.messages.get(id);
    if (!original) throw new AgentError(`No existe el mensaje ${id}`, 404);
    if (original.status !== 'delivered' || original.to.host !== host || original.to.pane !== body.from)
      throw new AgentError('Solo el panel al que se entregó el mensaje puede responderlo, y una vez entregado', 409);
    const from = this.sender(host, body.from);
    const text = this.text(body.text);
    const back = original.from;
    const h = this.machine(back.host);
    // Since a restart of its tmux, the ids name other panes, and its windows may still be coming back.
    const restarted = back.serverPid !== null && back.serverPid !== h.snapshot.serverPid;
    // The one replying is not who the reply is for, even alone in the window looked for.
    const except = back.host === host ? from.pane : null;
    const query = { ...(restarted ? { space: back.space, windowName: back.windowName } : back), except };
    return this.take(from, await this.inWindow(h, query, 'again', restarted ? back.serverPid : null), text, id);
  }

  /** Where a message `host` sent is. */
  status(host: string, id: number): AgentStatusResult {
    const m = this.deps.messages.get(id);
    if (!m || m.from.host !== host) throw new AgentError(`No existe el mensaje ${id}`, 404);
    return { ...answer(m), ...(m.reason ? { reason: m.reason } : {}) };
  }

  /** The owner's decision on a waiting message; false when it no longer waits for one. */
  decide(id: number, decision: AgentDecision): boolean {
    const m = this.deps.messages.get(id);
    const decided = m ? decideMessage(m, decision, this.now()) : null;
    if (!m || !decided) return false;
    if (decision === 'always') this.deps.rules.add({ host: m.from.host, space: m.from.space }, { host: m.to.host, space: m.to.space });
    this.deps.messages.update(decided);
    if (decided.status === 'rejected') this.ended(decided);
    this.wake();
    console.log(`[agentes] mensaje ${id}: ${decision === 'reject' ? 'rechazado' : decision === 'always' ? 'aceptado y permitido siempre' : 'aceptado'}`);
    return true;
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

  // ------------------------------------------------------------ taking

  private sender(host: string, from: unknown): AgentRef {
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
    const opening = this.recentOpening(h, { space: ctx.session.name, windowName: ctx.window.name });
    if (opening?.to.pane !== to.pane) throw new AgentError(`${agentAddress(to.host, to.pane)} no ejecuta ningún agente`, 409);
    return { ref: this.ref(h, to.pane, opening.to.agent) };
  }

  /** The receiver a session and a window name. */
  private async named(raw: unknown): Promise<Receiver> {
    const given = (raw ?? {}) as Partial<Record<keyof AgentTarget, unknown>>;
    const text = (v: unknown) => (typeof v === 'string' ? v : '');
    const target = { machine: text(given.machine), session: text(given.session), window: text(given.window) };
    const why = checkAgentTarget(target);
    if (why) throw new AgentError(why, 400);
    return this.inWindow(this.machine(target.machine), { space: target.session, windowName: target.window }, 'new', null);
  }

  /**
   * The receiver in a window of a machine, as the hub sees it now: the agent that runs there,
   * or, when the window is not there, the one twb opens once the message is accepted, in the
   * open session of that name or of the added folder that has it.
   */
  private async inWindow(h: HostMonitor, query: WindowQuery, opens: AgentWindowOpening, serverPid: number | null): Promise<Receiver> {
    const { space, windowName } = query;
    const found = findAgentWindow(h.snapshot.sessions, query);
    if (found.kind === 'agent') return { ref: this.ref(h, found.pane) };
    if (found.kind === 'several') {
      const addresses = found.panes.map((p) => agentAddress(h.id, p)).join(', ');
      throw new AgentError(`Hay más de un agente en las ventanas «${windowName}» de «${space}» en ${h.name}: ${addresses}. Envía a una de esas direcciones`, 409);
    }
    if (found.kind === 'no-agent') {
      const opening = this.recentOpening(h, query);
      if (!opening) throw new AgentError(`La ventana «${windowName}» de «${space}» en ${h.name} no ejecuta ningún agente`, 409);
      return { ref: { ...opening.to } };
    }
    const session = found.session?.name ?? (await this.folderSession(h, space));
    return { ref: { host: h.id, hostName: h.name, space: session, window: null, windowName, pane: null, serverPid }, opens };
  }

  /** The session the one folder of that name would open; refuses none, several, or folders that cannot be read. */
  private async folderSession(h: HostMonitor, space: string): Promise<string> {
    const targets = await hostTargets(h, this.deps.machineFolders(h), TARGETS_MS);
    if (!targets.folders) throw new AgentError(`No hay ninguna sesión «${space}» abierta en ${h.name} y no se han podido leer sus carpetas: ${targets.foldersError ?? targets.error ?? 'la máquina no está conectada'}`, 409);
    const list = { home: targets.home ?? '', folders: targets.folders };
    const named = foldersNamed(list, space).filter((f) => !f.missing);
    if (named.length > 1) throw new AgentError(`Hay varias carpetas «${space}» en ${h.name}: abre la sesión en el panel o usa otro nombre`, 409);
    if (named.length) return spaceName(named[0].sub ?? list.folders.find((f) => f.path === named[0].folder)!.name);
    const sessions = h.snapshot.sessions.map((s) => s.name);
    const folders = [...new Set(list.folders.filter((f) => !f.missing).flatMap((f) => (f.subfolders ? f.children : [f.name])))];
    // One line of at most so many names, whatever they hold.
    let left = NAMES_IN_REFUSAL;
    const names = (all: string[]) => {
      const shown = all.slice(0, left);
      left -= shown.length;
      const line = shown.map((n) => n.replace(/[\p{Cc}\u2028\u2029]/gu, ' ')).join(', ') || (all.length ? '' : 'ninguna');
      return shown.length < all.length ? `${line}…` : line;
    };
    throw new AgentError(`No hay ninguna sesión abierta ni carpeta «${space}» en ${h.name}. Sesiones abiertas: ${names(sessions)}. Carpetas: ${names(folders)}`, 404);
  }

  /** The latest message twb opened that window for, or is opening it for, while its agent may still be starting. */
  private recentOpening(h: HostMonitor, { space, windowName, except }: WindowQuery): AgentMessage | undefined {
    const now = this.now();
    return this.deps.messages.list
      .filter(
        (m) =>
          m.openedAt !== undefined &&
          now - m.openedAt < START_MS &&
          m.to.host === h.id &&
          plainName(spaceName(m.to.space)) === plainName(spaceName(space)) &&
          plainName(m.to.windowName) === plainName(windowName) &&
          // One that failed with no pane left no window: it never opened, or was closed again.
          (m.to.pane !== null ? m.to.pane !== except && m.to.serverPid === (h.snapshot.serverPid ?? null) : m.status !== 'failed'),
      )
      .sort((a, b) => b.openedAt! - a.openedAt!)[0];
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

  private take(from: AgentRef, { ref: to, opens }: Receiver, text: string, replyTo?: number): AgentSendResult {
    if (tooManyWaiting(this.deps.messages.list)) throw new AgentError(`Ya hay ${AGENT_WAITING_MAX} mensajes sin entregar, esperando a que el dueño decida o a que su destino pueda recibirlos`, 409);
    const now = this.now();
    const fromSpace = { host: from.host, space: from.space };
    const toSpace = { host: to.host, space: to.space };
    const allowed = this.deps.rules.list.some((r) => ruleMatches(r, fromSpace, toSpace));
    const m = this.deps.messages.add({
      at: now,
      from,
      to,
      text,
      ...(replyTo !== undefined ? { replyTo } : {}),
      ...(opens ? { opens } : {}),
      ...(allowed ? { status: 'accepted', by: 'rule', decidedAt: now } : { status: 'pending' }),
    });
    console.log(`[agentes] mensaje ${m.id} de ${logged(from)} a ${logged(to)}${allowed ? ': permitido por una regla' : ': espera tu decisión'}`);
    if (allowed) this.wake();
    else void this.deps.push.send(this.pushOf(m), undefined, { about: { kind: 'message', id: m.id } }).catch((err: Error) => console.warn(`[agentes] push del mensaje ${m.id}: ${err.message}`));
    return answer(m);
  }

  private pushOf(m: AgentMessage): PushPayload {
    const where = (r: AgentRef) => {
      const { hostName, space, windowName } = agentEnd(r);
      return `${hostName} › ${space} › ${windowName}`;
    };
    // What accepting it opens, when the receiver's window is not there.
    const opening = m.to.pane !== null || !m.opens ? '' : m.opens === 'new' ? ' (ventana nueva)' : ' (se volverá a abrir)';
    const title = `📨 Mensaje de ${where(m.from)}`;
    const to = `Para ${where(m.to)}${opening}: `;
    // By code points: a cut never splits a character.
    const text = [...m.text.replace(/\s+/g, ' ').trim()];
    const showing = (shown: number): PushPayload => {
      const missing = text.length - shown;
      return {
        title,
        body: `${to}${text.slice(0, shown).join('')}${missing ? `… (${missing === 1 ? 'falta 1 carácter' : `faltan ${missing} caracteres`})` : ''}`,
        tag: `agent-${m.id}`,
        url: '/',
        actions: [
          { action: 'agent:accept', title: 'Aceptar' },
          { action: 'agent:reject', title: 'Rechazar' },
        ],
        agentMessage: { id: m.id },
      };
    };
    // The names are cut to a length of their own (agentEnd), so some of the text always fits.
    let shown = Math.min(text.length, NOTICE_TEXT_MAX);
    while (shown > 0 && Buffer.byteLength(JSON.stringify(showing(shown))) > NOTICE_BYTES_MAX) shown--;
    return showing(shown);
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
    for (const m of this.deps.messages.list.filter((x) => x.status === 'pending')) this.follow(m);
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
      if (claim(`${m.from.host}:${m.from.pane}`)) await this.notify(m);
    }
  }

  private resting(key: string, now: number): boolean {
    return now - (this.lastPaste.get(key) ?? -Infinity) < this.cooldownMs;
  }

  /** Whether a notice may be typed into its sender's pane now: read again, the same tmux server, its agent asking nothing. */
  private async reach(ref: AgentRef): Promise<Reach> {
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
   * One step of an accepted message: typed into the agent of its receiver's window when that
   * one can take it; else it waits, its window is opened, or it ends. `claim` gives the pane
   * to the oldest message of this pass.
   */
  private async deliver(waiting: AgentMessage, claim: (pane: string) => boolean): Promise<void> {
    const host = this.deps.hosts.get(waiting.to.host);
    if (!host) return this.fail(waiting, waiting.to.pane === null ? 'not-opened' : 'no-agent', 'La máquina del destino ya no está en el panel');
    if (host.snapshot.status !== 'ok') return;
    // Read right before looking for the window by name, so none is opened that is there already.
    await host.refresh().catch(() => {});
    const snap = host.snapshot;
    if (snap.status !== 'ok') return;
    const { found, except, restarted, restoring } = this.lookFor(waiting, snap);
    if (found.kind !== 'agent') {
      // The restored windows have their time to come back.
      if (restoring) return;
      if (found.kind === 'several') return this.fail(waiting, 'several', 'Hay más de un agente en las ventanas de ese nombre');
      if (found.kind === 'no-agent') return this.awaitAgent(waiting, host, restarted, except);
      return this.openWindow(waiting, host);
    }
    const { pane, window } = host.findPane(found.pane)!;
    const agent = agentOf(pane)!;
    const serverPid = snap.serverPid ?? null;
    this.started.add(`${host.id}:${serverPid}:${pane.id}`);
    const m = this.moved(waiting, { window: window.id, pane: pane.id, agent: agent.id, serverPid }, this.openedAt(waiting, pane.id, serverPid));
    if (!claim(`${host.id}:${pane.id}`)) return;
    // An agent just started has no state until its first hook: in a window twb opened, its empty box is enough.
    if (!inputBoxFree(pane) && !(pane.state === null && !pane.inMode && m.openedAt !== undefined)) return;
    const command = this.deps.tokens.has(host.id) ? await kitCommand(host) : null;
    const release = this.deps.locks.take(host.id, pane.id);
    // Something is being typed into it: the next pass.
    if (!release) return;
    const delivering: AgentMessage = { ...m, status: 'delivering' };
    let current = m;
    let sent: boolean;
    try {
      sent = await pasteIntoBox(host.exec, pane.id, agent, pasteSafe(deliveredText(m, command)), {
        // No key goes to a box of an agent in no known state: it takes the paste only if it is empty.
        empty: pane.state !== null,
        waits: pane.state !== 'busy',
        // Saved right before the paste: a hub that stops in the middle never pastes it twice.
        pasting: () => this.deps.messages.update((current = delivering)),
      });
    } catch (err) {
      return this.fail(current, 'not-typed', `No se pudo escribir en el destino: ${(err as Error).message}`);
    } finally {
      release();
    }
    if (!sent) {
      // No Enter went: the message still waits.
      if (current !== m) this.deps.messages.update(m);
      return;
    }
    this.lastPaste.set(`${host.id}:${pane.id}`, this.now());
    const done: AgentMessage = { ...delivering, status: 'delivered', endedAt: this.now() };
    this.deps.messages.update(done);
    this.ended(done);
    console.log(`[agentes] mensaje ${m.id} entregado en ${logged(m.to)}`);
  }

  /**
   * Where the window of a message's receiver stands in a reading of its machine: by its ids, or
   * by its names alone once the tmux server that gave them is gone. `except`: the sender's pane,
   * when this server has it. `restoring`: the windows of this server may still be coming back.
   */
  private lookFor({ from, to }: AgentMessage, snap: HostInfo) {
    const pid = snap.serverPid ?? null;
    const restarted = to.serverPid !== null && to.serverPid !== pid;
    const except = from.host === to.host && from.serverPid === pid ? from.pane : null;
    const found = findAgentWindow(snap.sessions, { ...(restarted ? { space: to.space, windowName: to.windowName } : to), except });
    return { found, except, restarted, restoring: this.restoring(snap, restarted) };
  }

  /**
   * Keeps a message the owner has not decided on in step with its receiver's window, as the hub
   * last read it, so that its card says what accepting it does. Nothing is asked of the machine
   * and nothing is opened.
   */
  private follow(m: AgentMessage): void {
    const host = this.deps.hosts.get(m.to.host);
    if (!host || host.snapshot.status !== 'ok') return;
    const snap = host.snapshot;
    const { found, restoring } = this.lookFor(m, snap);
    if (found.kind === 'agent') {
      const { pane, window } = host.findPane(found.pane)!;
      const serverPid = snap.serverPid ?? null;
      this.started.add(`${host.id}:${serverPid}:${pane.id}`);
      return this.place(m, { window: window.id, pane: pane.id, agent: agentOf(pane)!.id, serverPid }, undefined);
    }
    if (restoring || found.kind !== 'missing') return;
    // A window twb is opening, or has just opened, may not be in this reading yet.
    const opening = this.recentOpening(host, m.to);
    if (opening && !this.hasStarted(opening)) return;
    const opens = m.to.pane !== null ? 'again' : (m.opens ?? 'new');
    this.place(m, { window: null, pane: null, agent: m.to.agent, serverPid: null }, opens);
  }

  /** Saves where the receiver of a pending message stands and what accepting it opens, if either changed. */
  private place(m: AgentMessage, at: Pick<AgentRef, 'window' | 'pane' | 'agent' | 'serverPid'>, opens: AgentWindowOpening | undefined): void {
    if (m.to.window === at.window && m.to.pane === at.pane && m.to.agent === at.agent && m.to.serverPid === at.serverPid && m.opens === opens) return;
    const { opens: _, ...rest } = m;
    this.deps.messages.update({ ...rest, to: { ...m.to, ...at }, ...(opens ? { opens } : {}) });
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
      this.started.has(`${to.host}:${to.serverPid}:${to.pane}`) ||
      this.deps.messages.list.some((m) => m.status === 'delivered' && m.to.host === to.host && m.to.pane === to.pane && m.to.serverPid === to.serverPid)
    );
  }

  /** The window of a message is there with no agent: its agent may be starting; else the message ends. */
  private awaitAgent(m: AgentMessage, host: HostMonitor, restarted: boolean, except: string | null): void {
    const opening = this.recentOpening(host, { ...m.to, except });
    if (opening) {
      // Opened for another message: this one takes where it is, so that its header says so too.
      const { window, pane, agent, serverPid } = opening.to;
      if (pane !== null) this.moved(m, { window, pane, agent, serverPid }, opening.openedAt);
      return;
    }
    if (m.openedAt !== undefined && !restarted && !this.hasStarted(m)) return this.fail(m, 'not-started', NOT_STARTED);
    this.fail(m, 'no-agent', 'La ventana del destino ya no ejecuta ningún agente');
  }

  /** Opens the window of a message that has none, with its agent; the next checks deliver it. */
  private async openWindow(m: AgentMessage, host: HostMonitor): Promise<void> {
    // twb opened a window for it already, and opens one per message at most: the owner closes it to
    // cancel the message. One not seen with its agent waits its minute, since this reading may be
    // older than the window. With no pane, a hub stopped before it could open it.
    if (m.openedAt !== undefined && m.to.pane !== null) {
      if (!this.hasStarted(m) && this.now() - m.openedAt < START_MS) return;
      return this.fail(m, 'closed', CLOSED);
    }
    const opening = this.recentOpening(host, m.to);
    // Opened a moment ago for another message and not seen with its agent yet: it may not be read yet.
    if (opening && opening.to.pane !== null && !this.hasStarted(opening)) return;
    const opens = m.to.pane === null ? (m.opens ?? 'new') : 'again';
    const next: AgentMessage = { ...m, to: { ...m.to, window: null, pane: null, serverPid: null }, opens, openedAt: this.now() };
    // Saved before the call: a hub that stops right after finds the window by its name and opens no other.
    this.deps.messages.update(next);
    try {
      const { newSpace, ...at } = await openAgentWindow(host, this.deps.machineFolders(host), next.to);
      this.deps.messages.update({ ...next, to: { ...next.to, ...at } });
      console.log(`[agentes] mensaje ${m.id}: ventana abierta en ${logged({ ...next.to, ...at })}`);
      const { host: from, serverPid, window, space } = m.from;
      if (newSpace !== undefined) this.deps.placeSpace?.({ host: host.id, name: newSpace }, { host: from, name: space });
      if (at.serverPid !== null && serverPid !== null && window !== null) this.deps.tie?.({ host: host.id, serverPid: at.serverPid, window: at.window }, { host: from, serverPid, window });
    } catch (err) {
      this.fail(next, 'not-opened', `No se pudo abrir la ventana: ${(err as Error).message}`);
    }
  }

  /**
   * When twb opened the window of a waiting message that found its agent in `pane`, if it did:
   * for this message, wherever its pane is by now, or for another one whose window this one shares.
   * It shares it when it was taken with the window missing, or before anything was delivered there.
   */
  private openedAt(m: AgentMessage, pane: string, serverPid: number | null): number | undefined {
    if (m.openedAt !== undefined) return m.openedAt;
    const here = ({ to }: AgentMessage) => to.host === m.to.host && to.pane === pane && to.serverPid === serverPid;
    const list = this.deps.messages.list;
    if (!m.opens && list.some((o) => o.status === 'delivered' && here(o) && o.endedAt! <= m.at)) return undefined;
    return list.find((o) => o.openedAt !== undefined && here(o))?.openedAt;
  }

  /** Keeps where the window of a waiting message stands now; the message as it is then. */
  private moved(m: AgentMessage, at: Pick<AgentRef, 'window' | 'pane' | 'agent' | 'serverPid'>, openedAt: number | undefined): AgentMessage {
    const same = m.to.window === at.window && m.to.pane === at.pane && m.to.agent === at.agent && m.to.serverPid === at.serverPid && m.openedAt === openedAt;
    if (same) return m;
    const { openedAt: _, ...rest } = m;
    const next: AgentMessage = { ...rest, to: { ...m.to, ...at }, ...(openedAt !== undefined ? { openedAt } : {}) };
    this.deps.messages.update(next);
    return next;
  }

  private fail(m: AgentMessage, failure: AgentFailure, reason: string): void {
    const failed: AgentMessage = { ...m, status: 'failed', endedAt: this.now(), notice: 'pending', failure, reason };
    this.deps.messages.update(failed);
    this.ended(failed);
    console.log(`[agentes] mensaje ${m.id} sin entregar: ${reason}`);
  }

  /** The notice to the sender of a message that ended without delivery; dropped once the sender is gone or after a day. */
  private async notify(m: AgentMessage): Promise<void> {
    const drop = () => this.deps.messages.update({ ...m, notice: 'dropped' });
    const late = this.now() - (m.endedAt ?? m.at) >= AGENT_WAIT_MS;
    const reach = await this.reach(m.from);
    if (reach === 'gone' || (reach === 'wait' && late)) return drop();
    if (reach === 'wait') return;
    const { host, pane, agent, waits } = reach;
    const release = this.deps.locks.take(host.id, pane);
    if (!release) return;
    let pasting = false;
    let sent: boolean;
    try {
      sent = await pasteIntoBox(host.exec, pane, agent, pasteSafe(noticeText(m)), {
        empty: false,
        waits,
        pasting: () => {
          pasting = true;
          this.deps.messages.update({ ...m, notice: 'delivering' });
        },
      });
    } catch {
      return drop();
    } finally {
      release();
    }
    if (!sent) {
      if (late) return drop();
      if (pasting) this.deps.messages.update(m);
      return;
    }
    this.lastPaste.set(`${m.from.host}:${m.from.pane}`, this.now());
    this.deps.messages.update({ ...m, notice: 'delivered' });
  }

  /** The activity event of a message that reached its end, on its receiver's window. */
  private ended(m: AgentMessage): void {
    if (m.status !== 'delivered' && m.status !== 'rejected' && m.status !== 'expired' && m.status !== 'failed') return;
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
        from: names(m.from),
        to: names(m.to),
        outcome: m.status,
        ...(m.by ? { by: m.by } : {}),
        ...(m.opens && m.openedAt !== undefined && m.to.pane !== null ? { opened: m.opens } : {}),
      },
    });
  }
}

/** Whether the machine's tmux server is no longer the one a pane id was taken on. */
function changedServer(ref: AgentRef, serverPid: number | undefined): boolean {
  return ref.serverPid !== null && serverPid !== undefined && serverPid !== ref.serverPid;
}

/** The receiving machine's twb-agent.sh, from where its tmux says the kit is. */
async function kitCommand(host: HostMonitor): Promise<string> {
  const dir = (await host.exec.run(['show-options', '-gqv', '@twb_kit_dir']).catch(() => '')).trim() || '~/tmux-web-bridge';
  return `${dir}/host-kit/twb-agent.sh`;
}
