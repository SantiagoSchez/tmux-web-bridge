import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { BoardTask, ClaudeAccount, GeminiAccount, HostInfo, MachineStats, PaneInfo, PaneState, RateLimits, SessionInfo, WindowInfo } from '../../shared/types.js';
import { hubStatus } from './status.js';

const NOW = 1_700_000_000_000;

function pane(id: string, state: PaneState | null, over: Partial<PaneInfo> = {}): PaneInfo {
  const index = Number(id.slice(1));
  return { id, index, active: true, command: 'claude', agent: 'claude', path: '/home/ana/shop', title: '', icon: '', state, width: 80, height: 24, left: 0, top: 0, dead: false, inMode: false, ...over };
}

function win(id: string, name: string, panes: PaneInfo[]): WindowInfo {
  return { id, index: Number(id.slice(1)), name, active: false, icon: '', state: null, pinned: false, autoName: false, bell: false, activity: false, zoomed: false, panes };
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
    agent: 'claude',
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
    agent: 'claude',
    palette: 1,
    state: 'question',
    since: NOW - 5_000,
    link: '#/h/dev-box/w/3/p/12',
  });
  assert.equal(m.panes[1].state, 'busy');
  assert.equal(m.panes[1].link, '#/h/dev-box/w/5/p/20');
});

test('each pane names the agent whose mascot the panel draws for it: the kit mark, else the agent running in it, else Claude Code', () => {
  const box = host('dev-box', [
    space('shop', 1, [
      win('@1', 'a', [pane('%1', 'done', { command: 'agy', agent: 'agy' })]),
      win('@2', 'b', [pane('%2', 'question')]),
      // The kit marked it Antigravity's, though a shell runs in the pane now.
      win('@3', 'c', [pane('%3', 'attention', { command: 'zsh', agent: undefined, agentMark: 'agy' })]),
      // A kit that predates the agent mark: a state in a pane that runs no agent is Claude Code's.
      win('@4', 'd', [pane('%4', 'busy', { command: 'zsh', agent: undefined })]),
    ]),
  ]);
  const byPane = Object.fromEntries(hubStatus([box], [], NOW).machines[0].panes.map((p) => [p.pane, p.agent]));
  assert.deepEqual(byPane, { '%1': 'agy', '%2': 'claude', '%3': 'agy', '%4': 'claude' });
});

test('panes at rest, ssh panes and plain shells are left out', () => {
  const box = host('linux-box', [space('shop', 1, [win('@1', 'a', [pane('%1', 'idle'), pane('%2', 'ssh'), pane('%3', null, { command: 'zsh' })])])]);
  const status = hubStatus([box], [], NOW);
  assert.deepEqual(status.machines.map((m) => m.id), ['linux-box']);
  assert.deepEqual(status.machines[0].panes, []);
});

test("a connected machine carries the link of its first space's first window, in the panel's order", () => {
  const devBox = host('dev-box', [space('api', 1, [win('@1', 'a', [])]), space('shop', 2, [win('@3', 'api', []), win('@5', 'web', [])])]);
  const empty = host('mac', []);
  const status = hubStatus([devBox, empty], [], NOW, new Map(), [], {}, [], {}, [{ host: 'dev-box', name: 'shop' }, { host: 'dev-box', name: 'api' }]);
  assert.equal(status.machines[0].link, '#/h/dev-box/w/3');
  assert.equal('link' in status.machines[1], false);
});

test("every machine carries its folders of «Nuevo espacio», connected or not, with whether they have subfolders", () => {
  const devBox = host('dev-box', []);
  const mac = host('mac', [], { status: 'error', error: 'timeout' });
  const folders = { 'dev-box': [{ name: 'shop', path: '~/shop' }, { name: 'work', path: '~/work', subfolders: true }], mac: [{ name: 'blog', path: '/srv/blog' }] };
  const status = hubStatus([devBox, mac, host('linux-box', [])], [], NOW, new Map(), [], folders);
  assert.deepEqual(status.machines[0].folders, [
    { name: 'shop', path: '~/shop' },
    { name: 'work', path: '~/work', subfolders: true },
  ]);
  assert.deepEqual(status.machines[1].folders, [{ name: 'blog', path: '/srv/blog' }]);
  assert.deepEqual(status.machines[2].folders, []);
});

