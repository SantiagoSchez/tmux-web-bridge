// Where each notice goes by where the owner is, one row per origin. Every origin runs through its own sender into the
// hub's PushService and ConnectionRegistry; the machines are fakes, and so are the push services (the network boundary).

import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import webpush from 'web-push';
import { DEFAULT_GEMINI_WARNING } from '../../shared/gemini.js';
import { listSpaces } from '../../shared/space-order.js';
import type { ActivityEvent, Automation, GeminiAccount, HostInfo, HostStatus, PaneState, ScheduledMessage } from '../../shared/types.js';
import { AgentLauncher, type LauncherDeps } from './agent-launcher.js';
import { AgentMessenger } from './agent-messenger.js';
import { AgentLaunchStore, AgentMessageStore, AgentRuleStore } from './agent-store.js';
import { PaneLocks } from './answers.js';
import { reportAutomationRun } from './automations.js';
import type { Config } from './config.js';
import { ConnectionRegistry } from './connections.js';
import { CopilotUsageWatch } from './copilot-usage.js';
import { FakeMachine, folder, PERMISSION } from './fixtures/agent-machine.js';
import { GeminiLimitWatch, reportGeminiRestart } from './gemini-watch.js';
import type { HostMonitor } from './host.js';
import { Notifier } from './notifications.js';
import { PushService } from './push.js';
import { reportRotation } from './rotation.js';
import { reportScheduledRun } from './scheduled.js';
import { TallWindows } from './tall-window.js';
import { reportRemoval } from './worktree-remove.js';

const COMPUTER = 'https://push.example/computer';
const PHONE = 'https://fcm.googleapis.com/fcm/send/phone';
const BOTH = [COMPUTER, PHONE];

interface World {
  dir: string;
  /** The machines the hub reads, by id: its push service asks them what «Pendientes» lists. */
  hosts: Map<string, HostMonitor>;
  push: PushService;
  conns: ConnectionRegistry;
}

/** The app open at a device, on screen or not, with the owner working there or not. */
function open(conns: ConnectionRegistry, { visible, present, endpoint }: { visible: boolean; present: boolean; endpoint?: string }): void {
  const connection = conns.add({});
  conns.update(connection.id, { visible, present });
  conns.setPushEndpoint(connection.id, endpoint ?? null);
}

/** Who gets a notice the app shows too (`shown`), and one it does not (`unshown`). */
const CASES = [
  { where: 'nobody is at a device', arrange: (c: ConnectionRegistry) => open(c, { visible: true, present: false, endpoint: COMPUTER }), shown: BOTH, unshown: BOTH },
  { where: 'the owner has the app in view at the computer', arrange: (c: ConnectionRegistry) => open(c, { visible: true, present: true, endpoint: COMPUTER }), shown: [], unshown: [COMPUTER] },
  { where: 'the owner is at the computer with the app hidden', arrange: (c: ConnectionRegistry) => open(c, { visible: false, present: true, endpoint: COMPUTER }), shown: [COMPUTER], unshown: [COMPUTER] },
  { where: 'the owner is at a device with no notifications', arrange: (c: ConnectionRegistry) => open(c, { visible: false, present: true }), shown: BOTH, unshown: BOTH },
];

// ---------------------------------------------------------------- the origins

/**
 * What a hook of the kit reports from a pane of `mac`, in the tree (%1) or not; `shows`: the mark the pane has then,
 * and `status`: that of the hub's reading of the machine, which keeps its panes a while after the connection is lost.
 */
async function paneNotice(
  { hosts, push, conns }: World,
  state: 'question' | 'attention' | 'done',
  { pane = '%1', shows = state as PaneState, status = 'ok' as HostStatus } = {},
): Promise<void> {
  const host = {
    id: 'mac',
    name: 'Mac',
    snapshot: { status, sessions: [{ id: '$1', windows: [{ id: '@1', panes: [{ id: '%1', state: shows }] }] }] },
    refresh: async () => {},
    permissionAsked: () => {},
    exec: { run: async () => (state === 'done' ? '● Listo' : PERMISSION), runFormat: async () => '' },
    findPane: (id: string) => (id === '%1' ? { host, session: { id: '$1', name: 'shop' }, window: { id: '@1', name: 'checkout' }, pane: { id, state: shows, agent: 'claude' } } : null),
  };
  hosts.set('mac', host as unknown as HostMonitor);
  const notifier = new Notifier({ fallbackDelayMs: 0 } as Config, hosts, push, conns, new TallWindows());
  await notifier.onScriptNotify({ host: 'mac', pane, state, title: 'checkout [shop]', message: 'Listo' });
}

