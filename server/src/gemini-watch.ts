// The Gemini limit warning (Ajustes › Antigravity): when the Gemini 5-hour or weekly bucket of the account
// a machine's agy is on reaches its threshold, «Actividad» and a push say so, naming the Gemini account with
// most margin, which «Actividad» offers to switch the machine to. The hub never switches a Gemini account on
// its own: unlike Claude Code's automatic switch (rotation.ts), this only warns. The Claude and GPT buckets
// (t5, tw) never warn. The entry and the push that tell the owner a switch's agy can be restarted
// (`reportGeminiRestart`) live here too, since they travel the same way.

import { shownBucketUse } from '../../shared/gemini.js';
import { type GeminiReading, geminiReadings } from '../../shared/limits.js';
import { ACTIVITY_HREF } from '../../shared/panel-links.js';
import type { ActivityAccount, ActivityAccountLimit, ActivityEvent, GeminiAccountsInfo, GeminiBuckets, GeminiWarningSettings, HostInfo, UsageLimit } from '../../shared/types.js';
import type { RestartableSwitch } from './gemini-accounts.js';
import type { PushService } from './push.js';

/** What the watch reads and does, handed in by index.ts (and by the tests). */
export interface GeminiWatchDeps {
  settings(): GeminiWarningSettings;
  /** GeminiAccounts.info(). */
  accounts(): GeminiAccountsInfo;
  /** The machines' snapshots, with the statusline readings of their agy (`quota`). */
  hosts(): HostInfo[];
  /** «Actividad»: ActivityLog.add. */
  activity: { add(event: Pick<ActivityEvent, 'kind' | 'host' | 'hostName' | 'account'>): unknown };
  push: Pick<PushService, 'send'>;
  /** Epoch seconds. */
  now?(): number;
}

/** The Gemini buckets that warn, with the limit they stand for in `ActivityAccount` and the threshold of each. */
const WATCHED = [
  { key: 'g5', limit: 'fiveHour', threshold: (s: GeminiWarningSettings) => s.fiveHour },
  { key: 'gw', limit: 'sevenDay', threshold: (s: GeminiWarningSettings) => s.sevenDay },
] as const satisfies readonly { key: keyof GeminiBuckets; limit: UsageLimit; threshold: (s: GeminiWarningSettings) => number }[];

const LIMIT_TEXT: Record<UsageLimit, string> = { fiveHour: 'límite de Gemini de 5 h', sevenDay: 'límite semanal de Gemini' };

/**
 * How far apart the reset times of one window can be, in seconds: the hub's reading and a statusline's of
 * one window differ by a few seconds. A new window of a bucket starts at least hours after the last.
 */
const SAME_WINDOW = 600;

/** The push of a warning about the machine `hostName`. */
export function geminiWarningNotice(hostName: string, event: ActivityAccountLimit): { title: string; body: string } {
  const what = `${event.pct} % de su ${LIMIT_TEXT[event.limit]}`;
  const next = event.suggest ? `${event.suggest.alias} tiene margen: puedes cambiarla desde «Actividad».` : 'Ninguna otra cuenta de Gemini tiene margen.';
  return { title: `⚠️ ${hostName}: ${event.from} va por el ${event.pct} % de Gemini`, body: `La cuenta ${event.from} de ${hostName} va por el ${what}. ${next}` };
}

/** The push of a switch whose machine's agy can be restarted: the login is written, and the owner taps «Reiniciar agy». */
export function geminiRestartNotice(hostName: string, event: ActivityAccount): { title: string; body: string } {
  const still = event.from && event.from !== event.to ? ` Su agy sigue con ${event.from}.` : '';
  return {
    title: `🔄 ${hostName}: su agy puede reiniciarse con ${event.to}`,
    body: `El cambio de ${hostName} a ${event.to} ya está escrito y ninguna ventana de agy está trabajando.${still} Toca «Reiniciar agy» en «Actividad» para que lo use.`,
  };
}

/**
 * Tells the owner a machine's pending switch can be restarted (GeminiAccounts' 'restartable'): one entry of
 * «Actividad» with «Reiniciar agy», and a push that opens «Actividad» only when a working agy pane made the
 * switch wait, since the owner who switched with every agy idle is at the panel already.
 */
