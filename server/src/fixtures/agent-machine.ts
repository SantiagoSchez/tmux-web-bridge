// The fake machines of the tests of the agents' messages and launches. Each records every tmux
// argument array it is given (a deliberate pin of the command lines) and answers capture-pane with
// each pane's screen, which the keys, the paste and the Enter change as an agent's input box would.
// It opens windows and sessions as tmux would, and reads its folders with real scripts against a
// HOME of its own. The start of an agent runs those scripts too, and on the Enter of the line that
// starts it the shell of the pane reads what was left for it, unless the machine holds its shells:
// then `boots` says what runs there. The keys themselves are tried on a real tmux in paste.test.ts, and the windows
// twb opens in agent-window.test.ts.

import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import type { HostInfo, PaneState, SavedFolder, WorktreeAt } from '../../../shared/types.js';
import type { HostMonitor } from '../host.js';
import { environmentScript } from '../tmux-env.js';
import { capture } from './screen.js';

export const RULE = '─'.repeat(40);
export const EMPTY_BOX = ['● Listo.', RULE, '❯ \x1b[2mTry "fix lint errors"\x1b[0m', RULE, '  ? for shortcuts'].join('\n');
export const box = (...rows: string[]) => ['● Listo.', RULE, ...rows, RULE, '  ? for shortcuts'].join('\n');
export const CUT_BOX = capture('2.1.354-low-pane-cut');
export const PERMISSION = ['● Bash(rm -rf build)', RULE, 'Do you want to proceed?', '❯ 1. Yes', '  2. No'].join('\n');
// agy's screens, as `capture-pane -p -e -J` wrote them.
export const AGY_EMPTY_BOX = capture('empty', 'agy');
export const AGY_ATTACHED_BOX = capture('attached', 'agy');
export const agyBox = (row: string) => [RULE, row, RULE, '  ? for shortcuts'].join('\n');
/** An agent still loading: no input box yet. */
export const LOADING = '✻ Cargando…';
/** The line the hub types to start an agent, and the file the shell reads with it. */
const START_LINE = /^ \. '(.*\/twb-start\.[^/']*\/go)'$/;

export interface FakePane {
  id: string;
  command?: string;
  state?: PaneState | null;
  /** When its state changed, as the hub stamps it. */
  since?: number;
  agentSession?: string;
  inMode?: boolean;
  screen?: string;
  /** No key empties its box. */
  stuck?: boolean;
  /** A permission is on the screen: it takes neither keys nor a paste. */
  asking?: boolean;
  /** Too low to show the whole of what is pasted. */
  low?: boolean;
  /** Where it works, as the hub reads it (PaneInfo.path). */
  path?: string;
  /** What the hub read of that folder (PaneInfo.worktreeAt). */
  worktreeAt?: WorktreeAt | null;
}
export type Spaces = Record<string, Record<string, FakePane[]>>;
export interface Call {
  host: string;
  args: string[];
  input?: string;
}

export class FakeMachine {
  status: HostInfo['status'] = 'ok';
  /** The pid of its tmux server; null while none runs. */
  serverPid: number | null = 100;
  /** When each space was created, in seconds; one not named here has been there since the start. */
  created: Record<string, number> = {};
  /** Lets two windows of a session have one name, as tmux does; else opening one twice fails the test. */
  sameNames = false;
  /** The index tmux gives a window, by `session:window`; one not named here has its place in the session, from 1. */
  indexes: Record<string, number> = {};
  kitDir = '/home/u/tmux-web-bridge';
  refreshes = 0;
  /** Called with every tmux call, before it answers. */
  onRun: (args: string[]) => void = () => {};
  /** The machine's HOME, where its folders are, and the folders added for it. */
  home = '';
  folders: SavedFolder[] = [];
  /** What its «Comando al abrir» starts. */
  command = 'claude';
  /** The folder each pane it opened was asked to start in. */
  private startPaths = new Map<string, string>();
  /** The PATH of its scripts; this process's when missing. */
  path?: string;
  /** Its scripts never end. */
  hang = false;
  /** The next call of this tmux command fails; `folders`: every script but those of an agent's start. */
  failing = '';
  /** The agents started in its panes, each with the command that starts it. */
  launches: { pane: string; command: string }[] = [];
  /** Its shells have not read what was typed into them: `release` lets them. */
  holding = false;
  /** What runs in a pane once its shell has read the command that starts an agent: that agent, loading. */
  boots: (pane: FakePane, command: string) => void = (pane, command) => {
    const word = command.split(' ')[0];
    Object.assign(pane, { command: word === 'agy' || word === 'copilot' ? word : 'claude', state: null, screen: LOADING });
  };
  /** The file each pane's shell has been told to read and has not yet. */
  private lines = new Map<string, string>();
  /** Window ids, kept for as long as the window is there; pane ids of the windows it opens. */
  private windowIds = new WeakMap<FakePane[], string>();
  /** The name of a window opened under one another window of its session has: `spaces` holds it under another. */
  private twinNames = new WeakMap<FakePane[], string>();
  private windows = 0;
  private panes = 20;
  /** The tmux buffers loaded and not pasted yet. */
  private buffers = new Map<string, string>();
  constructor(
    readonly id: string,
    readonly name: string,
    public spaces: Spaces,
    readonly calls: Call[],
  ) {}

