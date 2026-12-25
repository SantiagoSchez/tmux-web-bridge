import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mock, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { MAX_FOLDERS, sanitizeFolderList } from '../../shared/folders.js';
import { folderGroups } from '../../shared/launch.js';
import type { ActionOp, ExtHostTargets, ProjectList, SavedFolder } from '../../shared/types.js';
import { projectCommand, runAction, windowSwaps } from './actions.js';
import type { Config, HostConfig } from './config.js';
import { TmuxError, TmuxExec } from './exec.js';
import type { HostMonitor } from './host.js';
import { environmentScript } from './tmux-env.js';

/**
 * A host without tmux: its shell scripts run here, with `home` as $HOME. With `tmux`, the
 * tmux commands are noted there (a new space is $1 with pane %1); without it, none may run.
 * `spaces` are the spaces open there, as `<id>\t<name>` (none by default). `lacks` is what the
 * check of its tmux's environment answers (a running server that lacks nothing, by default), or the error it fails with: the
 * script itself is tested in tmux-env.test.ts, so what the machine running the tests has plays no part.
 */
function fakeHost(home: string, tmux?: string[][], spaces: string[] = [], lacks: string | Error = 'tmux-server\trunning\n'): HostMonitor {
  const shell = (script: string) =>
    new Promise<string>((resolve, reject) => {
      if (script === environmentScript('false')) return lacks instanceof Error ? reject(lacks) : resolve(lacks);
      execFile('/bin/sh', ['-c', script], { env: { PATH: process.env.PATH, HOME: home } }, (err, out) => (err ? reject(err) : resolve(out)));
    });
  // No tmux here: only `spaces` are open, and nothing may be created.
  const runFormat = async (args: string[]) => (args[0] === 'list-sessions' && spaces.length ? spaces.join('\n') + '\n' : '');
  const run = async (args: string[]) => {
    if (!tmux) assert.fail('tmux no se toca en estas pruebas');
    tmux.push(args);
    return '$1 %1';
  };
  return { name: 'Prueba', hostConfig: {}, exec: { shell, runFormat, run, tmuxCommand: 'false' } } as unknown as HostMonitor;
}

