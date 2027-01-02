// What the tests of the panel start from: its built files, served as the hub does, and a hub that
// only the test plays: the session, the messages of its socket and the answers to what it is asked.

import { test as base, type Locator, type Page, type WebSocketRoute } from '@playwright/test';
import type { AgentId } from '../../shared/agents';
import type { AccountsInfo, ActivityEvent, AgentLaunch, AgentMail, AgentMessage, AutomationInfo, BoardTask, ChangeProgress, ClientMessage, DictationInfo, HostInfo, HubSettings, MachineStats, PaneInfo, PaneState, SessionInfo, WindowInfo } from '../../shared/types';
import { hubServer, type TestServer } from './servers';

export { expect } from '@playwright/test';

/** The hosts of the list, the board's cards, the order of the spaces, by host id and space name, the launches waiting, the load of the machines, the automations and the agents' messages: those that wait for the owner and those the board shows besides. */
export interface Fleet {
  hosts: HostInfo[];
  /** `null`: the hub has not sent them yet. */
  tasks?: BoardTask[] | null;
  order: [host: string, space: string][];
  launches?: AgentLaunch[];
  stats?: Record<string, MachineStats>;
  /** `null`: the hub has not sent them yet. */
  automations?: AutomationInfo[] | null;
  /** The entries of «Actividad», none sent without them. */
  activity?: ActivityEvent[];
  agentMessages?: AgentMessage[];
  agentMail?: AgentMail[];
  /** The hub's settings, as far as the test needs them; none sent without them. */
  settings?: Partial<HubSettings>;
}

interface PaneSpec {
  agent?: AgentId;
  state?: PaneState;
  path?: string;
  worktree?: string;
  command?: string;
  changes?: ChangeProgress[];
  /** Its terminal is in copy mode. */
  inMode?: boolean;
}

/** A window with one pane: `name` set by hand, so it is what a one-window space leads with. */
export function win(id: string, index: number, name: string, { agent, state, path, worktree, changes, inMode = false, command = agent ?? 'zsh' }: PaneSpec = {}): WindowInfo {
  const pane: PaneInfo = {
    id: id.replace('@', '%'),
    index: 0,
    active: true,
    command,
    agent: agent ?? null,
    path: path ?? '/srv/demo',
    title: '',
    icon: '',
    state: state ?? null,
    width: 100,
    height: 30,
    left: 0,
    top: 0,
    dead: false,
    inMode,
    git: worktree ? { worktree } : undefined,
    changes,
  };
  // As the hub rolls it up: a window in no state has no icon.
  const icon = state === 'ssh' ? '📡' : state ? '⬢' : '';
  return { id, index, name, active: index === 1, icon, state: state ?? null, agent, pinned: true, autoName: false, bell: false, activity: false, zoomed: false, panes: [pane] };
}

export function space(id: string, name: string, num: number, windows: WindowInfo[]): SessionInfo {
  return { id, name, created: 1, num, icon: '⬢', attached: 0, windows };
}

export function machine(id: string, serverPid: number, sessions: SessionInfo[]): HostInfo {
  return { id, name: id, status: 'ok', serverPid, sessions };
}

/** The card of the agent in a window of `host`; `parent`, the id of the card of the one that opened it. */
export function card(id: string, host: HostInfo, window: string, parent?: string): BoardTask {
  const session = host.sessions.find((s) => s.windows.some((w) => w.id === window))!;
  const found = session.windows.find((w) => w.id === window)!;
  return {
    id,
    origin: { kind: 'session', title: found.name },
    host: host.id,
    target: { folder: '/srv/demo' },
    prompt: '',
    skipPermissions: false,
    agent: found.agent ?? 'claude',
    column: 'doing',
    addedAt: 1,
    doingAt: 1,
    window: { session: session.id, space: session.name, window, windowName: found.name, pane: found.panes[0].id, serverPid: host.serverPid! },
    windowSeen: true,
    parent: parent ? { task: parent, host: host.id, space: session.name, windowName: found.name } : undefined,
    warnings: [],
  };
}

/** What the panel types into its terminals, which the test plays. Call before the panel loads. */
export async function terminals(page: Page): Promise<{ typed: () => string; opened: () => number }> {
  let typed = '';
  let opened = 0;
  await page.routeWebSocket(/\/ws\/term/, (socket) => {
    opened++;
    socket.onMessage((data) => {
      const msg = JSON.parse(String(data)) as { t: string; d?: string };
      if (msg.t === 'i') typed += msg.d;
    });
  });
  return { typed: () => typed, opened: () => opened };
}

