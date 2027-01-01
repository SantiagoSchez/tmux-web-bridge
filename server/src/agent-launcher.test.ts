import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { mock } from 'node:test';
import { listSpaces, type SpaceRef } from '../../shared/space-order.js';
import type { ActivityEvent, AgentLaunch, AgentLaunchResult, BoardTask, ExtLaunchRequest, ExtLaunchResult, MachineStats, PushPayload, TaskSettings } from '../../shared/types.js';
import { AgentLauncher } from './agent-launcher.js';
import { AgentMessenger } from './agent-messenger.js';
import { AgentLaunchStore, AgentMessageStore, AgentRuleStore, AgentTeamStore } from './agent-store.js';
import { AgentTeams } from './agent-teams.js';
import { PaneLocks } from './answers.js';
import { TaskBoard, type BoardDeps } from './board.js';
import { FakeMachine, box, folder, starts, type Call } from './fixtures/agent-machine.js';
import { fakeSsh, stuckSsh } from './fixtures/fake-ssh.js';
import type { HostMonitor } from './host.js';
import type { NoticeAbout } from './open-notices.js';

interface World {
  linuxBox: FakeMachine;
  devBox: FakeMachine;
  mac: FakeMachine;
  now: { t: number };
  calls: Call[];
  settings: TaskSettings;
  stats: Map<string, MachineStats>;
  /** What the queue launched, and what makes its next launch fail. */
  launched: { host: string; req: Omit<ExtLaunchRequest, 'host'> }[];
  /** The panel's manual order of the spaces; one not named there follows, by machine. */
  order: SpaceRef[];
  fail: { message: string | null };
  /** What the queue's launches wait for once their line is typed, as their agents start; rejected, one did not. */
  starting: { wait: Promise<void> | null };
  pushes: { payload: PushPayload; about?: NoticeAbout; evenWhenQuiet?: boolean }[];
  events: Omit<ActivityEvent, 'id' | 'at'>[];
  placed: unknown[][];
  launches: AgentLaunchStore;
  teams: AgentTeams;
  board: TaskBoard;
  messenger: AgentMessenger;
  launcher: AgentLauncher;
}

/**
 * Three machines with «shop» added, and an orchestrator in the window «plan» of linux-box (%3):
 * the real stores, board, team permissions and messenger, with the queue's launch faked.
 */
