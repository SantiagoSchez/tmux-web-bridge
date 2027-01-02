// When an automation runs: once at a moment, on some days of the week at a time, every few
// hours, on a cron expression (minute hour day-of-month month day-of-week), or before the
// weekly limit of an account resets, which is a condition and not a time. Times are the hub's
// local time (TZ, Europe/Madrid in the Docker image); the panel computes the same. And the
// times the form of a one-off suggests from the account's limits.

import { type MachineAccountUsage, windowKeys } from './rotation.js';
import type { AutomationSchedule, LimitsWait } from './types.js';

/** The schedules that repeat at times of their own. The others are in `AutomationSchedule`. */
export type Schedule =
  /** On these days of the week (0 Sunday … 6 Saturday) at HH:MM. */
  | { kind: 'days'; days: number[]; time: string }
  /** Every `hours` hours from midnight (0, n, 2n… o'clock), at that minute. */
  | { kind: 'every'; hours: number; minute: number }
  | { kind: 'cron'; expr: string };

export const EVERY_HOURS = [1, 2, 3, 4, 6, 8, 12] as const;
/** The hours before the weekly reset and the % that must be left, of the schedule of the limits. */
export const LIMITS_HOURS = { min: 1, max: 96 } as const;
export const LIMITS_LEFT = { min: 5, max: 95 } as const;
export const LIMITS_DEFAULT = { hours: 6, left: 20 } as const;
export const DAY_LETTERS = ['D', 'L', 'M', 'X', 'J', 'V', 'S'] as const;
const DAY_NAMES = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;

// ---------------------------------------------------------------- cron

interface Cron {
  minute: Set<number>;
  hour: Set<number>;
  dom: Set<number>;
  month: Set<number>;
  dow: Set<number>;
  /** Restricted (not *): with both, a day matches either one, as in cron. */
  domStar: boolean;
  dowStar: boolean;
}

function field(text: string, min: number, max: number, what: string): Set<number> {
  const out = new Set<number>();
  for (const part of text.split(',')) {
    const m = /^(\*|(\d+)(?:-(\d+))?)(?:\/(\d+))?$/.exec(part);
    if (!m) throw new Error(`No entiendo «${part}» en ${what}`);
    const step = m[4] ? Number(m[4]) : 1;
    let from = min;
    let to = max;
    if (m[1] !== '*') {
      from = Number(m[2]);
      to = m[3] !== undefined ? Number(m[3]) : m[4] ? max : from;
    }
    if (from < min || to > max || from > to || step < 1) throw new Error(`«${part}» se sale de ${what} (${min}-${max})`);
    for (let v = from; v <= to; v += step) out.add(v);
  }
  return out;
}

export function parseCron(expr: string): Cron {
  const parts = expr.trim().split(/\s+/);
  if (parts.length !== 5) throw new Error('Un cron son 5 campos: minuto hora día mes día-de-la-semana');
  const dow = field(parts[4], 0, 7, 'el día de la semana');
  if (dow.has(7)) {
    dow.delete(7);
    dow.add(0);
  }
  return {
    minute: field(parts[0], 0, 59, 'los minutos'),
    hour: field(parts[1], 0, 23, 'las horas'),
    dom: field(parts[2], 1, 31, 'el día del mes'),
    month: field(parts[3], 1, 12, 'el mes'),
    dow,
    domStar: parts[2] === '*',
    dowStar: parts[4] === '*',
  };
}

function cronDayOk(c: Cron, d: Date): boolean {
  const dom = c.dom.has(d.getDate());
  const dow = c.dow.has(d.getDay());
  if (c.domStar && c.dowStar) return true;
  if (c.domStar) return dow;
  if (c.dowStar) return dom;
  return dom || dow;
}