  pane(id: string): FakePane {
    for (const windows of Object.values(this.spaces)) for (const panes of Object.values(windows)) for (const p of panes) if (p.id === id) return p;
    throw new Error(`no pane ${id}`);
  }

  private windowId(panes: FakePane[]): string {
    let id = this.windowIds.get(panes);
    if (!id) this.windowIds.set(panes, (id = `@${++this.windows}`));
    return id;
  }

  /** A second window of a name its session has already (with `sameNames`, twb opens them too). */
  twin(session: string, name: string, panes: FakePane[]): void {
    this.spaces[session][`${name} (twin)`] = panes;
    this.twinNames.set(panes, name);
  }

  /** A new window of a session, with a bare shell. */
  private open(session: string, windowName: string): { window: string; pane: string } {
    const pane: FakePane = { id: `%${this.panes++}`, command: 'zsh', state: null };
    const panes = [pane];
    this.spaces[session] ??= {};
    let key = windowName;
    while (this.sameNames && this.spaces[session][key]) key += ' (twin)';
    assert.equal(this.spaces[session][key], undefined, `window ${session}:${windowName} opened twice`);
    this.spaces[session][key] = panes;
    if (key !== windowName) this.twinNames.set(panes, windowName);
    return { window: this.windowId(panes), pane: pane.id };
  }

  /** The shells held read their line. */
  release(): void {
    this.holding = false;
    for (const pane of [...this.lines.keys()]) this.read(pane);
  }

  /** The shell of a pane reads what starts the agent, unless the hub took it back. */
  private read(paneId: string): void {
    const go = this.lines.get(paneId);
    this.lines.delete(paneId);
    if (go === undefined || !existsSync(go)) return;
    const command = readFileSync(go, 'utf8').split('\n')[1];
    unlinkSync(go);
    this.launches.push({ pane: paneId, command });
    this.boots(this.pane(paneId), command);
  }

  get snapshot(): HostInfo {
    const sessions = Object.entries(this.spaces).map(([name, windows], s) => ({
      id: `$${s}`,
      name,
      created: this.created[name] ?? 0,
      windows: Object.entries(windows).map(([wname, panes], w) => ({
        id: this.windowId(panes),
        name: this.twinNames.get(panes) ?? wname,
        index: this.indexes[`${name}:${wname}`] ?? w + 1,
        panes: panes.map((p) => ({ id: p.id, command: p.command ?? 'claude', agent: ['claude', 'agy', 'copilot'].includes(p.command ?? 'claude') ? (p.command ?? 'claude') : null, state: p.state === undefined ? 'idle' : p.state, since: p.since, agentSession: p.agentSession, inMode: p.inMode ?? false, path: p.path, worktreeAt: p.worktreeAt })),
      })),
    }));
    return { id: this.id, name: this.name, status: this.status, sessions, serverPid: this.serverPid ?? undefined } as unknown as HostInfo;
  }

