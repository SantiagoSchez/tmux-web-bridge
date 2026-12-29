import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import type { AgentLaunch, AgentLaunchResult, AgentMachines, AgentTeam, BoardTask, ClientMessage, ServerMessage } from '../../shared/types.js';
import { startHub, type TestHub } from './fixtures/hub.js';

// The routes and messages of the agents' launches, against a listening hub. Its queue is paused,
// so nothing is ever launched. What needs a pane that asks runs on a tmux server of its own.

let hub: TestHub;

const from = { host: 'linux-box', hostName: 'linux-box', space: 'shop', window: '@7', windowName: 'plan', pane: '%7', serverPid: 100, agent: 'claude' as const };
const launch = (id: number, over: Partial<AgentLaunch> = {}): AgentLaunch => ({ id, at: Date.now(), from, host: 'linux-box', hostName: 'linux-box', folder: 'shop', target: { folder: '~/shop' }, title: `Pagos ${id}`, prompt: 'Haz los pagos', agent: 'claude', status: 'pending', ...over });
const team: AgentTeam = { id: 'permiso1', host: 'linux-box', serverPid: 100, window: '@9', names: { hostName: 'linux-box', space: 'shop', windowName: 'otra' }, createdAt: Date.now() };

before(async () => {
  const settings = { tasks: { limits: { 'linux-box': 4 }, paused: true }, folders: { 'linux-box': [{ name: 'shop', path: '~/shop' }] } };
  const files = {
    'agent-launches.json': { launches: [launch(70), launch(71), launch(72), launch(73, { from: { ...from, host: 'mac' } })] },
    'agent-teams.json': { teams: [team], ties: [], restarted: [] },
  };
  hub = await startHub(settings, { files });
});
after(() => hub?.stop());

const kit = (path: string, init: { method?: string; body?: unknown; token?: string } = {}) =>
  fetch(`${hub.url}${path}`, {
    method: init.method ?? 'GET',
    headers: { ...(init.body !== undefined && { 'content-type': 'application/json' }), ...(init.token !== '' && { authorization: `Bearer ${init.token ?? hub.agentToken}` }) },
    ...(init.body !== undefined && { body: JSON.stringify(init.body) }),
  });
/** As the panel and its push notifications send it: from the hub's own origin. */
const decide = (id: number, decision: string) => fetch(`${hub.url}/api/agent-messages/${id}/decide`, { method: 'POST', headers: { 'content-type': 'application/json', origin: hub.url }, body: JSON.stringify({ decision }) });
const status = async (id: number) => (await (await kit(`/api/agents/messages/${id}`)).json()) as AgentLaunchResult;

/** A panel connected to a hub: what it is sent, and waiting for one of those messages. */
async function panel(at: TestHub = hub) {
  // Node's own WebSocket takes headers, which the DOM's type does not know of.
  const ws = new WebSocket(`${at.url.replace('http', 'ws')}/ws`, { headers: { origin: at.url } } as unknown as string[]);
  const got: ServerMessage[] = [];
  const waiting: (() => void)[] = [];
  ws.addEventListener('message', ({ data }) => {
    got.push(JSON.parse(String(data)) as ServerMessage);
    for (const check of [...waiting]) check();
  });
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });
  /** The first message from now on, or already here, of this kind that passes. */
  const next = <T extends ServerMessage['t']>(t: T, passes: (m: Extract<ServerMessage, { t: T }>) => boolean = () => true) =>
    new Promise<Extract<ServerMessage, { t: T }>>((resolve, reject) => {
      const late = setTimeout(() => reject(new Error(`no «${t}» message`)), 5000);
      const check = () => {
        const found = got.find((m): m is Extract<ServerMessage, { t: T }> => m.t === t && passes(m as Extract<ServerMessage, { t: T }>));
        if (!found) return;
        clearTimeout(late);
        waiting.splice(waiting.indexOf(check), 1);
        resolve(found);
      };
      waiting.push(check);
      check();
    });
  return { next, send: (m: ClientMessage) => ws.send(JSON.stringify(m)), close: () => ws.close() };
}

test('only the token of a machine opens the launch routes: 401 otherwise', async () => {
  for (const token of ['', hub.token, 'otro']) {
    assert.equal((await kit('/api/agents/launches', { method: 'POST', body: {}, token })).status, 401);
    assert.equal((await kit('/api/agents/machines', { token })).status, 401);
  }
});

test('a launch that asks to skip permissions, or sends nothing that will do, is a 400 and is not kept', async () => {
  const body = { from: '%7', machine: 'linux-box', folder: 'shop', title: 'Pagos', prompt: 'x' };
  const skipping = await kit('/api/agents/launches', { method: 'POST', body: { ...body, skipPermissions: true } });
  assert.deepEqual([skipping.status, await skipping.json()], [400, { error: 'Un lanzamiento no puede saltarse los permisos' }]);
  assert.equal((await kit('/api/agents/launches', { method: 'POST', body: { ...body, from: 'x' } })).status, 400);
  assert.equal((await kit('/api/agents/launches', { method: 'POST' })).status, 400);
  // The hub's machine runs no tmux server: it has no pane that could ask.
  assert.equal((await kit('/api/agents/launches', { method: 'POST', body })).status >= 400, true);
  assert.equal((await status(74)).state, undefined);
});