/** The first minute after `after` that the cron matches, within about four years. */
function nextCron(c: Cron, after: Date): Date | null {
  const d = new Date(after);
  d.setSeconds(0, 0);
  d.setMinutes(d.getMinutes() + 1);
  const limit = after.getTime() + 4 * 366 * 86_400_000;
  while (d.getTime() < limit) {
    if (!c.month.has(d.getMonth() + 1)) {
      d.setMonth(d.getMonth() + 1, 1);
      d.setHours(0, 0, 0, 0);
    } else if (!cronDayOk(c, d)) {
      d.setDate(d.getDate() + 1);
      d.setHours(0, 0, 0, 0);
    } else if (!c.hour.has(d.getHours())) {
      d.setHours(d.getHours() + 1, 0, 0, 0);
    } else if (!c.minute.has(d.getMinutes())) {
      d.setMinutes(d.getMinutes() + 1, 0, 0);
    } else {
      return d;
    }
  }
  return null;
}

// ---------------------------------------------------------------- schedules

const within = (v: unknown, { min, max }: { min: number; max: number }) => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;

/**
 * Why a schedule cannot run, or null if it is fine. `now` is given when one is being saved: a
 * one-off's time must then be still to come, while a stored one may have passed.
 */
export function scheduleProblem(s: unknown, now?: Date): string | null {
  if (!s || typeof s !== 'object') return 'Falta el horario';
  const x = s as Record<string, unknown>;
  if (x.kind === 'once') {
    if (typeof x.at !== 'number' || Number.isNaN(new Date(x.at).getTime())) return 'Falta la fecha y la hora';
    return now && x.at <= now.getTime() ? 'Esa hora ya ha pasado' : null;
  }
  if (x.kind === 'limits') {
    if (!within(x.hours, LIMITS_HOURS)) return `Las horas antes del reinicio van de ${LIMITS_HOURS.min} a ${LIMITS_HOURS.max}`;
    if (!within(x.left, LIMITS_LEFT)) return `El porcentaje que tiene que quedar va de ${LIMITS_LEFT.min} a ${LIMITS_LEFT.max}`;
    return null;
  }
  if (x.kind === 'days') {
    if (!Array.isArray(x.days) || !x.days.length || x.days.some((d) => !Number.isInteger(d) || (d as number) < 0 || (d as number) > 6)) return 'Elige al menos un día';
    if (typeof x.time !== 'string' || !TIME.test(x.time)) return 'La hora tiene que ser HH:MM';
    return null;
  }
  if (x.kind === 'every') {
    if (!(EVERY_HOURS as readonly number[]).includes(x.hours as number)) return 'Cada cuántas horas: 1, 2, 3, 4, 6, 8 o 12';
    if (!Number.isInteger(x.minute) || (x.minute as number) < 0 || (x.minute as number) > 59) return 'El minuto va de 0 a 59';
    return null;
  }
  if (x.kind === 'cron') {
    if (typeof x.expr !== 'string') return 'Falta la expresión cron';
    try {
      parseCron(x.expr);
      return null;
    } catch (err) {
      return (err as Error).message;
    }
  }
  return 'Horario desconocido';
}

/**
 * The first time after `after` it runs: null for an invalid schedule, a cron that never matches,
 * a one-off whose time is not after `after`, and the schedule of the limits, which has no time.
 */
export function nextRun(s: AutomationSchedule, after: Date): Date | null {
  if (scheduleProblem(s) || s.kind === 'limits') return null;
  if (s.kind === 'once') return s.at > after.getTime() ? new Date(s.at) : null;
  if (s.kind === 'cron') return nextCron(parseCron(s.expr), after);
  if (s.kind === 'days') {
    const [h, m] = s.time.split(':').map(Number);
    return nextCron({ minute: new Set([m]), hour: new Set([h]), dom: new Set(), month: new Set(range(1, 12)), dow: new Set(s.days), domStar: true, dowStar: false }, after);
  }
  const hours = range(0, 23).filter((h) => h % s.hours === 0);
  return nextCron({ minute: new Set([s.minute]), hour: new Set(hours), dom: new Set(), month: new Set(range(1, 12)), dow: new Set(), domStar: true, dowStar: true }, after);
}

function range(a: number, b: number): number[] {
  return Array.from({ length: b - a + 1 }, (_, i) => a + i);
}

