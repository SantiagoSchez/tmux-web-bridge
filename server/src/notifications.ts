import { markedAgentOf } from '../../shared/agents.js';
import type { NotifyRequest, PaneState, PushPayload } from '../../shared/types.js';
import { type Asked, COPY_MODE, fingerprintOf, pickChoice, readQuestion, refuseCut } from './answers.js';
import { BoardError } from './board.js';
import type { Config } from './config.js';
import type { ConnectionRegistry } from './connections.js';
import type { FamilyNotices } from './family-notices.js';
import type { HostMonitor, PaneContext, PaneTransition } from './host.js';
import { type AlertState, noticeState } from './pane-notice.js';
import type { HeldReason, NoticeAbout, PushService } from './push.js';
import type { TallWindows } from './tall-window.js';

const ALERT: Record<AlertState, { icon: string; label: string }> = {
  question: { icon: '🙋', label: 'Pregunta' },
  attention: { icon: '💬', label: 'Necesita atención' },
  done: { icon: '✅', label: 'Terminado' },
};

function isAlert(s: PaneState | null | undefined): s is AlertState {
  return s === 'question' || s === 'attention' || s === 'done';
}

/**
 * The answer button of a notification: chooses the option in the pane, only when the pane still shows
 * the very same menu as its agent draws it (a late tap must never type a digit into whatever replaced
 * it) and the option is one the menu offers. False when that question is no longer there; throws a
 * BoardError saying why when it is and takes no key: copy mode, a text half written in it, or a
 * cursor that cannot be taken to the option.
 */
export async function respondToChoice(host: HostMonitor, pane: string, key: string, fingerprint: string, windows: TallWindows): Promise<boolean> {
  const ctx = host.findPane(pane);
  if (!ctx) return false;
  if (ctx.pane.inMode) throw new BoardError(COPY_MODE, 409);
  // Read, checked and typed into with the same room: the menu may not fit in the pane.
  return windows.hold(host.id, host.exec, pane, async (room) => {
    const asked = await readQuestion(host.exec, ctx.pane).catch(() => null);
    if (!asked) await refuseCut(host.exec, ctx.pane, room);
    if (!asked || fingerprintOf(asked) !== fingerprint || !asked.prompt.choices.some((c) => c.key === key)) return false;
    await pickChoice(host.exec, pane, asked, key);
    return true;
  });
}

/** Hash route of a pane in the web app (ids without their tmux sigil). */
export function paneUrl(host: string, windowId: string, paneId: string): string {
  return `/#/h/${encodeURIComponent(host)}/w/${windowId.replace(/^@/, '')}/p/${paneId.replace(/^%/, '')}`;
}

/** Last meaningful lines of a pane, as a one-line notification body. */
function summarize(capture: string): string {
  const lines = capture
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    // Skip borders and rules drawn with box characters.
    .filter((l) => l && /[\p{L}\p{N}]/u.test(l));
  return lines.slice(-3).join(' · ').slice(0, 200);
}

/**
 * Decides when and where to push. Two sources:
 *  - the host's tmux-window-title.sh posts to /api/notify with the question or
 *    answer text and whether you are looking at that pane in a terminal;
 *  - as a fallback, a pane icon changing to 🙋/💬/✅ that no script reported
 *    within a few seconds (host without host-kit, hub unreachable from it...).
 * Nothing is pushed for a pane someone has open in the web app. What else holds a
 * notice back, and the devices it goes to, are PushService's to decide: it is asked
 * with held() before the pane is read and again once its menu is.
 *
 * Both ask `family` about a finished turn before pushing it: an agent's goes to
 * the agent that opened it, and that one's waits for its agents (family-notices.ts).
 */
export class Notifier {
  private readonly timers = new Map<string, NodeJS.Timeout>();
  private readonly scriptAt = new Map<string, number>();

  constructor(
    private readonly config: Config,
    private readonly hosts: Map<string, HostMonitor>,
    private readonly push: PushService,
    private readonly conns: ConnectionRegistry,
    private readonly windows: TallWindows,
    private readonly family?: Pick<FamilyNotices, 'finished'>,
  ) {}