test('a machine the hub cannot reach is listed with its reason and no pane, even with sessions left in its snapshot', () => {
  const mac = host('mac', [space('shop', 1, [win('@1', 'a', [pane('%1', 'question')])])], { status: 'error', error: 'ssh: connect to host mac: Connection refused' });
  const connecting = host('dev-box', [space('shop', 1, [win('@1', 'a', [pane('%1', 'done')])])], { status: 'connecting' });
  const status = hubStatus([mac, connecting], [], NOW);
  assert.deepEqual(status.machines[0], { id: 'mac', name: 'mac', status: 'error', error: 'ssh: connect to host mac: Connection refused', panes: [], folders: [] });
  assert.deepEqual(status.machines[1].panes, []);
  assert.deepEqual(status.counts, { question: 0, attention: 0, done: 0, busy: 0 });
});

test("the most urgent pane comes first, then its space's place in the panel's list, the window index and the pane index", () => {
  const box = host('dev-box', [
    space('shop', 1, [win('@7', 'x', [pane('%9', 'busy'), pane('%8', 'done')]), win('@6', 'y', [pane('%11', 'question'), pane('%10', 'attention')])]),
    space('web', 3, [win('@2', 'w', [pane('%4', 'question')])]),
    space('docs', null, [win('@1', 'z', [pane('%1', 'question')])]),
  ]);
  // The list starts with a space of another machine, and «docs» is not in it yet: it goes last.
  const order = [{ host: 'mac', name: 'blog' }, { host: 'dev-box', name: 'web' }, { host: 'dev-box', name: 'shop' }];
  const mac = host('mac', [space('blog', 1, [])]);
  const panes = hubStatus([box, mac], [], NOW, new Map(), [], {}, [], {}, order).machines[0].panes;
  assert.deepEqual(
    panes.map((p) => `${p.state} ${p.space} ${p.window} ${p.pane}`),
    ['question web @2 %4', 'question shop @6 %11', 'question docs @1 %1', 'attention shop @6 %10', 'done shop @7 %8', 'busy shop @7 %9'],
  );
});

test("a pane's space number is its machine's, whatever its space's place in the panel's list", () => {
  const box = host('linux-box', [space('shop', 1, []), space('api', 2, [win('@1', 'a', [pane('%1', 'done')])])]);
  const mac = host('mac', [space('blog', 1, [])]);
  const order = [{ host: 'linux-box', name: 'shop' }, { host: 'mac', name: 'blog' }, { host: 'linux-box', name: 'api' }];
  assert.equal(hubStatus([box, mac], [], NOW, new Map(), [], {}, [], {}, order).machines[0].panes[0].spaceNum, 2);
});

test('machines keep the order they come in', () => {
  const status = hubStatus([host('mac', []), host('dev-box', []), host('linux-box', [])], [], NOW);
  assert.deepEqual(status.machines.map((m) => m.id), ['mac', 'dev-box', 'linux-box']);
});