/** Two machines with an agent each, and the hub's stores, for what one agent asks of the other. */
function agents({ dir, push }: World) {
  const devBox = new FakeMachine('dev-box', 'Dev box', { shop: { checkout: [{ id: '%3' }] } }, []);
  const mac = new FakeMachine('mac', 'Mac', { api: { server: [{ id: '%2' }] } }, []);
  for (const machine of [devBox, mac]) mkdirSync((machine.home = join(dir, `home-${machine.id}`)));
  mac.path = '/usr/bin:/bin';
  folder(mac, 'shop');
  const hosts = new Map<string, HostMonitor>([
    ['dev-box', devBox.asHost()],
    ['mac', mac.asHost()],
  ]);
  const messages = new AgentMessageStore(dir);
  const launches = new AgentLaunchStore(dir, messages);
  const listed = () => listSpaces([], [devBox.snapshot, mac.snapshot]);
  const machineFolders = (host: HostMonitor) => ({ folders: host.id === 'mac' ? mac.folders : devBox.folders, command: 'claude' });
  const tokens = { has: () => true };
  const activity = { add: () => ({}) as ActivityEvent };
  const messenger = new AgentMessenger({ hosts, listed, messages, launches, rules: new AgentRuleStore(dir), tokens, machineFolders, push, activity, locks: new PaneLocks() });
  const launcher = new AgentLauncher({
    hosts,
    listed,
    launches,
    machineFolders,
    tokens,
    push,
    activity,
    sender: (host: string, from: unknown) => messenger.sender(host, from),
    // No card on the board and no team permission: the launch waits for the owner.
    board: { list: [], on: () => {} },
    teams: { covers: () => false, onGrant: () => {} },
  } as unknown as LauncherDeps);
  return { messenger, launcher };
}

const activity = { add: () => ({}) as ActivityEvent, save: () => {} };
const DEV_BOX = { id: 'dev-box', name: 'Dev box' };

/** A Copilot account read twice past its 90 % and under its next threshold. */
async function copilotThreshold({ dir, push }: World): Promise<void> {
  let used = 18_500;
  let clock = Date.parse('2026-12-22T12:00:00Z');
  const answer = () =>
    JSON.stringify({
      login: 'octo-dev',
      copilot_plan: 'individual_max',
      quota_reset_date_utc: '2027-01-01T00:00:00.000Z',
      quota_snapshots: { premium_interactions: { entitlement: 20000, credits_used: used, overage_entitlement: 19900, overage_permitted: true, unlimited: false } },
    });
  const host = { id: 'dev-box', name: 'Dev box', snapshot: { status: 'ok' }, exec: { shell: async () => answer() } } as unknown as HostMonitor;
  const watch = new CopilotUsageWatch({ hosts: () => [host], push, dataDir: dir, now: () => clock });
  await watch.readDue();
  used = 18_600;
  clock += 11 * 60_000;
  await watch.readDue();
}

function geminiLimit({ push }: World): void {
  const now = 1_800_000_000;
  const bucket = (used: number) => ({ used, reset: now + 3600 });
  const account: GeminiAccount = { id: 'agy:dev@example.com', alias: 'personal', email: 'dev@example.com', activeOn: ['dev-box'], pending: [], needsLogin: false, readAt: now, buckets: { g5: bucket(91), gw: bucket(10), t5: bucket(0), tw: bucket(0) } };
  const hosts: HostInfo[] = [{ ...DEV_BOX, status: 'ok', sessions: [] }];
  new GeminiLimitWatch({ settings: () => DEFAULT_GEMINI_WARNING, accounts: () => ({ accounts: [account], machines: [], runners: [] }), hosts: () => hosts, activity, push, now: () => now }).check();
}