  private title(ctx: PaneContext, state: AlertState): string {
    const hostSuffix = this.hosts.size > 1 ? ` · ${ctx.host.name}` : '';
    return `${ALERT[state].icon} ${ctx.window.name} [${ctx.session.name}]${hostSuffix}`;
  }

  /** How a log line names a notice: its window title, or its icon and machine when the pane is not in the tree. */
  private what(host: HostMonitor, ctx: PaneContext | null, state: AlertState): string {
    return ctx ? this.title(ctx, state) : `${ALERT[state].icon} ${host.name}`;
  }

  onTransition(t: PaneTransition): void {
    const key = `${t.host.id}:${t.pane.id}`;
    const pending = this.timers.get(key);
    if (pending) {
      clearTimeout(pending);
      this.timers.delete(key);
    }
    if (!isAlert(t.to)) return;
    // Claude raises a Notification right after asking: 🙋 must not become a second 💬 alert.
    if (t.from === 'question' && t.to === 'attention') return;
    if (Date.now() - (this.scriptAt.get(key) ?? 0) < 15_000) return;

    const startedAt = Date.now();
    const state = t.to;
    this.timers.set(
      key,
      setTimeout(() => {
        this.timers.delete(key);
        void this.fallback(t.host, t.pane.id, state, startedAt);
      }, this.config.fallbackDelayMs),
    );
  }

  private async fallback(host: HostMonitor, paneId: string, state: AlertState, since: number): Promise<void> {
    const key = `${host.id}:${paneId}`;
    if ((this.scriptAt.get(key) ?? 0) >= since - 2000) return;
    const ctx = host.findPane(paneId);
    if (!ctx || ctx.pane.state !== state) return;
    const push = (now: PaneContext) => this.pushRead(now, state);
    if (state === 'done' && (await this.family?.finished(ctx, push, this.title(ctx, state)))) return;
    await push(ctx);
  }

  /** What a pane's notice depends on, by the reading that names its window. */
  private about(ctx: PaneContext, state: AlertState): NoticeAbout {
    const { status, serverPid = null } = ctx.host.snapshot;
    return { kind: 'pane', host: ctx.host.id, serverPid, pane: ctx.pane.id, state: noticeState(state, ctx.pane.state, status) };
  }

  /** Pushes an alert with what the pane shows, unless something holds it back. */
  private async pushRead(ctx: PaneContext, state: AlertState): Promise<void> {
    const { host } = ctx;
    const paneId = ctx.pane.id;
    if (this.conns.isWatched(host.id, paneId, ctx.window.id)) return;
    const about = this.about(ctx, state);
    // Asked before reading the pane, so no capture or wait for the choices menu is spent on it.
    if (this.push.held(this.title(ctx, state), about)) return;
    let body = ALERT[state].label;
    try {
      body = summarize(await host.exec.run(['capture-pane', '-p', '-J', '-t', paneId])) || body;
    } catch {
      /* keep the generic label */
    }
    await this.send(ctx, state, body, about);
  }

  /** POST /api/notify from a host. */
  async onScriptNotify(req: NotifyRequest & { state: AlertState }): Promise<{ pushed: boolean; reason?: string }> {
    const host = this.hosts.get(req.host);
    if (!host) {
      // A machine renamed or removed from the panel still holds the hub's notify token.
      console.log(`[push] ${ALERT[req.state].icon} ${req.host}: no se envía, la máquina ${req.host} no está en el panel`);
      return { pushed: false, reason: 'unknown host' };
    }
    // Pushed or not, the machine's next reading looks at the pane: a subagent may have marked it 🔨 already.
    if (req.state === 'attention') host.permissionAsked(req.pane);
    const key = `${host.id}:${req.pane}`;
    this.scriptAt.set(key, Date.now());
    const pending = this.timers.get(key);
    if (pending) {
      clearTimeout(pending);
      this.timers.delete(key);
    }
    if (req.viewed) {
      // Seen by you, its orchestrator has still to hear it.
      if (req.state === 'done' && this.family) {
        await host.refresh().catch(() => {});
        const seen = host.findPane(req.pane);
        if (seen) await this.family.finished(seen, null, this.title(seen, req.state));
      }
      // The tree the hub already holds is enough to name the window in the log.
      console.log(`[push] ${this.what(host, host.findPane(req.pane), req.state)}: no se envía, ya lo has visto en la terminal`);
      return { pushed: false, reason: 'viewed' };
    }

    // The script runs right after setting the icon; poll so the tree has the new state and names.
    await host.refresh().catch(() => {});
    const ctx = host.findPane(req.pane);
    if (ctx && req.state === 'done') {
      const push = (now: PaneContext) => this.pushNotified(host, now, req);
      const kept = await this.family?.finished(ctx, push, this.title(ctx, req.state));
      if (kept) return { pushed: false, reason: kept };
    }
    return this.pushNotified(host, ctx, req);
  }