test('the counts add every machine, with zero for a state no pane has', () => {
  const devBox = host('dev-box', [space('shop', 1, [win('@1', 'a', [pane('%1', 'question'), pane('%2', 'question')])])]);
  const linuxBox = host('linux-box', [space('shop', 1, [win('@1', 'a', [pane('%1', 'question'), pane('%2', 'busy'), pane('%3', 'idle')])])]);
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

// The machines' load and the accounts' limits (ruta de estado, Stream Deck).

const GiB = 1024 ** 3;
const GB = 1000 ** 3;

function stats(over: Partial<MachineStats> = {}): MachineStats {
  return { at: NOW, ...over };
}

test("a connected machine's load is given in whole numbers, as the panel shows it", () => {
  const load = stats({ cpu: 37.4, memTotal: 16 * GiB, memAvailable: 4 * GiB, temp: 61.6, disks: [{ mount: '/data', total: GB, used: 0, avail: GB, main: false }, { mount: '/', total: 500 * GB, used: 450 * GB, avail: 50 * GB, main: true }] });
  const status = hubStatus([host('dev-box', [])], [], NOW, new Map([['dev-box', load]]));
  assert.deepEqual(status.machines[0].load, { cpu: 37, mem: 75, temp: 62, disk: 90 });
});

test('a value the hub does not read is absent alone', () => {
  const status = hubStatus([host('dev-box', [])], [], NOW, new Map([['dev-box', stats({ cpu: 12, memTotal: 8 * GiB, memAvailable: 6 * GiB })]]));
  assert.deepEqual(status.machines[0].load, { cpu: 12, mem: 25 });
});

test('a machine without a reading, or not connected, has no load', () => {
  const down = host('mac', [], { status: 'error', error: 'sin conexión' });
  const status = hubStatus([host('dev-box', []), down], [], NOW, new Map([['mac', stats({ cpu: 50 })]]));
  assert.deepEqual(
    status.machines.map((m) => 'load' in m),
    [false, false],
  );
});

test('the accounts carry their limits as the usage strip shows them, and no email', () => {
  const nowSec = Math.floor(NOW / 1000);
  const work: ClaudeAccount = {
    id: 'w:org',
    alias: 'work',
    email: 'ana@example.com',
    plan: 'Max 5x',
    usage: { t: nowSec - 600, fiveHour: { pct: 40, resetsAt: nowSec + 3600 }, sevenDay: { pct: 85, resetsAt: nowSec - 10 }, models: [] },
    activeOn: ['dev-box'],
    mislabelledOn: [],
    spare: 0,
    needsLogin: false,
  };
  const live: RateLimits = { fiveHour: { pct: 52, resetsAt: nowSec + 3000 }, sevenDay: { pct: 30, resetsAt: nowSec + 90000 }, updatedAt: nowSec - 60, account: 'ana@example.com' };
  const status = hubStatus([host('dev-box', [], { limits: [live] })], [], NOW, new Map(), [work]);
  assert.deepEqual(status.accounts, [{ id: 'w:org', agent: 'claude', alias: 'work', plan: 'Max 5x', fiveHour: { pct: 52, resetsAt: nowSec + 3000 }, sevenDay: { pct: 30, resetsAt: nowSec + 90000 } }]);
  assert.ok(!JSON.stringify(status).includes('ana@example.com'));
});

test('without accounts the list is empty', () => {
  assert.deepEqual(hubStatus([], [], NOW).accounts, []);
});

test('each pane carries the palette of its space, by machine and name, and 1 when the space chose none', () => {
  const devBox = host('dev-box', [space('shop', 1, [win('@1', 'a', [pane('%12', 'question')])]), space('blog', 2, [win('@2', 'b', [pane('%20', 'busy')])])]);
  const mac = host('mac', [space('shop', 1, [win('@1', 'a', [pane('%1', 'done')])])]);
  const palettes = { 'dev-box': { shop: 7 }, mac: { blog: 3 } };
  const status = hubStatus([devBox, mac], [], NOW, new Map(), [], {}, [], palettes);
  assert.deepEqual(status.machines[0].panes.map((p) => [p.pane, p.palette]), [['%12', 7], ['%20', 1]]);
  assert.equal(status.machines[1].panes[0].palette, 1);
});

test('without palettes every pane has palette 1', () => {
  const box = host('dev-box', [space('shop', 1, [win('@1', 'a', [pane('%1', 'question')])])]);
  assert.equal(hubStatus([box], [], NOW).machines[0].panes[0].palette, 1);
});

// ---------------------------------------------------------------- Gemini accounts

const nowSec = Math.floor(NOW / 1000);

function geminiAccount(alias: string, email: string, over: Partial<GeminiAccount> = {}): GeminiAccount {
  return { id: `agy:${email}`, alias, email, activeOn: [], pending: [], needsLogin: false, ...over };
}

const claudeAccount: ClaudeAccount = {
  id: 'w:org',
  alias: 'work',
  email: 'ana@example.com',
  usage: { t: nowSec - 600, fiveHour: { pct: 40, resetsAt: nowSec + 3600 }, models: [] },
  activeOn: [],
  mislabelledOn: [],
  spare: 0,
  needsLogin: false,
};

const personal = geminiAccount('personal', 'ana@example.com', {
  plan: 'Google AI Pro',
  buckets: { g5: { used: 91, reset: nowSec + 3000 }, gw: { used: 40, reset: nowSec + 90000 }, t5: { used: 70, reset: nowSec + 3000 }, tw: { used: 5, reset: nowSec + 90000 } },
  readAt: nowSec - 300,
});

test("the status route lists Claude Code's accounts, then Gemini's, each with its agent and its Gemini uses, and no email", () => {
  const status = hubStatus([host('dev-box', [])], [], NOW, new Map(), [claudeAccount], {}, [personal]);
  assert.deepEqual(
    status.accounts.map((a) => [a.agent, a.alias]),
    [
      ['claude', 'work'],
      ['agy', 'personal'],
    ],
  );
  const [, agy] = status.accounts;
  assert.deepEqual([agy.plan, agy.fiveHour, agy.sevenDay], ['Google AI Pro', { pct: 91, resetsAt: nowSec + 3000 }, { pct: 40, resetsAt: nowSec + 90000 }]);
  // The same address on both agents: neither the id of the Gemini account nor anything else says it.
  assert.ok(!JSON.stringify(status).includes('@'), JSON.stringify(status.accounts));
});

test("a Gemini account's id in the status route is stable and differs from another account's and from a Claude account's", () => {
  const other = geminiAccount('trabajo', 'work@example.com');
  const ids = (list: GeminiAccount[]) => hubStatus([], [], NOW, new Map(), [claudeAccount], {}, list).accounts.map((a) => a.id);
  const [, a, b] = ids([personal, other]);
  assert.notEqual(a, b);
  assert.deepEqual(ids([other, personal]).slice(1).sort(), [a, b].sort());
  assert.ok(a.startsWith('agy:'));
  assert.notEqual(ids([personal])[1], ids([personal])[0]);
});

test("a Gemini account's uses are those the strip shows: the fresher statusline reading, and 0 once a bucket's reset passed", () => {
  const live: HostInfo = host('dev-box', [], { quota: [{ email: 'ana@example.com', updatedAt: nowSec - 30, buckets: { g5: { used: 93, reset: nowSec + 2990 } } }] });
  const [a] = hubStatus([live], [], NOW, new Map(), [], {}, [personal]).accounts;
  assert.deepEqual(a.fiveHour, { pct: 93, resetsAt: nowSec + 2990 });
  assert.deepEqual(a.sevenDay, { pct: 40, resetsAt: nowSec + 90000 });
  const stale = geminiAccount('personal', 'ana@example.com', { buckets: { g5: { used: 85, reset: nowSec - 10 } }, readAt: nowSec - 7200 });
  assert.deepEqual(hubStatus([], [], NOW, new Map(), [], {}, [stale]).accounts[0].fiveHour, { pct: 0, resetsAt: nowSec - 10 });
});

test('a Gemini account the hub never read has no uses', () => {
  const [a] = hubStatus([], [], NOW, new Map(), [], {}, [geminiAccount('trabajo', 'work@example.com')]).accounts;
  assert.equal(a.fiveHour, undefined);
  assert.equal(a.sevenDay, undefined);
});

test("Gemini's accounts come by alias", () => {
  const list = hubStatus([], [], NOW, new Map(), [], {}, [geminiAccount('zeta', 'z@example.com'), geminiAccount('alpha', 'a@example.com')]).accounts;
  assert.deepEqual(
    list.map((a) => a.alias),
    ['alpha', 'zeta'],
  );
});
