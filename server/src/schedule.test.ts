import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeSchedule, limitsDue, limitSuggestions, nextRun, parseCron, scheduleProblem, type Schedule } from '../../shared/schedule.js';
import type { AutomationSchedule } from '../../shared/types.js';

const at = (s: string) => new Date(s);
const next = (s: Schedule, from: string) => nextRun(s, at(from))?.toString().slice(0, 21);

test('days: the next of those days at that time, today if it is still to come', () => {
  const workdays: Schedule = { kind: 'days', days: [1, 2, 3, 4, 5], time: '09:30' };
  // 2026-11-12 is a Thursday.
  assert.equal(next(workdays, '2026-11-12T08:00:00'), at('2026-11-12T09:30:00').toString().slice(0, 21));
  assert.equal(next(workdays, '2026-11-12T09:30:00'), at('2026-11-13T09:30:00').toString().slice(0, 21));
  assert.equal(next(workdays, '2026-11-13T10:00:00'), at('2026-11-16T09:30:00').toString().slice(0, 21));
});

test('every n hours: from midnight, at the minute chosen', () => {
  const s: Schedule = { kind: 'every', hours: 6, minute: 15 };
  assert.equal(next(s, '2026-11-12T06:15:00'), at('2026-11-12T12:15:00').toString().slice(0, 21));
  assert.equal(next(s, '2026-11-12T19:00:00'), at('2026-11-13T00:15:00').toString().slice(0, 21));
});

test('cron: lists, ranges, steps, Sunday as 0 or 7, and either day field when both are set', () => {
  assert.equal(next({ kind: 'cron', expr: '0 18 * * 1-5' }, '2026-11-14T10:00:00'), at('2026-11-16T18:00:00').toString().slice(0, 21));
  assert.equal(next({ kind: 'cron', expr: '*/20 * * * *' }, '2026-11-12T10:41:00'), at('2026-11-12T11:00:00').toString().slice(0, 21));
  assert.equal(next({ kind: 'cron', expr: '0 3 * * 7' }, '2026-11-12T00:00:00'), at('2026-11-15T03:00:00').toString().slice(0, 21));
  // The 1st of the month, or any Monday: Monday the 16th comes first.
  assert.equal(next({ kind: 'cron', expr: '0 8 1 * 1' }, '2026-11-13T00:00:00'), at('2026-11-16T08:00:00').toString().slice(0, 21));
  assert.equal(nextRun({ kind: 'cron', expr: '0 0 31 2 *' }, at('2026-11-12T00:00:00')), null);
  assert.throws(() => parseCron('0 18 * *'), /5 campos/);
  assert.throws(() => parseCron('61 * * * *'), /se sale/);
});

test('schedules are checked and described in words', () => {
  assert.equal(scheduleProblem({ kind: 'days', days: [], time: '09:00' }), 'Elige al menos un día');
  assert.equal(scheduleProblem({ kind: 'days', days: [1], time: '9:00' }), 'La hora tiene que ser HH:MM');
  assert.ok(scheduleProblem({ kind: 'every', hours: 5, minute: 0 }));
  assert.ok(scheduleProblem({ kind: 'cron', expr: 'x' }));
  assert.equal(describeSchedule({ kind: 'days', days: [0, 1, 2, 3, 4, 5, 6], time: '18:00' }), 'Cada día a las 18:00');
  assert.equal(describeSchedule({ kind: 'days', days: [5, 1, 2, 3, 4], time: '09:30' }), 'Laborables a las 09:30');
  assert.equal(describeSchedule({ kind: 'days', days: [0, 1, 4], time: '08:00' }), 'Lunes, jueves y domingo a las 08:00');
  assert.equal(describeSchedule({ kind: 'every', hours: 6, minute: 0 }), 'Cada 6 h, en punto');
});

// ---------------------------------------------------------------- once

const once: AutomationSchedule = { kind: 'once', at: at('2026-11-19T12:00:00').getTime() };

test('once: it runs at its time, and has no later one', () => {
  assert.equal(nextRun(once, at('2026-11-19T11:59:00'))?.getTime(), at('2026-11-19T12:00:00').getTime());
  assert.equal(nextRun(once, at('2026-11-19T12:00:00')), null);
  assert.equal(nextRun(once, at('2026-11-20T00:00:00')), null);
});

test('once: saving refuses a time that has passed, while a stored one stays valid', () => {
  assert.equal(scheduleProblem(once, at('2026-11-19T11:59:00')), null);
  assert.equal(scheduleProblem(once, at('2026-11-19T12:00:00')), 'Esa hora ya ha pasado');
  assert.equal(scheduleProblem(once, at('2026-11-20T09:00:00')), 'Esa hora ya ha pasado');
  assert.equal(scheduleProblem(once), null);
});

test('once: a time that is no moment is refused', () => {
  for (const bad of [undefined, '2026-11-19', Number.NaN, Number.POSITIVE_INFINITY, 1e20]) {
    assert.equal(scheduleProblem({ kind: 'once', at: bad }), 'Falta la fecha y la hora', String(bad));
  }
});

test('once: described by its date and time', () => {
  assert.equal(describeSchedule(once), 'Una vez, el jue, 19 nov, 12:00');
});

// ---------------------------------------------------------------- before the weekly reset

const RESET = at('2026-11-19T12:00:00').getTime() / 1000; // a Thursday, in epoch seconds
const WEEK = 7 * 86_400;
const six = { hours: 6, left: 20 };
const used = (seven: number, sevenReset = RESET, account = 'work') => ({ account, alias: account, usage: { five: 0, seven, fiveReset: 0, sevenReset } });
const inside = at('2026-11-19T06:00:20');