test('the machines are listed to a machine with its token', async () => {
  const res = await kit('/api/agents/machines');
  assert.equal(res.status, 200, await res.clone().text());
  assert.deepEqual(((await res.json()) as AgentMachines).machines.map((m) => m.host), ['linux-box']);
  assert.deepEqual(((await (await kit('/api/agents/machines?folder=api')).json()) as AgentMachines).machines, []);
});

test('the state of a launch is told to the machine that asked for it, and to no other', async () => {
  const mine = await status(70);
  assert.deepEqual([mine.kind, mine.status, mine.state], ['launch', 'pending', "waiting for the owner's approval"]);
  assert.equal((await kit('/api/agents/messages/73')).status, 404);
  assert.equal((await kit('/api/agents/messages/999')).status, 404);
});

test('no agent token decides a launch or ends a permission', async () => {
  for (const path of ['/api/agent-messages/70/decide', '/api/agent-messages/70/decide?x=/api/agents']) {
    // As a kit sends it, with no origin of the panel: the token opens nothing outside /api/agents.
    assert.equal((await kit(path, { method: 'POST', body: { decision: 'accept' } })).status, 403, path);
  }
  for (const path of ['/api/agents/launches/70/decide', '/api/agents/messages/70/decide', '/api/agents/teams/permiso1/revoke']) {
    assert.equal((await kit(path, { method: 'POST', body: { decision: 'accept' } })).status, 404, path);
  }
  assert.equal((await status(70)).status, 'pending');
});

test('a panel gets the launches that wait and the permissions that live, and ends one', async () => {
  const p = await panel();
  try {
    assert.deepEqual((await p.next('agentLaunches')).list.map((l) => l.id), [70, 71, 72, 73]);
    assert.deepEqual((await p.next('agentTeams')).teams.map((t) => t.id), ['permiso1']);
    p.send({ t: 'agentTeamRevoke', id: 'permiso1' });
    await p.next('agentTeams', (m) => !m.teams.length);
    p.send({ t: 'agentDecide', id: 71, decision: 'reject' });
    await p.next('agentLaunches', (m) => !m.list.some((l) => l.id === 71));
    assert.equal((await status(71)).status, 'rejected');
  } finally {
    p.close();
  }
});

test("a notification's «Aceptar» makes the launch a task of the queue, once, in a file apart from the others", async () => {
  assert.equal((await decide(70, 'team')).status, 400);
  assert.deepEqual(await (await decide(70, 'accept')).json(), { ok: true });
  const again = await decide(70, 'accept');
  assert.deepEqual([again.status, await again.json()], [409, { ok: false, error: 'Ese lanzamiento ya no espera tu decisión' }]);
  assert.equal((await status(70)).state, 'accepted; waiting in the queue (the queue is paused): it starts by itself');
  const titles = (name: string) => (JSON.parse(readFileSync(join(hub.data, name), 'utf8')) as { tasks: { origin: { title: string } }[] }).tasks.map((t) => t.origin.title);
  assert.deepEqual(titles('agent-tasks.json'), ['Pagos 70']);
  // No tasks.json is written for it, which a hub of an earlier version would read.
  assert.equal(existsSync(join(hub.data, 'tasks.json')) && titles('tasks.json').includes('Pagos 70'), false);
});

test("«Permitir a su equipo» from the panel accepts the launch and gives the permission", async () => {
  const p = await panel();
  try {
    p.send({ t: 'agentDecide', id: 72, decision: 'team' });
    const { teams } = await p.next('agentTeams', (m) => m.teams.some((t) => t.window === '@7'));
    assert.equal(teams.length >= 1, true);
    assert.equal((await status(72)).status, 'accepted');
  } finally {
    p.close();
  }
});

const findTmux = () => {
  try {
    return execFileSync('/bin/sh', ['-c', 'command -v tmux'], { encoding: 'utf8' }).trim();
  } catch {
    return null;
  }
};
const realTmux = findTmux();

