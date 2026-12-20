// The agents' messages, from the kit's twb-agent.sh to the receiving agent: takes a message
// from a machine (named by its agent token, never by the request), checks both ends are panes of an
// agent that takes messages (Claude Code or Antigravity), lets it through by a rule between their spaces or asks the owner (the panel and a push),
// and delivers it once the receiver is free: waiting or finished, not in copy mode and with its
// input box empty, read right before the paste. A message that ends without delivery sends its
// sender a notice from twb the same way. The rules of the states live in shared/agent-messages.ts.

import {
  agentAddress,
  checkAgentText,
  decideMessage,
  deliveredText,
  expireMessage,
  noticeText,
  pasteSafe,
  parseAgentAddress,
  ruleMatches,
  tooManyWaiting,
  AGENT_WAITING_MAX,
  AGENT_WAIT_MS,
} from '../../shared/agent-messages.js';
import { agentOf } from '../../shared/agents.js';
import type {
  ActivityEvent,
  AgentDecision,
  AgentList,
  AgentMessage,
  AgentRef,
  AgentReplyRequest,
  AgentSendRequest,
  AgentSendResult,
  AgentStatusResult,
  PaneState,
  PushPayload,
} from '../../shared/types.js';
import type { AgentMessageStore, AgentRuleStore } from './agent-store.js';
import type { HostMonitor } from './host.js';
import { pasteIntoPane } from './paste.js';

/** How often the messenger looks at what waits: expiries, deliveries and notices. */
const CHECK_MS = 2000;
/** After a paste into a pane, the next one waits this long: the kit marks the turn a moment later. */
const COOLDOWN_MS = 5000;
/** The pane states of an agent that takes a new prompt: waiting or finished. */
const FREE: ReadonlySet<PaneState> = new Set(['idle', 'done']);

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
  push: { send(payload: PushPayload): Promise<number> };
  activity: { add(e: Omit<ActivityEvent, 'id' | 'at'>): ActivityEvent };
  now?: () => number;
  /** How long a pane rests between two pastes (tests pass 0). */
  cooldownMs?: number;
}

/** Where a delivery stands with its target: reachable and free, not yet, or never. */
type Reach = { host: HostMonitor } | 'wait' | 'gone';

const names = (r: AgentRef) => ({ hostName: r.hostName, space: r.space, windowName: r.windowName });