/** A moment as the panel writes it, in local time: «jue, 19 nov, 12:00». */
export function whenText(t: number): string {
  return new Date(t).toLocaleString('es-ES', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

/** In words: «Una vez, el jue, 19 nov, 12:00», «Cada día a las 18:00», «Laborables a las 09:30», «Cada 6 h (y 15)», «Cron 0 3 * * 1». */
export function describeSchedule(s: AutomationSchedule): string {
  if (s.kind === 'once') return `Una vez, el ${whenText(s.at)}`;
  if (s.kind === 'limits') return `${s.hours} h antes del reinicio semanal, si queda más del ${s.left} %`;
  if (s.kind === 'cron') return `Cron ${s.expr.trim()}`;
  if (s.kind === 'every') return s.minute ? `Cada ${s.hours} h, a y ${String(s.minute).padStart(2, '0')}` : `Cada ${s.hours} h, en punto`;
  const when = describeDays(s.days);
  return `${when[0].toUpperCase()}${when.slice(1)} a las ${s.time}`;
}

/** Days of the week in words, from Monday: «cada día», «laborables», «fines de semana», «lunes y jueves». */
export function describeDays(chosen: readonly number[]): string {
  const days = [...new Set(chosen)].sort();
  const key = days.join('');
  if (key === '0123456') return 'cada día';
  if (key === '12345') return 'laborables';
  if (key === '06') return 'fines de semana';
  return list(days.sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => DAY_NAMES[d]));
}

function list(items: string[]): string {
  return items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} y ${items[items.length - 1]}`;
}

// ---------------------------------------------------------------- before the weekly reset

const HOUR = 3_600_000;

/** What the schedule of the limits answers: run, in the window it names, or why not. */
export type LimitsVerdict = { kind: 'run'; window: string } | { kind: Extract<LimitsWait, 'unknown' | 'early' | 'spent' | 'ran'> };

/**
 * Whether an automation of the limits is due at `now`: the weekly limit of its machine's account
 * (`usage`, null when unknown) resets in less than `hours`, more than `left` % of it remains
 * and it has not run in that window (`ranIn`, the `window` of its earlier runs). A reset that has
 * passed is unknown: the next one is only known once its week is under way.
 */
export function limitsDue(schedule: { hours: number; left: number }, usage: MachineAccountUsage | null, ranIn: readonly string[], now: Date): LimitsVerdict {
  const reset = (usage?.usage.sevenReset ?? 0) * 1000;
  if (!usage || reset <= now.getTime()) return { kind: 'unknown' };
  const windows = windowKeys(usage.account, 'sevenDay', usage.usage.sevenReset);
  if (windows.some((w) => ranIn.includes(w))) return { kind: 'ran' };
  if (reset - now.getTime() >= schedule.hours * HOUR) return { kind: 'early' };
  if (100 - usage.usage.seven <= schedule.left) return { kind: 'spent' };
  return { kind: 'run', window: windows[0] };
}

// ---------------------------------------------------------------- suggested times

/** A time the form of a one-off offers, from the limits of the machine's account. */
export interface LimitSuggestion {
  label: string;
  /** Epoch milliseconds, on the whole minute. */
  at: number;
}

const minute = (ms: number) => Math.floor(ms / 60_000) * 60_000;

/**
 * The times to spend what is left of the limits: 1 day, 12 h and 3 h before the weekly
 * limit resets, and when the 5-hour one does (epoch ms, null when unknown). Only those still
 * to come. «1 día antes» is the same clock time the day before, so a change of daylight
 * saving time in between does not move it by an hour.
 */
export function limitSuggestions(now: number, fiveHourReset: number | null, weeklyReset: number | null): LimitSuggestion[] {
  const out: LimitSuggestion[] = [];
  if (weeklyReset) {
    const dayBefore = new Date(weeklyReset);
    dayBefore.setDate(dayBefore.getDate() - 1);
    out.push({ label: '1 día antes del reinicio semanal', at: dayBefore.getTime() });
    out.push({ label: '12 h antes del reinicio semanal', at: weeklyReset - 12 * HOUR });
    out.push({ label: '3 h antes del reinicio semanal', at: weeklyReset - 3 * HOUR });
  }
  if (fiveHourReset) out.push({ label: 'Cuando se reinicie el límite de 5 h', at: fiveHourReset });
  return out.map((s) => ({ ...s, at: minute(s.at) })).filter((s) => s.at > now);
}
