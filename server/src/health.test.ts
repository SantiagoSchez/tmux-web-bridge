import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { HostInfo } from '../../shared/types.js';
import { healthAnswer } from './health.js';

const COMMIT = '7ed12e2c0f4b9a1d3e5f7a9b1c3d5e7f9a1b3c5d';

/** Two machines with more than the health answer may tell about them. */
const machines: { id: string; snapshot: HostInfo }[] = [
  { id: 'box', snapshot: { id: 'box', name: 'Caja', status: 'ok', sessions: [], home: '/home/someone', kit: '1.0.0' } },
  { id: 'nas', snapshot: { id: 'nas', name: 'Disco', status: 'error', error: 'Sin respuesta', sessions: [] } },
];

const withMachines = {
  ok: true,
  commit: COMMIT,
  hosts: [
    { id: 'box', status: 'ok', error: undefined },
    { id: 'nas', status: 'error', error: 'Sin respuesta' },
  ],
};

test('a password hub tells a request with no session its commit and nothing about the machines', () => {
  const answer = healthAnswer({ commit: COMMIT, passwordAuth: true, sessionId: null, hosts: machines });
  assert.deepEqual(answer, { ok: true, commit: COMMIT });
});

test('a request with a session also gets the state of each machine, and nothing else of them', () => {
  const answer = healthAnswer({ commit: COMMIT, passwordAuth: true, sessionId: 's1', hosts: machines });
  assert.deepEqual(answer, withMachines);
});

test('a hub without password access, where no request has a session, tells the state of each machine', () => {
  const answer = healthAnswer({ commit: COMMIT, passwordAuth: false, sessionId: null, hosts: machines });
  assert.deepEqual(answer, withMachines);
});

test('a hub with no recorded commit answers commit null, with and without a session', () => {
  const without = healthAnswer({ commit: null, passwordAuth: true, sessionId: null, hosts: machines });
  assert.deepEqual(without, { ok: true, commit: null });
  const withSession = healthAnswer({ commit: null, passwordAuth: true, sessionId: 's1', hosts: machines });
  assert.deepEqual(withSession, { ...withMachines, commit: null });
});
