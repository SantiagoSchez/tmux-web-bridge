import type { SpaceRef } from '../../shared/space-order';
import type { AccountOp, ActionOp, ClientMessage, GeminiOp, ServerMessage, ViewInfo } from '../../shared/types';
import { recheck, signedOut } from './auth';
import { closeResolvedNotices } from './notices';
import { automations, accountsInfo, activity, agentLaunches, agentMail, agentMessages, agentRules, agentTeams, applyHostOrder, clientId, connections, copilotInfo, dictationInfo, geminiInfo, hosts, hubAhead, hubSettings, machinesInfo, machineStats, scratchpads, sheet, spaceOrder, tasks, tasksArrived, toast, usageSamples, vapidKey, wsStatus } from './state';
import { updateInfo } from './updates';
import { closeChangeTabs } from './windowTabs';

type Pending = { resolve: (v: unknown) => void; reject: (e: Error) => void };

/**
 * How long a socket that looks open has to answer a ping before it is taken for dead.
 * Over the tailnet from mobile data a live socket can take a couple of seconds; a
 * false alarm only costs a reconnection.
 */
export const PROBE_MS = 5000;

/**
 * How long a new socket may take to open before it is dropped for a fresh one. Coming
 * back from the background, the phone's network can swallow the first attempts (the
 * tailnet tunnel waking up): TCP then retries at 1, 3, 7 and 15 s and kept the app
 * waiting 15 s for a hub that answers in a tenth of a second. A fresh connection gets
 * through as soon as the network is back. The browser opens one socket at a time to
 * a host, so a hung one also holds back the next (the terminal's behind the app's).
 */
export const CONNECT_TIMEOUT_MS = 4000;

/** The app's single WebSocket to the hub, with automatic reconnection. */
class HubSocket {
  private ws: WebSocket | null = null;
  private seq = 0;
  private readonly pending = new Map<number, Pending>();
  private retry = 0;
  /** The largest hubAhead heard on this connection: a message that arrives late only makes it smaller. */
  private ahead = -Infinity;
  private view: ViewInfo | null = null;
  private present = false;
  private pushEndpoint: string | null = null;
  /** Logged out: no reconnecting until the next login. */
  private stopped = false;
  /** A ping without answer yet: when it fires, the socket is dead. */
  private probeTimer: ReturnType<typeof setTimeout> | null = null;
  /** Something arrived in «Actividad» with it on screen, maybe with nobody in front: not told as seen yet. */
  private unseenActivity = false;
  /** An `activitySeen` went to a socket that may not carry it: the next one sends it again. */
  private owedSeen = false;

  connect(): void {
    this.stopped = false;
    const url = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;
    const ws = new WebSocket(url);
    this.ws = ws;
    wsStatus.value = 'connecting';

    // Hung while opening: a fresh one right away, or when the app is back in front (wake).
    const connectTimer = setTimeout(() => {
      if (this.ws !== ws || this.stopped || ws.readyState !== WebSocket.CONNECTING) return;
      ws.onclose = null;
      ws.close();
      this.lost();
      if (document.visibilityState === 'visible') this.connect();
    }, CONNECT_TIMEOUT_MS);

    ws.onopen = () => {
      clearTimeout(connectTimer);
      this.retry = 0;
      this.ahead = -Infinity;
      wsStatus.value = 'open';
      // Restore what this tab was doing before the reconnection.
      this.sendView();
      if (this.present) this.send({ t: 'presence', present: true });
      if (this.pushEndpoint) this.send({ t: 'pushEndpoint', endpoint: this.pushEndpoint });
      if (this.owedSeen) this.seeActivity();
    };
    ws.onmessage = (ev) => this.onMessage(JSON.parse(ev.data) as ServerMessage);
    ws.onclose = (ev) => {
      clearTimeout(connectTimer);
      if (this.ws !== ws || this.stopped) return;
      this.lost();
      // The hub closed this login (logout from another device).
      if (ev.code === 4401) return signedOut();
      const delay = Math.min(5000, 400 * 2 ** this.retry++);
      // A refused upgrade looks like any other failure: after a couple, ask whether the session ended.
      setTimeout(async () => {
        if (this.stopped || this.ws !== ws) return;
        if (this.retry < 3 || (await recheck())) this.connect();
      }, delay);
    };
  }

  /** The socket is gone: what was waiting on it fails. */
  private lost(): void {
    this.clearProbe();
    wsStatus.value = 'closed';
    for (const p of this.pending.values()) p.reject(new Error('Conexión perdida'));
    this.pending.clear();
  }

  private clearProbe(): void {
    if (this.probeTimer) clearTimeout(this.probeTimer);
    this.probeTimer = null;
  }

