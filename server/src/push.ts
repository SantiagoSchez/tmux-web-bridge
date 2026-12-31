import { createHash } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import webpush, { type PushSubscription } from 'web-push';
import type { QuietReason } from '../../shared/mute.js';
import type { ConnectionInfo, HostInfo, PushClose, PushPayload } from '../../shared/types.js';
import type { Config } from './config.js';
import type { ConnectionRegistry, PushRoute } from './connections.js';
import { OpenNotices, type NoticeAbout } from './open-notices.js';
import { paneListed, paneResolved } from './pane-notice.js';

export type { NoticeAbout, QuietReason };

/** Why a notice does not leave: the mute, the quiet schedule, or the app on screen where you are working. */
export type HeldReason = QuietReason | 'present';

/** What a pane's notice depends on. */
export type PaneNotice = Extract<NoticeAbout, { kind: 'pane' }>;

/**
 * The Topic header that collapses the pending pushes of one tag in the push service: 32 characters of
 * URL-safe base64, the most it takes. Apple's service refuses (400 BadWebPushTopic) one that is not
 * base64 it can decode, as the tag stripped of its other characters is for some lengths (`dev:@0` gives
 * `dev0`, but `mac-mini:@0` gives `mac-mini0`, of nine): a hash of the tag always is.
 */
function pushTopic(tag: string): string {
  return createHash('sha256').update(tag).digest('base64url').slice(0, 32);
}

interface StoredSubscription extends PushSubscription {
  addedAt: number;
  login?: string;
  userAgent?: string;
}

/**
 * The hosts of Google's push service, which Chrome subscribes through (`jmt17.google.com` its Beta, Dev
 * and Canary channels): the only ones a push that shows nothing goes to. Compared whole.
 */
const GOOGLE_PUSH_HOSTS = new Set(['fcm.googleapis.com', 'jmt17.google.com']);

/**
 * What became of a Web Push request: `failed` for a reason that may pass (nothing came back, the service
 * has too many requests or is broken), `refused` for one that will not.
 */
type Delivery = 'sent' | 'failed' | 'refused';

/** How long a closing push is kept for a phone without connection. */
const CLOSE_TTL = 24 * 60 * 60;

/** The most a payload may take in JSON: Web Push carries 4096 bytes, less what is added to it. */
const PAYLOAD_BYTES_MAX = 3800;

/**
 * The notice `notice` builds with a text in one line, of which it shows at most `most` characters,
 * fewer when its JSON would not fit what Web Push carries, and then how many are missing. What
 * `notice` adds around the text has to fit on its own: names are cut to a length before.
 */
export function fittedPush(text: string, most: number, notice: (shown: string) => PushPayload): PushPayload {
  // By code points: a cut never splits a character.
  const points = [...text.replace(/\s+/g, ' ').trim()];
  const showing = (shown: number): PushPayload => {
    const missing = points.length - shown;
    return notice(`${points.slice(0, shown).join('')}${missing ? `… (${missing === 1 ? 'falta 1 carácter' : `faltan ${missing} caracteres`})` : ''}`);
  };
  let shown = Math.min(points.length, most);
  while (shown > 0 && Buffer.byteLength(JSON.stringify(showing(shown))) > PAYLOAD_BYTES_MAX) shown--;
  return showing(shown);
}

/** What the `[push]` line says after «no se envía, » for each reason. */
export const QUIET_LOG: Record<QuietReason, string> = {
  muted: 'las notificaciones están silenciadas',
  'quiet hours': 'es horario de descanso',
};

/** The device a `[push]` line names. */
const deviceName = (at: ConnectionInfo): string => at.device ?? at.ip ?? 'otro dispositivo';

/** The devices a `[push]` line names, each once. */
const deviceNames = (at: readonly ConnectionInfo[]): string => new Intl.ListFormat('es').format(new Set(at.map(deviceName)));

/**
 * Web Push: VAPID keys, browser subscriptions and the notices still open, persisted in dataDir.
 * Every notice goes through send(), which alone decides whether it leaves and to which browsers:
 * none while muted, inside the quiet schedule, or while the app is on screen where you are working and
 * shows the notice itself; only those of the devices where you are working, when they can take it;
 * else all. Only test() skips that.
 *
 * Events: 'change', when the list of open notices does (see openNotices()).
 */
export class PushService extends EventEmitter {
  readonly publicKey: string;
  private readonly notices: OpenNotices;
  private subs: StoredSubscription[] = [];
  private readonly subsPath: string;
  /** By browser and tag, the last push queued: they leave one after another. */
  private readonly queues = new Map<string, Promise<void>>();