  /** What a tmux call does to a pane's box, and what it prints. */
  private act(args: string[], input?: string): string {
    const after = (flag: string) => args[args.indexOf(flag) + 1];
    if (args[0] === this.failing) throw new Error(`tmux ${args[0]} failed`);
    if (args[0] === 'new-window') {
      const session = Object.keys(this.spaces)[Number(after('-t').slice(1, -1))];
      const opened = this.open(session, args.includes('-n') ? after('-n') : 'zsh');
      const current = Object.values(this.spaces[session])[0]?.[0].path;
      this.startPaths.set(opened.pane, after('-c') === '#{pane_current_path}' ? (current ?? this.home) : after('-c'));
      return after('-F') === '#{pane_id}' ? opened.pane : `${opened.window} ${opened.pane}`;
    }
    if (args[0] === 'new-session') {
      const { pane } = this.open(after('-s'), args.includes('-n') ? after('-n') : 'zsh');
      this.startPaths.set(pane, after('-c'));
      return `$${Object.keys(this.spaces).indexOf(after('-s'))} ${pane}`;
    }
    if (args[0] === 'kill-window') {
      for (const [name, windows] of Object.entries(this.spaces)) {
        for (const [wname, panes] of Object.entries(windows)) if (panes.some((p) => p.id === after('-t'))) delete windows[wname];
        if (!Object.keys(windows).length) delete this.spaces[name];
      }
      return '';
    }
    if (args[0] === 'list-sessions') return Object.keys(this.spaces).map((name, i) => `$${i}\t${name}\n`).join('');
    if (args[0] === 'display-message') {
      const window = this.snapshot.sessions.flatMap((x) => x.windows).find((x) => x.panes.some((p) => p.id === after('-t')));
      // The reading of a start: tmux answers empty fields for a pane that is not there.
      if (args.at(-1)!.startsWith('#{pane_id}')) return window ? `${after('-t')}\t0\t${this.pane(after('-t')).command ?? 'claude'}\t\t\n` : '\t\t\t\t\n';
      if (!window) throw new Error(`no pane ${after('-t')}`);
      if (args.at(-1)!.includes('pane_start_path')) return `${this.startPaths.get(after('-t')) ?? this.home}\n`;
      return `${window.id}\t${this.serverPid}\n`;
    }
    // The kit's `focus`, which turns a finished turn into a seen one (actions.ts markTurnsSeen).
    const focused = args[0] === 'if-shell' && /\bfocus (%\d+)/.exec(args.join(' '));
    if (focused && this.pane(focused[1]).state === 'done') this.pane(focused[1]).state = 'idle';
    if (args[0] === 'load-buffer') this.buffers.set(args[2], input!);
    if (!['capture-pane', 'paste-buffer', 'send-keys'].includes(args[0])) return '';
    const p = this.pane(args[args.indexOf('-t') + 1]);
    const isAgy = p.command === 'agy';
    const empty = isAgy ? AGY_EMPTY_BOX : EMPTY_BOX;
    if (args[0] === 'send-keys') {
      // The line that starts an agent goes to the shell, not to a box.
      const go = args.includes('-l') && START_LINE.exec(args.at(-1)!);
      if (go) {
        this.lines.set(p.id, go[1]);
        return '';
      }
      if (args.includes('Enter') && this.lines.has(p.id)) {
        if (!this.holding) this.read(p.id);
        return '';
      }
    }
    if (args[0] === 'capture-pane') return p.asking ? PERMISSION : (p.screen ?? empty);
    if (p.asking) return '';
    if (args[0] === 'paste-buffer') {
      const text = this.buffers.get(args[args.indexOf('-b') + 1])!.split('\n')[0];
      p.screen = p.low ? CUT_BOX : isAgy ? agyBox(`> ${text}`) : box(`❯ ${text}`);
    } else if (args.includes('Enter') || args.includes('Escape') || (args.includes('C-u') && !p.stuck)) {
      // agy's pending file is not text of the box: only Escape takes it out.
      p.screen = args.includes('C-u') && p.screen === AGY_ATTACHED_BOX ? AGY_ATTACHED_BOX : empty;
    }
    return '';
  }

  asHost(): HostMonitor {
    const m = this;
    const host = {
      id: m.id,
      name: m.name,
      permissionAsked: () => {},
      get snapshot() {
        return m.snapshot;
      },
      findPane: (paneId: string) => {
        for (const session of m.snapshot.sessions) for (const window of session.windows) for (const pane of window.panes) if (pane.id === paneId) return { host, session, window, pane };
        return null;
      },
      hostConfig: {},
      refresh: async () => {
        m.refreshes++;
      },
      exec: {
        run: async (args: string[], _timeout?: number, input?: string) => {
          m.onRun(args);
          m.calls.push({ host: m.id, args, ...(input !== undefined ? { input } : {}) });
          if (args[0] === 'show-options') return `${m.kitDir}\n`;
          return m.act(args, input);
        },
        runFormat: async (args: string[]) => m.act(args),
        tmuxCommand: 'false',
        shell: (script: string, timeoutMs = 10_000, input?: Buffer) =>
          // The check of tmux's environment finds a server that lacks nothing: tmux-env.test.ts runs that script.
          script === environmentScript('false')
            ? Promise.resolve('tmux-server\trunning\n')
            : m.failing === 'shell' || (m.failing === 'folders' && !script.includes('twb-start'))
            ? Promise.reject(new Error('timed out'))
            : m.hang
            ? new Promise<string>(() => {})
            : new Promise<string>((resolve, reject) =>
                execFile('/bin/sh', ['-c', script], { env: { PATH: m.path ?? process.env.PATH, HOME: m.home, TMPDIR: m.home }, timeout: timeoutMs }, (err, out) => (err ? reject(err) : resolve(out))).stdin!.end(input),
              ),
      },
    } as unknown as HostMonitor;
    return host;
  }
}

/** A folder of a machine, added for it. */
export function folder(machine: FakeMachine, path: string, extra: { subfolders?: boolean } = {}): void {
  mkdirSync(join(machine.home, path), { recursive: true });
  machine.folders.push({ name: path.split('/').pop()!, path: `~/${path}`, ...extra });
}
/** The agent of a pane twb opened starts, waiting with its input box empty. */
export function starts(machine: FakeMachine, pane: string, state: PaneState | null = 'idle'): void {
  Object.assign(machine.pane(pane), { command: 'claude', state, screen: undefined });
}