/** The panel, and the hub the test plays for it. */
export class Panel {
  /** What the panel sent the hub over its socket, in order. */
  readonly sent: ClientMessage[] = [];
  /** What it posted to the hub, in order. */
  readonly posted: { path: string; body: unknown }[] = [];
  /** What the hub answers for each card's conversation, none unless set: null to fail as with no connection, a promise to answer late. */
  readonly talks: Record<string, AgentMessage[] | null | Promise<AgentMessage[]>> = {};
  /** The card ids whose conversation the panel asked for, in order. */
  readonly read: string[] = [];
  /** What the hub answers to a path, `{}` to one not set: null to fail as with no connection. */
  readonly answers: Record<string, object | null> = {};
  private socket: WebSocketRoute | null = null;

  constructor(
    readonly page: Page,
    private readonly origin: string,
  ) {}

  /** Loads the panel showing `fleet`, with the device's settings `prefs`; `path` is its route. */
  async open(fleet: Fleet, { prefs, path = '' }: { prefs?: Record<string, unknown>; path?: string } = {}): Promise<void> {
    await this.page.route(`${this.origin}/api/**`, async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      if (request.method() !== 'GET') this.posted.push({ path: url.pathname, body: request.postDataJSON() });
      const talk = /^\/api\/tasks\/([^/]+)\/messages$/.exec(url.pathname)?.[1];
      if (talk) {
        const id = decodeURIComponent(talk);
        this.read.push(id);
        const answer = this.talks[id];
        if (answer === null) return route.abort('connectionfailed');
        return route.fulfill({ json: { messages: (await answer) ?? [] } });
      }
      const answer = this.answers[url.pathname];
      if (answer === null) return route.abort('connectionfailed');
      await route.fulfill({ json: url.pathname === '/api/session' ? { method: 'tailscale', authenticated: true } : (answer ?? {}) });
    });
    await this.page.routeWebSocket(/\/ws$/, (socket) => {
      this.socket = socket;
      socket.onMessage((data) => {
        const msg = JSON.parse(String(data)) as ClientMessage;
        this.sent.push(msg);
        // The id of a decision is that of what it decides: the hub answers it with the list that follows.
        if ('id' in msg && msg.t !== 'agentDecide') socket.send(JSON.stringify({ t: 'result', id: msg.id, ok: true }));
      });
      socket.send(JSON.stringify({ t: 'welcome', clientId: 'test', vapidPublicKey: '' }));
      this.show(fleet);
    });
    if (prefs) {
      // Once per tab: what the panel keeps later is not overwritten on a reload.
      await this.page.addInitScript((stored) => {
        if (!localStorage.getItem('tmux-web-bridge:prefs')) localStorage.setItem('tmux-web-bridge:prefs', stored);
      }, JSON.stringify(prefs));
    }
    await this.page.goto(`${this.origin}/index.html${path}`);
    await this.page.locator('.spaces').waitFor();
  }

  /** The hub drops the panel's socket, which connects again. */
  drop(): void {
    void this.socket!.close();
  }

  /** The hub's messages with the whole list, the board and the launches waiting. */
  show({ hosts, tasks = [], order, launches = [], stats = {}, automations = [], agentMessages = [], agentMail = [], activity, settings }: Fleet): void {
    const send = (msg: unknown) => this.socket!.send(JSON.stringify(msg));
    if (settings) send({ t: 'settings', settings });
    send({ t: 'tree', hosts });
    send({ t: 'spaceOrder', spaces: order.map(([host, name]) => ({ host, name })) });
    if (tasks) send({ t: 'tasks', tasks, now: Date.now() });
    send({ t: 'agentLaunches', list: launches });
    // Before the ones that wait, as the hub sends them.
    send({ t: 'agentMail', list: agentMail });
    send({ t: 'agentMessages', list: agentMessages });
    if (automations) send({ t: 'automations', list: automations });
    if (activity) send({ t: 'activity', events: activity });
    for (const [host, reading] of Object.entries(stats)) send({ t: 'machineStats', host, stats: reading });
  }

  /** The hub's settings: those the test is about, and the ones the side list cannot be drawn without. */
  showSettings(settings: Partial<HubSettings>): void {
    this.socket!.send(JSON.stringify({ t: 'settings', settings: { commands: {}, folders: {}, ...settings } }));
  }

  /** The Claude accounts and the machines logged in with each. */
  showAccounts(info: AccountsInfo): void {
    this.socket!.send(JSON.stringify({ t: 'accounts', info }));
  }

  /** What the hub's dictation can do. */
  showDictation(info: DictationInfo): void {
    this.socket!.send(JSON.stringify({ t: 'dictation', info }));
  }

  /** The row of the list whose window is named `name`. */
  row(name: string): Locator {
    return this.page.locator('.spaces .win-row').filter({ has: this.page.locator('.session-name, .win-name').getByText(name, { exact: true }) });
  }

  /** The team line under an orchestrator's row. */
  teamLine(): Locator {
    return this.page.locator('.spaces .team-line');
  }

  /** The entries of the open «⋯» menu, without their icons, and which of them are disabled. */
  async menu(): Promise<string[]> {
    await this.page.locator('.menu').waitFor();
    return this.page.locator('.menu .menu-item').evaluateAll((items) =>
      items.map((el) => `${el.textContent!.replace(/^[^\p{L}]+/u, '').trim()}${(el as HTMLButtonElement).disabled ? ' (off)' : ''}`),
    );
  }

  /** Drags an element with the mouse to the height `y`, and lets go. */
  async drag(from: Locator, y: number): Promise<void> {
    await this.lift(from, y);
    await this.page.mouse.up();
  }

  /** Drags an element with the mouse to the height `y`, and holds it there. */
  async lift(from: Locator, y: number): Promise<void> {
    const box = (await from.boundingBox())!;
    const x = box.x + 40;
    await this.page.mouse.move(x, box.y + box.height / 2);
    await this.page.mouse.down();
    await this.page.mouse.move(x, box.y + box.height / 2 + 12, { steps: 3 });
    await this.page.mouse.move(x, y, { steps: 6 });
    // The drop place follows the pointer once a frame.
    await this.page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  }

  /** The messages of one type the panel sent. */
  messages<T extends ClientMessage['t']>(type: T): Extract<ClientMessage, { t: T }>[] {
    return this.sent.filter((m): m is Extract<ClientMessage, { t: T }> => m.t === type);
  }

  /**
   * The side list as read: a line for each header, team line, window row and foot, indented as the
   * rows hang. A row reads its number, name, badge and space.
   */
  outline(): Promise<string[]> {
    return this.page.locator('.spaces').evaluate((list) => {
      const text = (el: Element, selector: string) => el.querySelector(selector)?.textContent?.trim() ?? '';
      const lines: string[] = [];
      for (const space of list.querySelectorAll(':scope > .session')) {
        for (const el of space.querySelectorAll('.session-head, .win, .team-line, .team-foot')) {
          let depth = space.classList.contains('solo') ? 0 : 1;
          if (el.matches('.session-head')) depth = 0;
          for (let up = el.parentElement; up && up !== space; up = up.parentElement) if (up.matches('.team-tree')) depth++;
          const indent = '  '.repeat(el.matches('.team-line') && space.classList.contains('solo') ? 1 : depth);
          if (el.matches('.team-line')) lines.push(`${indent}[${text(el, '.team-text')}]`);
          else if (el.matches('.team-foot')) lines.push(`${indent}[${el.textContent!.trim()}]`);
          else {
            const head = el.matches('.session-head');
            const badge = text(el, '.machine-badge');
            const where = text(el, '.win-space');
            const name = text(el, head ? '.session-name' : '.session-name, .win-name');
            lines.push(`${indent}${text(el, head ? '.session-num' : '.win-num')} ${name}${badge && ` @${badge}`}${where && ` (${where})`}`);
          }
        }
      }
      return lines;
    });
  }
}

export const test = base.extend<{ panel: Panel }, { hub: TestServer }>({
  hub: [
    async ({}, use) => {
      const hub = await hubServer();
      await use(hub);
      await hub.close();
    },
    { scope: 'worker' },
  ],
  // A service worker would answer in the place of the routes.
  serviceWorkers: 'block',
  panel: async ({ page, hub }, use) => {
    await use(new Panel(page, hub.origin));
  },
});