  /** `quiet`: why the mute or the quiet schedule hold pushes back right now, or null when they do not. */
  constructor(
    config: Config,
    readonly quiet: () => QuietReason | null,
    /** Which devices you are working at, and so where a push goes. */
    private readonly presence: Pick<ConnectionRegistry, 'pushRoute'>,
    /** The current reading of a machine, which tells whether a pane's notice shows in the app and whether it is resolved. */
    private readonly machine: (id: string) => HostInfo | undefined,
    /** How long a push waits for its service: without a limit, one that never answers holds its sender for good. */
    private readonly timeout = 15_000,
    /** How long a resolved notice waits for its panels to close it before the closing push. */
    private readonly closeDelay = 2_000,
    /** How long a closing push that failed waits before each new try: with none left, it is given up. */
    private readonly retryDelays: readonly number[] = [60_000, 600_000],
  ) {
    super();
    const keysPath = join(config.dataDir, 'vapid.json');
    let keys: { publicKey: string; privateKey: string };
    if (existsSync(keysPath)) {
      keys = JSON.parse(readFileSync(keysPath, 'utf8'));
    } else {
      keys = webpush.generateVAPIDKeys();
      writeFileSync(keysPath, JSON.stringify(keys, null, 2), { mode: 0o600 });
    }
    webpush.setVapidDetails(config.vapidSubject, keys.publicKey, keys.privateKey);
    this.publicKey = keys.publicKey;

    this.subsPath = join(config.dataDir, 'push-subscriptions.json');
    if (existsSync(this.subsPath)) this.subs = JSON.parse(readFileSync(this.subsPath, 'utf8'));

    this.notices = new OpenNotices(config.dataDir);
    this.notices.on('change', () => this.emit('change'));
  }

  private save(): void {
    writeFileSync(this.subsPath, JSON.stringify(this.subs, null, 2), { mode: 0o600 });
  }

  /** The open notices, by their time, and the time of this list, for the panels. */
  openNotices(): { open: number[]; at: number } {
    return this.notices.list();
  }

  /** The panes of `host` with a permission notice still open for that tmux server. */
  askingPanes(host: string, serverPid: number | undefined): string[] {
    return this.notices.panes(host, serverPid, 'attention');
  }

  /** Resolves the open notices `resolved` names: each leaves the list at once and closes after `closeDelay`. */
  settle(resolved: (about: NoticeAbout) => boolean): void {
    for (const { tag, at } of this.notices.settle(resolved)) setTimeout(() => this.close(tag, at), this.closeDelay).unref();
  }

  /**
   * The browser at `endpoint` no longer shows the notice of `tag` sent at `at`, nor an older one, so it
   * gets no closing push for it. Unknown tags and endpoints are ignored.
   */
  gone(endpoint: string, tag: string, at: number): void {
    this.notices.gone(endpoint, tag, at);
  }

  get count(): number {
    return this.subs.length;
  }

  has(endpoint: string): boolean {
    return this.subs.some((s) => s.endpoint === endpoint);
  }

  subscribe(sub: PushSubscription, meta: { login?: string; userAgent?: string }): void {
    this.subs = this.subs.filter((s) => s.endpoint !== sub.endpoint);
    this.subs.push({ endpoint: sub.endpoint, keys: sub.keys, addedAt: Date.now(), ...meta });
    this.save();
  }

  unsubscribe(endpoint: string): void {
    this.forget([endpoint]);
  }

  /** Takes these browsers out of the subscriptions and of every open notice. */
  private forget(endpoints: readonly string[]): void {
    this.subs = this.subs.filter((s) => !endpoints.includes(s.endpoint));
    this.save();
    for (const endpoint of endpoints) this.notices.remove(endpoint);
  }

  /**
   * Why no notice of `title` leaves right now, told in the log; null when it goes out. `about`: what the
   * notice depends on, which tells whether the app shows it too.
   */
  held(title: string, about?: NoticeAbout): HeldReason | null {
    const quiet = this.quiet();
    if (quiet) {
      console.log(`[push] ${title}: no se envía, ${QUIET_LOG[quiet]}`);
      return quiet;
    }
    const route = this.route(about);
    if (route.to !== 'none') return null;
    console.log(`[push] ${title}: no se envía, tienes twb a la vista en ${deviceName(route.at)}`);
    return 'present';
  }

  private route(about?: NoticeAbout): PushRoute {
    return this.presence.pushRoute((endpoint) => this.has(endpoint), this.shownInApp(about));
  }

  /**
   * Whether the app shows a notice too, in «Pendientes» or in «Actividad», by what it depends on. It shows
   * none without `about`, nor a pane's that «Pendientes» does not list by now.
   */
  private shownInApp(about?: NoticeAbout): boolean {
    if (!about) return false;
    return about.kind !== 'pane' || paneListed(about, this.machine(about.host));
  }

