import assert from 'node:assert/strict';
import { existsSync, mkdirSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { cleanupText } from '../../shared/automation-list.js';
import type { AutomationRun, PaneState, SessionInfo, WindowInfo } from '../../shared/types.js';
import { closeEarlier } from './automation-cleanup.js';
import { ConnectionRegistry } from './connections.js';
import { TmuxError } from './exec.js';
import { commit, fixture, git, machine, withHome, worktree, write } from './fixtures/git-machine.js';
import type { HostMonitor } from './host.js';
import { type RemovalDone, WorktreeRemovals } from './worktree-remove.js';

// ---------------------------------------------------------------- the machine

/** A window with one agent, waiting with nothing to see, in `path`. */
const win = (id: string, path: string, state: PaneState | null = 'idle', name = 'nightly'): WindowInfo =>
  ({ id, name, panes: [{ id: `%${id.slice(1)}0`, path, state }] }) as unknown as WindowInfo;

/**
 * The machine of `home` with these windows open in one space. Its tmux closes windows, and nothing
 * else: `closed` has what it closed, and `onClose` runs as it does.
 */
function box(home: string, windows: WindowInfo[]) {
  const closed: string[] = [];
  const session = { id: '$1', name: 'my-app', windows } as unknown as SessionInfo;
  const snapshot = { status: 'ok', serverPid: 100, sessions: [session] };
  const ran = machine(home);
  const hooks = { onClose: () => {}, shell: ran.shell };
  const host = {
    id: 'linux-box',
    name: 'Linux',
    snapshot,
    exec: {
      tmuxCommand: ran.tmuxCommand,
      shell: (script: string, ms?: number, input?: Buffer) => hooks.shell(script, ms, input),
      run: async (args: string[]) => {
        assert.deepEqual(args.slice(0, 2), ['kill-window', '-t']);
        hooks.onClose();
        closed.push(args[2]!);
        session.windows = session.windows.filter((w) => w.id !== args[2]);
        return '';
      },
    },
    refresh: async () => {},
    findPane: (id: string) => {
      for (const window of session.windows) for (const pane of window.panes) if (pane.id === id) return { session, window, pane };
      return null;
    },
  } as unknown as HostMonitor;
  const removals = new WorktreeRemovals(join(home, 'data'));
  const done: RemovalDone[] = [];
  removals.on('done', (d: RemovalDone) => done.push(d));
  const conns = new ConnectionRegistry();
  /** Resolves once a deletion has ended, well or not. */
  const deleted = async () => {
    for (const until = Date.now() + 10_000; !done.length; await new Promise((r) => setTimeout(r, 20))) assert.ok(Date.now() < until, 'no ha acabado ningún borrado');
    return done[0]!;
  };
  /** A device with that pane or window on screen. */
  const look = (view: { window?: string; pane?: string }, visible = true) => {
    const { id } = conns.add({});
    conns.update(id, { view: { host: 'linux-box', ...view }, visible });
  };
  return { host, snapshot, session, closed, hooks, done, deleted, look, clean: (runs: AutomationRun[]) => closeEarlier({ conns, removals }, host, runs) };
}

/** A launched run whose agent opened that window. */
const ran = (window: string, over: Partial<AutomationRun> = {}): AutomationRun => ({
  at: 0,
  status: 'launched',
  host: 'linux-box',
  serverPid: 100,
  session: '$1',
  window,
  pane: `%${window.slice(1)}0`,
  ...over,
});

// ---------------------------------------------------------------- which windows close

test('the window of an earlier run whose agent waits with nothing to see closes', () =>
  withHome(async (home) => {
    const { clean, closed } = box(home, [win('@1', home), win('@2', home)]);
    const run = ran('@1');
    await clean([run]);
    assert.deepEqual(closed, ['@1']);
    assert.equal(cleanupText(run), 'Cerrada por una ejecución posterior');
  }));

for (const [what, state, why] of [
  ['works', 'busy', 'su agente está trabajando'],
  ['asks its owner something', 'question', 'su agente espera una respuesta'],
  ['asks for a permission', 'attention', 'su agente espera una respuesta'],
  ['finished and nobody has looked', 'done', 'su agente ha terminado y no lo has visto'],
  ['has no state, as on a machine without the kit', null, 'no se sabe qué hace su agente'],
  ['is over ssh', 'ssh', 'no se sabe qué hace su agente'],
] as const) {
  test(`the window of a run whose agent ${what} stays, and the run says so`, () =>
    withHome(async (home) => {
      const { clean, closed } = box(home, [win('@1', home, state)]);
      const run = ran('@1');
      await clean([run]);
      assert.deepEqual(closed, []);
      assert.equal(cleanupText(run), `Se ha dejado abierta: ${why}`);
    }));
}

test('a window the owner split stays', () =>
  withHome(async (home) => {
    const split = win('@1', home);
    split.panes.push({ ...split.panes[0]!, id: '%11' });
    const { clean, closed } = box(home, [split]);
    const run = ran('@1');
    await clean([run]);
    assert.deepEqual(closed, []);
    assert.equal(run.kept, 'tiene varios paneles');
  }));

test('a window a device is showing stays, by its window or by its pane', () =>
  withHome(async (home) => {
    const { clean, closed, look } = box(home, [win('@1', home), win('@2', home)]);
    look({ window: '@1' });
    look({ pane: '%20' });
    const runs = [ran('@1'), ran('@2')];
    await clean(runs);
    assert.deepEqual(closed, []);
    assert.deepEqual(runs.map((r) => r.kept), ['un dispositivo la está mostrando', 'un dispositivo la está mostrando']);
  }));

test('a window left in a hidden tab is not being shown', () =>
  withHome(async (home) => {
    const { clean, closed, look } = box(home, [win('@1', home)]);
    look({ window: '@1' }, false);
    await clean([ran('@1')]);
    assert.deepEqual(closed, ['@1']);
  }));

test('a window of another tmux server is not touched: its ids may belong to something else now', () =>
  withHome(async (home) => {
    const { clean, closed } = box(home, [win('@1', home), win('@2', home)]);
    const runs = [ran('@1', { serverPid: 99, kept: 'su agente está trabajando' }), ran('@2', { serverPid: null })];
    await clean(runs);
    assert.deepEqual(closed, []);
    assert.deepEqual(runs.map(cleanupText), [null, null]);
  }));

test('a run whose window is gone, or no longer holds its pane, has nothing left to say', () =>
  withHome(async (home) => {
    const { clean, closed } = box(home, [win('@1', home)]);
    const runs = [ran('@7', { kept: 'su agente está trabajando' }), ran('@1', { pane: '%90', kept: 'tiene varios paneles' })];
    await clean(runs);
    assert.deepEqual(closed, []);
    assert.deepEqual(runs.map((r) => [r.closed, r.kept]), [[undefined, undefined], [undefined, undefined]]);
  }));

test('a run left open is looked at again: its reason changes, and goes once its window closes', () =>
  withHome(async (home) => {
    const window = win('@1', home, 'busy');
    const { clean, closed } = box(home, [window]);
    const run = ran('@1');
    await clean([run]);
    window.panes[0]!.state = 'done';
    await clean([run]);
    assert.equal(run.kept, 'su agente ha terminado y no lo has visto');
    window.panes[0]!.state = 'idle';
    await clean([run]);
    assert.deepEqual(closed, ['@1']);
    assert.deepEqual([run.closed, run.kept], [true, undefined]);
  }));

test('a run already closed is not looked at again', () =>
  withHome(async (home) => {
    const { clean, closed } = box(home, [win('@1', home)]);
    const run = ran('@1', { closed: true });
    await clean([run]);
    assert.deepEqual(closed, []);
    assert.equal(run.kept, undefined);
  }));

test('on a machine that is not connected nothing is known, so nothing changes', () =>
  withHome(async (home) => {
    const { clean, closed, snapshot } = box(home, [win('@1', home)]);
    snapshot.status = 'error';
    const run = ran('@1', { kept: 'su agente está trabajando' });
    await clean([run]);
    assert.deepEqual(closed, []);
    assert.equal(run.kept, 'su agente está trabajando');
  }));

test('a close the machine refuses is kept as the reason, and the other runs are still looked at', () =>
  withHome(async (home) => {
    const { clean, closed, hooks } = box(home, [win('@1', home), win('@2', home)]);
    let calls = 0;
    hooks.onClose = () => {
      if (!calls++) throw new TmuxError("can't find window: @1", '', 1);
    };
    const runs = [ran('@1'), ran('@2')];
    await clean(runs);
    assert.deepEqual(closed, ['@2']);
    assert.equal(runs[0]!.kept, "no se ha podido cerrar: can't find window: @1");
    assert.equal(runs[1]!.closed, true);
  }));

test('a machine that does not answer the close leaves its time out as the reason, not the command', () =>
  withHome(async (home) => {
    const { clean, hooks } = box(home, [win('@1', home)]);
    hooks.onClose = () => {
      throw new TmuxError('Command failed: ssh linux-box tmux kill-window -t @1', '', 'timeout');
    };
    const run = ran('@1');
    await clean([run]);
    assert.equal(run.kept, 'no se ha podido cerrar: Tiempo agotado');
  }));

// ---------------------------------------------------------------- worktrees

/** An earlier run in a worktree of its own, already seen, on that machine. */
function worked(home: string) {
  const { repo } = fixture(home);
  const wt = worktree(home, repo, 'nightly-1', 'feature/nightly-1');
  return { repo, wt, ...box(home, [win('@1', wt)]) };
}

test('a worktree with everything in origin is deleted along with its window', () =>
  withHome(async (home) => {
    const { repo, wt, clean, closed, deleted } = worked(home);
    commit(home, wt, 'c');
    git(home, wt, 'push', '-q', 'origin', 'feature/nightly-1');
    const run = ran('@1');
    await clean([run]);
    assert.deepEqual(closed, ['@1']);
    assert.equal(run.closed, true);
    assert.equal((await deleted()).worktree.removed, true);
    assert.equal(existsSync(wt), false);
    assert.equal(git(home, repo, 'branch', '--list', 'feature/nightly-1'), '');
  }));

for (const [what, hold, why] of [
  ['changes nobody committed', (home: string, wt: string) => write(join(wt, 'a'), '2'), 'el worktree tiene 1 fichero con cambios sin confirmar'],
  ['files git does not track', (home: string, wt: string) => write(join(wt, 'x'), '1'), 'el worktree tiene 1 fichero sin seguimiento'],
  [
    'commits origin does not have',
    (home: string, wt: string) => {
      commit(home, wt, 'c');
      commit(home, wt, 'd');
    },
    'el worktree tiene 2 commits que no están en origin',
  ],
  [
    'a bit of each',
    (home: string, wt: string) => {
      commit(home, wt, 'c');
      write(join(wt, 'a'), '2');
      write(join(wt, 'b'), '2');
      write(join(wt, 'x'), '1');
    },
    'el worktree tiene 2 ficheros con cambios sin confirmar, 1 sin seguimiento y 1 commit que no está en origin',
  ],
  [
    'commits in no branch at all',
    (home: string, wt: string) => {
      git(home, wt, 'checkout', '-q', '--detach');
      commit(home, wt, 'c');
    },
    'el worktree tiene 1 commit que no está en ninguna rama',
  ],
  ['a lock', (home: string, wt: string) => git(home, wt, 'worktree', 'lock', '--reason', 'a medias', wt), 'el worktree está bloqueado'],
] as const) {
  test(`a worktree with ${what} stays along with its window, and the run says so`, () =>
    withHome(async (home) => {
      const { wt, clean, closed, done } = worked(home);
      hold(home, wt);
      const run = ran('@1');
      await clean([run]);
      assert.deepEqual(closed, []);
      assert.equal(run.kept, why);
      assert.deepEqual(done, []);
      assert.equal(existsSync(wt), true);
    }));
}

test('a worktree another window works in stays along with the window of the run', () =>
  withHome(async (home) => {
    const { wt, clean, closed, session } = worked(home);
    session.windows.push(win('@2', wt, 'idle', 'otra'));
    const run = ran('@1');
    await clean([run]);
    assert.deepEqual(closed, []);
    assert.equal(run.kept, 'el worktree lo usa «my-app › otra»');
  }));

test('a worktree git cannot give the state of stays along with its window', () =>
  withHome(async (home) => {
    const { repo, clean, closed } = worked(home);
    write(join(repo, '.git/worktrees/nightly-1/index'), 'rota');
    const run = ran('@1');
    await clean([run]);
    assert.deepEqual(closed, []);
    assert.match(run.kept!, /^no se ha podido leer el worktree: /);
  }));

test('a git that does not answer leaves the window and the worktree', () =>
  withHome(async (home) => {
    const { wt, clean, closed, hooks } = worked(home);
    hooks.shell = async () => {
      throw new TmuxError('Command failed', '', 'timeout');
    };
    const run = ran('@1');
    await clean([run]);
    assert.deepEqual(closed, []);
    assert.equal(run.kept, 'no se ha podido leer el worktree: Tiempo agotado');
    assert.equal(existsSync(wt), true);
  }));

/** Does `then` once the worktree has been read the first time. */
function afterFirstReading({ hooks }: ReturnType<typeof box>, then: () => void): void {
  const shell = hooks.shell;
  hooks.shell = async (...args) => {
    const out = await shell(...args);
    hooks.shell = shell;
    then();
    return out;
  };
}

test('a change made between the two readings leaves the window and the worktree', () =>
  withHome(async (home) => {
    const at = worked(home);
    afterFirstReading(at, () => write(join(at.wt, 'x'), '1'));
    const run = ran('@1');
    await at.clean([run]);
    assert.deepEqual(at.closed, []);
    assert.equal(run.kept, 'el worktree tiene 1 fichero sin seguimiento');
    assert.deepEqual(at.done, []);
  }));

test('an agent that goes back to work while its worktree is read is left alone', () =>
  withHome(async (home) => {
    const at = worked(home);
    afterFirstReading(at, () => (at.session.windows[0]!.panes[0]!.state = 'busy'));
    const run = ran('@1');
    await at.clean([run]);
    assert.deepEqual(at.closed, []);
    assert.equal(run.kept, 'su agente está trabajando');
  }));

test('a window that moves off its worktree while it is read stays', () =>
  withHome(async (home) => {
    const at = worked(home);
    afterFirstReading(at, () => (at.session.windows[0]!.panes[0]!.path = home));
    const run = ran('@1');
    await at.clean([run]);
    assert.deepEqual(at.closed, []);
    assert.equal(run.kept, 'el worktree ha cambiado mientras se leía');
  }));

test('a window the owner closes while its worktree is read leaves the worktree where it is', () =>
  withHome(async (home) => {
    const at = worked(home);
    afterFirstReading(at, () => (at.session.windows = []));
    const run = ran('@1');
    await at.clean([run]);
    assert.deepEqual([run.closed, run.kept], [undefined, undefined]);
    assert.deepEqual(at.done, []);
    assert.equal(existsSync(at.wt), true);
  }));

test('a file written as the window closes stops the deletion of the worktree', () =>
  withHome(async (home) => {
    const { wt, clean, hooks, deleted } = worked(home);
    hooks.onClose = () => write(join(wt, 'x'), '1');
    await clean([ran('@1')]);
    assert.equal((await deleted()).worktree.removed, false);
    assert.equal(existsSync(join(wt, 'x')), true);
  }));

// ---------------------------------------------------------------- the owner's folder

/** An owner's worktree where an automation launches its agents, and an earlier run already seen in `sub` of it. */
function owned(home: string, sub = '') {
  const { repo } = fixture(home);
  const mine = worktree(home, repo, 'mine', 'feature/mine');
  const folder = join(mine, sub);
  mkdirSync(folder, { recursive: true });
  return { repo, mine, folder, ...box(home, [win('@1', folder)]) };
}

/** The scripts sent to the machine from now on that delete a worktree. */
function deletions({ hooks }: ReturnType<typeof box>): string[] {
  const sent: string[] = [];
  const shell = hooks.shell;
  hooks.shell = async (script, ...rest) => {
    if (script.includes('git worktree remove')) sent.push(script);
    return shell(script, ...rest);
  };
  return sent;
}

/** A deletion starts after the close has answered. */
const started = () => new Promise((resolve) => setImmediate(resolve));

for (const [where, sub] of [
  ['the worktree itself', ''],
  ['a folder inside it', 'packages/api'],
] as const) {
  test(`the window of a run launched in an owner's worktree, ${where}, closes and the worktree stays`, () =>
    withHome(async (home) => {
      const at = owned(home, sub);
      const sent = deletions(at);
      const run = ran('@1', { folder: at.folder });
      await at.clean([run]);
      await started();
      assert.deepEqual(at.closed, ['@1']);
      assert.deepEqual([run.closed, run.kept], [true, undefined]);
      assert.deepEqual(sent, []);
    }));
}

test("what an owner's worktree holds, and who else works in it, do not keep the window of a run open", () =>
  withHome(async (home) => {
    const at = owned(home);
    commit(home, at.mine, 'c');
    write(join(at.mine, 'x'), '1');
    at.session.windows.push(win('@2', at.mine, 'idle', 'otra'));
    const sent = deletions(at);
    const run = ran('@1', { folder: at.folder });
    await at.clean([run]);
    await started();
    assert.deepEqual(at.closed, ['@1']);
    assert.equal(run.closed, true);
    assert.deepEqual(sent, []);
  }));

test("an owner's worktree reached through a symlink is still the owner's", () =>
  withHome(async (home) => {
    const at = owned(home);
    symlinkSync(at.mine, join(home, 'link'));
    const sent = deletions(at);
    await at.clean([ran('@1', { folder: join(home, 'link') })]);
    await started();
    assert.deepEqual(at.closed, ['@1']);
    assert.deepEqual(sent, []);
  }));

test("an owner's worktree stays when the folder of the run inside it is gone", () =>
  withHome(async (home) => {
    const at = owned(home);
    const sent = deletions(at);
    await at.clean([ran('@1', { folder: join(at.mine, 'gone/api') })]);
    await started();
    assert.deepEqual(at.closed, ['@1']);
    assert.deepEqual(sent, []);
  }));

test("a run whose agent left the owner's worktree for one with changes stays, and says so", () =>
  withHome(async (home) => {
    const at = owned(home);
    const other = worktree(home, at.repo, 'other', 'feature/other');
    write(join(other, 'x'), '1');
    at.session.windows[0]!.panes[0]!.path = other;
    const run = ran('@1', { folder: at.folder });
    await at.clean([run]);
    assert.deepEqual(at.closed, []);
    assert.equal(run.kept, 'el worktree tiene 1 fichero sin seguimiento');
    assert.equal(existsSync(other), true);
  }));

for (const [where, base] of [
  ["inside the owner's one", 'mine'],
  ['from the repository the run was launched in', 'repo'],
] as const) {
  test(`a worktree the agent made ${where} is the run's, and is deleted with its window`, () =>
    withHome(async (home) => {
      const at = owned(home);
      const own = worktree(home, base === 'mine' ? at.mine : at.repo, 'agent', 'feature/agent');
      at.session.windows[0]!.panes[0]!.path = own;
      await at.clean([ran('@1', { folder: base === 'mine' ? at.folder : at.repo })]);
      assert.deepEqual(at.closed, ['@1']);
      assert.equal((await at.deleted()).worktree.path, own);
      assert.equal(existsSync(own), false);
      assert.equal(existsSync(at.mine), true);
    }));
}

test('a run whose folder cannot be read leaves its window and its worktree', () =>
  withHome(async (home) => {
    const at = owned(home);
    // Only the reading of the folder fails, the one after that of the window.
    const shell = at.hooks.shell;
    afterFirstReading(at, () => {
      at.hooks.shell = async () => {
        at.hooks.shell = shell;
        throw new TmuxError('Command failed', '', 'timeout');
      };
    });
    const run = ran('@1', { folder: at.folder });
    await at.clean([run]);
    assert.deepEqual(at.closed, []);
    assert.equal(run.kept, 'no se ha podido leer el worktree: Tiempo agotado');
  }));
