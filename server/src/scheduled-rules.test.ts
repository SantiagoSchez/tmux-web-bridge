import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseScheduled, scheduledProblem } from '../../shared/scheduled.js';
import type { ScheduledMessageInput } from '../../shared/types.js';

/** 2026-11-17 is a Tuesday; the times are the local clock, as the panel shows them. */
const at = (day: number, hh: number, mm = 0, ss = 0) => new Date(2026, 10, day, hh, mm, ss).getTime();
const TUE = 17;

const now = new Date(at(TUE, 11));

const valid: ScheduledMessageInput = {
  name: 'Repasar tests',
  host: 'linux-box',
  target: { folder: '~/Proyectos/twb' },
  prompt: 'Repasa los tests que fallan',
  worktree: false,
  skipPermissions: false,
  at: at(TUE, 15),
};

// ---------------------------------------------------------------- checking a message

test('a complete message with a future time is accepted', () => {
  assert.equal(scheduledProblem(valid, now), null);
});

test('a message without a name, folder or prompt is refused, saying what is missing', () => {
  assert.equal(scheduledProblem({ ...valid, name: '  \n ' }, now), 'Falta el nombre');
  assert.equal(scheduledProblem({ ...valid, host: '' }, now), 'Falta la máquina');
  assert.equal(scheduledProblem({ ...valid, target: { folder: '' } }, now), 'Falta la carpeta');
  assert.equal(scheduledProblem({ ...valid, prompt: '   ' }, now), 'Falta el prompt');
  assert.equal(scheduledProblem({ ...valid, prompt: 'x'.repeat(10_001) }, now), 'El prompt es demasiado largo');
  assert.equal(scheduledProblem(null, now), 'Mensaje programado inválido');
});

test('a time that is not in the future is refused', () => {
  assert.equal(scheduledProblem({ ...valid, at: at(TUE, 9) }, now), 'Esa hora ya ha pasado');
  assert.equal(scheduledProblem({ ...valid, at: now.getTime() }, now), 'Esa hora ya ha pasado');
  assert.equal(scheduledProblem({ ...valid, at: Number.NaN }, now), 'Falta la fecha y la hora');
});

test('with a worktree, an invalid base branch is refused; without one the base is dropped', () => {
  assert.match(scheduledProblem({ ...valid, worktree: true, base: 'a..b' }, now) ?? '', /rama/);
  assert.equal(scheduledProblem({ ...valid, worktree: true, base: 'master' }, now), null);
  const kept = parseScheduled({ ...valid, worktree: false, base: 'master' }, now);
  assert.equal(typeof kept === 'object' && 'base' in kept, false);
});

test('the kept message has its name cleaned and loses the keys it does not know', () => {
  const kept = parseScheduled({ ...valid, name: ' Repasar\ttests ', prompt: ' Repasa ', extra: 1 }, now);
  assert.deepEqual(kept, { ...valid, name: 'Repasar tests', prompt: 'Repasa' });
});

test('a known agent is kept and an unknown one is refused; none stays none for the store to settle', () => {
  assert.deepEqual(parseScheduled({ ...valid, agent: 'agy' }, now), { ...valid, agent: 'agy' });
  assert.deepEqual(parseScheduled({ ...valid, agent: 'claude' }, now), { ...valid, agent: 'claude' });
  assert.equal(parseScheduled({ ...valid, agent: 'gemini' }, now), 'Agente desconocido: gemini');
  assert.equal(scheduledProblem({ ...valid, agent: 'gemini' }, now), 'Agente desconocido: gemini');
  assert.deepEqual(parseScheduled(valid, now), valid);
});
