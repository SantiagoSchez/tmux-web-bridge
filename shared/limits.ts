import type { AgentId } from './agents.js';
import { type GeminiQuotaReading, geminiEmail, shownBucketUse } from './gemini.js';
import type { ClaudeAccount, GeminiAccount, GeminiBuckets, HostInfo, RateLimits, StatusAccount, StatusLimit, UsageSample, UsageWindow } from './types.js';

// The Claude accounts' 5-hour and weekly use as the panel's usage strip shows it
// (web/src/components/LimitsBar.tsx), and as the status route gives it (server/src/status.ts):
// one choice, so the strip and a program reading the route never disagree.

/** From these uses (as shown), a limit is set apart: amber, then red. */
export const LIMIT_LEVELS = { mid: 60, high: 80 } as const;

export type LimitLevel = 'low' | 'mid' | 'high';

export function limitLevel(pct: number): LimitLevel {
  return pct >= LIMIT_LEVELS.high ? 'high' : pct >= LIMIT_LEVELS.mid ? 'mid' : 'low';
}

/** A limit's use as shown: 0 once its window started over since it was read, else whole and within 0–100. `now` in epoch seconds. */
export function shownUse(w: UsageWindow, now: number): number {
  if (w.resetsAt > 0 && w.resetsAt <= now) return 0;
  return Math.max(0, Math.min(100, Math.round(w.pct)));
}

/** The freshest statusline reading of each account among the machines, by email ('' for a statusline that names none). */
export function statuslineLimits(hosts: HostInfo[]): Map<string, RateLimits> {
  const by = new Map<string, RateLimits>();
  for (const h of hosts)
    for (const l of h.limits ?? []) {
      const prev = by.get(l.account ?? '');
      if (!prev || l.updatedAt > prev.updatedAt) by.set(l.account ?? '', l);
    }
  return by;
}

/** A hub account with the freshest of its two readings. */
export interface AccountReading {
  acc: ClaudeAccount;
  five?: UsageWindow;
  seven?: UsageWindow;
  /** When its 5h/7d were read (epoch seconds), 0 if never. */
  readAt: number;
}

/**
 * Each hub account with the freshest of its two readings: the hub's own (every few minutes,
 * with the per-model limits) and a statusline's (live, while a Claude of it works). An email
 * two accounts share cannot tell which one a statusline reading is of, so it is left out for
 * both. `hosts` must already hold only the statusline readings the hub accepts (its tree view).
 */
export function accountReadings(accounts: ClaudeAccount[], hosts: HostInfo[]): AccountReading[] {
  const live = statuslineLimits(hosts);
  return accounts.map((acc) => {
    const u = acc.usage;
    const shared = accounts.some((b) => b !== acc && b.email === acc.email);
    const sl = shared ? undefined : live.get(acc.email);
    const fresher = sl !== undefined && sl.updatedAt > (u?.t ?? 0);
    return {
      acc,
      five: fresher ? sl.fiveHour : u?.fiveHour,
      seven: fresher ? sl.sevenDay : u?.sevenDay,
      readAt: fresher ? sl.updatedAt : (u?.t ?? 0),
    };
  });
}

const limit = (w: UsageWindow | undefined, now: number): StatusLimit | undefined => (w ? { pct: shownUse(w, now), resetsAt: w.resetsAt } : undefined);

/** The hub's accounts for the status route, by alias as the usage strip orders them, with their limits as it shows them and without their email. `now` in epoch seconds. */
export function accountLimits(accounts: ClaudeAccount[], hosts: HostInfo[], now: number): StatusAccount[] {
  return accountReadings(accounts, hosts)
    .sort((a, b) => a.acc.alias.localeCompare(b.acc.alias))
    .map(({ acc, five, seven }) => {
      const fiveHour = limit(five, now);
      const sevenDay = limit(seven, now);
      return {
        id: acc.id,
        agent: 'claude',
        alias: acc.alias,
        ...(acc.plan !== undefined && { plan: acc.plan }),
        ...(fiveHour && { fiveHour }),
        ...(sevenDay && { sevenDay }),
      };
    });
}