function withHome(fn: (home: string) => Promise<void>): () => Promise<void> {
  return async () => {
    const home = realpathSync(mkdtempSync(join(tmpdir(), 'twb-home-')));
    try {
      await fn(home);
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  };
}

test('a claude projects command gets the permission mode chosen', () => {
  assert.equal(projectCommand('claude', false), 'claude --permission-mode auto');
  assert.equal(projectCommand('claude', true), 'claude --dangerously-skip-permissions');
  assert.equal(projectCommand('~/.local/bin/claude --model opus', true), '~/.local/bin/claude --model opus --dangerously-skip-permissions');
});

test('any other projects command is typed as is', () => {
  assert.equal(projectCommand('nvim .', true), 'nvim .');
  assert.equal(projectCommand('claudette', false), 'claudette');
  assert.equal(projectCommand('agyfetch', false), 'agyfetch');
});

test('an agy projects command gets the permission mode chosen', () => {
  assert.equal(projectCommand('agy', false), 'agy --mode auto');
  assert.equal(projectCommand('/usr/local/bin/agy --model fast', false), '/usr/local/bin/agy --model fast --mode auto');
});

test('a projects command passes the folder to trust to the agent, and never to a program that is none', () => {
  const trust = '/tmp/twb-tmp/k3f9';
  assert.equal(projectCommand('agy', false, undefined, trust), `agy --mode auto --settings '{"trustedWorkspaces":["/tmp/twb-tmp/k3f9"]}'`);
  assert.equal(projectCommand('claude', false, undefined, trust), 'claude --permission-mode auto');
  assert.equal(projectCommand('nvim .', false, undefined, trust), 'nvim .');
});

test('a projects command launches the agent asked for, even on a machine that opens another program', () => {
  assert.equal(projectCommand('nvim .', true, 'agy'), 'agy --dangerously-skip-permissions');
  assert.equal(projectCommand('claude --model opus', false, 'agy'), 'agy --mode auto');
  assert.equal(projectCommand('agy --model fast', true, 'claude'), 'claude --dangerously-skip-permissions');
  assert.equal(projectCommand('claude --model opus', true, 'claude'), 'claude --model opus --dangerously-skip-permissions');
});

test(
  'listProjects: added folders as they are now, with the folders inside those with subfolders',
  withHome(async (home) => {
    for (const d of ['Proyectos/twb', 'Proyectos/Blog', 'Proyectos/.oculta', 'notas']) mkdirSync(join(home, d), { recursive: true });
    const host = fakeHost(home);
    const folders = [
      { name: 'Proyectos', path: '~/Proyectos', subfolders: true },
      { name: 'Proyectos', path: '~/Proyectos' },
      { name: 'notas', path: '~/notas', subfolders: true },
      { name: 'disco', path: '/Volumes/no-montado' },
    ];
    const list = (await runAction(host, { op: 'listProjects' }, null, { folders, command: 'claude' })) as ProjectList;
    assert.equal(list.home, home);
    assert.deepEqual(list.folders, [
      { name: 'Proyectos', path: '~/Proyectos', subfolders: true, missing: false, children: ['Blog', 'twb'] },
      { name: 'Proyectos', path: '~/Proyectos', missing: false, children: [] },
      { name: 'notas', path: '~/notas', subfolders: true, missing: false, children: [] },
      { name: 'disco', path: '/Volumes/no-montado', missing: true, children: [] },
    ]);
    // Read every time: a folder made later shows up without touching the list.
    mkdirSync(join(home, 'Proyectos/nuevo'));
    const again = (await runAction(host, { op: 'listProjects' }, null, { folders, command: 'claude' })) as ProjectList;
    assert.deepEqual(again.folders[0].children, ['Blog', 'nuevo', 'twb']);
  }),
);

test(
  'a subfolder with a TAB in its name is listed whole and opens as itself, in a space without the TAB',
  withHome(async (home) => {
    for (const d of ['p/a', 'p/a\tb']) mkdirSync(join(home, d), { recursive: true });
    const machine = keptMachine([{ name: 'p', path: join(home, 'p'), subfolders: true }]);
    const tmux: string[][] = [];
    // The space of the sibling `a` is open.
    const host = fakeHost(home, tmux, ['$2\ta']);

    const list = (await runAction(host, { op: 'listProjects' }, null, machine)) as ProjectList;
    assert.deepEqual(list.folders[0].children, ['a', 'a\tb']);
    await runAction(host, { op: 'openProject', folder: join(home, 'p'), sub: 'a\tb' }, null, machine);

    assert.deepEqual(spacesMade(tmux), [{ name: 'a-b', dir: join(home, 'p/a\tb') }]);
    // Once it is open, the panel and the extension, which share the list, mark it and not another.
    const [group] = folderGroups({ folders: list.folders, spaces: [{ name: 'a-b' }] } as unknown as ExtHostTargets);
    assert.deepEqual(group.items.map((d) => d.label), ['a', 'a\tb · abierto']);
  }),
);

test(
  'openProject: only folders of the host, and new ones only inside a folder with subfolders',
  withHome(async (home) => {
    mkdirSync(join(home, 'Proyectos'));
    const host = fakeHost(home);
    const machine = { folders: [{ name: 'p', path: '~/Proyectos', subfolders: true }, { name: 'disco', path: '/Volumes/no-montado' }], command: 'claude' };
    await assert.rejects(runAction(host, { op: 'openProject', folder: '/etc' }, null, machine), /no está entre las de Prueba/);
    await assert.rejects(runAction(host, { op: 'openProject', folder: '~/Proyectos' }, null, machine), /no está entre las de Prueba/);
    await assert.rejects(runAction(host, { op: 'openProject', folder: '~/Proyectos', sub: '../x', create: true }, null, machine), /inválido/);
    await assert.rejects(runAction(host, { op: 'openProject', folder: '~/Proyectos', sub: 'nuevo' }, null, machine), /No existe la carpeta/);
    await assert.rejects(runAction(host, { op: 'openProject', folder: '/Volumes/no-montado' }, null, machine), /no está en Prueba/);
  }),
);

test(
  'openProject: a folder whose space is open gets a new window of that space, in it, running the command',
  withHome(async (home) => {
    mkdirSync(join(home, 'work/shop'), { recursive: true });
    const tmux: string[][] = [];
    const host = fakeHost(home, tmux, ['$2\tapi', '$3\tshop']);
    const machine = { folders: [{ name: 'shop', path: '~/work/shop' }], command: 'claude' };

    const res = await runAction(host, { op: 'openProject', folder: '~/work/shop' }, null, machine);
    assert.deepEqual(res, { window: '$1', pane: '%1' });
    assert.ok(!tmux.some((a) => a[0] === 'new-session'));
    assert.deepEqual(tmux[0], ['new-window', '-P', '-F', '#{window_id} #{pane_id}', '-t', '$3:', '-c', join(home, 'work/shop')]);
    assert.deepEqual(tmux[1], ['send-keys', '-t', '%1', 'claude --permission-mode auto', 'Enter']);
  }),
);

test(
  'openProject and createFolder: a subfolder whose space is open gets a new window there, with the permissions chosen',
  withHome(async (home) => {
    mkdirSync(join(home, 'proyectos/blog'), { recursive: true });
    const tmux: string[][] = [];
    const host = fakeHost(home, tmux, ['$4\tblog']);
    const machine = { folders: [{ name: 'proyectos', path: '~/proyectos', subfolders: true }], command: 'claude', save: () => assert.fail('no folder goes in') };

    const res = await runAction(host, { op: 'openProject', folder: '~/proyectos', sub: 'blog', skipPermissions: true }, null, machine);
    assert.deepEqual(res, { window: '$1', pane: '%1' });
    assert.deepEqual(tmux[0], ['new-window', '-P', '-F', '#{window_id} #{pane_id}', '-t', '$4:', '-c', join(home, 'proyectos/blog')]);
    assert.deepEqual(tmux[1], ['send-keys', '-t', '%1', 'claude --dangerously-skip-permissions', 'Enter']);

    // «Nueva aquí…» on that name: the folder is there, and its open space gets the window.
    tmux.length = 0;
    const made = await runAction(host, { op: 'createFolder', parent: '~/proyectos', name: 'blog' }, null, machine);
    assert.deepEqual(made, { window: '$1', pane: '%1' });
    assert.ok(!tmux.some((a) => a[0] === 'new-session'));
    assert.deepEqual(tmux[0].slice(-3), ['$4:', '-c', join(home, 'proyectos/blog')]);
  }),
);

test(
  'createFolder: a new folder anywhere goes into the host\'s folders, and one inside a folder with subfolders does not',
  withHome(async (home) => {
    mkdirSync(join(home, 'Proyectos/twb'), { recursive: true });
    mkdirSync(join(home, 'otros'));
    const tmux: string[][] = [];
    const host = fakeHost(home, tmux);
    let saved: SavedFolder[] | null = null;
    const machine = { folders: [{ name: 'p', path: '~/Proyectos', subfolders: true }], command: 'claude', save: (f: SavedFolder[]) => (saved = f) };

    const res = await runAction(host, { op: 'createFolder', parent: '~/otros/', name: 'nuevo' }, null, machine);
    assert.deepEqual(res, { session: '$1' });
    assert.ok(existsSync(join(home, 'otros/nuevo')));
    assert.deepEqual(saved, [...machine.folders, { name: 'nuevo', path: '~/otros/nuevo' }]);
    assert.deepEqual(tmux[0], ['new-session', '-d', '-E', '-P', '-F', '#{session_id} #{pane_id}', '-s', 'nuevo', '-c', join(home, 'otros/nuevo')]);

    saved = null;
    await runAction(host, { op: 'createFolder', parent: '~/Proyectos', name: 'blog' }, null, machine);
    assert.ok(existsSync(join(home, 'Proyectos/blog')));
    assert.equal(saved, null);
    // One of those that is there already is opened, as when it is picked from the list.
    await runAction(host, { op: 'createFolder', parent: '~/Proyectos', name: 'twb' }, null, machine);
    assert.deepEqual(tmux.filter((a) => a[0] === 'new-session').map((a) => a.at(-1)), [join(home, 'otros/nuevo'), join(home, 'Proyectos/blog'), join(home, 'Proyectos/twb')]);

    // Added with subfolders, it opens nothing: what it offers are the folders made inside.
    const group = await runAction(host, { op: 'createFolder', parent: '~/otros', name: 'grupo', subfolders: true }, null, machine);
    assert.deepEqual(group, { folder: '~/otros/grupo' });
    assert.ok(existsSync(join(home, 'otros/grupo')));
    assert.deepEqual(saved, [...machine.folders, { name: 'grupo', path: '~/otros/grupo', subfolders: true }]);
    assert.equal(tmux.filter((a) => a[0] === 'new-session').length, 3);

    saved = null;
    await assert.rejects(runAction(host, { op: 'createFolder', parent: '~', name: 'otros' }, null, machine), /Ya existe ~\/otros en Prueba/);
    await assert.rejects(runAction(host, { op: 'createFolder', parent: '~/otros', name: 'p' }, null, machine), /Ya hay una carpeta llamada «p»/);
    await assert.rejects(runAction(host, { op: 'createFolder', parent: '~/no-existe', name: 'x' }, null, machine), /No existe la carpeta ~\/no-existe/);
    await assert.rejects(runAction(host, { op: 'createFolder', parent: '~/otros', name: '../x' }, null, machine), /inválido/);
    await assert.rejects(runAction(host, { op: 'createFolder', parent: 'relativa', name: 'x' }, null, machine), /tiene que empezar/);
    assert.equal(saved, null);
  }),
);

/** A machine with these folders whose saves are kept in `saves`. */
function savingMachine(folders: SavedFolder[], saves: SavedFolder[][]) {
  return { folders, command: 'claude', save: (f: SavedFolder[]) => void saves.push(f) };
}

test(
  'addFolder: a folder on the disk that is not in the list goes in, named like it, and opens nothing',
  withHome(async (home) => {
    mkdirSync(join(home, 'work/shop'), { recursive: true });
    const saves: SavedFolder[][] = [];
    const machine = savingMachine([{ name: 'p', path: '~/Proyectos', subfolders: true }], saves);

    const res = await runAction(fakeHost(home), { op: 'addFolder', path: '~/work/shop/' }, null, machine);
    assert.deepEqual(res, { name: 'shop', folder: '~/work/shop' });
    assert.deepEqual(saves, [[...machine.folders, { name: 'shop', path: '~/work/shop' }]]);
  }),
);

test(
  'addFolder: a loose folder of the list, or one inside a folder with subfolders, is answered as it opens, and the list stays',
  withHome(async (home) => {
    mkdirSync(join(home, 'Proyectos/shop'), { recursive: true });
    mkdirSync(join(home, 'dotfiles'));
    const saves: SavedFolder[][] = [];
    const machine = savingMachine([{ name: 'p', path: '~/Proyectos', subfolders: true }, { name: 'dots', path: '~/dotfiles' }], saves);
    const host = fakeHost(home);

    assert.deepEqual(await runAction(host, { op: 'addFolder', path: '~/dotfiles' }, null, machine), { name: 'dots', folder: '~/dotfiles' });
    assert.deepEqual(await runAction(host, { op: 'addFolder', path: '~/Proyectos/shop' }, null, machine), { name: 'shop', folder: '~/Proyectos', sub: 'shop' });
    assert.deepEqual(saves, []);
  }),
);

test(
  'addFolder with subfolders: the folder goes in as one with subfolders, unless it already is one, and is answered as a group',
  withHome(async (home) => {
    mkdirSync(join(home, 'clients'));
    mkdirSync(join(home, 'Proyectos'));
    const saves: SavedFolder[][] = [];
    // ~/Proyectos is there on its own: with its subfolders it is another entry.
    const machine = savingMachine([{ name: 'p', path: '~/Proyectos' }, { name: 'otros', path: '~/otros', subfolders: true }], saves);
    const host = fakeHost(home);

    assert.deepEqual(await runAction(host, { op: 'addFolder', path: '~/clients', subfolders: true }, null, machine), { name: 'clients', folder: '~/clients', group: true });
    assert.deepEqual(saves, [[...machine.folders, { name: 'clients', path: '~/clients', subfolders: true }]]);

    saves.length = 0;
    assert.deepEqual(await runAction(host, { op: 'addFolder', path: '~/otros', subfolders: true }, null, machine), { name: 'otros', folder: '~/otros', group: true });
    assert.deepEqual(saves, []);
    // The folder of a group, without subfolders: it cannot open as a space, so it is the group.
    assert.deepEqual(await runAction(host, { op: 'addFolder', path: '~/otros' }, null, machine), { name: 'otros', folder: '~/otros', group: true });
    assert.deepEqual(saves, []);
    await runAction(host, { op: 'addFolder', path: '~/Proyectos', subfolders: true }, null, machine);
    assert.deepEqual(saves, [[...machine.folders, { name: 'Proyectos', path: '~/Proyectos', subfolders: true }]]);
  }),
);

test(
  'addFolder: a hidden folder goes in named without its leading dots',
  withHome(async (home) => {
    mkdirSync(join(home, '.claude'));
    mkdirSync(join(home, '.dotfiles'));
    const saves: SavedFolder[][] = [];
    const machine = savingMachine([{ name: 'dotfiles', path: '~/dotfiles' }], saves);
    const host = fakeHost(home);

    assert.deepEqual(await runAction(host, { op: 'addFolder', path: '~/.claude' }, null, machine), { name: 'claude', folder: '~/.claude' });
    assert.deepEqual(saves, [[...machine.folders, { name: 'claude', path: '~/.claude' }]]);
    await assert.rejects(runAction(host, { op: 'addFolder', path: '~/.dotfiles' }, null, machine), /Ya hay una carpeta llamada «dotfiles» en Prueba/);
    assert.equal(saves.length, 1);
  }),
);

test(
  'addFolder: a hidden folder inside a folder with subfolders goes in as a loose one, since the group never offers it',
  withHome(async (home) => {
    mkdirSync(join(home, 'Proyectos/.config'), { recursive: true });
    const saves: SavedFolder[][] = [];
    const machine = savingMachine([{ name: 'p', path: '~/Proyectos', subfolders: true }], saves);

    const res = await runAction(fakeHost(home), { op: 'addFolder', path: '~/Proyectos/.config' }, null, machine);
    assert.deepEqual(res, { name: 'config', folder: '~/Proyectos/.config' });
    assert.deepEqual(saves, [[...machine.folders, { name: 'config', path: '~/Proyectos/.config' }]]);
  }),
);

test(
  'addFolder refuses, saving nothing, a name already taken, a full list, a folder not on the disk, the root and a relative path',
  withHome(async (home) => {
    mkdirSync(join(home, 'work/shop'), { recursive: true });
    const saves: SavedFolder[][] = [];
    const host = fakeHost(home);
    const machine = savingMachine([{ name: 'shop', path: '~/old/shop' }], saves);

    await assert.rejects(runAction(host, { op: 'addFolder', path: '~/work/shop' }, null, machine), /Ya hay una carpeta llamada «shop» en Prueba/);
    const full = savingMachine(
      Array.from({ length: MAX_FOLDERS }, (_, i) => ({ name: `f${i}`, path: `~/f${i}` })),
      saves,
    );
    await assert.rejects(runAction(host, { op: 'addFolder', path: '~/work/shop' }, null, full), new RegExp(`Prueba ya tiene ${MAX_FOLDERS} carpetas`));
    await assert.rejects(runAction(host, { op: 'addFolder', path: '~/work/blog' }, null, machine), /No existe la carpeta ~\/work\/blog en Prueba/);
    // A file is not a folder either.
    writeFileSync(join(home, 'work/notes.md'), '');
    await assert.rejects(runAction(host, { op: 'addFolder', path: '~/work/notes.md' }, null, machine), /No existe la carpeta ~\/work\/notes\.md en Prueba/);
    await assert.rejects(runAction(host, { op: 'addFolder', path: '/' }, null, machine), /inválido/);
    const long = 'x'.repeat(101);
    mkdirSync(join(home, long));
    await assert.rejects(runAction(host, { op: 'addFolder', path: `~/${long}` }, null, machine), /inválido/);
    await assert.rejects(runAction(host, { op: 'addFolder', path: 'work/shop' }, null, machine), /tiene que empezar/);
    assert.deepEqual(saves, []);
  }),
);

test(
  'newWindow with a folder: a window of the space in it, running the command; createFolder with a space opens one there too',
  withHome(async (home) => {
    mkdirSync(join(home, 'Proyectos/twb'), { recursive: true });
    const tmux: string[][] = [];
    const host = fakeHost(home, tmux);
    const machine = { folders: [{ name: 'p', path: '~/Proyectos', subfolders: true }], command: 'claude', save: () => {} };

    const res = await runAction(host, { op: 'newWindow', session: '$3', folder: '~/Proyectos', sub: 'twb', skipPermissions: true }, null, machine);
    assert.deepEqual(res, { window: '$1', pane: '%1' });
    assert.deepEqual(tmux[0], ['new-window', '-P', '-F', '#{window_id} #{pane_id}', '-t', '$3:', '-c', join(home, 'Proyectos/twb')]);
    assert.deepEqual(tmux[1], ['send-keys', '-t', '%1', 'claude --dangerously-skip-permissions', 'Enter']);

    tmux.length = 0;
    await runAction(host, { op: 'createFolder', parent: '~/Proyectos', name: 'nuevo', session: '$3' }, null, machine);
    assert.ok(existsSync(join(home, 'Proyectos/nuevo')));
    assert.ok(!tmux.some((a) => a[0] === 'new-session'));
    assert.deepEqual(tmux[0].slice(-3), ['$3:', '-c', join(home, 'Proyectos/nuevo')]);

    // A name typed for the new window is the owner's: pinned, never a generated title.
    tmux.length = 0;
    await runAction(host, { op: 'newWindow', session: '$3', name: 'deploy' }, null, machine);
    assert.ok(tmux.some((a) => a.join(' ').endsWith('@name_pinned 1')));
    assert.ok(!tmux.some((a) => a.includes('@name_auto')));

    await assert.rejects(runAction(host, { op: 'newWindow', session: '$3', folder: '/etc' }, null, machine), /no está entre las de Prueba/);
    await assert.rejects(runAction(host, { op: 'newWindow', session: '$3', folder: '~/Proyectos', sub: 'falta' }, null, machine), /No existe la carpeta/);
    await assert.rejects(runAction(host, { op: 'newWindow', session: 'x; kill-server', folder: '~/Proyectos', sub: 'twb' }, null, machine), /inválido/);
  }),
);

test(
  'listWorktrees and openWorktree: the other worktrees of the folder\'s repo, opened in a window named after them',
  withHome(async (home) => {
    const git = (cwd: string, ...args: string[]) =>
      new Promise<void>((resolve, reject) =>
        execFile('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'init.defaultBranch=main', ...args], { cwd, env: { PATH: process.env.PATH, HOME: home } }, (err) => (err ? reject(err) : resolve())),
      );
    const repo = join(home, 'Proyectos/app');
    mkdirSync(join(repo, 'pkg/web'), { recursive: true });
    mkdirSync(join(home, 'Proyectos/suelta'));
    await git(repo, 'init', '-q');
    writeFileSync(join(repo, 'pkg/web/a.txt'), 'a');
    await git(repo, 'add', '.');
    await git(repo, 'commit', '-qm', 'init');
    await git(repo, 'worktree', 'add', '-q', '-b', 'feat/login', join(home, 'wt/app/feat-login'));
    await git(repo, 'worktree', 'add', '-q', '--detach', join(home, 'wt/app/suelto'));
    await git(repo, 'worktree', 'add', '-q', '-b', 'gone', join(home, 'wt/app/gone'));
    rmSync(join(home, 'wt/app/gone'), { recursive: true });

    const tmux: string[][] = [];
    const host = fakeHost(home, tmux);
    const machine = { folders: [{ name: 'p', path: '~/Proyectos', subfolders: true }, { name: 'web', path: '~/Proyectos/app/pkg/web' }], command: 'claude' };
    const list = await runAction(host, { op: 'listWorktrees', folder: '~/Proyectos', sub: 'app' }, null, machine);
    assert.deepEqual(list, {
      repo: true,
      branch: 'main',
      worktrees: [
        { name: 'feat-login', path: join(home, 'wt/app/feat-login'), branch: 'feat/login' },
        { name: 'suelto', path: join(home, 'wt/app/suelto'), branch: undefined },
      ],
    });
    assert.deepEqual(await runAction(host, { op: 'listWorktrees', folder: '~/Proyectos', sub: 'suelta' }, null, machine), { repo: false });
    // A folder inside the repo opens at its place in the worktree.
    const web = (await runAction(host, { op: 'listWorktrees', folder: '~/Proyectos/app/pkg/web' }, null, machine)) as { worktrees: { path: string }[] };
    assert.deepEqual(web.worktrees.map((w) => w.path), [join(home, 'wt/app/feat-login/pkg/web'), join(home, 'wt/app/suelto/pkg/web')]);

    // No space open: the folder's, made in the worktree, with the window named after it.
    const path = join(home, 'wt/app/feat-login');
    await runAction(host, { op: 'openWorktree', folder: '~/Proyectos', sub: 'app', path }, null, machine);
    assert.deepEqual(tmux[0], ['new-session', '-d', '-E', '-P', '-F', '#{session_id} #{pane_id}', '-s', 'app', '-c', path, '-n', 'feat-login']);
    assert.deepEqual(tmux.at(-1), ['send-keys', '-t', '%1', 'claude --permission-mode auto', 'Enter']);
    // The worktree's name is the hub's: marked as a generated title, so the first prompt titles it.
    const autoMark = () => tmux.some((a) => a[0] === 'set-option' && a.join(' ').endsWith('@name_auto 1'));
    assert.ok(autoMark());
    // In an open space: a new window there.
    tmux.length = 0;
    await runAction(host, { op: 'openWorktree', folder: '~/Proyectos', sub: 'app', path, session: '$3', skipPermissions: true }, null, machine);
    assert.deepEqual(tmux[0], ['new-window', '-P', '-F', '#{pane_id}', '-t', '$3:', '-c', path, '-n', 'feat-login']);
    assert.deepEqual(tmux.at(-1), ['send-keys', '-t', '$1 %1', 'claude --dangerously-skip-permissions', 'Enter']);
    assert.ok(autoMark());
    // The agent asked for is the one typed in the worktree.
    tmux.length = 0;
    await runAction(host, { op: 'openWorktree', folder: '~/Proyectos', sub: 'app', path, session: '$3', agent: 'agy' }, null, machine);
    assert.deepEqual(tmux.at(-1), ['send-keys', '-t', '$1 %1', 'agy --mode auto', 'Enter']);
    // Only the repo's worktrees.
    await assert.rejects(runAction(host, { op: 'openWorktree', folder: '~/Proyectos', sub: 'app', path: '/etc' }, null, machine), /ya no está/);
    await assert.rejects(runAction(host, { op: 'openWorktree', folder: '/etc', path }, null, machine), /no está entre las de Prueba/);
  }),
);

// ---------------------------------------------------------------- the environment of tmux

// What a machine with no UTF-8 locale and an SSH agent of macOS's to give answers to the check.
const LACKS = 'tmux-server\trunning\nLC_CTYPE\tC.UTF-8\nSSH_AUTH_SOCK\t/tmp/agent\n';
const SET_ENVIRONMENT = ['set-environment', '-g', 'LC_CTYPE', 'C.UTF-8', ';', 'set-environment', '-g', 'SSH_AUTH_SOCK', '/tmp/agent', ';'];

test(
  'a new space, of a folder or a bare one, first gives tmux what its environment lacks, in the same command',
  withHome(async (home) => {
    mkdirSync(join(home, 'work/shop'), { recursive: true });
    const tmux: string[][] = [];
    const machine = { folders: [{ name: 'shop', path: '~/work/shop' }], command: '' };
    await runAction(fakeHost(home, tmux, [], LACKS), { op: 'openProject', folder: '~/work/shop' }, null, machine);
    await runAction(fakeHost(home, tmux, [], LACKS), { op: 'newSession' }, null, machine);
    assert.deepEqual(tmux, [
      [...SET_ENVIRONMENT, 'new-session', '-d', '-E', '-P', '-F', '#{session_id} #{pane_id}', '-s', 'shop', '-c', join(home, 'work/shop')],
      [...SET_ENVIRONMENT, 'new-session', '-d', '-E', '-P', '-F', '#{session_id}'],
    ]);
  }),
);

test(
  'a check of the environment that fails opens the space as asked, and says so in the log',
  withHome(async (home) => {
    mkdirSync(join(home, 'work/shop'), { recursive: true });
    const warn = mock.method(console, 'warn', () => {});
    try {
      const tmux: string[][] = [];
      const host = fakeHost(home, tmux, [], new TmuxError('Command failed: sh -c SECRET', '', 1));
      const machine = { folders: [{ name: 'shop', path: '~/work/shop' }], command: '' };
      assert.deepEqual(await runAction(host, { op: 'openProject', folder: '~/work/shop' }, null, machine), { session: '$1' });
      assert.deepEqual(await runAction(host, { op: 'newSession' }, null, machine), { session: '$1 %1' });
      assert.deepEqual(tmux.map((a) => a[0]), ['new-session', 'new-session']);
      assert.equal(warn.mock.callCount(), 2);
      assert.match(String(warn.mock.calls[0].arguments[0]), /^\[tmux\] No se ha podido comprobar el entorno de tmux en Prueba: la comprobación ha fallado$/);
    } finally {
      warn.mock.restore();
    }
  }),
);

// ---------------------------------------------------------------- the agent of a launch

/** What was typed into the window, from the tmux commands noted. */
const typed = (tmux: string[][]) => tmux.filter((a) => a[0] === 'send-keys').map((a) => a[3]);

test(
  'openProject: the agent asked for is the one typed; without one, the machine\'s command decides',
  withHome(async (home) => {
    mkdirSync(join(home, 'work/shop'), { recursive: true });
    const folders = [{ name: 'shop', path: '~/work/shop' }];
    const open = async (command: string, extra: { agent?: 'claude' | 'agy'; skipPermissions?: boolean }, spaces: string[] = []) => {
      const tmux: string[][] = [];
      await runAction(fakeHost(home, tmux, spaces), { op: 'openProject', folder: '~/work/shop', ...extra }, null, { folders, command });
      return typed(tmux);
    };
    // A new space, and a window of an open one: both type the agent's line.
    assert.deepEqual(await open('claude', { agent: 'agy' }), ['agy --mode auto']);
    assert.deepEqual(await open('claude --model opus', { agent: 'agy', skipPermissions: true }), ['agy --dangerously-skip-permissions']);
    assert.deepEqual(await open('claude', { agent: 'agy' }, ['$3\tshop']), ['agy --mode auto']);
    // Without an agent: the machine's own, as before.
    assert.deepEqual(await open('claude', {}), ['claude --permission-mode auto']);
    assert.deepEqual(await open('agy', {}), ['agy --mode auto']);
    assert.deepEqual(await open('claude --model opus', { agent: 'claude' }), ['claude --model opus --permission-mode auto']);
    assert.deepEqual(await open('agy', { agent: 'claude', skipPermissions: true }), ['claude --dangerously-skip-permissions']);
  }),
);

test(
  'newWindow with a folder and createFolder: the agent asked for is typed, in a space of its own and in a window of an open one',
  withHome(async (home) => {
    mkdirSync(join(home, 'Proyectos/twb'), { recursive: true });
    const machine = { folders: [{ name: 'p', path: '~/Proyectos', subfolders: true }], command: 'claude', save: () => {} };
    const run = async (op: Parameters<typeof runAction>[1]) => {
      const tmux: string[][] = [];
      await runAction(fakeHost(home, tmux), op, null, machine);
      return typed(tmux);
    };
    assert.deepEqual(await run({ op: 'newWindow', session: '$3', folder: '~/Proyectos', sub: 'twb', agent: 'agy' }), ['agy --mode auto']);
    assert.deepEqual(await run({ op: 'createFolder', parent: '~/Proyectos', name: 'uno', agent: 'agy', skipPermissions: true }), ['agy --dangerously-skip-permissions']);
    assert.deepEqual(await run({ op: 'createFolder', parent: '~/Proyectos', name: 'dos', session: '$3', agent: 'agy' }), ['agy --mode auto']);
    assert.deepEqual(await run({ op: 'createFolder', parent: '~/Proyectos', name: 'tres' }), ['claude --permission-mode auto']);
  }),
);

test(
  'an agent the hub does not know is refused by every action that opens a session, before anything is touched',
  withHome(async (home) => {
    const machine = { folders: [{ name: 'p', path: '~/Proyectos', subfolders: true }], command: 'claude', save: () => assert.fail('nothing is saved') };
    // A host that fails the test when tmux or a script runs: the refusal comes first.
    const host = { name: 'Prueba', hostConfig: {}, exec: { shell: async () => assert.fail('no script runs'), runFormat: async () => assert.fail('no tmux read'), run: async () => assert.fail('no tmux command') } } as unknown as HostMonitor;
    const agent = 'gemini' as never;
    const ops: Parameters<typeof runAction>[1][] = [
      { op: 'openProject', folder: '~/Proyectos', sub: 'twb', agent },
      { op: 'newWindow', session: '$3', folder: '~/Proyectos', sub: 'twb', agent },
      { op: 'createFolder', parent: '~/Proyectos', name: 'nuevo', agent },
      { op: 'openWorktree', folder: '~/Proyectos', sub: 'app', path: join(home, 'wt'), agent },
      { op: 'tempSpace', agent },
    ];
    for (const op of ops) await assert.rejects(runAction(host, op, null, machine), /^Error: Agente desconocido: gemini$/, op.op);
  }),
);

/** The windows after running `swaps` as tmux's swap-window does: each pair trades its indices. */
function swapped(current: { id: string; index: number }[], swaps: [string, string][]): { id: string; index: number }[] {
  const at = new Map(current.map((w) => [w.id, w.index]));
  for (const [a, b] of swaps) {
    const ia = at.get(a);
    const ib = at.get(b);
    if (ia === undefined || ib === undefined) return assert.fail(`swap of an unknown window: ${a} ${b}`);
    at.set(a, ib);
    at.set(b, ia);
  }
  return [...at].map(([id, index]) => ({ id, index })).sort((x, y) => x.index - y.index);
}

test('windowSwaps puts the windows in the order asked for, on the indices the space already had', () => {
  const current = [
    { id: '@4', index: 1 },
    { id: '@9', index: 3 },
    { id: '@2', index: 7 },
    { id: '@5', index: 8 },
  ];
  for (const order of [
    ['@9', '@4', '@2', '@5'], // up one
    ['@4', '@2', '@9', '@5'], // down one
    ['@5', '@4', '@9', '@2'], // to the first place
    ['@9', '@2', '@5', '@4'], // to the last place
    ['@5', '@2', '@9', '@4'], // reversed
  ]) {
    const after = swapped(current, windowSwaps(current, order));
    assert.deepEqual(after.map((w) => w.id), order);
    assert.deepEqual(after.map((w) => w.index), [1, 3, 7, 8]);
  }
  assert.deepEqual(windowSwaps(current, ['@4', '@9', '@2', '@5']), []);
});

/**
 * A host whose tmux has the spaces `sessions` ("$id\t@space_num\tname", listed by name as
 * tmux does) and, in each, the windows
 * `windows` ("@id\tindex"); the tmux commands that change something are noted in `tmux`.
 */
function treeHost(sessions: string[], windows: Record<string, string[]>, tmux: string[][]): HostMonitor & { asked: string[][] } {
  const asked: string[][] = [];
  const runFormat = async (args: string[]) => {
    asked.push(args);
    if (args[0] === 'list-sessions') return sessions.join('\n') + '\n';
    if (args[0] === 'list-windows') return (windows[args[args.indexOf('-t') + 1]] ?? []).join('\n') + '\n';
    return assert.fail(`tmux ${args.join(' ')}`);
  };
  const run = async (args: string[]) => {
    tmux.push(args);
    return '';
  };
  return { name: 'Prueba', hostConfig: {}, asked, exec: { runFormat, run } } as unknown as HostMonitor & { asked: string[][] };
}

test("orderSpaces numbers the machine's spaces in the order received, in one tmux call (pins the command line)", async () => {
  const tmux: string[][] = [];
  const host = treeHost(['$9\t\t_tw-ab12', '$1\t1\tapi', '$7\t3\tdocs', '$4\t2\tweb'], {}, tmux);
  await runAction(host, { op: 'orderSpaces', sessions: ['$7', '$1', '$4'] });
  assert.deepEqual(tmux, [
    ['set-option', '-t', '$7', '@space_num', '1', ';', 'set-option', '-t', '$1', '@space_num', '2', ';', 'set-option', '-t', '$4', '@space_num', '3'],
  ]);
});

test('an order already in place sends nothing to tmux', async () => {
  const tmux: string[][] = [];
  // Numbered docs, web, api; tmux lists them by name. Without numbers, by session id.
  const host = treeHost(['$1\t3\tapi', '$7\t1\tdocs', '$4\t2\tweb'], { $3: ['@4\t1', '@9\t2'] }, tmux);
  await runAction(host, { op: 'orderSpaces', sessions: ['$7', '$4', '$1'] });
  await runAction(treeHost(['$4\t\tweb', '$1\t\tzeta'], {}, tmux), { op: 'orderSpaces', sessions: ['$1', '$4'] });
  await runAction(host, { op: 'orderWindows', session: '$3', windows: ['@4', '@9'] });
  assert.deepEqual(tmux, []);
});

test('an order that no longer matches the machine is refused, and nothing changes', async () => {
  const tmux: string[][] = [];
  const host = treeHost(['$1\t1\tapi', '$7\t3\tdocs', '$4\t2\tweb'], { $3: ['@4\t1', '@9\t2', '@2\t3'] }, tmux);
  for (const sessions of [['$7', '$1'], ['$7', '$1', '$4', '$8'], ['$7', '$1', '$1']])
    await assert.rejects(runAction(host, { op: 'orderSpaces', sessions }), /La lista de espacios ha cambiado/);
  for (const windows of [['@9', '@4'], ['@9', '@4', '@2', '@6'], ['@9', '@9', '@2']])
    await assert.rejects(runAction(host, { op: 'orderWindows', session: '$3', windows }), /La lista de ventanas ha cambiado/);
  assert.deepEqual(tmux, []);
});

test('a malformed id is refused before tmux is asked anything', async () => {
  const host = treeHost([], {}, []);
  await assert.rejects(runAction(host, { op: 'orderSpaces', sessions: ['$1', 'x; kill-server'] }), /inválido/);
  await assert.rejects(runAction(host, { op: 'orderWindows', session: '$3', windows: ['@1', '%2'] }), /inválido/);
  await assert.rejects(runAction(host, { op: 'orderWindows', session: 'web', windows: ['@1'] }), /inválido/);
  assert.deepEqual(host.asked, []);
});

/** A machine whose kit update prints `out` (what install.sh and the kit script say), and the scripts it was given. */
function kitHost(out: string, scripts: string[]): HostMonitor {
  const shell = async (script: string) => {
    scripts.push(script);
    return out;
  };
  const run = async () => '';
  return { name: 'Prueba', hostConfig: {}, exec: { shell, run }, forgetKit: () => {} } as unknown as HostMonitor;
}

test('a kit update keeps the folder where the kit put the browser extension, and tells the panel only what install.sh said', async () => {
  const NEW = '/home/ana/.local/share/tmux-web-bridge/browser-extension';
  const OLD = '/home/ana/.local/share/tmux-web-bridge/trello-extension';
  const out = `TWB_KIT_DIR=/home/ana/tmux-web-bridge\n› La extensión de Trello ahora es la extensión de twb, en ${NEW}.\nTWB_BROWSER_EXTENSION_DIR=${NEW}\n`;
  const saved: (string | null)[] = [];
  const scripts: string[] = [];
  const machine = { folders: [], command: 'claude', browserExtension: OLD, saveBrowserExtension: (dir: string | null) => saved.push(dir) };
  const res = await runAction(kitHost(out, scripts), { op: 'updateKit' }, '1.40.0', machine);
  assert.deepEqual(saved, [NEW]);
  assert.deepEqual(res, { version: '1.40.0', changes: `› La extensión de Trello ahora es la extensión de twb, en ${NEW}.` });
  assert.match(scripts[0] ?? '', /--browser-extension/);

  // Already in its folder: nothing to keep. Turned off: the kit is not asked for it, and a line it prints is not taken.
  await runAction(kitHost(out, []), { op: 'updateKit' }, '1.40.0', { ...machine, browserExtension: NEW });
  await runAction(kitHost(out, scripts), { op: 'updateKit' }, '1.40.0', { ...machine, browserExtension: undefined });
  assert.deepEqual(saved, [NEW]);
  assert.doesNotMatch(scripts[1] ?? '', /--browser-extension/);
});

test('renaming a window by hand, or giving it back its automatic name, makes a generated title the owner’s', async () => {
  const tmux: string[][] = [];
  const host = fakeHost('/nonexistent', tmux);
  const machine = { folders: [], command: 'claude' };
  await runAction(host, { op: 'renameWindow', window: '@4', name: 'login' }, null, machine);
  await runAction(host, { op: 'renameWindow', window: '@4', name: '' }, null, machine);
  // Pins the tmux command lines (the kit's refresh aside): each change of name also drops @name_auto.
  const [named, automatic] = tmux.filter((a) => a[0] !== 'if-shell').map((a) => a.join(' '));
  assert.match(named, /rename-window -t @4 -- login ; .*set-option -w -t @4 -u @name_auto/);
  assert.match(automatic, /set-option -w -t @4 -u @name_pinned ; .*set-option -w -t @4 -u @name_auto/);
});

/** A machine's list kept as the hub's settings keep it. */
function keptMachine(folders: SavedFolder[]) {
  const machine = { folders, command: '', save: (next: SavedFolder[]) => void (machine.folders = sanitizeFolderList(next)!) };
  return machine;
}

/** The folder and the name of the space each new-session asked tmux for. */
const spacesMade = (tmux: string[][]) => tmux.filter((a) => a[0] === 'new-session').map((a) => ({ name: a[a.indexOf('-s') + 1], dir: a[a.indexOf('-c') + 1] }));

test(
  'addFolder: a folder ending in spaces goes in as itself, beside its sibling, and opens there',
  withHome(async (home) => {
    for (const d of ['end', 'end  ']) mkdirSync(join(home, d));
    const tmux: string[][] = [];
    const host = fakeHost(home, tmux);
    const machine = keptMachine([{ name: 'end', path: join(home, 'end') }]);
    const path = join(home, 'end  ');

    const added = await runAction(host, { op: 'addFolder', path }, null, machine);

    assert.deepEqual(added, { name: 'end  ', folder: path });
    assert.deepEqual(machine.folders, [{ name: 'end', path: join(home, 'end') }, { name: 'end  ', path }]);
    await runAction(host, { op: 'openProject', folder: path }, null, machine);
    assert.deepEqual(spacesMade(tmux), [{ name: 'end  ', dir: path }]);
  }),
);

test(
  'addFolder: a folder ending in spaces inside one with subfolders is answered as that one of them',
  withHome(async (home) => {
    for (const d of ['p/end', 'p/end  ']) mkdirSync(join(home, d), { recursive: true });
    const machine = keptMachine([{ name: 'p', path: join(home, 'p'), subfolders: true }]);

    const added = await runAction(fakeHost(home), { op: 'addFolder', path: join(home, 'p/end  ') }, null, machine);

    assert.deepEqual(added, { name: 'end  ', folder: join(home, 'p'), sub: 'end  ' });
  }),
);

test(
  'createFolder: inside a folder ending in spaces, the new one is made there and not in its sibling',
  withHome(async (home) => {
    for (const d of ['end', 'end  ']) mkdirSync(join(home, d));
    const tmux: string[][] = [];
    const machine = keptMachine([]);

    await runAction(fakeHost(home, tmux), { op: 'createFolder', parent: join(home, 'end  '), name: 'blog' }, null, machine);

    assert.equal(existsSync(join(home, 'end  ', 'blog')), true);
    assert.equal(existsSync(join(home, 'end', 'blog')), false);
    assert.deepEqual(spacesMade(tmux), [{ name: 'blog', dir: join(home, 'end  ', 'blog') }]);
  }),
);

test(
  'a name typed with stray spaces makes a folder without them, with createFolder or with openProject and create',
  withHome(async (home) => {
    mkdirSync(join(home, 'p'));
    const tmux: string[][] = [];
    const host = fakeHost(home, tmux);
    const machine = keptMachine([{ name: 'p', path: join(home, 'p'), subfolders: true }]);

    await runAction(host, { op: 'createFolder', parent: join(home, 'p'), name: '  blog  ' }, null, machine);
    await runAction(host, { op: 'openProject', folder: join(home, 'p'), sub: ' shop ', create: true }, null, machine);

    // Outside a folder with subfolders it goes into the host's folders, under that name.
    await runAction(host, { op: 'createFolder', parent: home, name: '  loose  ' }, null, machine);

    assert.deepEqual(readdirSync(join(home, 'p')).sort(), ['blog', 'shop']);
    assert.deepEqual(machine.folders[1], { name: 'loose', path: join(home, 'loose') });
    assert.deepEqual(spacesMade(tmux).map((s) => s.name), ['blog', 'shop', 'loose']);
  }),
);

// Closing against a real tmux: what still runs after a kill in the same tmux command, and what tmux
// shows of a script that fails, are tmux's own rules, which a fake tmux cannot answer for.

/** The tmux of this machine, if it has one: without it, these tests are skipped. */
function findTmux(): string | null {
  try {
    return execFileSync('/bin/sh', ['-c', 'command -v tmux'], { encoding: 'utf8' }).trim() || null;
  } catch {
    return null;
  }
}

const realTmux = findTmux();
const needsTmux = { skip: !realTmux && 'no tmux here' };
const repo = fileURLToPath(new URL('../../', import.meta.url)).replace(/\/$/, '');
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function until(done: () => boolean): Promise<void> {
  for (let i = 0; i < 100 && !done(); i++) await sleep(50);
}

/** The three ways the panel closes something, each aimed at what `ids` names. */
const CLOSES: ((ids: { session: string; window: string; pane: string }) => ActionOp)[] = [
  (ids) => ({ op: 'killSession', session: ids.session }),
  (ids) => ({ op: 'killWindow', window: ids.window }),
  (ids) => ({ op: 'killPane', pane: ids.pane }),
];

/**
 * A tmux server of its own with the space «shop», and tmux-resurrect's folder with a save and
 * «last». With `kit`, as the kit of that clone leaves a server: @twb_kit_dir, exit-empty off and
 * tmux-continuum restoring at start. Without it, tmux as it comes.
 */
async function tmuxMachine(kit?: string) {
  // In /tmp and not in $TMPDIR: a tmux socket path holds about 100 characters.
  const dir = mkdtempSync('/tmp/twb-close-');
  const wrapper = join(dir, 'tmux');
  // Never the developer's server (TMUX unset, its own TMUX_TMPDIR and socket), home or ~/.tmux.conf.
  writeFileSync(wrapper, `#!/bin/sh\nunset TMUX TMUX_PANE\nexport TMUX_TMPDIR=${dir} HOME=${dir} SHELL=/bin/sh\nexec ${realTmux} -f /dev/null "$@"\n`, { mode: 0o755 });
  const config: HostConfig = { id: 'dev-box', name: 'dev-box', local: true, sshOptions: [], tmux: wrapper, socketArgs: ['-S', join(dir, 's')] };
  const exec = new TmuxExec(config, {} as Config);
  const tmux = async (...args: string[]) => (await exec.run(args)).trim();
  const resurrect = join(dir, 'resurrect');
  mkdirSync(resurrect);
  writeFileSync(join(resurrect, 'save.txt'), 'saved');
  symlinkSync('save.txt', join(resurrect, 'last'));
  const open = async (name: string) => {
    await tmux('new-session', '-d', '-s', name);
    const [session, window, pane] = (await tmux('display-message', '-p', '-t', `=${name}:`, '#{session_id} #{window_id} #{pane_id}')).split(' ');
    return { session, window, pane };
  };
  const shop = await open('shop');
  if (kit) {
    await tmux('set-option', '-s', 'exit-empty', 'off');
    await tmux('set-option', '-g', '@twb_kit_dir', kit);
    await tmux('set-option', '-g', '@resurrect-dir', resurrect);
    await tmux('set-option', '-g', '@continuum-restore', 'on');
  }
  return {
    shop,
    open,
    tmux,
    host: { name: 'dev-box', hostConfig: config, exec } as unknown as HostMonitor,
    spaces: async () => (await exec.run(['list-sessions', '-F', '#{session_name}']).catch(() => '')).split('\n').filter(Boolean),
    hasLast: () => lstatSync(join(resurrect, 'last'), { throwIfNoEntry: false }) !== undefined,
    save: () => readFileSync(join(resurrect, 'save.txt'), 'utf8'),
    end: async () => {
      await exec.run(['kill-server']).catch(() => {});
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

test('closing the last space, window or pane from the panel forgets the save', needsTmux, async () => {
  for (const close of CLOSES) {
    const machine = await tmuxMachine(repo);
    try {
      const op = close(machine.shop);
      await runAction(machine.host, op);
      await until(() => !machine.hasLast());

      assert.deepEqual(await machine.spaces(), [], op.op);
      assert.equal(machine.hasLast(), false, op.op);
      assert.equal(machine.save(), 'saved', op.op);
    } finally {
      await machine.end();
    }
  }
});

test('a kit that cannot forget the save closes as before, with no error on its screen', needsTmux, async () => {
  // An older kit's tmux-spaces.sh: it exits 2 on a verb it does not know.
  const kit = mkdtempSync('/tmp/twb-oldkit-');
  const calls = join(kit, 'calls');
  mkdirSync(join(kit, 'host-kit'));
  writeFileSync(join(kit, 'host-kit', 'tmux-spaces.sh'), `#!/bin/sh\necho "$1" >> ${calls}\necho 'uso: tmux-spaces.sh' >&2\nexit 2\n`, { mode: 0o755 });
  const called = () => (existsSync(calls) ? readFileSync(calls, 'utf8') : '');
  try {
    for (const close of CLOSES) {
      rmSync(calls, { force: true });
      const machine = await tmuxMachine(kit);
      try {
        const op = close(await machine.open('my-app'));
        await runAction(machine.host, op);
        await until(() => called() !== '');
        await sleep(200);

        assert.equal(called(), 'closed\n', op.op);
        assert.deepEqual(await machine.spaces(), ['shop'], op.op);
        // What a failed run-shell says is shown over the pane, which goes into a view mode.
        assert.equal(await machine.tmux('display-message', '-p', '-t', machine.shop.pane, '#{pane_in_mode}'), '0', op.op);

        // And the last one, after which that server has nothing to show it on.
        await runAction(machine.host, close(machine.shop));
        assert.deepEqual(await machine.spaces(), [], op.op);
      } finally {
        await machine.end();
      }
    }
  } finally {
    rmSync(kit, { recursive: true, force: true });
  }
});

test('a machine without the kit closes its spaces with no error, the last one too', needsTmux, async () => {
  for (const close of CLOSES) {
    const machine = await tmuxMachine();
    try {
      const op = close(await machine.open('my-app'));
      await runAction(machine.host, op);
      await sleep(200);
      assert.equal(await machine.tmux('display-message', '-p', '-t', machine.shop.pane, '#{pane_in_mode}'), '0', op.op);

      // With tmux's own exit-empty, the server ends with its last space, in the middle of the command.
      await runAction(machine.host, close(machine.shop));
      assert.deepEqual(await machine.spaces(), [], op.op);
    } finally {
      await machine.end();
    }
  }
});

test('a close that fails still fails, and forgets nothing', needsTmux, async () => {
  const machine = await tmuxMachine(repo);
  try {
    // The space ended on its own, so its save stays; the panel had not read that yet.
    await machine.tmux('kill-session', '-t', '=shop');
    for (const close of CLOSES) {
      const op = close({ session: '$999', window: '@999', pane: '%999' });
      // With no sessions at all, tmux does not even get to look for the target.
      await assert.rejects(runAction(machine.host, op), /can't find|no current target/, op.op);
    }
    await sleep(500);

    assert.equal(machine.hasLast(), true);
  } finally {
    await machine.end();
  }
});