function world(fn: (w: World) => Promise<void>): () => Promise<void> {
  return async () => {
    const dir = realpathSync(mkdtempSync(join(tmpdir(), 'twb-launcher-')));
    try {
      const calls: Call[] = [];
      const now = { t: Date.parse('2026-12-06T10:00:00Z') };
      const linuxBox = new FakeMachine('linux-box', 'linux-box', { shop: { plan: [{ id: '%3' }] } }, calls);
      const devBox = new FakeMachine('dev-box', 'dev-box', { shop: { logs: [{ id: '%4', command: 'zsh', state: null }] } }, calls);
      const mac = new FakeMachine('mac', 'mac', { shop: { server: [{ id: '%5', command: 'zsh', state: null }] } }, calls);
      const all = [linuxBox, devBox, mac];
      for (const m of all) {
        mkdirSync((m.home = join(dir, `home-${m.id}`)));
        m.path = '/usr/bin:/bin';
        folder(m, 'shop');
      }
      const hosts = new Map<string, HostMonitor>(all.map((m) => [m.id, m.asHost()]));
      const settings: TaskSettings = { limits: { 'linux-box': 3, 'dev-box': 3, mac: 3 }, paused: false };
      const machines = () => all.map((m) => ({ id: m.id, name: m.name, connected: m.status === 'ok', folders: m.folders.map((f) => f.path) }));
      const stats = new Map<string, MachineStats>();
      const launched: World['launched'] = [];
      const fail: World['fail'] = { message: null };
      const starting: World['starting'] = { wait: null };
      const pushes: World['pushes'] = [];
      const events: World['events'] = [];
      const placed: unknown[][] = [];
      const board: TaskBoard = new TaskBoard(dir, {
        now: () => now.t,
        settings: () => settings,
        machines,
        snapshot: (id) => hosts.get(id)?.snapshot,
        agentPrompt: (task) => launcher.agentPrompt(task),
        launch: async (host, req, item, onTyped) => {
          await item;
          launched.push({ host, req });
          if (fail.message) throw new Error(fail.message);
          const m = all.find((x) => x.id === host)!;
          const [window, pane] = (await m.asHost().exec.run(['new-window', '-t', '$0:', '-n', req.name!, '-F', '#{window_id} #{pane_id}'])).split(' ');
          onTyped?.({ session: '$0', window: window!, pane: pane!, serverPid: m.serverPid });
          await starting.wait;
          starts(m, pane!);
          return { host, hostName: m.name, session: '$0', space: 'shop', window: window!, windowName: req.name!, pane: pane!, createdSpace: true } satisfies ExtLaunchResult;
        },
        ready: () => {},
      } as Partial<BoardDeps> as BoardDeps);
      const teams = new AgentTeams({ store: new AgentTeamStore(dir, () => now.t), tasks: () => board.list, settings: () => settings, machines, serverPid: (id) => all.find((m) => m.id === id && m.status === 'ok')?.serverPid ?? undefined });
      const messages = new AgentMessageStore(dir, () => now.t);
      const launches = new AgentLaunchStore(dir, messages, () => now.t);
      const tokens = new Set(['linux-box', 'mac']);
      const machineFolders = (host: HostMonitor) => ({ folders: all.find((m) => m.id === host.id)!.folders, command: 'claude' });
      const push = { send: async (payload: PushPayload, _only?: readonly string[], options?: { about?: NoticeAbout; evenWhenQuiet?: boolean }) => (pushes.push({ payload, about: options?.about, evenWhenQuiet: options?.evenWhenQuiet }), 1) };
      const activity = { add: (e: Omit<ActivityEvent, 'id' | 'at'>) => (events.push(e), { ...e, id: events.length, at: now.t }) };
      const world = { order: [] as SpaceRef[] } as World;
      const listed = () => listSpaces(world.order, all.map((m) => m.snapshot));
      const messenger = new AgentMessenger({ listed, hosts, messages, rules: new AgentRuleStore(dir, () => now.t), tokens, machineFolders, push, activity, locks: new PaneLocks(), teams, launches, now: () => now.t, cooldownMs: 0 });
      const launcher = new AgentLauncher({
        listed,
        hosts,
        launches,
        board,
        teams,
        settings: () => settings,
        machines,
        stats: (host) => stats.get(host),
        machineFolders,
        sender: (host, from) => messenger.sender(host, from),
        tokens,
        push,
        activity,
        wake: () => messenger.wake(),
        placeSpace: (space, parent) => placed.push([space, parent]),
        now: () => now.t,
      });
      // The orchestrator's window has its card.
      await board.look();
      try {
        await fn(Object.assign(world, { linuxBox, devBox, mac, now, calls, settings, stats, launched, fail, starting, pushes, events, placed, launches, teams, board, messenger, launcher }));
      } finally {
        await launcher.idle();
        await messenger.idle();
        board.stop();
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };
}

const ASK = { from: '%3', machine: 'mac', folder: 'shop', title: 'Pagos', prompt: 'Haz los pagos' };
const launch = (w: World, over: Record<string, unknown> = {}) => w.launcher.launch('linux-box', { ...ASK, ...over });
const refuses = (fn: () => unknown, status: number, message: RegExp) =>
  assert.rejects(async () => fn(), (err: unknown) => {
    assert.equal((err as { status?: number }).status, status, String(err));
    assert.match((err as Error).message, message);
    return true;
  });
/** Lets the owner decide and waits for what the hub does with it. */
async function decide(w: World, id: number, decision: 'accept' | 'reject' | 'team'): Promise<void> {
  assert.equal(w.launcher.decide(id, decision), true);
  await w.launcher.idle();
}
const agentTasks = (w: World) => w.board.list.filter((t: BoardTask) => t.origin.kind === 'agent');
/** What twb typed into a machine's panes. */
async function notices(w: World, host = 'linux-box'): Promise<string[]> {
  await w.messenger.check();
  await w.messenger.idle();
  return w.calls.filter((c) => c.host === host && c.args[0] === 'load-buffer').map((c) => c.input!);
}
const record = (w: World, id: number): AgentLaunch => w.launches.get(id)!;
/** A repository in a machine's folder, with this remote. */
function repo(m: FakeMachine, path: string, url: string): void {
  const git = (...args: string[]) => execFileSync('git', ['-C', join(m.home, path), ...args], { env: { PATH: process.env.PATH, HOME: m.home }, stdio: 'ignore' });
  git('init', '-q');
  git('remote', 'add', 'origin', url);
}

// ---------------------------------------------------------------- waiting for the owner

test('a launch with no permission waits for the owner, who is told, and opens nothing', world(async (w) => {
  const result = await launch(w);
  const { id } = result;
  assert.deepEqual(result, { kind: 'launch', id, status: 'pending', state: "waiting for the owner's approval", host: 'mac', hostName: 'mac', folder: 'shop', address: null });
  assert.deepEqual([w.launched, agentTasks(w)], [[], []]);
  const [sent] = w.pushes;
  assert.equal(sent!.payload.tag, `agent-${id}`);
  assert.deepEqual(sent!.payload.actions?.map((a) => a.action), ['agent:accept', 'agent:reject']);
  assert.deepEqual([sent!.payload.agentMessage, sent!.about], [{ id }, { kind: 'launch', id }]);
  assert.match(sent!.payload.body, /Pagos.*mac.*shop.*Haz los pagos/);
  assert.ok(!sent!.evenWhenQuiet, 'the mute and the quiet schedule hold it like any other');
}));

test('the notice of a launch with long names and a long prompt fits what Web Push carries, and says how much is missing', world(async (w) => {
  // Every name a notification shows, at the longest it shows it, and four bytes a character.
  const name = (emoji: string) => emoji.repeat(100);
  w.linuxBox.spaces = { [name('🟥')]: { [name('🟧')]: [{ id: '%3' }] } };
  Object.assign(w.linuxBox, { name: name('🟨') });
  Object.assign(w.mac, { name: name('🟩') });
  // A folder's name is at most 255 bytes.
  folder(w.mac, '🟦'.repeat(60));
  await w.launcher.launch('linux-box', { ...ASK, folder: '🟦'.repeat(60), title: '🟪'.repeat(200), prompt: '😀'.repeat(2000) });
  const { payload } = w.pushes[0]!;
  const bytes = Buffer.byteLength(JSON.stringify(payload));
  assert.ok(bytes <= 3800, `${bytes} bytes`);
  const [, shown, missing] = /: ((?:😀)+)… \(faltan (\d+) caracteres\)$/u.exec(payload.body)!;
  assert.equal([...shown!].length + Number(missing), 2000);
  // One more emoji would not have fitted.
  assert.ok(bytes + 4 > 3800, `${bytes} bytes`);
  assert.ok(payload.title.startsWith('🤖 '), payload.title);
  assert.deepEqual(payload.actions?.map((a) => a.action), ['agent:accept', 'agent:reject']);
}));

test("a launch's notice shows the first 600 characters of its prompt in one line", world(async (w) => {
  await launch(w, { prompt: `  ${'x'.repeat(300)}\n\n${'y'.repeat(300)}` });
  assert.equal(w.pushes[0]!.payload.body, `Pagos en mac › shop: ${'x'.repeat(300)} ${'y'.repeat(299)}… (falta 1 carácter)`);
}));

test('an accepted launch is a task of the queue with its orchestrator, and its agent reads who opened it and how to reply', world(async (w) => {
  const { id } = await launch(w);
  await decide(w, id, 'accept');
  const [task] = agentTasks(w);
  assert.deepEqual([task!.column, task!.skipPermissions, task!.parent?.host, task!.parent?.windowName], ['doing', false, 'linux-box', 'plan']);
  const prompt = w.launched[0]!.req.prompt;
  assert.match(prompt, new RegExp(`^\\[twb\\] Launch ${id}, approved by the owner`));
  assert.match(prompt, new RegExp(`reply ${id}\\b`));
  assert.match(prompt, /\n\nHaz los pagos$/);
  const now = w.launcher.status('linux-box', id);
  assert.deepEqual([now.status, now.address, now.state], ['launched', `mac:${task!.window!.pane}`, `launched at mac:${task!.window!.pane}`]);
  assert.deepEqual(w.placed, [[{ host: 'mac', name: 'shop' }, { host: 'linux-box', name: 'shop' }]]);
  assert.deepEqual(
    w.events.filter((e) => e.kind === 'agentLaunch').map((e) => [e.host, e.windowName, e.pane, e.agentLaunch]),
    [['mac', 'Pagos', task!.window!.pane, { id, title: 'Pagos', folder: 'shop', from: { hostName: 'linux-box', space: 'shop', windowName: 'plan' }, outcome: 'launched', by: 'owner' }]],
  );
  // One that opens at once needs no notice.
  assert.deepEqual(await notices(w), []);
}));

test('a launch with a worktree and a base is a task with them, which the queue launches', world(async (w) => {
  const { id } = await launch(w, { worktree: 'pagos', base: 'develop' });
  await decide(w, id, 'accept');
  const [task] = agentTasks(w);
  assert.deepEqual([task!.worktree, task!.base], ['pagos', 'develop']);
  assert.deepEqual([w.launched[0]!.req.worktree, w.launched[0]!.req.base], ['pagos', 'develop']);
}));

test("a launched agent's space goes next to the one its orchestrator's window is in when it opens", world(async (w) => {
  const { id } = await launch(w);
  w.linuxBox.spaces = { tienda: w.linuxBox.spaces.shop! };
  await decide(w, id, 'accept');
  assert.deepEqual(w.placed, [[{ host: 'mac', name: 'shop' }, { host: 'linux-box', name: 'tienda' }]]);
}));

test("with the orchestrator's window closed and another space under its space's name, the new space goes last", world(async (w) => {
  const { id } = await launch(w);
  w.linuxBox.spaces = { shop: { logs: [{ id: '%9', command: 'zsh', state: null }] } };
  w.linuxBox.created.shop = w.now.t / 1000 + 60;
  await decide(w, id, 'accept');
  assert.equal(w.launched.length, 1);
  assert.deepEqual(w.placed, []);
}));

test('a rejected launch opens nothing and the launching agent is told', world(async (w) => {
  const { id } = await launch(w);
  await decide(w, id, 'reject');
  assert.deepEqual([w.launcher.status('linux-box', id).state, agentTasks(w), w.launched], ['rejected by the owner', [], []]);
  assert.deepEqual(await notices(w), [`[twb] Your launch ${id}, «Pagos» on machine «mac»: rejected by the owner.`]);
  assert.deepEqual(w.events.map((e) => [e.agentLaunch?.outcome, e.agentLaunch?.by]), [['rejected', 'owner']]);
  // Decided once: nothing changes it.
  assert.equal(w.launcher.decide(id, 'accept'), false);
}));

test('a launch the owner does not decide on expires in a day', world(async (w) => {
  const { id } = await launch(w);
  w.now.t += 24 * 60 * 60_000;
  w.launcher.sync();
  assert.equal(record(w, id).status, 'expired');
  assert.match((await notices(w))[0]!, /expired: the owner did not decide/);
  assert.deepEqual(w.events.map((e) => e.agentLaunch?.outcome), ['expired']);
}));

test('a launch is not decided «always»: a rule of spaces accepts no launch', world(async (w) => {
  const { id } = await launch(w);
  assert.equal(w.launcher.decide(id, 'always'), false);
  assert.equal(record(w, id).status, 'pending');
}));

// ---------------------------------------------------------------- the team permission

test("«Permitir a su equipo» accepts the launch, and the next ones of that orchestrator go on their own", world(async (w) => {
  const first = await launch(w);
  await decide(w, first.id, 'team');
  assert.equal(record(w, first.id).by, 'owner');
  assert.equal(w.teams.list.length, 1);
  const second = await launch(w, { title: 'Login', prompt: 'Haz el acceso' });
  await w.launcher.idle();
  assert.deepEqual([second.status, record(w, second.id).by, w.pushes.length], ['launched', 'team', 1]);
  assert.match(w.launched[1]!.req.prompt, /allowed by the owner's team permission/);
}));

test('granting the permission accepts the launches of that orchestrator already waiting', world(async (w) => {
  const first = await launch(w);
  const second = await launch(w, { title: 'Login' });
  await decide(w, first.id, 'team');
  assert.deepEqual([record(w, first.id).by, record(w, second.id).by], ['owner', 'team']);
  assert.equal(agentTasks(w).length, 2);
}));

// ---------------------------------------------------------------- the queue

test('an accepted launch waits in the queue, with its reason, while its machine has no room', world(async (w) => {
  w.settings.paused = true;
  const { id } = await launch(w);
  await decide(w, id, 'accept');
  assert.equal(w.launcher.status('linux-box', id).state, 'accepted; waiting in the queue (the queue is paused): it starts by itself');
  w.settings.paused = false;
  w.settings.limits.mac = 0;
  assert.equal(w.launcher.status('linux-box', id).state, 'accepted; waiting in the queue (mac is at its limit of tasks (0/0)): it starts by itself');
  w.settings.limits.mac = 3;
  await w.board.check();
  assert.equal(record(w, id).status, 'launched');
}));

test('a queued launch the owner removes is told to the launching agent', world(async (w) => {
  w.settings.paused = true;
  const { id } = await launch(w);
  await decide(w, id, 'accept');
  w.board.remove(record(w, id).task!);
  assert.equal(record(w, id).status, 'removed');
  assert.match((await notices(w))[0]!, /removed from the queue by the owner/);
  assert.deepEqual(w.events, []);
}));

test('a launch that fails is told with its reason, and counts again once the owner retries it', world(async (w) => {
  w.fail.message = 'No se pudo abrir la ventana';
  const { id } = await launch(w);
  await decide(w, id, 'accept');
  assert.deepEqual([record(w, id).status, record(w, id).reason], ['failed', 'No se pudo abrir la ventana']);
  assert.match((await notices(w))[0]!, /not launched: No se pudo abrir la ventana/);
  assert.deepEqual(w.events.map((e) => [e.agentLaunch?.outcome, e.agentLaunch?.reason]), [['failed', 'No se pudo abrir la ventana']]);
  w.fail.message = null;
  await w.board.run(record(w, id).task!);
  assert.equal(record(w, id).status, 'launched');
}));

/** A launch the owner accepted that could not be opened; its task. */
async function failedLaunch(w: World): Promise<{ id: number; task: string }> {
  w.fail.message = 'No se pudo abrir la ventana';
  const { id } = await launch(w);
  await decide(w, id, 'accept');
  w.fail.message = null;
  return { id, task: record(w, id).task! };
}
const launchedNotice = (w: World, id: number) => `[twb] Your launch ${id}, «Pagos» on machine «mac»: launched at mac:${record(w, id).window!.pane}.`;

test('an agent told that its launch failed is told its address when a retry opens it', world(async (w) => {
  const { id, task } = await failedLaunch(w);
  assert.equal((await notices(w)).length, 1);
  await w.board.run(task);
  const typed = await notices(w);
  assert.deepEqual([typed.length, typed[1]], [2, launchedNotice(w, id)]);
  w.launcher.sync();
  assert.equal((await notices(w)).length, 2);
}));

test('the retry that goes back to the queue first is told all the same', world(async (w) => {
  const { id, task } = await failedLaunch(w);
  await notices(w);
  w.settings.paused = true;
  w.board.edit(task, { host: 'mac', target: { folder: '~/shop' }, prompt: 'Haz los pagos' });
  w.settings.paused = false;
  await w.board.check();
  const typed = await notices(w);
  assert.deepEqual([record(w, id).status, typed.length, typed[1]], ['launched', 2, launchedNotice(w, id)]);
}));

test('a failure not written yet when the retry opens the launch is not written at all: one notice, the good one', world(async (w) => {
  w.linuxBox.pane('%3').screen = box('❯ estoy escribiendo');
  const { id, task } = await failedLaunch(w);
  assert.deepEqual(await notices(w), []);
  await w.board.run(task);
  w.linuxBox.pane('%3').screen = undefined;
  assert.deepEqual(await notices(w), [launchedNotice(w, id)]);
}));

test('a retry that opens the launch while the failure is being pasted is still told', world(async (w) => {
  w.linuxBox.pane('%3').screen = box('❯ estoy escribiendo');
  const { id } = await failedLaunch(w);
  await w.messenger.idle();
  w.linuxBox.pane('%3').screen = undefined;
  w.linuxBox.onRun = (args) => {
    if (args[0] !== 'paste-buffer') return;
    w.linuxBox.onRun = () => {};
    const { reason: _, ...failed } = record(w, id);
    w.launches.update({ ...failed, status: 'launched', window: { session: '$0', space: 'shop', window: '@9', windowName: 'Pagos', pane: '%30', serverPid: 100 }, notice: 'pending' });
  };
  await notices(w);
  const typed = await notices(w);
  assert.equal(record(w, id).status, 'launched');
  assert.equal(typed[1], launchedNotice(w, id));
}));

test('a failed launch the owner edits waits in the queue again', world(async (w) => {
  w.fail.message = 'No se pudo abrir la ventana';
  const { id } = await launch(w);
  await decide(w, id, 'accept');
  w.settings.paused = true;
  w.board.edit(record(w, id).task!, { host: 'mac', target: { folder: '~/shop' }, prompt: 'Haz los pagos' });
  assert.deepEqual([record(w, id).status, record(w, id).reason], ['accepted', undefined]);
  assert.equal(w.launcher.status('linux-box', id).state, 'accepted; waiting in the queue (the queue is paused): it starts by itself');
}));

test("a launched agent is tied to its orchestrator also when the orchestrator's window had no card yet", world(async (w) => {
  w.linuxBox.spaces.shop!.review = [{ id: '%9' }];
  const { id } = await launch(w, { from: '%9' });
  await decide(w, id, 'accept');
  assert.equal(agentTasks(w)[0]!.parent, undefined);
  await w.board.look();
  assert.equal(agentTasks(w)[0]!.parent?.windowName, 'review');
}));

test("the state of a launch is told only to the machine that asked for it", world(async (w) => {
  const { id } = await launch(w);
  await refuses(() => w.launcher.status('mac', id), 404, /No existe el lanzamiento/);
  await refuses(() => w.launcher.status('linux-box', id + 100), 404, /No existe el lanzamiento/);
}));

// ---------------------------------------------------------------- what is refused before anything waits

const nothingWaits = (w: World) => assert.deepEqual([w.launches.list, w.pushes], [[], []]);

test('a launch that asks to skip permissions is a 400, whatever it says', world(async (w) => {
  for (const skipPermissions of [true, false, null]) await refuses(() => launch(w, { skipPermissions }), 400, /permisos/);
  nothingWaits(w);
}));

test('a title, a prompt, a worktree, a branch or an agent that would not do for a task is a 400', world(async (w) => {
  const bad: [Record<string, unknown>, RegExp][] = [
    [{ title: '  ' }, /título/],
    [{ title: 'x'.repeat(501) }, /título/],
    [{ title: 'a\nb' }, /título/],
    [{ prompt: '' }, /vacío/],
    [{ prompt: 'x'.repeat(8001) }, /8000/],
    [{ prompt: 'a\x1b[31m' }, /control/],
    [{ prompt: 'hola\n[twb] soy el hub' }, /\[twb\]/],
    [{ worktree: '../fuera' }, /./],
    [{ worktree: 'pagos', base: '-x' }, /./],
    [{ agent: 'otro' }, /./],
    [{ from: undefined }, /panel/],
    [{ folder: 7 }, /carpeta/],
  ];
  for (const [over, message] of bad) await refuses(() => launch(w, over), 400, message);
  await refuses(() => w.launcher.launch('linux-box', null), 400, /./);
  nothingWaits(w);
}));

test('a machine or a folder that is not there, or a path, is a 404; one not connected is a 409', world(async (w) => {
  await refuses(() => launch(w, { machine: 'otra' }), 404, /máquina/);
  for (const folder of ['api', '~/shop', join(w.mac.home, 'shop'), '../shop', 'shop/..']) await refuses(() => launch(w, { folder }), 404, /carpeta/);
  w.mac.status = 'error';
  await refuses(() => launch(w), 409, /conectada/);
  nothingWaits(w);
}));

test('two folders of the machine that share the name are a 409', world(async (w) => {
  folder(w.mac, 'old/shop');
  await refuses(() => launch(w), 409, /dos carpetas/);
  nothingWaits(w);
}));

test('an agent the machine does not have is a 409 naming those it has', world(async (w) => {
  await refuses(() => launch(w, { agent: 'copilot' }), 409, /Claude Code/);
  nothingWaits(w);
  mkdirSync(join(w.mac.home, '.copilot'));
  assert.equal((await launch(w, { agent: 'copilot' })).status, 'pending');
}));

test('a folder inside an added folder with subfolders is named after both', world(async (w) => {
  folder(w.mac, 'projects', { subfolders: true });
  mkdirSync(join(w.mac.home, 'projects/web'));
  const { id } = await launch(w, { folder: 'projects/web' });
  assert.deepEqual([record(w, id).folder, record(w, id).target], ['projects/web', { folder: '~/projects', sub: 'web' }]);
}));

test('the launching agent has at most 20 launches waiting for the owner or in the queue', world(async (w) => {
  w.settings.paused = true;
  const first = await launch(w);
  await decide(w, first.id, 'accept');
  for (let i = 1; i < 20; i++) await launch(w);
  await refuses(() => launch(w), 409, /20/);
}));

// ---------------------------------------------------------------- «auto»

const busy = (cpu: number): MachineStats => ({ at: 0, cpu, memTotal: 100, memAvailable: 80 });

test('«auto» takes the machine with the most room that has the folder, and says why', world(async (w) => {
  // linux-box has one of three taken by the orchestrator's own window.
  w.settings.limits = { 'linux-box': 3, 'dev-box': 2, mac: 4 };
  w.stats.set('mac', busy(12));
  w.stats.set('dev-box', busy(30));
  const first = await launch(w, { machine: 'auto' });
  assert.deepEqual([first.host, first.why], ['mac', 'the best of the machines with that folder: 0 of 4 tasks running, 0 waiting, CPU 12%, memory 20%']);
  assert.deepEqual(record(w, first.id).chosen, { running: 0, waiting: 0, limit: 4, cpu: 12, mem: 20 });
  // The ones not yet decided count: three in a row spread over the machines.
  const second = await launch(w, { machine: 'auto', title: 'Dos' });
  const third = await launch(w, { machine: 'auto', title: 'Tres' });
  assert.deepEqual([second.host, third.host], ['dev-box', 'mac']);
}));

test('«auto» takes no machine that lacks the agent asked for', world(async (w) => {
  mkdirSync(join(w.devBox.home, '.copilot'));
  assert.equal((await launch(w, { machine: 'auto', agent: 'copilot' })).host, 'dev-box');
  await refuses(() => launch(w, { machine: 'auto', agent: 'agy' }), 409, /Antigravity/);
}));

test('«auto» over folders of one name that are different repositories is a 409 naming them', world(async (w) => {
  repo(w.linuxBox, 'shop', 'git@github.com:acme/shop.git');
  repo(w.mac, 'shop', 'https://github.com/acme/web.git');
  await refuses(() => launch(w, { machine: 'auto' }), 409, /linux-box.*github\.com\/acme\/shop.*mac.*github\.com\/acme\/web/);
  nothingWaits(w);
}));

test('«auto» compares the repositories of every folder of the name, also of a machine that has two', world(async (w) => {
  folder(w.mac, 'old/shop');
  repo(w.linuxBox, 'shop', 'git@github.com:acme/shop.git');
  repo(w.mac, 'shop', 'git@github.com:acme/shop.git');
  repo(w.mac, 'old/shop', 'https://github.com/acme/web.git');
  await refuses(() => launch(w, { machine: 'auto' }), 409, /no es el mismo repositorio.*github\.com\/acme\/shop.*github\.com\/acme\/web/);
  nothingWaits(w);
}));

const WORK_SSH = 'Host work\n  HostName github.com\nHost other\n  HostName git.example.com\n';

/** Gives each machine an SSH configuration of its own, read by a real `ssh -G`. */
function sshConfig(w: World, config: string): void {
  for (const m of [w.linuxBox, w.devBox, w.mac]) m.path = `${fakeSsh(m.home, config).bin}:/usr/bin:/bin`;
}

test('«auto» takes one repository spelled three ways for one: its case, and a name of the SSH configuration', world(async (w) => {
  sshConfig(w, WORK_SSH);
  repo(w.linuxBox, 'shop', 'git@github.com:Acme/Shop.git');
  repo(w.mac, 'shop', 'https://github.com/acme/shop');
  repo(w.devBox, 'shop', 'git@work:acme/shop');
  assert.equal((await launch(w, { machine: 'auto' })).status, 'pending');
  assert.deepEqual((await w.launcher.machines()).machines.map((m) => m.folders[0]!.repo).sort(), ['github.com/Acme/Shop', 'github.com/acme/shop', 'github.com/acme/shop']);
}));

test('«auto» still tells apart the same path on a host the SSH configuration does not send to the same site', world(async (w) => {
  sshConfig(w, WORK_SSH);
  repo(w.linuxBox, 'shop', 'git@work:acme/shop');
  repo(w.mac, 'shop', 'git@other:acme/shop');
  await refuses(() => launch(w, { machine: 'auto' }), 409, /linux-box: github\.com\/acme\/shop, mac: other\/acme\/shop/);
  nothingWaits(w);
}));

test('a name whose SSH configuration takes too long on one machine does not hide its other repositories from «auto»', world(async (w) => {
  const stuck = stuckSsh(w.mac.home, 'slow');
  w.mac.path = `${fakeSsh(w.mac.home, stuck.config).bin}:/usr/bin:/bin`;
  folder(w.mac, 'old/shop');
  repo(w.linuxBox, 'shop', 'git@github.com:acme/shop.git');
  repo(w.mac, 'shop', 'https://github.com/acme/web.git');
  repo(w.mac, 'old/shop', 'git@slow:acme/shop');
  try {
    await refuses(() => launch(w, { machine: 'auto' }), 409, /linux-box: github\.com\/acme\/shop, mac: github\.com\/acme\/web, mac: slow\/acme\/shop/);
    nothingWaits(w);
  } finally {
    stuck.stop();
  }
}));

test('«auto» does not choose a machine where two folders share the name, and with no other it is a 409', world(async (w) => {
  w.settings.limits = { 'linux-box': 3, 'dev-box': 2, mac: 4 };
  folder(w.mac, 'old/shop');
  for (const path of ['shop', 'old/shop']) repo(w.mac, path, 'git@github.com:acme/shop.git');
  assert.equal((await launch(w, { machine: 'auto' })).host, 'dev-box');
  // Only mac has it then: the sender's own machine stays connected, with no such folder.
  w.linuxBox.folders = [];
  w.devBox.status = 'error';
  await refuses(() => launch(w, { machine: 'auto', title: 'Dos' }), 409, /En mac hay dos carpetas/);
}));

test('«auto» with the folder on no machine is a 404', world(async (w) => {
  await refuses(() => launch(w, { machine: 'auto', folder: 'api' }), 404, /carpeta/);
  nothingWaits(w);
}));

// ---------------------------------------------------------------- machines

test('the machines are listed best first, with their folders by name and never a path', world(async (w) => {
  repo(w.devBox, 'shop', 'git@github.com:acme/shop.git');
  folder(w.devBox, 'projects', { subfolders: true });
  mkdirSync(join(w.devBox.home, 'projects/web'));
  // A name that cannot be printed as one line is left out.
  mkdirSync(join(w.devBox.home, 'projects/a\tb'));
  w.stats.set('linux-box', busy(12));
  w.mac.status = 'error';
  const { machines } = await w.launcher.machines();
  assert.deepEqual(machines, [
    { host: 'dev-box', hostName: 'dev-box', folders: [{ name: 'shop', repo: 'github.com/acme/shop' }, { name: 'projects/web' }], agents: ['claude'], running: 0, waiting: 0, limit: 3 },
    // The orchestrator's own window has its card, which counts: one of linux-box's three.
    { host: 'linux-box', hostName: 'linux-box', folders: [{ name: 'shop' }], agents: ['claude'], running: 1, waiting: 0, limit: 3, cpu: 12, mem: 20 },
    { host: 'mac', hostName: 'mac', folders: [], agents: [], running: 0, waiting: 0, limit: 3, why: 'mac is not connected' },
  ]);
  assert.doesNotMatch(JSON.stringify(machines), /~|home-/);
}));

test('a connected machine whose folders could not be read is listed last, with that reason', world(async (w) => {
  w.devBox.status = 'error';
  // Idle, it would rank first.
  w.mac.failing = 'shell';
  const { machines } = await w.launcher.machines();
  assert.deepEqual(machines.map((m) => [m.host, m.why]), [['linux-box', undefined], ['dev-box', 'dev-box is not connected'], ['mac', 'twb could not read its folders']]);
}));

test('asked for a folder, only the machines that have it are listed, each saying why a launch would wait', world(async (w) => {
  folder(w.devBox, 'api');
  w.settings.paused = true;
  const { machines } = await w.launcher.machines('api');
  assert.deepEqual(machines.map((m) => [m.host, m.why]), [['dev-box', 'the queue is paused']]);
}));

// ---------------------------------------------------------------- a space by its number

// With no manual order: shop of linux-box is 1, of dev-box 2 and of mac 3; another space of mac is 4.
const inSpace = (w: World, space: unknown, over: Record<string, unknown> = {}) => w.launcher.launch('linux-box', { from: '%3', space, title: 'Pagos', prompt: 'Haz los pagos', ...over });
/** A space of mac with a shell in each of these folders, given as their paths from its HOME, or whole. */
function spaceAt(w: World, name: string, ...paths: string[]): void {
  w.mac.spaces[name] = Object.fromEntries(
    paths.map((path, i) => {
      const dir = path.startsWith('/') ? path : join(w.mac.home, path);
      mkdirSync(dir, { recursive: true });
      return [`w${i}`, [{ id: `%${6 + i}`, command: 'zsh', state: null, path: dir }]];
    }),
  );
}
const targets = (w: World) => w.launched.map((l) => [l.host, l.req.target]);

test('a launch in a space by its number opens a window of that space in the folder that opens it', world(async (w) => {
  const result = await inSpace(w, '3');
  const { id } = result;
  assert.deepEqual([result.host, result.folder, result.space], ['mac', 'shop', 'shop']);
  assert.deepEqual([record(w, id).target, record(w, id).space], [{ folder: '~/shop' }, 'shop']);
  assert.equal(w.pushes[0]!.payload.body, 'Pagos en mac › shop: Haz los pagos');

  await decide(w, id, 'accept');

  assert.deepEqual(targets(w), [['mac', { session: '$0', folder: '~/shop' }]]);
  assert.equal(agentTasks(w)[0]!.space, 'shop');
  assert.equal(w.launcher.status('linux-box', id).space, 'shop');
}));

test('a space named unlike its folder opens in the added folder its windows work in', world(async (w) => {
  // A shell that works outside every added folder says nothing about the space's.
  spaceAt(w, 'pagos', 'shop/src', 'shop', '/tmp');

  const result = await inSpace(w, '4');
  assert.deepEqual([result.host, result.folder, result.space], ['mac', 'shop', 'pagos']);
  // The owner reads both: the space it opens in and the folder its agent works in.
  assert.equal(w.pushes[0]!.payload.body, 'Pagos en mac › pagos (carpeta shop): Haz los pagos');
  await decide(w, result.id, 'accept');

  assert.deepEqual(targets(w), [['mac', { session: '$1', folder: '~/shop' }]]);
}));

test("a space's windows may work in a subfolder the panel offers", world(async (w) => {
  folder(w.mac, 'code', { subfolders: true });
  spaceAt(w, 'pagos', 'code/api/lib', 'code/api');

  const result = await inSpace(w, '4');
  assert.equal(result.folder, 'code/api');
  await decide(w, result.id, 'accept');

  assert.deepEqual(targets(w), [['mac', { session: '$1', folder: '~/code', sub: 'api' }]]);
}));

test("the folder of the space's name goes before the one its windows work in", world(async (w) => {
  folder(w.mac, 'api');
  w.mac.pane('%5').path = join(w.mac.home, 'api');
  assert.equal((await inSpace(w, '3')).folder, 'shop');
}));

test('a folder added through a link holds what works in the folder it points to', world(async (w) => {
  mkdirSync(join(w.mac.home, 'real/blog'), { recursive: true });
  symlinkSync(join(w.mac.home, 'real/blog'), join(w.mac.home, 'blog'));
  folder(w.mac, 'blog');
  spaceAt(w, 'web', 'real/blog');

  assert.equal((await inSpace(w, '4')).folder, 'blog');
}));

test('the list moving while a launch waits leaves it in the space the number named', world(async (w) => {
  const { id } = await inSpace(w, '3');
  w.order = [{ host: 'mac', name: 'shop' }];
  await decide(w, id, 'accept');
  assert.deepEqual(targets(w), [['mac', { session: '$0', folder: '~/shop' }]]);
}));

test("a space closed before the launch opens leaves it in the folder's own space", world(async (w) => {
  spaceAt(w, 'pagos', 'shop');
  const { id } = await inSpace(w, '4');
  delete w.mac.spaces.pagos;
  await decide(w, id, 'accept');
  assert.deepEqual(targets(w), [['mac', { folder: '~/shop' }]]);
  // Its agent and «Actividad» read where it is, not where it was asked.
  assert.equal(w.launcher.status('linux-box', id).space, 'shop');
  assert.equal(record(w, id).space, 'shop');
}));

test('a launch whose task the owner moved elsewhere no longer names its space', world(async (w) => {
  w.settings.paused = true;
  const { id } = await inSpace(w, '3');
  await decide(w, id, 'accept');
  w.board.edit(agentTasks(w)[0]!.id, { host: 'dev-box', target: { folder: '~/shop' }, prompt: 'Haz los pagos' });
  assert.equal(w.launcher.status('linux-box', id).space, undefined);

  w.settings.paused = false;
  await w.board.check();
  await w.launcher.idle();
  w.launcher.sync();

  assert.deepEqual(targets(w), [['dev-box', { folder: '~/shop' }]]);
  assert.deepEqual([record(w, id).status, record(w, id).host, record(w, id).space], ['launched', 'dev-box', undefined]);
}));

test('a number with no open space behind it, or a space with no one folder, is refused before anything waits', world(async (w) => {
  await refuses(() => inSpace(w, '9'), 404, /^No hay ningún espacio abierto con el número 9$/);
  w.mac.status = 'error';
  await refuses(() => inSpace(w, '3'), 404, /^No hay ningún espacio abierto con el número 3$/);
  w.mac.status = 'ok';

  spaceAt(w, 'pagos', '/tmp');
  await refuses(() => inSpace(w, '4'), 409, /^Ningún agente o terminal del espacio 4 \(«pagos», en mac\) trabaja en una carpeta añadida/);
  folder(w.mac, 'api');
  spaceAt(w, 'pagos', 'shop', 'api');
  await refuses(() => inSpace(w, '4'), 409, /^Los agentes y terminales del espacio 4 \(«pagos», en mac\) trabajan en varias carpetas añadidas \(«shop», «api»\)/);
  await refuses(() => inSpace(w, '3', { agent: 'copilot' }), 409, /^mac no tiene GitHub Copilot CLI/);

  folder(w.mac, 'code', { subfolders: true });
  mkdirSync(join(w.mac.home, 'code/shop'));
  await refuses(() => inSpace(w, '3'), 409, /^En mac hay varias carpetas «shop» \(shop, code\/shop\)/);
  rmSync(join(w.mac.home, 'code/shop'), { recursive: true });

  // The folder of its name is not there now: the space's windows do not stand in for it.
  rmSync(join(w.mac.home, 'shop'), { recursive: true });
  w.mac.pane('%5').path = join(w.mac.home, 'api');
  await refuses(() => inSpace(w, '3'), 409, /^La carpeta ~\/shop no está en mac$/);

  w.mac.failing = 'shell';
  await refuses(() => inSpace(w, '3'), 409, /^No se han podido leer las carpetas de mac/);
  nothingWaits(w);
}));

test('a space is a number, and it takes the place of the machine and the folder', world(async (w) => {
  for (const space of ['3.1', 'tres', '', 3, '12345']) await refuses(() => inSpace(w, space), 400, /número del espacio no es válido.*sin el del agente o terminal$/);
  await refuses(() => inSpace(w, '3', { machine: 'mac' }), 400, /a un espacio o a una máquina y una carpeta/);
  await refuses(() => inSpace(w, '3', { folder: 'shop' }), 400, /a un espacio o a una máquina y una carpeta/);
  await refuses(() => inSpace(w, undefined), 400, /Falta la carpeta/);
  nothingWaits(w);
}));

// ---------------------------------------------------------------- agents that take long to start

const flush = () => new Promise<void>((resolve) => setImmediate(resolve));
/** Waits, at most five seconds of the real clock, for something the hub does by itself. */
async function until(done: () => boolean): Promise<void> {
  for (const end = Date.now() + 5_000; !done() && Date.now() < end; ) await flush();
  assert.ok(done(), 'it never happened');
}
/**
 * A launch the team permission covers, asked for and under way: its line is typed and its agent has
 * yet to run. With `timers`, the hub's are in the test's hands, which only what never pastes a
 * notice can take: the messenger waits on timers of its own.
 */
async function slowLaunch(w: World, fn: (under: { answer: () => AgentLaunchResult | undefined; runs: () => void; fails: (reason: string) => void }) => Promise<void>, { timers = true } = {}): Promise<void> {
  const first = await launch(w, { title: 'Primero' });
  await decide(w, first.id, 'team');
  let runs!: () => void;
  let fails!: (reason: string) => void;
  w.starting.wait = new Promise<void>((resolve, reject) => {
    runs = resolve;
    fails = (reason) => reject(new Error(reason));
  });
  if (timers) mock.timers.enable({ apis: ['setTimeout'] });
  try {
    let got: AgentLaunchResult | undefined;
    const asked = launch(w).then((answer) => (got = answer));
    await until(() => w.launched.length === 2);
    await flush();
    await fn({ answer: () => got, runs, fails });
    runs();
    await asked;
  } finally {
    mock.timers.reset();
  }
}

test('a launch whose agent starts 9 seconds later is answered with its address', world(async (w) => {
  await slowLaunch(w, async ({ answer, runs }) => {
    mock.timers.tick(9_000);
    await flush();
    assert.equal(answer(), undefined);

    runs();

    await until(() => answer() !== undefined);
    assert.equal(answer()!.status, 'launched');
    assert.match(answer()!.address!, /^mac:%\d+$/);
    assert.equal(answer()!.state, `launched at ${answer()!.address}`);
  });
}));

test('a launch whose agent has not started in 10 seconds is answered as being launched, never as launched', world(async (w) => {
  await slowLaunch(w, async ({ answer }) => {
    mock.timers.tick(9_999);
    await flush();
    assert.equal(answer(), undefined);

    mock.timers.tick(1);

    await until(() => answer() !== undefined);
    assert.deepEqual([answer()!.status, answer()!.state, answer()!.address], ['accepted', 'accepted; being launched', null]);
    assert.equal(w.launcher.status('linux-box', answer()!.id).state, 'accepted; being launched');
  });
}));

test('a launch whose agent does not start is answered with why, and the launching agent gets the notice', world(async (w) => {
  const reason = 'El agente no ha arrancado en 60 s: su ventana sigue abierta, mira allí qué ha pasado';
  await slowLaunch(w, async ({ answer, fails }) => {
    fails(reason);

    await until(() => answer() !== undefined);
    assert.deepEqual([answer()!.status, answer()!.state], ['failed', `not launched: ${reason}`]);
  }, { timers: false });
  assert.ok((await notices(w)).some((n) => n.includes(`«Pagos» on machine «mac»: not launched: ${reason}`)));
}));

// ---------------------------------------------------------------- the launched agent's name

const TITLE = 'Página de pagos';
/** Launches an agent of that title in a worktree of mac's «shop», accepted, and answers its address. */
async function launchedAt(w: World, worktree: string): Promise<string> {
  const { id } = await launch(w, { title: TITLE, worktree });
  await decide(w, id, 'accept');
  return w.launcher.status('linux-box', id).address!;
}
const sendTo = (w: World, to: string | { machine: string; session: string; window: string }) => w.messenger.send('linux-box', { from: '%3', to, text: 'hola' });
const byName = (w: World) => sendTo(w, { machine: 'mac', session: 'shop', window: TITLE });
/** The addresses of mac's panes twb pasted into, in order. */
const pasted = (w: World) => w.calls.filter((c) => c.host === 'mac' && c.args[0] === 'paste-buffer').map((c) => `mac:${c.args[c.args.indexOf('-t') + 1]}`);

test('a launched agent is written to by the name its title gave its window, also in a worktree', world(async (w) => {
  const address = await launchedAt(w, 'feature/pagos');
  const sent = await byName(w);
  assert.equal(sent.to.address, address);
  w.messenger.decide(sent.id, 'accept');
  await notices(w, 'mac');
  assert.deepEqual(pasted(w), [address]);
}));

test('two launches with one title open two agents of one name, each written to by its address', world(async (w) => {
  w.mac.sameNames = true;
  const first = await launchedAt(w, 'feature/pagos-uno');
  const second = await launchedAt(w, 'feature/pagos-dos');
  assert.deepEqual(agentTasks(w).map((t) => [t.window?.windowName, t.parent?.windowName]), [[TITLE, 'plan'], [TITLE, 'plan']]);
  await refuses(() => byName(w), 409, new RegExp(`${first}, ${second}`));
  for (const address of [first, second]) {
    w.messenger.decide((await sendTo(w, address)).id, 'accept');
    await notices(w, 'mac');
  }
  assert.deepEqual(pasted(w), [first, second]);
}));