/** A Gemini account with the freshest of its readings, bucket by bucket. */
export interface GeminiReading {
  acc: GeminiAccount;
  buckets: GeminiBuckets;
  /** When they were read (epoch seconds), 0 if never. */
  readAt: number;
}

/** The freshest statusline reading of each Gemini account among the machines, by email. */
function statuslineQuota(hosts: HostInfo[]): Map<string, GeminiQuotaReading> {
  const by = new Map<string, GeminiQuotaReading>();
  for (const h of hosts)
    for (const q of h.quota ?? []) {
      const prev = by.get(geminiEmail(q.email));
      if (!prev || q.updatedAt > prev.updatedAt) by.set(geminiEmail(q.email), q);
    }
  return by;
}

/**
 * Each Gemini account with the freshest of its two readings: the hub's own (every 10 minutes, with all
 * four buckets) and a statusline's of agy under its email (live, while an agy of it works). Bucket by
 * bucket, the fresher source's wins, and a bucket it lacks stays the other's, whichever source is the
 * fresher overall. A reading under the email of no account the hub keeps (a removed
 * one) is nobody's. `hosts` must already hold only the readings the hub accepts: a machine it has not
 * reached for more than a minute keeps none (HostMonitor).
 */
export function geminiReadings(accounts: GeminiAccount[], hosts: HostInfo[]): GeminiReading[] {
  const live = statuslineQuota(hosts);
  return accounts.map((acc) => {
    const own = acc.buckets ?? {};
    const readAt = acc.readAt ?? 0;
    const sl = live.get(geminiEmail(acc.email));
    if (!sl) return { acc, buckets: own, readAt };
    return sl.updatedAt > readAt ? { acc, buckets: { ...own, ...sl.buckets }, readAt: sl.updatedAt } : { acc, buckets: { ...sl.buckets, ...own }, readAt };
  });
}

/**
 * The open window's pane when it is about a Claude account: it runs Claude Code or no agent. The account
 * that stands out in the usage strip, the strip's «Usar aquí» and the one of Ajustes › Claude Code follow
 * it, so they are about the same machine; a pane of another agent, or no pane open, is about none.
 */
export function claudeAccountPane<P extends { agent: AgentId | null }>(pane: P | undefined): P | undefined {
  return pane && (pane.agent === null || pane.agent === 'claude') ? pane : undefined;
}

/**
 * The row of the Gemini account an agy window's machine uses (its login says it), else the one whose email the
 * window's statusline published (`pane.account`, in any capitals), if any.
 */
export function currentGeminiAccount(list: GeminiReading[], pane: { host: string; agent: AgentId | null; account?: string } | undefined): string | undefined {
  if (pane?.agent !== 'agy') return undefined;
  const onHost = list.filter((r) => r.acc.activeOn.includes(pane.host));
  if (onHost.length === 1) return onHost[0].acc.id;
  const email = pane.account ? geminiEmail(pane.account) : '';
  const byEmail = email ? list.filter((r) => r.acc.email === email) : [];
  return byEmail.length === 1 ? byEmail[0].acc.id : undefined;
}

/**
 * A Gemini account's quota bucket as the usage strip names it: `label` where it fits (like Claude Code's «5h»
 * and «7d»), `short` where the strip is narrow, and `name` whole, for its tooltip and its meter's accessible name.
 */
export interface GeminiMeterName {
  key: keyof GeminiBuckets;
  label: string;
  short: string;
  name: string;
}

