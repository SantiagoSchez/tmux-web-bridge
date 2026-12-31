// A family of agents on two fake machines, for the tests of the notices of finished turns: `plan`
// on dev-box opened `tests` and `api` on mac. The messenger that types, the family's notices and the
// notifier are the hub's own; the machines, the push service and the clock are fakes.

import { mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { listSpaces } from '../../../shared/space-order.js';
import type { BoardTask, PaneState, PushPayload } from '../../../shared/types.js';
import { AgentMessenger } from '../agent-messenger.js';
import { AgentLaunchStore, AgentMessageStore, AgentRuleStore } from '../agent-store.js';
import { PaneLocks } from '../answers.js';
import type { Config } from '../config.js';
import { ConnectionRegistry } from '../connections.js';
import { FamilyNotices } from '../family-notices.js';
import type { HostMonitor, PaneContext } from '../host.js';
import { Notifier } from '../notifications.js';
import { PushService, type QuietReason } from '../push.js';
import { TallWindows } from '../tall-window.js';
import { FakeMachine, box, EMPTY_BOX, type Call } from './agent-machine.js';

/** An input box with something the owner is writing. */
export const TYPED_BOX = box('❯ estoy escribiendo');
export const MINUTE = 60_000;

export interface Family {
  now: { t: number };
  calls: Call[];
  devBox: FakeMachine;
  mac: FakeMachine;
  hosts: Map<string, HostMonitor>;
  /** The board's cards. */
  tasks: BoardTask[];
  /** What was pushed to the owner. */
  pushes: PushPayload[];
  /** Why pushes are held back now (the mute or the quiet schedule), or null. */
  quiet: QuietReason | null;
  conns: ConnectionRegistry;
  messages: AgentMessageStore;
  launches: AgentLaunchStore;
  notices: FamilyNotices;
  notifier: Notifier;
}

/** A card in Doing of the window of a pane. */
export function card(w: Pick<Family, 'tasks'>, id: string, machine: FakeMachine, pane: string, over: Partial<BoardTask> = {}): BoardTask {
  const session = machine.snapshot.sessions.find((s) => s.windows.some((x) => x.panes.some((p) => p.id === pane)))!;
  const window = session.windows.find((x) => x.panes.some((p) => p.id === pane))!;
  const task: BoardTask = {
    id,
    origin: { kind: 'session', title: window.name },
    host: machine.id,
    target: { folder: '~/x' },
    prompt: '',
    skipPermissions: false,
    agent: 'claude',
    column: 'doing',
    addedAt: 1,
    window: { session: session.id, space: session.name, window: window.id, windowName: window.name, pane, serverPid: machine.serverPid! },
    warnings: [],
    ...over,
  };
  w.tasks.push(task);
  return task;
}

/** The card of an agent that the agent of the card `task` launched. */
export const childOf = (task: string): Partial<BoardTask> => ({ origin: { kind: 'agent', title: 'x' }, parent: { task, host: 'dev-box', space: 'shop', windowName: task } });

/** The kit marks a pane, as the hub reads it. */
export function mark(w: Family, machine: FakeMachine, pane: string, state: PaneState | null): PaneContext {
  Object.assign(machine.pane(pane), { state, since: w.now.t });
  return w.hosts.get(machine.id)!.findPane(pane)!;
}

/** What was pasted into a machine. */
export const pasted = (w: Family, host: string) => w.calls.filter((c) => c.host === host && c.args[0] === 'load-buffer').map((c) => c.input!);
/** Every key and paste sent to a machine. */
export const keys = (w: Family, host: string) => w.calls.filter((c) => c.host === host && ['load-buffer', 'paste-buffer', 'send-keys'].includes(c.args[0]));

export function familyWorld(fn: (w: Family) => Promise<void>): () => Promise<void> {
  return async () => {
    const dir = realpathSync(mkdtempSync(join(tmpdir(), 'twb-family-')));
    try {
      const calls: Call[] = [];
      const now = { t: 1_000_000 };
      const devBox = new FakeMachine('dev-box', 'Dev box', { shop: { plan: [{ id: '%3', screen: EMPTY_BOX }], docs: [{ id: '%4' }] } }, calls);
      const mac = new FakeMachine('mac', 'Mac', { api: { tests: [{ id: '%2' }], api: [{ id: '%6' }], 'api-tests': [{ id: '%8' }] } }, calls);
      const hosts = new Map<string, HostMonitor>([
        ['dev-box', devBox.asHost()],
        ['mac', mac.asHost()],
      ]);
      const tasks: BoardTask[] = [];
      const pushes: PushPayload[] = [];
      const w = { now, calls, devBox, mac, hosts, tasks, pushes, quiet: null as QuietReason | null, conns: new ConnectionRegistry() } as Family;
      // What holds a notice back is asked of the hub's own service; what it would send is recorded.
      const push = new PushService({ dataDir: dir, vapidSubject: 'mailto:twb@example.com' } as Config, () => w.quiet, w.conns, (id) => hosts.get(id)?.snapshot);
      push.send = async (p) => (pushes.push(p), 1);
      w.messages = new AgentMessageStore(dir, () => now.t);
      w.launches = new AgentLaunchStore(dir, w.messages, () => now.t);
      const messenger = new AgentMessenger({
        hosts,
        listed: () => listSpaces([], [devBox.snapshot, mac.snapshot]),
        messages: w.messages,
        launches: w.launches,
        rules: new AgentRuleStore(dir, () => now.t),
        tokens: { has: () => true },
        locks: new PaneLocks(),
        machineFolders: () => ({ folders: [], command: 'claude' }),
        push,
        activity: { add: () => ({}) as never },
        now: () => now.t,
        cooldownMs: 0,
      });
      w.notices = new FamilyNotices({ hosts, tasks: () => tasks, messenger, now: () => now.t });
      w.notifier = new Notifier({ fallbackDelayMs: 0 } as Config, hosts, push, w.conns, new TallWindows(), w.notices);
      card(w, 'plan', devBox, '%3');
      card(w, 'tests', mac, '%2', childOf('plan'));
      card(w, 'api', mac, '%6', childOf('plan'));
      try {
        await fn(w);
      } finally {
        await w.notices.idle();
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };
}