export function reportGeminiRestart(deps: Pick<GeminiWatchDeps, 'activity' | 'push'>, host: { id: string; name: string }, ready: RestartableSwitch): void {
  deps.activity.add({ kind: 'account', host: host.id, hostName: host.name, account: ready.account });
  if (!ready.waited) return;
  deps.push
    .send({ ...geminiRestartNotice(host.name, ready.account), tag: `gemini-restart:${host.id}`, url: `/${ACTIVITY_HREF}` }, undefined, { about: { kind: 'activity' } })
    .catch((err: unknown) => console.warn(`[gemini] no se pudo enviar el aviso de ${host.id}: ${err instanceof Error ? err.message : String(err)}`));
}

/**
 * Warns when check() is called: index.ts calls it after each hub reading of a Gemini account and each poll of a
 * machine. Once per machine, bucket and window; what it remembers lives in memory only, so after a restart a
 * warning may come once more.
 */
export class GeminiLimitWatch {
  /** Per machine and limit, the account and the reset of the window last warned about. */
  private readonly warned = new Map<string, { account: string; reset: number }>();

  constructor(private readonly deps: GeminiWatchDeps) {}

  check(): void {
    const now = this.deps.now?.() ?? Math.floor(Date.now() / 1000);
    const settings = this.deps.settings();
    const hosts = this.deps.hosts();
    const readings = geminiReadings(this.deps.accounts().accounts, hosts);
    for (const reading of readings) {
      for (const hostId of reading.acc.activeOn) {
        // A machine that does not answer cannot be switched: its warning waits for it to answer.
        const host = hosts.find((h) => h.id === hostId);
        if (host?.status !== 'ok') continue;
        for (const { key, limit, threshold } of WATCHED) {
          const bucket = reading.buckets[key];
          const pct = shownBucketUse(bucket, now);
          const memory = `${hostId}|${limit}`;
          if (!bucket || pct === undefined || pct < threshold(settings)) {
            this.warned.delete(memory);
            continue;
          }
          const last = this.warned.get(memory);
          if (last && last.account === reading.acc.id && Math.abs(last.reset - bucket.reset) <= SAME_WINDOW) continue;
          this.warned.set(memory, { account: reading.acc.id, reset: bucket.reset });
          const suggest = this.suggest(reading, readings, settings, now);
          this.report(host, { agent: 'agy', from: reading.acc.alias, limit, pct, ...(suggest && { suggest }) });
        }
      }
    }
  }

  /** The Gemini account with most margin below both thresholds: not the machine's own, not one that needs a login or was never read. */
  private suggest(current: GeminiReading, readings: GeminiReading[], settings: GeminiWarningSettings, now: number): ActivityAccount['suggest'] {
    const margin = (r: GeminiReading): number => {
      const five = shownBucketUse(r.buckets.g5, now) ?? 0;
      const seven = shownBucketUse(r.buckets.gw, now) ?? 0;
      return Math.min(settings.fiveHour - five, settings.sevenDay - seven);
    };
    const best = readings
      .filter((r) => r !== current && !r.acc.needsLogin && (r.buckets.g5 || r.buckets.gw) && margin(r) > 0)
      .sort((a, b) => margin(b) - margin(a) || a.acc.alias.localeCompare(b.acc.alias) || a.acc.id.localeCompare(b.acc.id))[0];
    return best && { id: best.acc.id, alias: best.acc.alias };
  }

  private report(host: HostInfo, event: ActivityAccountLimit): void {
    console.log(`[gemini] ${host.id}: ${event.from} va por el ${event.pct} % de su ${LIMIT_TEXT[event.limit]}${event.suggest ? `; margen en ${event.suggest.alias}` : ''}`);
    this.deps.activity.add({ kind: 'account', host: host.id, hostName: host.name, account: event });
    this.deps.push
      .send({ ...geminiWarningNotice(host.name, event), tag: `gemini:${host.id}:${event.limit}`, url: `/${ACTIVITY_HREF}` }, undefined, { about: { kind: 'activity' } })
      .catch((err: unknown) => console.warn(`[gemini] no se pudo enviar el aviso de ${host.id}: ${err instanceof Error ? err.message : String(err)}`));
  }
}