/** The four buckets of a Gemini row, in the order the strip shows them. */
export const GEMINI_METER_NAMES: readonly GeminiMeterName[] = [
  { key: 'g5', label: '5h', short: '5h', name: 'Gemini 5h' },
  { key: 'gw', label: '7d', short: '7d', name: 'Gemini 7d' },
  { key: 't5', label: 'Claude y GPT 5h', short: 'C 5h', name: 'Claude y GPT 5h' },
  { key: 'tw', label: 'Claude y GPT 7d', short: 'C 7d', name: 'Claude y GPT 7d' },
];

/** One meter of a Gemini row: `use` is as shown (see shownBucketUse), undefined when the bucket was never read; `reset` is 0 when unknown. */
export interface GeminiMeter extends GeminiMeterName {
  use: number | undefined;
  level: LimitLevel;
  reset: number;
}

/** The meters of a Gemini row for its freshest buckets (`GeminiReading.buckets`). `now` in epoch seconds. */
export function geminiMeters(buckets: GeminiBuckets, now: number): GeminiMeter[] {
  return GEMINI_METER_NAMES.map((n) => {
    const use = shownBucketUse(buckets[n.key], now);
    return { ...n, use, level: limitLevel(use ?? 0), reset: buckets[n.key]?.reset ?? 0 };
  });
}

// ---------------------------------------------------------------- the forecast

/** A limit's window: the 5-hour one or the weekly one. */
export type Pace = 'five' | 'seven';

/** How far back the pace is measured, and the shortest stretch that says anything: 30 minutes for a 5-hour limit, 6 hours for a weekly one. */
export const PACE: Record<Pace, { lookback: number; minSpan: number }> = {
  five: { lookback: 30 * 60, minSpan: 10 * 60 },
  seven: { lookback: 6 * 3600, minSpan: 3600 },
};

/** One reading of one limit: its use, and the reset that names its window. */
interface Point {
  t: number;
  pct: number;
  reset: number;
}

/** How far apart two readings' resets of one window can be, in seconds. */
const SAME_WINDOW = 120;

function forecast(points: Point[], w: Pace, pct: number, resetsAt: number, now: number): number | null {
  if (pct >= 100 || resetsAt <= now) return null;
  const same = points.filter((p) => Math.abs(p.reset - resetsAt) < SAME_WINDOW);
  if (!same.length) return null;
  const { lookback, minSpan } = PACE[w];
  const from = now - lookback;
  const before = same.filter((p) => p.t <= from).pop();
  const t0 = before ? from : same[0].t;
  const p0 = before ? before.pct : same[0].pct;
  if (now - t0 < minSpan || pct <= p0) return null;
  const at = now + ((100 - pct) * (now - t0)) / (pct - p0);
  return at < resetsAt ? at : null;
}

/**
 * When a Claude limit would hit 100 % at the pace of the last stretch (`PACE`), or null if it lasts
 * until its reset. The pace is measured up to now, not to the last reading: time without the agent
 * working slows it down. `samples` are the account's, oldest first; `pct` and `resetsAt` its use now.
 */
export function runsOutAt(samples: UsageSample[], w: Pace, pct: number, resetsAt: number, now: number): number | null {
  return forecast(
    samples.map((s) => ({ t: s.t, pct: w === 'five' ? s.five : s.seven, reset: w === 'five' ? s.fiveReset : s.sevenReset })),
    w,
    pct,
    resetsAt,
    now,
  );
}

/** The window each Gemini bucket belongs to: its 5-hour ones and its weekly ones. */
export const GEMINI_PACE: Record<keyof GeminiBuckets, Pace> = { g5: 'five', gw: 'seven', t5: 'five', tw: 'seven' };

/** As runsOutAt, for one of a Gemini account's four buckets: only the samples that carry it count. */
export function geminiBucketRunsOutAt(samples: UsageSample[], key: keyof GeminiBuckets, pct: number, resetsAt: number, now: number): number | null {
  const points = samples.flatMap((s) => {
    const b = s.buckets?.[key];
    return b ? [{ t: s.t, pct: b.used, reset: b.reset }] : [];
  });
  return forecast(points, GEMINI_PACE[key], pct, resetsAt, now);
}
