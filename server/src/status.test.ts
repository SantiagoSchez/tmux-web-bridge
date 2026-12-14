import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { BoardTask, HostInfo, PaneInfo, PaneState, SessionInfo, WindowInfo } from '../../shared/types.js';
import { hubStatus } from './status.js';

const NOW = 1_700_000_000_000;

function pane(id: string, state: PaneState | null, over: Partial<PaneInfo> = {}): PaneInfo {
  const index = Number(id.slice(1));
  return { id, index, active: true, command: 'claude', path: '/home/ana/shop', title: '', icon: '', state, width: 80, height: 24, left: 0, top: 0, dead: false, inMode: false, ...over };
}

function win(id: string, name: string, panes: PaneInfo[]): WindowInfo {
  return { id, index: Number(id.slice(1)), name, active: false, icon: '', state: null, pinned: false, bell: false, activity: false, zoomed: false, panes };
}

function space(name: string, num: number | null, windows: WindowInfo[]): SessionInfo {
  return { id: `$${name}`, name, created: 1, num, icon: '', attached: 0, windows };
}

function host(id: string, sessions: SessionInfo[], over: Partial<HostInfo> = {}): HostInfo {
  return { id, name: id, status: 'ok', sessions, ...over };
}

let seq = 0;
function task(column: BoardTask['column'], over: Partial<BoardTask> = {}): BoardTask {
  seq++;
  return {
    id: `t${seq}`,
    origin: { kind: 'github', repo: 'acme/shop', number: seq, title: `Issue ${seq}`, url: `https://github.com/acme/shop/issues/${seq}` },
    host: 'dev-box',
    target: { folder: '~/shop' },
    prompt: 'Haz el issue',
    skipPermissions: false,
    column,
    addedAt: seq,
    warnings: [],
    ...over,
  };
}

const states = (h: { panes: { state: string }[] }) => h.panes.map((p) => p.state);

test('a connected machine lists its question and its pane at work, each with its window, space and link', () => {
  const devBox = host('dev-box', [space('shop', 2, [win('@3', 'api', [pane('%12', 'question', { since: NOW - 5_000 })]), win('@5', 'web', [pane('%20', 'busy')])])], { name: 'Dev box' });
  const status = hubStatus([devBox], [], NOW);
  assert.equal(status.at, NOW);
  assert.equal(status.machines.length, 1);
  const m = status.machines[0];
  assert.deepEqual({ id: m.id, name: m.name, status: m.status }, { id: 'dev-box', name: 'Dev box', status: 'ok' });
  assert.deepEqual(m.panes[0], {
    host: 'dev-box',
    hostName: 'Dev box',
    space: 'shop',
    spaceNum: 2,
    window: '@3',
    windowIndex: 3,
    windowName: 'api',
    pane: '%12',
    paneIndex: 12,
    state: 'question',
    since: NOW - 5_000,
    link: '#/h/dev-box/w/3/p/12',
  });
  assert.equal(m.panes[1].state, 'busy');
  assert.equal(m.panes[1].link, '#/h/dev-box/w/5/p/20');
});

test('panes at rest, ssh panes and plain shells are left out', () => {
  const box = host('linux-box', [space('shop', 1, [win('@1', 'a', [pane('%1', 'claude'), pane('%2', 'ssh'), pane('%3', null, { command: 'zsh' })])])]);
  const status = hubStatus([box], [], NOW);
  assert.deepEqual(status.machines.map((m) => m.id), ['linux-box']);
  assert.deepEqual(status.machines[0].panes, []);
});

test('a machine the hub cannot reach is listed with its reason and no pane, even with sessions left in its snapshot', () => {
  const mac = host('mac', [space('shop', 1, [win('@1', 'a', [pane('%1', 'question')])])], { status: 'error', error: 'ssh: connect to host mac: Connection refused' });
  const connecting = host('dev-box', [space('shop', 1, [win('@1', 'a', [pane('%1', 'done')])])], { status: 'connecting' });
  const status = hubStatus([mac, connecting], [], NOW);
  assert.deepEqual(status.machines[0], { id: 'mac', name: 'mac', status: 'error', error: 'ssh: connect to host mac: Connection refused', panes: [] });
  assert.deepEqual(status.machines[1].panes, []);
  assert.deepEqual(status.counts, { question: 0, attention: 0, done: 0, busy: 0 });
});

test('the most urgent pane comes first, then the space number, the window index and the pane index', () => {
  const box = host('dev-box', [
    space('web', 3, [win('@2', 'w', [pane('%4', 'question')])]),
    space('shop', 1, [win('@7', 'x', [pane('%9', 'busy'), pane('%8', 'done')]), win('@6', 'y', [pane('%11', 'question'), pane('%10', 'attention')])]),
    space('docs', null, [win('@1', 'z', [pane('%1', 'question')])]),
  ]);
  const panes = hubStatus([box], [], NOW).machines[0].panes;
  assert.deepEqual(
    panes.map((p) => `${p.state} ${p.space} ${p.window} ${p.pane}`),
    ['question shop @6 %11', 'question web @2 %4', 'question docs @1 %1', 'attention shop @6 %10', 'done shop @7 %8', 'busy shop @7 %9'],
  );
});

test('machines keep the order they come in', () => {
  const status = hubStatus([host('mac', []), host('dev-box', []), host('linux-box', [])], [], NOW);
  assert.deepEqual(status.machines.map((m) => m.id), ['mac', 'dev-box', 'linux-box']);
});

test('the counts add every machine, with zero for a state no pane has', () => {
  const devBox = host('dev-box', [space('shop', 1, [win('@1', 'a', [pane('%1', 'question'), pane('%2', 'question')])])]);
  const linuxBox = host('linux-box', [space('shop', 1, [win('@1', 'a', [pane('%1', 'question'), pane('%2', 'busy'), pane('%3', 'claude')])])]);
  const status = hubStatus([devBox, linuxBox], [], NOW);
  assert.deepEqual(status.counts, { question: 3, attention: 0, done: 0, busy: 1 });
  assert.deepEqual(states(status.machines[1]), ['question', 'busy']);
});

test('the board counts its Inbox and its Doing by column, a task with an error or being launched in Inbox', () => {
  const tasks = [
    task('inbox'),
    task('inbox', { error: 'No existe la carpeta' }),
    task('inbox', { launching: true }),
    task('doing'),
    task('doing'),
    ...Array.from({ length: 5 }, () => task('done')),
  ];
  assert.deepEqual(hubStatus([], tasks, NOW).tasks, { inbox: 3, doing: 2 });
});