/** `inApp`: the app shows the notice too, in «Pendientes» or in «Actividad». */
const ORIGINS: { name: string; inApp: boolean; notify: (w: World) => unknown }[] = [
  { name: "a pane's question", inApp: true, notify: (w) => paneNotice(w, 'question') },
  { name: "a pane's permission", inApp: true, notify: (w) => paneNotice(w, 'attention') },
  { name: "a pane's finished turn", inApp: true, notify: (w) => paneNotice(w, 'done') },
  { name: 'a finished turn whose pane shows no mark', inApp: false, notify: (w) => paneNotice(w, 'done', { shows: 'idle' }) },
  { name: 'a pane the hub does not find', inApp: false, notify: (w) => paneNotice(w, 'question', { pane: '%9' }) },
  { name: 'a question of a machine that has just lost its connection', inApp: false, notify: (w) => paneNotice(w, 'question', { status: 'error' }) },
  { name: "an agent's message", inApp: true, notify: (w) => agents(w).messenger.send('dev-box', { from: '%3', to: 'mac:%2', text: 'hola' }) },
  { name: "an agent's launch", inApp: true, notify: (w) => agents(w).launcher.launch('dev-box', { from: '%3', machine: 'mac', folder: 'shop', title: 'Pagos', prompt: 'Haz los pagos' }) },
  {
    name: 'an automation that could not launch',
    inApp: true,
    notify: ({ push }) => reportAutomationRun({ activity, push }, undefined, { id: 'a1', name: 'Nocturna', host: 'dev-box' } as Automation, { at: 1, status: 'error', manual: false, message: 'sin conexión' }),
  },
  {
    name: 'a scheduled message that could not be sent',
    inApp: true,
    notify: ({ push }) => reportScheduledRun({ activity, push }, undefined, { id: 's1', name: 'Repasar tests', host: 'dev-box', status: 'error', message: 'sin conexión' } as ScheduledMessage),
  },
  { name: 'an account switch', inApp: true, notify: ({ push }) => reportRotation({ activity, push }, DEV_BOX, { from: 'personal', to: 'trabajo', limit: 'fiveHour', pct: 96 }) },
  { name: 'a Copilot threshold, sent once across later readings', inApp: false, notify: copilotThreshold },
  { name: 'a Gemini limit', inApp: true, notify: geminiLimit },
  { name: 'a pending agy restart', inApp: true, notify: ({ push }) => reportGeminiRestart({ activity, push }, DEV_BOX, { host: 'dev-box', waited: true, account: { agent: 'agy', restart: true, from: 'personal', to: 'trabajo' } }) },
  {
    name: 'a worktree that could not be deleted',
    inApp: true,
    notify: ({ push }) => reportRemoval({ activity, push }, { host: 'dev-box', hostName: 'Dev box', space: 'shop', windowName: 'checkout', worktree: { name: 'pagos', path: '/home/u/shop-pagos', removed: false }, reason: 'tiene cambios sin guardar' }),
  },
];

// ---------------------------------------------------------------- the table

/** Runs an origin with a computer and a phone subscribed, and returns the browsers its notice was pushed to. */
async function reached(t: TestContext, arrange: (conns: ConnectionRegistry) => void, notify: (w: World) => unknown): Promise<string[]> {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'twb-presence-')));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const to: string[] = [];
  t.mock.method(webpush, 'sendNotification', async (sub: { endpoint: string }, body: string) => {
    // A closing push takes a notice away; it shows none.
    if ('title' in JSON.parse(body)) to.push(sub.endpoint);
    return { statusCode: 201, body: '', headers: {} };
  });
  const conns = new ConnectionRegistry();
  const hosts = new Map<string, HostMonitor>();
  const push = new PushService({ dataDir: dir, vapidSubject: 'mailto:twb@example.com' } as Config, () => null, conns, (id) => hosts.get(id)?.snapshot);
  for (const endpoint of BOTH) push.subscribe({ endpoint, keys: { p256dh: 'p', auth: 'a' } }, {});
  arrange(conns);
  // Most senders do not wait for their push: kept here so that the test does.
  const sendings: Promise<number>[] = [];
  const send = push.send.bind(push);
  push.send = (...args) => {
    const sending = send(...args);
    sendings.push(sending);
    return sending;
  };
  await notify({ dir, hosts, push, conns });
  await Promise.all(sendings);
  return to.sort();
}

for (const origin of ORIGINS) {
  for (const { where, arrange, shown, unshown } of CASES) {
    test(`${origin.name}, when ${where}`, async (t) => {
      assert.deepEqual(await reached(t, arrange, origin.notify), [...(origin.inApp ? shown : unshown)].sort());
    });
  }
}