  /**
   * A socket can die without closing (the phone suspended the app, or changed network)
   * and still look open: then nothing arrives and what is sent goes nowhere. Without
   * an answer in time it is dropped and replaced at once.
   */
  private probe(): void {
    const ws = this.ws;
    if (!ws || ws.readyState !== WebSocket.OPEN || this.probeTimer) return;
    this.probeTimer = setTimeout(() => {
      this.probeTimer = null;
      if (this.ws !== ws || this.stopped) return;
      ws.onclose = null; // a dead socket may take minutes to report its close
      ws.close();
      this.lost();
      this.retry = 0;
      this.connect();
    }, PROBE_MS);
    ws.send(JSON.stringify({ t: 'ping' } satisfies ClientMessage));
  }

  disconnect(): void {
    this.stopped = true;
    this.clearProbe();
    this.ws?.close();
    this.ws = null;
    wsStatus.value = 'closed';
  }

  /** The app came back to the front or the network changed: reconnects now if the socket is dead. */
  wake(): void {
    if (this.stopped || !this.ws) return;
    if (this.ws.readyState === WebSocket.OPEN) this.probe();
    else if (this.ws.readyState !== WebSocket.CONNECTING) {
      this.retry = 0;
      this.connect();
    }
  }

  private onMessage(msg: ServerMessage): void {
    // Anything arriving proves the socket alive.
    this.clearProbe();
    this.owedSeen = false;
    switch (msg.t) {
      case 'welcome':
        clientId.value = msg.clientId;
        vapidKey.value = msg.vapidPublicKey;
        // The snapshot that follows brings every machine's reading again: none kept from before a reconnection.
        machineStats.value = {};
        // A hub that sends none has none.
        agentLaunches.value = [];
        agentTeams.value = [];
        break;
      case 'tree':
        hosts.value = msg.hosts;
        break;
      case 'host':
        hosts.value = hosts.value.map((h) => (h.id === msg.host.id ? msg.host : h));
        break;
      case 'hostOrder':
        applyHostOrder(msg.hosts);
        break;
      case 'spaceOrder':
        spaceOrder.value = msg.spaces;
        break;
      case 'machineStats': {
        const { [msg.host]: _, ...rest } = machineStats.value;
        machineStats.value = msg.stats ? { ...rest, [msg.host]: msg.stats } : rest;
        break;
      }
      case 'usage':
        usageSamples.value = msg.samples;
        break;
      case 'connections':
        connections.value = msg.list;
        break;
      case 'updates':
        updateInfo.value = msg.info;
        break;
      case 'settings':
        hubSettings.value = msg.settings;
        // The tab «Cambios» needs OpenSpec: with it off, every one closes, on whichever device it was open.
        if (!msg.settings.openspec) closeChangeTabs();
        break;
      case 'machines':
        machinesInfo.value = msg.info;
        break;
      case 'dictation':
        dictationInfo.value = msg.info;
        break;
      case 'accounts':
        accountsInfo.value = msg.info;
        break;
      case 'geminiAccounts':
        geminiInfo.value = msg.info;
        break;
      case 'copilotAccounts':
        copilotInfo.value = msg.info;
        break;
      case 'activity':
        activity.value = msg.events;
        // Comes once per connection: what a reconnection brings with the sheet open may be new.
        this.activityArrived();
        break;
      case 'activityAdd':
        activity.value = [msg.event, ...activity.value.filter((e) => e.id !== msg.event.id)].slice(0, 2000);
        this.activityArrived();
        break;
      case 'openNotices':
        closeResolvedNotices(msg.open, msg.at);
        break;
      case 'scratchpads':
        scratchpads.value = msg.pads;
        break;
      case 'automations':
        automations.value = msg.list;
        break;
      case 'agentMessages':
        agentMessages.value = msg.list;
        break;
      case 'agentMail':
        agentMail.value = msg.list;
        break;
      case 'agentLaunches':
        agentLaunches.value = msg.list;
        break;
      case 'agentTeams':
        agentTeams.value = msg.teams;
        break;
      case 'agentRules':
        agentRules.value = msg.rules;
        break;
      case 'tasks':
        // Before the tasks: the board reads their times with it.
        this.ahead = Math.max(this.ahead, msg.now - Date.now());
        hubAhead.value = this.ahead;
        tasks.value = msg.tasks;
        tasksArrived.value = true;
        break;
      case 'result': {
        const p = this.pending.get(msg.id);
        if (!p) break;
        this.pending.delete(msg.id);
        if (msg.ok) p.resolve(msg.data);
        else p.reject(Object.assign(new Error(msg.error ?? 'Error'), { code: msg.code }));
        break;
      }
    }
  }

