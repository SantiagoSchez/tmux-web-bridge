import type { ClaudeAccount, HostInfo, RateLimits, StatusAccount, StatusLimit, UsageWindow } from './types.js';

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