export class AgentMessenger {
  private readonly now: () => number;
  private readonly cooldownMs: number;
  private readonly lastPaste = new Map<string, number>();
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
    for (const h of this.deps.hosts.values()) {
      const snap = h.snapshot;
      if (snap.status !== 'ok') continue;
      for (const session of snap.sessions)
        for (const window of session.windows)
          for (const pane of window.panes) {
            const agent = agentOf(pane);
            if (!agent?.messages || (h.id === host && pane.id === from)) continue;
            agents.push({ address: agentAddress(h.id, pane.id), host: h.id, hostName: h.name, space: session.name, windowName: window.name, pane: pane.id, agent: agent.name, state: pane.state });
          }
    }
    return { agents };
  }

  /** Takes a message from a pane of `host`, the machine its agent token names. */
  send(host: string, body: Partial<AgentSendRequest>): AgentSendResult {
    const from = this.sender(host, body.from);
    const text = this.text(body.text);
    const to = parseAgentAddress(typeof body.to === 'string' ? body.to : '');
    if (!to) throw new AgentError('La dirección del destino no es válida: usa máquina:%panel, como la da «twb-agent.sh list»', 400);
    if (to.host === host && to.pane === from.pane) throw new AgentError('No puedes enviarte un mensaje a ti mismo', 400);
    return this.take(from, this.receiver(to.host, to.pane), text);
  }

  /** Answers message `id` from the pane it was delivered to, as a new message to its sender. */
  reply(host: string, id: number, body: Partial<AgentReplyRequest>): AgentSendResult {
    const original = this.deps.messages.get(id);
    if (!original) throw new AgentError(`No existe el mensaje ${id}`, 404);
    if (original.status !== 'delivered' || original.to.host !== host || original.to.pane !== body.from)
      throw new AgentError('Solo el panel al que se entregó el mensaje puede responderlo, y una vez entregado', 409);
    const from = this.sender(host, body.from);
    const text = this.text(body.text);
    const back = this.deps.hosts.get(original.from.host);
    const snap = back?.snapshot;
    const ctx = snap?.status === 'ok' && !changedServer(original.from, snap.serverPid) ? back!.findPane(original.from.pane) : null;
    if (!ctx || !agentOf(ctx.pane)?.messages) throw new AgentError('El panel que envió el mensaje ya no está', 404);
    return this.take(from, this.receiver(original.from.host, original.from.pane), text, id);
  }

  /** Where a message `host` sent is. */
  status(host: string, id: number): AgentStatusResult {
    const m = this.deps.messages.get(id);
    if (!m || m.from.host !== host) throw new AgentError(`No existe el mensaje ${id}`, 404);
    return { id, status: m.status, ...(m.reason ? { reason: m.reason } : {}) };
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

  private receiver(host: string, pane: string): AgentRef {
    const h = this.deps.hosts.get(host);
    if (!h) throw new AgentError(`No existe la máquina ${host}`, 404);
    if (h.snapshot.status !== 'ok') throw new AgentError(`La máquina ${host} no está conectada`, 404);
    const ctx = h.findPane(pane);
    if (!ctx) throw new AgentError(`No existe el panel ${agentAddress(host, pane)}`, 404);
    if (!agentOf(ctx.pane)?.messages) throw new AgentError(`${agentAddress(host, pane)} no ejecuta ningún agente`, 409);
    return this.ref(h, pane);
  }

  private text(raw: unknown): string {
    const text = typeof raw === 'string' ? raw : '';
    const why = checkAgentText(text);
    if (why) throw new AgentError(why, 400);
    return text;
  }

  private ref(h: HostMonitor, pane: string): AgentRef {
    const ctx = h.findPane(pane)!;
    return { host: h.id, hostName: h.name, space: ctx.session.name, window: ctx.window.id, windowName: ctx.window.name, pane, agent: agentOf(ctx.pane)!.id, serverPid: h.snapshot.serverPid ?? null };
  }

  private take(from: AgentRef, to: AgentRef, text: string, replyTo?: number): AgentSendResult {
    if (tooManyWaiting(this.deps.messages.list)) throw new AgentError(`Ya hay ${AGENT_WAITING_MAX} mensajes sin entregar, esperando a que el dueño decida o a que su destino quede libre`, 409);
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
      ...(allowed ? { status: 'accepted', by: 'rule', decidedAt: now } : { status: 'pending' }),
    });
    console.log(`[agentes] mensaje ${m.id} de ${agentAddress(from.host, from.pane)} a ${agentAddress(to.host, to.pane)}${allowed ? ': permitido por una regla' : ': espera tu decisión'}`);
    if (allowed) this.wake();
    else void this.deps.push.send(this.pushOf(m)).catch((err: Error) => console.warn(`[agentes] push del mensaje ${m.id}: ${err.message}`));
    return { id: m.id, status: m.status };
  }

  private pushOf(m: AgentMessage): PushPayload {
    const many = this.deps.hosts.size > 1;
    const where = (r: AgentRef) => `«${r.windowName}» [${r.space}]${many ? ` · ${r.hostName}` : ''}`;
    const line = m.text.replace(/\s+/g, ' ').trim();
    // «Aceptar» only on a text the owner could read whole: a cut one is accepted in the panel.
    const cut = line.length > 140;
    const reject = { action: 'agent:reject', title: 'Rechazar' };
    return {
      title: `📨 Mensaje de ${where(m.from)}`,
      body: `Para ${where(m.to)}: ${cut ? `${line.slice(0, 139)}…` : line}`,
      tag: `agent-${m.id}`,
      url: '/',
      actions: cut ? [reject] : [{ action: 'agent:accept', title: 'Aceptar' }, reject],
      agentMessage: { id: m.id },
    };
  }

  // ------------------------------------------------------------ delivering

  private async pass(): Promise<void> {
    const now = this.now();
    for (const m of this.deps.messages.list) {
      const expired = expireMessage(m, now);
      if (!expired) continue;
      this.deps.messages.update(expired);
      this.ended(expired);
    }
    // One paste per pane per pass, the oldest first: the next one finds Claude Code at work.
    const touched = new Set<string>();
    const byId = (a: AgentMessage, b: AgentMessage) => a.id - b.id;
    for (const m of this.deps.messages.list.filter((x) => x.status === 'accepted').sort(byId)) {
      const key = `${m.to.host}:${m.to.pane}`;
      if (touched.has(key) || this.resting(key, now)) continue;
      touched.add(key);
      await this.deliver(m);
    }
    for (const m of this.deps.messages.list.filter((x) => x.notice === 'pending').sort(byId)) {
      const key = `${m.from.host}:${m.from.pane}`;
      if (touched.has(key) || this.resting(key, now)) continue;
      touched.add(key);
      await this.notify(m);
    }
  }

  private resting(key: string, now: number): boolean {
    return now - (this.lastPaste.get(key) ?? -Infinity) < this.cooldownMs;
  }

  /** Whether a pane can take a paste now: read again, the same tmux server, its agent free, its box empty. */
  private async reach(ref: AgentRef): Promise<Reach> {
    const host = this.deps.hosts.get(ref.host);
    if (!host) return 'gone';
    if (host.snapshot.status !== 'ok') return 'wait';
    await host.refresh().catch(() => {});
    const snap = host.snapshot;
    if (snap.status !== 'ok') return 'wait';
    if (changedServer(ref, snap.serverPid)) return 'gone';
    const ctx = host.findPane(ref.pane);
    const agent = ctx ? agentOf(ctx.pane) : null;
    if (!ctx || !agent?.messages) return 'gone';
    if (!ctx.pane.state || !FREE.has(ctx.pane.state) || ctx.pane.inMode) return 'wait';
    const screen = await host.exec.run(['capture-pane', '-p', '-e', '-J', '-t', ref.pane]).catch(() => null);
    return screen !== null && agent.boxIsEmpty(screen) ? { host } : 'wait';
  }

  private async deliver(m: AgentMessage): Promise<void> {
    const reach = await this.reach(m.to);
    if (reach === 'wait') return;
    if (reach === 'gone') return this.fail(m, 'El destino se cerró o ya no ejecuta ningún agente');
    const { host } = reach;
    const command = this.deps.tokens.has(host.id) ? await kitCommand(host) : null;
    // Saved before the paste: a hub that stops in the middle never pastes it twice.
    const delivering: AgentMessage = { ...m, status: 'delivering' };
    this.deps.messages.update(delivering);
    try {
      await pasteIntoPane(host.exec, m.to.pane, pasteSafe(deliveredText(delivering, command)), { submit: true });
    } catch (err) {
      return this.fail(delivering, `No se pudo escribir en el destino: ${(err as Error).message}`);
    }
    this.lastPaste.set(`${m.to.host}:${m.to.pane}`, this.now());
    const done: AgentMessage = { ...delivering, status: 'delivered', endedAt: this.now() };
    this.deps.messages.update(done);
    this.ended(done);
    console.log(`[agentes] mensaje ${m.id} entregado en ${agentAddress(m.to.host, m.to.pane)}`);
  }

  private fail(m: AgentMessage, reason: string): void {
    const failed: AgentMessage = { ...m, status: 'failed', endedAt: this.now(), notice: 'pending', reason };
    this.deps.messages.update(failed);
    this.ended(failed);
    console.log(`[agentes] mensaje ${m.id} sin entregar: ${reason}`);
  }

  /** The notice to the sender of a message that ended without delivery; dropped once the sender is gone or after a day. */
  private async notify(m: AgentMessage): Promise<void> {
    const reach = await this.reach(m.from);
    if (reach === 'wait' && this.now() - (m.endedAt ?? m.at) < AGENT_WAIT_MS) return;
    if (reach === 'wait' || reach === 'gone') return this.deps.messages.update({ ...m, notice: 'dropped' });
    this.deps.messages.update({ ...m, notice: 'delivering' });
    try {
      await pasteIntoPane(reach.host.exec, m.from.pane, pasteSafe(noticeText(m)), { submit: true });
    } catch {
      return this.deps.messages.update({ ...m, notice: 'dropped' });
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
      window: m.to.window,
      windowName: m.to.windowName,
      pane: m.to.pane,
      message: { id: m.id, from: names(m.from), to: names(m.to), outcome: m.status, ...(m.by ? { by: m.by } : {}) },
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