  send(msg: ClientMessage): void {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg));
  }

  setView(view: ViewInfo | null): void {
    this.view = view;
    this.sendView();
  }

  sendView(): void {
    this.send({ t: 'view', view: this.view, visible: document.visibilityState === 'visible' });
  }

  /**
   * The owner has just opened «Actividad», come back to it or used the page it is on: the hub closes
   * the notices of what it keeps.
   */
  seeActivity(): void {
    if (sheet.value !== 'activity' || document.visibilityState !== 'visible') return;
    this.unseenActivity = false;
    // Not open yet, or with a ping without answer (the page just came back): it may get lost.
    this.owedSeen = this.ws?.readyState !== WebSocket.OPEN || this.probeTimer !== null;
    this.send({ t: 'activitySeen' });
  }

  /** An event reached «Actividad» on screen: nobody may be in front, so it waits for a sign of the owner. */
  private activityArrived(): void {
    if (sheet.value === 'activity' && document.visibilityState === 'visible') this.unseenActivity = true;
  }

  /** A key, a tap, the wheel or a moving pointer: the owner is in front of this page. */
  ownerActed(): void {
    if (this.unseenActivity) this.seeActivity();
  }

  /** «Actividad» was closed: what it had left to see stays unseen. */
  forgetActivity(): void {
    this.unseenActivity = false;
    this.owedSeen = false;
  }

  /** Whether you are at this device right now (see presence.ts). */
  setPresent(present: boolean): void {
    this.present = present;
    this.send({ t: 'presence', present });
  }

  /** This browser's push subscription (see push.ts). */
  setPushEndpoint(endpoint: string | null): void {
    this.pushEndpoint = endpoint;
    this.send({ t: 'pushEndpoint', endpoint });
  }

  /** Sends a request and waits for its result (rejects with the error, and its code if any). */
  private request<T>(msg: (id: number) => ClientMessage): Promise<T> {
    const id = ++this.seq;
    return new Promise<T>((resolve, reject) => {
      if (this.ws?.readyState !== WebSocket.OPEN) {
        reject(new Error('Sin conexión con el servidor'));
        return;
      }
      this.pending.set(id, { resolve: resolve as (v: unknown) => void, reject });
      this.ws.send(JSON.stringify(msg(id)));
    });
  }

  /** Runs a tree action; errors reject, and become a toast unless `quiet` (the caller shows them). */
  action<T = unknown>(host: string, op: ActionOp, opts: { quiet?: boolean } = {}): Promise<T> {
    return this.request<T>((id) => ({ t: 'action', id, host, ...op })).catch((err: Error) => {
      if (!opts.quiet) toast(err.message, 'error');
      throw err;
    });
  }

  /** Moves a space of the list ahead of `before` (null: last); errors reject, and become a toast. */
  moveSpace(host: string, session: string, before: SpaceRef | null): Promise<unknown> {
    return this.request((id) => ({ t: 'moveSpace', id, host, session, before })).catch((err: Error) => {
      toast(err.message, 'error');
      throw err;
    });
  }

  /** Closes, on every device, the notice of a machine out of reach; a failure becomes a toast. */
  closeOfflineNotice(host: string): void {
    void this.request((id) => ({ t: 'closeOfflineNotice', id, host })).catch((err: Error) => toast(err.message, 'error'));
  }

  /** An account action. Errors reject with their `code` (needsLogin); the caller shows them. */
  account<T = unknown>(op: AccountOp): Promise<T> {
    return this.request<T>((id) => ({ t: 'account', id, ...op }));
  }

  /** A Gemini account action. Errors reject (in Spanish, from the hub); the caller shows them. */
  gemini<T = unknown>(op: GeminiOp): Promise<T> {
    return this.request<T>((req) => ({ t: 'gemini', req, ...op }));
  }
}

export const hub = new HubSocket();

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') hub.wake();
  hub.sendView();
  hub.seeActivity();
});
window.addEventListener('online', () => hub.wake());

const signOptions = { capture: true, passive: true };
for (const sign of ['keydown', 'pointerdown', 'wheel'] as const) window.addEventListener(sign, () => hub.ownerActed(), signOptions);
// A move counts only when the pointer changed place on the screen: a browser may send one after a layout
// change with the mouse still. The first one has no place to compare with.
let pointerX: number | null = null;
let pointerY: number | null = null;
window.addEventListener(
  'pointermove',
  (e) => {
    const moved = pointerX !== null && (e.screenX !== pointerX || e.screenY !== pointerY);
    pointerX = e.screenX;
    pointerY = e.screenY;
    if (moved) hub.ownerActed();
  },
  signOptions,
);