/** The key of the window a run that is due answers with. */
function windowOf(usage: ReturnType<typeof used>, now = inside): string {
  const due = limitsDue(six, usage, [], now);
  assert.ok(due.kind === 'run', `not due: ${due.kind}`);
  return due.window;
}

test('the limits: a time is not known ahead, and it is described by its two figures', () => {
  assert.equal(nextRun({ kind: 'limits', ...six }, at('2026-11-19T06:00:00')), null);
  assert.equal(describeSchedule({ kind: 'limits', ...six }), '6 h antes del reinicio semanal, si queda más del 20 %');
});

test('the limits: 1 to 96 hours before the reset, with more than 5 to 95 % left', () => {
  for (const ok of [{ hours: 1, left: 5 }, { hours: 96, left: 95 }]) assert.equal(scheduleProblem({ kind: 'limits', ...ok }), null);
  for (const hours of [0, 97, 1.5, '6', undefined]) {
    assert.equal(scheduleProblem({ kind: 'limits', hours, left: 20 }), 'Las horas antes del reinicio van de 1 a 96', String(hours));
  }
  for (const left of [4, 96, 20.5, '20', undefined]) {
    assert.equal(scheduleProblem({ kind: 'limits', hours: 6, left }), 'El porcentaje que tiene que quedar va de 5 a 95', String(left));
  }
});

test('the limits: due within the last hours of the week with more than enough left', () => {
  assert.equal(limitsDue(six, used(65), [], inside).kind, 'run');
  assert.equal(limitsDue(six, used(79.5), [], inside).kind, 'run');
});

test('the limits: not due with what is left at the threshold or under it', () => {
  assert.deepEqual(limitsDue(six, used(80), [], inside), { kind: 'spent' });
  assert.deepEqual(limitsDue(six, used(88), [], inside), { kind: 'spent' });
});

test('the limits: too early until the reset is less than those hours away', () => {
  assert.deepEqual(limitsDue(six, used(65), [], at('2026-11-18T12:00:00')), { kind: 'early' });
  assert.deepEqual(limitsDue(six, used(65), [], at('2026-11-19T06:00:00')), { kind: 'early' });
});

test('the limits: once in each window, also when its reset is read some seconds apart', () => {
  const ran = [windowOf(used(65))];
  assert.deepEqual(limitsDue(six, used(65), ran, inside), { kind: 'ran' });
  assert.deepEqual(limitsDue(six, used(65, RESET + 7), ran, inside), { kind: 'ran' });
  assert.deepEqual(limitsDue(six, used(65, RESET - 7), ran, inside), { kind: 'ran' });
  // The next week's window is another one.
  assert.equal(limitsDue(six, used(65, RESET + WEEK), ran, at('2026-11-26T07:00:00')).kind, 'run');
});

test('the limits: two readings either side of the middle of a rounding step are one window', () => {
  // A reset on the half hour: 1799 and 1801 s past the hour round to two different hours.
  const early = used(65, RESET + 1799);
  const late = used(65, RESET + 1801);
  const now = at('2026-11-19T07:00:00');
  assert.deepEqual(limitsDue(six, late, [windowOf(early, now)], now), { kind: 'ran' });
  assert.deepEqual(limitsDue(six, early, [windowOf(late, now)], now), { kind: 'ran' });
});

test('the limits: another account on the same machine counts apart', () => {
  const ran = [windowOf(used(65))];
  assert.equal(limitsDue(six, used(65, RESET, 'home'), ran, inside).kind, 'run');
});

test('the limits: unknown with no reading, no weekly reset in it, or one that has passed', () => {
  assert.deepEqual(limitsDue(six, null, [], inside), { kind: 'unknown' });
  assert.deepEqual(limitsDue(six, used(65, 0), [], inside), { kind: 'unknown' });
  assert.deepEqual(limitsDue(six, used(0), [], at('2026-11-19T12:00:00')), { kind: 'unknown' });
});

// ---------------------------------------------------------------- suggested times

const clock = (day: number, hh: number, mm = 0, ss = 0) => new Date(2026, 10, day, hh, mm, ss).getTime();
const TUE = 17;
const WED = 18;
const THU = 19;
const now = new Date(clock(TUE, 11));

test('suggests 1 day, 12 h and 3 h before the weekly reset, then the 5-hour reset', () => {
  const s = limitSuggestions(now.getTime(), clock(TUE, 15, 40), clock(THU, 12));
  assert.deepEqual(
    s.map((x) => x.at),
    [clock(WED, 12), clock(THU, 0), clock(THU, 9), clock(TUE, 15, 40)],
  );
  assert.deepEqual(
    s.map((x) => x.label),
    ['1 día antes del reinicio semanal', '12 h antes del reinicio semanal', '3 h antes del reinicio semanal', 'Cuando se reinicie el límite de 5 h'],
  );
});

test('only the times still to come are suggested', () => {
  const s = limitSuggestions(now.getTime(), clock(TUE, 9), clock(TUE, 13));
  assert.deepEqual(s, []);
  assert.deepEqual(
    limitSuggestions(now.getTime(), null, clock(TUE, 16)).map((x) => x.at),
    [clock(TUE, 13)],
  );
});

test('with no reset known there is nothing to suggest', () => {
  assert.deepEqual(limitSuggestions(now.getTime(), null, null), []);
});

test('suggested times fall on the whole minute, as a date and time field holds them', () => {
  const s = limitSuggestions(now.getTime(), clock(TUE, 15, 40, 37), null);
  assert.deepEqual(s.map((x) => x.at), [clock(TUE, 15, 40)]);
});