  /**
   * Sends a notice where it has to go, unless held() keeps it back, and returns how many browsers
   * accepted it. One for the devices where you are that none of them accepted goes to all, unless
   * resolved meanwhile or held() keeps it back by then. With `about`, what the notice depends on, it
   * stays open until resolved and then closes; it is recorded before this returns its promise.
   */
  async send(payload: PushPayload, { about }: { about?: NoticeAbout } = {}): Promise<number> {
    if (this.held(payload.title, about)) return 0;
    const route = this.route(about);
    const only = route.to === 'devices' ? route.endpoints : undefined;
    if (route.to === 'devices') console.log(`[push] ${payload.title}: solo a ${deviceNames(route.at)}, donde estás`);
    const { tag } = payload;
    const at = about && this.notices.open(tag, about);
    // The owner may have answered while the notice was being prepared.
    if (about?.kind === 'pane' && paneResolved(about, this.machine(about.host))) this.settle((a) => a === about);
    const body = JSON.stringify(at === undefined ? payload : { ...payload, at });
    const accepted = (endpoint: string) => {
      if (at !== undefined && this.has(endpoint)) this.notices.accepted(at, endpoint);
    };
    try {
      const ok = await this.push(only ?? this.endpoints(), tag, body, accepted);
      if (ok || !only || (at !== undefined && !this.notices.isOpen(at))) return ok;
      // The first sending may have waited for its service: time enough to mute, or to come back to the app.
      if (this.held(payload.title, about)) return ok;
      console.log(`[push] ${payload.title}: no ha llegado al dispositivo donde estás, se envía a todos`);
      return await this.push(this.endpoints(), tag, body, accepted);
    } finally {
      if (at !== undefined) this.notices.sent(at);
    }
  }

  /**
   * The test notification, which shows that notifications work: to the browser at `endpoint`, or to
   * every one without it, whatever the mute, the quiet schedule and where you are.
   */
  async test(payload: PushPayload, endpoint?: string): Promise<number> {
    return this.push(endpoint ? [endpoint] : this.endpoints(), payload.tag, JSON.stringify(payload));
  }

  private endpoints(): string[] {
    return this.subs.map((s) => s.endpoint);
  }

  /** Pushes `body` to these browsers, telling `accepted` of each that takes it, and returns how many did. */
  private async push(endpoints: readonly string[], tag: string, body: string, accepted?: (endpoint: string) => void): Promise<number> {
    // The topic collapses pending pushes with the same tag in the push service.
    const options = { TTL: 600, urgency: 'high', topic: tag ? pushTopic(tag) : undefined } as const;
    let ok = 0;
    await Promise.all(
      endpoints.map((endpoint) =>
        this.inOrder(endpoint, tag, async () => {
          // Read again at its turn: it may have unsubscribed while it waited.
          const sub = this.subs.find((s) => s.endpoint === endpoint);
          if (!sub || (await this.deliver(sub, body, options)) !== 'sent') return;
          ok++;
          accepted?.(endpoint);
        }),
      ),
    );
    return ok;
  }

  /** One Web Push request, and what became of it. A browser the service no longer knows is unsubscribed. */
  private async deliver(sub: StoredSubscription, body: string, options: webpush.RequestOptions): Promise<Delivery> {
    try {
      await webpush.sendNotification(sub, body, { ...options, timeout: this.timeout });
      return 'sent';
    } catch (err) {
      const status = (err as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) this.forget([sub.endpoint]);
      else console.warn(`[push] fallo al enviar a ${new URL(sub.endpoint).host}: ${(err as Error).message}`);
      return status === undefined || status === 429 || status >= 500 ? 'failed' : 'refused';
    }
  }

  /** Runs `job` once every push of `tag` to `endpoint` queued before it has ended. */
  private inOrder(endpoint: string, tag: string, job: () => Promise<void>): Promise<void> {
    // An endpoint is a URL, without spaces.
    const key = `${endpoint} ${tag}`;
    const run = (this.queues.get(key) ?? Promise.resolve()).then(job);
    const tail: Promise<void> = run
      .catch(() => {})
      .then(() => {
        if (this.queues.get(key) === tail) this.queues.delete(key);
      });
    this.queues.set(key, tail);
    return run;
  }

  /**
   * The push that shows nothing and closes the resolved notice of `at`, to the browsers that got it
   * and still show it. Neither the mute nor the quiet schedule holds it back: it only takes away.
   */
  private close(tag: string, at: number): void {
    const push: PushClose = { close: tag, at };
    const body = JSON.stringify(push);
    // Every browser queues: one whose notice is still on its way joins the record before its turn.
    for (const { endpoint } of this.subs) this.closeAt(endpoint, tag, at, body, this.retryDelays);
  }

  /**
   * One browser's closing push. While its failure may pass, the browser stays in the record and it is
   * tried again after each of `waits`, holding none of the tag's pushes meanwhile.
   */
  private closeAt(endpoint: string, tag: string, at: number, body: string, [wait, ...later]: readonly number[]): void {
    this.inOrder(endpoint, tag, async () => {
      const sub = this.subs.find((s) => s.endpoint === endpoint);
      // It may have unsubscribed, said the notice is gone, or taken a newer one of the tag.
      if (!sub || !this.notices.has(at, endpoint)) return;
      if (GOOGLE_PUSH_HOSTS.has(new URL(endpoint).host)) {
        const delivery = await this.deliver(sub, body, { TTL: CLOSE_TTL, urgency: 'normal', topic: pushTopic(tag) });
        if (delivery === 'failed' && wait !== undefined) {
          setTimeout(() => this.closeAt(endpoint, tag, at, body, later), wait).unref();
          return;
        }
      }
      this.notices.closed(at, endpoint);
    }).catch((err: Error) => console.warn(`[push] no se pudo cerrar el aviso ${tag}: ${err.message}`));
  }
}