  /** Pushes a script's notice, unless something holds it back. */
  private async pushNotified(host: HostMonitor, ctx: PaneContext | null, req: NotifyRequest & { state: AlertState }): Promise<{ pushed: boolean; reason?: string }> {
    if (ctx && this.conns.isWatched(host.id, req.pane, ctx.window.id)) {
      console.log(`[push] ${this.title(ctx, req.state)}: no se envía, lo tienes abierto en la web`);
      return { pushed: false, reason: 'watched in web' };
    }
    const state = req.state;
    // A pane that is not in the tree has no notice in the app: it goes out whatever is on screen.
    const about = ctx ? this.about(ctx, state) : undefined;
    const held = this.push.held(this.what(host, ctx, state), about);
    if (held) return { pushed: false, reason: held };

    const body = req.message?.trim() || ALERT[state].label;
    if (ctx && about) {
      const since = await this.send(ctx, state, body, about);
      if (since) return { pushed: false, reason: since };
    } else {
      await this.push.send({ title: req.title || `${ALERT[state].icon} ${host.name}`, body, tag: `${host.id}:${req.pane}`, url: '/' });
    }
    return { pushed: true };
  }

  /**
   * The menu of a question or permission, read from the pane, its window made tall if it does not fit
   * in it. The hooks fire just before Claude draws it, so look for up to ~2.5 s.
   */
  private async waitForChoices(ctx: PaneContext): Promise<Asked | null> {
    if (!markedAgentOf(ctx.pane)) return null;
    // One hold for all the looks: the window is made tall once.
    return this.windows.hold(ctx.host.id, ctx.host.exec, ctx.pane.id, async () => {
      for (let i = 0; i < 6; i++) {
        try {
          const asked = await readQuestion(ctx.host.exec, ctx.pane);
          if (asked) return asked;
        } catch {
          return null;
        }
        await new Promise((r) => setTimeout(r, 450));
      }
      return null;
    });
  }

  /** Pushes the notice of a pane, once the menu of what it asks is read; why not, when held meanwhile. */
  private async send(ctx: PaneContext, state: AlertState, body: string, about: NoticeAbout): Promise<HeldReason | null> {
    const payload: PushPayload = {
      title: this.title(ctx, state),
      body,
      // One notification per window: a new one replaces the previous one on the phone.
      tag: `${ctx.host.id}:${ctx.window.id}`,
      url: paneUrl(ctx.host.id, ctx.window.id, ctx.pane.id),
    };
    if (state !== 'done') {
      const asked = await this.waitForChoices(ctx);
      const prompt = asked?.prompt;
      if (body === ALERT[state].label && prompt?.question) payload.body = prompt.question;
      // With several answers, one button would only tick a box or send whatever is ticked.
      if (asked && prompt && !prompt.multiple) {
        // Android shows two buttons: the first option and the last one (usually "No").
        const picks = prompt.choices.length > 2 ? [prompt.choices[0], prompt.choices[prompt.choices.length - 1]] : prompt.choices;
        payload.actions = picks.map((c) => ({ action: `choice:${c.key}`, title: `${c.key}. ${c.label}`.slice(0, 40) }));
        payload.respond = { host: ctx.host.id, pane: ctx.pane.id, fingerprint: fingerprintOf(asked) };
      }
    }
    // Asked again: the wait for the menu leaves time to come back to the app, or to mute.
    const held = this.push.held(payload.title, about);
    if (held) return held;
    const n = await this.push.send(payload, { about });
    console.log(`[push] ${payload.title}: ${payload.body.slice(0, 60)} (${n} destinatarios)`);
    return null;
  }
}