describe('with a pane that asks', { skip: !realTmux && 'no tmux' }, () => {
  // In /tmp and not in $TMPDIR: a tmux socket path holds about 100 characters.
  const dir = realTmux ? mkdtempSync('/tmp/twb-asks-') : '';
  const socket = join(dir, 's');
  const tmux = (...args: string[]) => execFileSync(realTmux!, ['-u', '-S', socket, '-f', '/dev/null', ...args], { encoding: 'utf8', env: { PATH: process.env.PATH, HOME: dir, LANG: 'C.UTF-8' } }).trim();
  let asking: TestHub;
  let pane = '';
  let window = '';

  before(async () => {
    // A process tmux reads as an agent, which does nothing.
    [pane, window] = tmux('new-session', '-d', '-P', '-F', '#{pane_id} #{window_id}', '-s', 'orq', '-x', '200', '-y', '30', "bash -c 'exec -a claude sleep 1000'").split(' ') as [string, string];
    const serverPid = Number(tmux('display-message', '-p', '#{pid}'));
    mkdirSync(join(dir, 'shop'));
    const wrapper = join(dir, 'tmux');
    writeFileSync(wrapper, `#!/bin/sh\nunset TMUX TMUX_PANE\nexec ${realTmux} -S ${socket} -f /dev/null "$@"\n`, { mode: 0o755 });
    const offline = join(dir, 'offline');
    writeFileSync(offline, '#!/bin/sh\necho "ssh: connect to host dev-box port 22: Connection refused" >&2\nexit 255\n', { mode: 0o755 });
    const card: BoardTask = { id: 'orquesta', origin: { kind: 'own', title: 'Plan' }, host: 'linux-box', target: { folder: '~/shop' }, prompt: 'x', skipPermissions: false, agent: 'claude', column: 'doing', addedAt: 1, window: { session: '$0', space: 'orq', window, windowName: 'bash', pane, serverPid }, windowSeen: true, warnings: [] };
    const names = { hostName: 'linux-box', space: 'orq', windowName: 'otra' };
    const teams: AgentTeam[] = [
      { id: 'deAntes', host: 'linux-box', serverPid: serverPid + 1, window: '@0', names, createdAt: Date.now() },
      { id: 'queSigue', host: 'linux-box', serverPid, window: '@99', names, createdAt: Date.now() },
    ];
    const settings = { tasks: { limits: { 'linux-box': 9 }, paused: true }, folders: { 'linux-box': [{ name: 'shop', path: join(dir, 'shop') }] } };
    const hosts = [
      { id: 'linux-box', name: 'linux-box', local: true, tmux: wrapper },
      { id: 'dev-box', name: 'dev-box', local: true, tmux: offline },
    ];
    asking = await startHub(settings, { files: { 'hosts.json': hosts, 'tasks.json': { tasks: [card] }, 'agent-teams.json': { teams, ties: [], restarted: [] } } });
  });

  after(async () => {
    await asking?.stop();
    if (!realTmux) return;
    try {
      tmux('kill-server');
    } catch {
      // Already gone.
    }
    rmSync(dir, { recursive: true, force: true });
  });

  const launchAt = async (body: Record<string, unknown>) => {
    const res = await fetch(`${asking.url}/api/agents/launches`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${asking.agentToken}` }, body: JSON.stringify({ from: pane, machine: 'linux-box', folder: 'shop', title: 'Pagos', prompt: 'Haz los pagos', ...body }) });
    return { status: res.status, body: (await res.json()) as AgentLaunchResult & { error?: string } };
  };
  const has = (teams: AgentTeam[], id: string) => teams.some((t) => t.id === id);

  test('a restart of the hub keeps a team permission, and one of another tmux server ends', async () => {
    const p = await panel(asking);
    try {
      const { teams } = await p.next('agentTeams', (m) => !has(m.teams, 'deAntes'));
      assert.deepEqual(teams.map((t) => t.id), ['queSigue']);
    } finally {
      p.close();
    }
  });

  test('a launch of an unknown folder or machine is a 404, and of a disconnected machine a 409', async () => {
    assert.equal((await launchAt({ folder: 'nada' })).status, 404);
    assert.equal((await launchAt({ machine: 'nadie' })).status, 404);
    const gone = await launchAt({ machine: 'dev-box' });
    assert.deepEqual([gone.status, gone.body.error], [409, 'La máquina dev-box no está conectada']);
    const p = await panel(asking);
    try {
      assert.deepEqual((await p.next('agentLaunches')).list, []);
    } finally {
      p.close();
    }
  });

  test('a launch is asked, a team permission lets the next one go, and ends when the card of its giver is done', async () => {
    const p = await panel(asking);
    try {
      const first = await launchAt({});
      assert.deepEqual([first.status, first.body.kind, first.body.status], [200, 'launch', 'pending'], JSON.stringify(first.body));
      await p.next('agentLaunches', (m) => m.list.some((l) => l.id === first.body.id));
      p.send({ t: 'agentDecide', id: first.body.id, decision: 'team' });
      const { teams } = await p.next('agentTeams', (m) => m.teams.some((t) => t.window === window));
      const given = teams.find((t) => t.window === window)!;
      assert.equal(given.task, 'orquesta');
      const second = await launchAt({ title: 'Otro' });
      assert.deepEqual([second.status, second.body.state], [200, 'accepted; waiting in the queue (the queue is paused): it starts by itself'], JSON.stringify(second.body));
      const moved = await fetch(`${asking.url}/api/tasks/orquesta/move`, { method: 'POST', headers: { 'content-type': 'application/json', origin: asking.url }, body: JSON.stringify({ to: 'done' }) });
      assert.equal(moved.status, 200, await moved.clone().text());
      const later = await panel(asking);
      try {
        assert.equal(has((await later.next('agentTeams')).teams, given.id), false);
      } finally {
        later.close();
      }
    } finally {
      p.close();
    }
  });
});
