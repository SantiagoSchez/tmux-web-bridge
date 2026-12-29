import assert from 'node:assert/strict';
import { mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import type { QueueMachine } from '../../shared/board.js';
import type { AgentRef, AgentTeam, BoardTask, TaskSettings } from '../../shared/types.js';
import { AgentTeamStore } from './agent-store.js';
import { AgentTeams } from './agent-teams.js';

interface World {
  dir: string;
  now: { t: number };
  tasks: BoardTask[];
  settings: TaskSettings;
  /** The tmux server of each connected machine. */
  servers: Map<string, number>;
  /** Teams as a hub that starts now reads them. */
  start(): AgentTeams;
  teams: AgentTeams;
}

const FROM: AgentRef = { host: 'dev-box', hostName: 'Dev box', space: 'shop', window: '@1', windowName: 'plan', pane: '%1', serverPid: 100 };
const LAUNCH = { kind: 'launch', from: FROM } as const;

const card = (id: string, window: string, over: Partial<BoardTask> = {}): BoardTask => ({
  id,
  origin: { kind: 'session', title: id },
  host: 'dev-box',
  target: { folder: '~/shop' },
  prompt: '',
  skipPermissions: false,
  agent: 'claude',
  column: 'doing',
  addedAt: 1,
  window: { session: '$0', space: 'shop', window, windowName: id, pane: '%1', serverPid: 100 },
  warnings: [],
  ...over,
});

function withWorld(fn: (w: World) => void): void {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'twb-agent-teams-')));
  const w = { dir, now: { t: 1000 }, tasks: [card('plan', '@1')], settings: { limits: { 'dev-box': 2 }, paused: false }, servers: new Map([['dev-box', 100], ['mac', 200]]) } as unknown as World;
  const machines = (): QueueMachine[] => ['dev-box', 'mac'].map((id) => ({ id, name: id, connected: w.servers.has(id), folders: [] }));
  w.start = () => new AgentTeams({ store: new AgentTeamStore(dir, () => w.now.t), tasks: () => w.tasks, settings: () => w.settings, machines, serverPid: (host) => w.servers.get(host) });
  w.teams = w.start();
  try {
    fn(w);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const ids = (teams: AgentTeam[]) => teams.map((t) => t.id);

test("a permission given to a window covers what its agent asks for, under the card it has and with that machine's names", () => {
  withWorld((w) => {
    assert.equal(w.teams.covers(LAUNCH), false);
    const team = w.teams.grant({ ...FROM, windowName: 'plan\nrm' })!;
    assert.deepEqual(team, { id: team.id, host: 'dev-box', serverPid: 100, window: '@1', task: 'plan', names: { hostName: 'Dev box', space: 'shop', windowName: 'plan rm' }, createdAt: 1000 });
    assert.equal(w.teams.covers(LAUNCH), true);
    assert.equal(w.teams.covers({ kind: 'launch', from: { ...FROM, window: '@2' } }), false);
  });
});

test('no permission is given to a sender with no window, nor to one of a tmux server that is gone', () => {
  withWorld((w) => {
    assert.equal(w.teams.grant({ ...FROM, window: null }), null);
    assert.equal(w.teams.grant({ ...FROM, serverPid: null }), null);
    w.servers.set('dev-box', 101);
    assert.equal(w.teams.grant(FROM), null);
    assert.deepEqual(w.teams.list, []);
  });
});

test('whoever listens is told of a permission once given', () => {
  withWorld((w) => {
    const seen: string[] = [];
    w.teams.onGrant((team) => seen.push(team.window));
    w.teams.grant(FROM);
    assert.deepEqual(seen, ['@1']);
  });
});

test("the permission ends when the orchestrator's card goes to Done, and bringing it back does not restore it", () => {
  withWorld((w) => {
    w.teams.grant(FROM);
    w.now.t = 2000;
    w.tasks = [card('plan', '@1', { column: 'done', doneAt: 2000 })];
    assert.equal(w.teams.covers(LAUNCH), false);
    w.tasks = [card('plan', '@1')];
    assert.equal(w.teams.covers(LAUNCH), false);
    assert.deepEqual(w.teams.list, []);
  });
});

test('a card that was already in Done when the permission was given ends it only the next time it gets there', () => {
  withWorld((w) => {
    w.tasks = [card('plan', '@1', { column: 'done', doneAt: 500 })];
    w.teams.grant(FROM);
    assert.equal(w.teams.covers(LAUNCH), true);
    w.tasks = [card('plan', '@1', { column: 'done', doneAt: 3000 })];
    w.teams.sync();
    assert.deepEqual(w.teams.list, []);
  });
});

test('a permission given before the window had a card follows the card it gets, and ends with it', () => {
  withWorld((w) => {
    w.tasks = [];
    const team = w.teams.grant(FROM)!;
    assert.equal(team.task, undefined);
    w.tasks = [card('later', '@1')];
    w.teams.sync();
    assert.equal(w.teams.list[0].task, 'later');
    w.tasks = [card('later', '@1', { column: 'done', doneAt: 2000 }), card('other', '@1', { column: 'doing' })];
    w.teams.sync();
    assert.deepEqual(w.teams.list, []);
  });
});

test('a restart of its tmux server ends the permission; a machine that does not answer keeps it', () => {
  withWorld((w) => {
    const team = w.teams.grant(FROM)!;
    w.servers.delete('dev-box');
    w.teams.sync();
    assert.deepEqual(ids(w.teams.list), [team.id]);
    w.servers.set('dev-box', 101);
    w.teams.sync();
    assert.deepEqual(w.teams.list, []);
  });
});

test('the permission stays across a restart of the hub, until it is revoked', () => {
  withWorld((w) => {
    const team = w.teams.grant(FROM)!;
    const again = w.start();
    assert.deepEqual(ids(again.list), [team.id]);
    assert.equal(again.covers(LAUNCH), true);
    assert.equal(again.revoke(team.id), true);
    assert.equal(again.revoke(team.id), false);
    assert.equal(again.covers(LAUNCH), false);
    assert.deepEqual(w.start().list, []);
  });
});

test('there is room for an opening while the running tasks, the windows just opened and the queue are under the limit', () => {
  withWorld((w) => {
    assert.equal(w.teams.room('dev-box', []), null);
    // A window just opened, with no card yet, takes a place; one that has its card takes it once.
    assert.equal(w.teams.room('dev-box', [{ host: 'dev-box', serverPid: 100, window: '@1' }]), null);
    assert.deepEqual(w.teams.room('dev-box', [{ host: 'dev-box', serverPid: 100, window: '@7' }]), { why: 'full', text: 'dev-box está al límite (2/2 en curso)', en: 'dev-box is at its limit of tasks (2/2)' });
    // A task waiting in the queue goes first; one with an error does not.
    w.tasks.push(card('queued', '@8', { column: 'inbox', window: undefined }));
    assert.equal(w.teams.room('dev-box', [])?.why, 'full');
    w.tasks[1].error = 'no';
    assert.equal(w.teams.room('dev-box', []), null);
    w.settings.paused = true;
    delete w.tasks[1].error;
    assert.equal(w.teams.room('dev-box', [])?.en, 'the queue is paused');
    w.servers.delete('dev-box');
    assert.equal(w.teams.room('dev-box', [])?.why, 'offline');
    assert.equal(w.teams.room('nope', [])?.why, 'offline');
  });
});

test("the cards a window's agent opened are those whose parent is a card of that window", () => {
  withWorld((w) => {
    const parent = { task: 'plan', host: 'dev-box', space: 'shop', windowName: 'plan' };
    w.tasks.push(card('child', '@2', { host: 'mac', parent }), card('other', '@3'));
    assert.deepEqual(w.teams.opened({ host: 'dev-box', serverPid: 100, window: '@1' }).map((t) => t.id), ['child']);
    assert.deepEqual(w.teams.opened({ host: 'dev-box', serverPid: 100, window: '@3' }), []);
  });
});
