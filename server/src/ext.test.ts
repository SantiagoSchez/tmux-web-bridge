import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import type { HostInfo, SavedFolder, TrelloCard } from '../../shared/types.js';
import { itemWorktreeName, runWorktreeName, WORKTREE_MAX, worktreeNameProblem, worktreeWindowName } from '../../shared/worktree.js';
import { AccessTokenStore } from './access-tokens.js';
import { Automations } from './automations.js';
import { ScheduledMessages } from './scheduled.js';
import { dictationOffer, extTargets, hostTargets, launchTask as startTask, renameInstruction, targetFolder, taskCommand, taskWindowName, withInstructions, withMachineAgent } from './tasks.js';
import { kitAtLeast } from './kit.js';
import { shellWord } from '../../shared/shell.js';
import type { HostMonitor } from './host.js';
import { environmentScript } from './tmux-env.js';

function tempDir(prefix: string): string {
  return realpathSync(mkdtempSync(join(tmpdir(), prefix)));
}

test('a card name becomes a short window name of one line', () => {
  assert.equal(taskWindowName('  Arreglar\nel   login  '), 'Arreglar el login');
  assert.equal(taskWindowName('Una tarjeta con un nombre bastante largo de verdad'), 'Una tarjeta con un nombre bas…');
  assert.equal([...taskWindowName('🐛'.repeat(40))].length, 30);
  assert.equal(taskWindowName(undefined), '');
  assert.equal(taskWindowName(42), '');
});

/** What the shell makes of a word: the argument it hands to the program. */
function shellArg(shell: string, word: string): Promise<string> {
  return new Promise((resolve, reject) =>
    execFile(shell, ['-c', `printf %s ${word}`], (err, out) => (err ? reject(err) : resolve(out))),
  );
}

test('the prompt reaches claude as one argument, as is', async () => {
  const texts = ['Haz la tarjeta https://trello.com/c/abc', "it's $HOME `id` \"x\" \\n ; & | *", 'dos\nlíneas\tcon tab', "mezcla 'comillas'\ny \\barras\\"];
  const shells = ['/bin/bash', '/bin/zsh'].filter((s) => {
    try {
      statSync(s);
      return true;
    } catch {
      return false;
    }
  });
  assert.ok(shells.length, 'hace falta bash o zsh');
  for (const shell of shells) for (const t of texts) assert.equal(await shellArg(shell, shellWord(t)), t, `${shell}: ${JSON.stringify(t)}`);
  assert.equal(shellWord('sin nada raro'), "'sin nada raro'");
  assert.ok(shellWord('a\nb').startsWith("$'"));
});

test('a task runs the machine command when it is claude, and plain claude otherwise', () => {
  assert.equal(taskCommand({ command: 'claude', skipPermissions: false, prompt: 'hola' }), "claude --permission-mode auto 'hola'");
  assert.equal(taskCommand({ command: 'claude --model opus', skipPermissions: true, prompt: 'hola' }), "claude --model opus --dangerously-skip-permissions 'hola'");
  assert.equal(taskCommand({ command: '', skipPermissions: false, prompt: 'hola' }), "claude --permission-mode auto 'hola'");
  assert.equal(taskCommand({ command: 'nvim', skipPermissions: false, prompt: 'hola' }), "claude --permission-mode auto 'hola'");
  // A folder to trust reaches Antigravity's line, and Claude Code's stays as it is.
  assert.equal(taskCommand({ command: 'agy', skipPermissions: false, prompt: 'hola', trust: '/tmp/twb-tmp/k3f9' }), `agy --mode auto --settings '{"trustedWorkspaces":["/tmp/twb-tmp/k3f9"]}' -i 'hola'`);
  assert.equal(taskCommand({ command: 'claude', skipPermissions: false, prompt: 'hola', trust: '/tmp/twb-tmp/k3f9' }), "claude --permission-mode auto 'hola'");
});

test('a task starts the agent asked for, with its own command unless the machine command starts it', () => {
  assert.equal(taskCommand({ command: 'claude --model opus', agent: 'agy', skipPermissions: false, prompt: 'hola' }), "agy --mode auto -i 'hola'");
  assert.equal(taskCommand({ command: 'agy', agent: 'claude', skipPermissions: false, prompt: 'hola' }), "claude --permission-mode auto 'hola'");
  assert.equal(taskCommand({ command: 'agy --model fast', skipPermissions: true, prompt: 'hola' }), "agy --model fast --dangerously-skip-permissions -i 'hola'");
  assert.equal(taskCommand({ command: 'nvim', agent: 'agy', skipPermissions: false, prompt: '' }), 'agy --mode auto');
});

test('a task of agy in a worktree never gets --worktree: the hub prepares it', () => {
  assert.equal(taskCommand({ command: 'agy', skipPermissions: false, prompt: 'hola', worktree: '142-login' }), "agy --mode auto -i 'hola'");
  assert.equal(taskCommand({ command: 'agy', skipPermissions: false, prompt: 'hola', worktree: '142-login', cd: '/r/w' }), "cd '/r/w' && agy --mode auto -i 'hola'");
});

test('a task in a worktree starts claude with --worktree, with or without a prompt', () => {
  assert.equal(taskCommand({ command: 'claude', skipPermissions: false, prompt: 'hola', worktree: '142-login' }), "claude --permission-mode auto --worktree '142-login' 'hola'");
  assert.equal(taskCommand({ command: 'claude', skipPermissions: true, prompt: '', worktree: 'feat/x' }), "claude --dangerously-skip-permissions --worktree 'feat/x'");
});

test('a task in a worktree the hub made goes into it first, without --worktree', () => {
  assert.equal(taskCommand({ command: 'claude', skipPermissions: false, prompt: 'hola', cd: "/r/it's/.claude/worktrees/feat-x" }), "cd '/r/it'\\''s/.claude/worktrees/feat-x' && claude --permission-mode auto 'hola'");
  assert.equal(taskCommand({ command: 'claude', skipPermissions: true, prompt: '', cd: '/r/w' }), "cd '/r/w' && claude --dangerously-skip-permissions");
});

test('a work item worktree: bugfix/ with a bug, fix or issue label, feature/ otherwise, then its number and title', () => {
  const item = (title: string, ...labels: string[]) => ({ number: 142, title, labels: labels.map((l) => ({ name: l })) });
  assert.equal(itemWorktreeName(item('Arreglar el login del móvil')), 'feature/142-arreglar-el-login-del-movil');
  assert.equal(itemWorktreeName(item('Login', 'Frontend', '')), 'feature/142-login');
  assert.equal(itemWorktreeName(item('Login', 'Debugging')), 'feature/142-login');
  assert.equal(itemWorktreeName(item('Login', 'Hotfix')), 'feature/142-login');
  for (const label of ['bug', 'Bug', 'BUGS', 'Bug crítico', 'issue', 'Issues', 'Íssue', 'Bugfix', 'bugfixes', 'Fix', 'fixes']) {
    assert.equal(itemWorktreeName(item('Login', 'Frontend', label)), 'bugfix/142-login', label);
  }
  assert.equal(itemWorktreeName({ title: '¡Hola!' }), 'feature/hola');
  assert.equal(itemWorktreeName({ title: 'Factura de diciembre' }), 'feature/factura-de-diciembre');
  assert.equal(itemWorktreeName({ title: '¡!' }), 'feature/tarea');
  assert.equal(itemWorktreeName({ number: 9, title: '¡!' }), 'feature/9');
  const long = itemWorktreeName({ number: 7, title: 'una tarjeta con un título larguísimo que no cabe entero en el nombre de un worktree', labels: [{ name: 'bug' }] });
  assert.ok(long.length <= WORKTREE_MAX && long.startsWith('bugfix/7-una-tarjeta') && !long.endsWith('-'), long);
  assert.equal(worktreeNameProblem(long), null);
});

test('a GitHub issue labelled as a bug, and one without labels, as the spec names them', () => {
  assert.equal(itemWorktreeName({ number: 42, title: 'Arreglar el login en móvil', labels: [{ name: 'bug' }] }), 'bugfix/42-arreglar-el-login-en-movil');
  assert.equal(worktreeWindowName('bugfix/42-arreglar-el-login-en-movil'), 'bug/42-arreglar-el-login-en-movil');
  assert.equal(itemWorktreeName({ number: 7, title: 'Añadir exportación a CSV', labels: [] }), 'feature/7-anadir-exportacion-a-csv');
});

test('a work item window: its worktree with feat/ or bug/ for short, any other name as it is', () => {
  assert.equal(worktreeWindowName('feature/142-login'), 'feat/142-login');
  assert.equal(worktreeWindowName('bugfix/142-login'), 'bug/142-login');
  assert.equal(worktreeWindowName('hotfix/142-login'), 'hotfix/142-login');
  assert.equal(worktreeWindowName('142-feature/login'), '142-feature/login');
});

test('worktree names: a run and its date, and what is not valid', () => {
  assert.equal(runWorktreeName('Deps nocturnas', new Date(2026, 10, 12, 18, 0)), 'deps-nocturnas-20261112-1800');
  assert.equal(worktreeNameProblem('142-login'), null);
  assert.equal(worktreeNameProblem('feat/login'), null);
  assert.ok(worktreeNameProblem('con espacios'));
  assert.ok(worktreeNameProblem('a/../b'));
  assert.ok(worktreeNameProblem('x'.repeat(65)));
});

/**
 * What the shell of a window runs for the line typed into it: what the file it reads holds, without
 * what the hub put around it. As that shell would, it removes what says it has not got that far.
 */
function shellRuns(line: string): string {
  const [, dir] = /^ \. '(.*)\/go'$/.exec(line)!;
  const script = readFileSync(`${dir}/go`, 'utf8').split('\n');
  rmSync(`${dir}/go`);
  rmSync(`${dir}/hook`, { force: true });
  return script.slice(1, -2).join('\n').replace(`command rm '${dir}/hook' 2>/dev/null && `, '');
}

/**
 * A host without tmux: shell scripts run here with `home` as $HOME, tmux commands are noted
 * in `tmux` and answered as a server with the spaces of `sessions` would. A line typed into a
 * window is read as its shell would, and what it runs is noted too (see `ran`); its agent then
 * shows as running.
 */
function fakeHost(home: string, tmux: string[][], sessions: { id: string; name: string }[] = [], status: HostInfo['status'] = 'ok'): HostMonitor {
  // As TmuxExec.shell does: the script's stdin is its input, closed when there is none. The temp dir is `home`: nothing of a test lands in the real one.
  const shell = (script: string, _timeout?: number, input?: Buffer) =>
    new Promise<string>((resolve, reject) => {
      // The check of tmux's environment finds a server that lacks nothing: tmux-env.test.ts runs that script.
      if (script === environmentScript('false')) return resolve('tmux-server\trunning\n');
      const child = execFile('/bin/sh', ['-c', script], { env: { PATH: process.env.PATH, HOME: home, TMPDIR: home } }, (err, out) => (err ? reject(err) : resolve(out)));
      child.stdin?.on('error', () => {});
      child.stdin?.end(input ?? '');
    });
  let typed = '';
  const run = async (args: string[]) => {
    tmux.push(args);
    switch (args[0]) {
      case 'send-keys':
        if (args[3] === '-l') typed = args[4];
        else tmux.push(['shell-runs', shellRuns(typed)]);
        return '';
      case 'list-sessions':
        return sessions.map((s) => `${s.id}\t${s.name}`).join('\n');
      case 'new-session':
        // A temporary space asks for the window too.
        return args.includes('#{session_id} #{window_id} #{pane_id}') ? '$9 @7 %20\n' : '$9 %20\n';
      case 'new-window':
        return args.includes('#{window_id} #{pane_id}') ? '@8 %21\n' : '%21\n';
      case 'display-message':
        if (args.at(-1)!.includes('#{pane_current_command}')) return `${args[3]}\t0\tclaude\t\t\n`;
        if (args.includes('#{pane_current_path}')) return `${home}/espacio\n`;
        const pid = args.at(-1)!.includes('#{pid}') ? '4242\t' : '';
        return args.includes('%20') ? `@7\t${pid}la ##tarjeta\n` : `@8\t${pid}la tarjeta\n`;
      default:
        return '';
    }
  };
  const snapshot: HostInfo = {
    id: 'mac',
    name: 'Mac',
    status,
    sessions: sessions.map((s) => ({ id: s.id, name: s.name, num: null, icon: '', attached: 0, created: 0, windows: [] })),
  };
  return { id: 'mac', name: 'Mac', hostConfig: {}, snapshot, exec: { shell, run, runFormat: run, tmuxCommand: 'false' }, on: () => {} } as unknown as HostMonitor;
}

function withHome(fn: (home: string) => Promise<void>): () => Promise<void> {
  return async () => {
    const home = tempDir('twb-home-');
    try {
      await fn(home);
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  };
}

const keys = (tmux: string[][]) => tmux.filter((a) => a[0] === 'send-keys').map((a) => a.slice(3));
/** What the shells of the windows ran, in order. */
const ran = (tmux: string[][]) => tmux.filter((a) => a[0] === 'shell-runs').map((a) => a[1]);

/** As the real one, on a clock that runs ahead: the second an agent is watched passes at once. */
function launchTask(...[host, machine, req, opts]: Parameters<typeof startTask>) {
  let now = 0;
  return startTask(host, machine, req, { clock: { now: () => now, sleep: async (ms) => void (now += ms) }, ...opts });
}

test(
  'a folder without a space gets one, and the task goes in its first window, named and pinned',
  withHome(async (home) => {
    mkdirSync(join(home, 'Proyectos/twb'), { recursive: true });
    const tmux: string[][] = [];
    const folders: SavedFolder[] = [{ name: 'Proyectos', path: '~/Proyectos', subfolders: true }];
    const res = await launchTask(fakeHost(home, tmux), { folders, command: 'claude' }, {
      target: { folder: '~/Proyectos', sub: 'twb' },
      prompt: 'Haz la tarjeta https://trello.com/c/abc',
      name: 'la #tarjeta',
    });
    const created = tmux.find((a) => a[0] === 'new-session')!;
    assert.deepEqual(created.slice(-4), ['-c', join(home, 'Proyectos/twb'), '-n', 'la ##tarjeta']);
    assert.ok(tmux.some((a) => a.join(' ') === 'set-option -w -t %20 @name_pinned 1'));
    // Not a card's or an issue's task: its name is the hub's, so the first prompt titles it (before Claude starts).
    const marked = tmux.findIndex((a) => a.join(' ') === 'set-option -w -t %20 @name_auto 1');
    assert.ok(marked >= 0 && marked < tmux.findIndex((a) => a[0] === 'send-keys'));
    assert.ok(!tmux.some((a) => a[0] === 'new-window'));
    // Only a short line that reads it is typed.
    const [[, typed], ...then] = keys(tmux);
    assert.match(typed, /^ \. '.*\/twb-start\.\w+\/go'$/);
    assert.deepEqual(then, [['Enter']]);
    assert.deepEqual(ran(tmux), ["claude --permission-mode auto 'Haz la tarjeta https://trello.com/c/abc'"]);
    assert.deepEqual(res, { host: 'mac', hostName: 'Mac', session: '$9', space: 'twb', window: '@7', windowName: 'la ##tarjeta', pane: '%20', createdSpace: true });
  }),
);

test(
  'a folder with its space open gets a new window there, in the folder',
  withHome(async (home) => {
    mkdirSync(join(home, 'Proyectos/twb'), { recursive: true });
    const tmux: string[][] = [];
    const folders: SavedFolder[] = [{ name: 'twb', path: '~/Proyectos/twb' }];
    const res = await launchTask(fakeHost(home, tmux, [{ id: '$3', name: 'twb' }]), { folders, command: 'claude' }, {
      target: { folder: '~/Proyectos/twb' },
      prompt: 'hola',
      name: 'Tarjeta',
      skipPermissions: true,
    });
    assert.ok(!tmux.some((a) => a[0] === 'new-session'));
    assert.deepEqual(tmux.find((a) => a[0] === 'new-window'), ['new-window', '-P', '-F', '#{pane_id}', '-t', '$3:', '-c', join(home, 'Proyectos/twb'), '-n', 'Tarjeta']);
    assert.equal(ran(tmux)[0], "claude --dangerously-skip-permissions 'hola'");
    assert.equal(res.createdSpace, false);
    assert.equal(res.session, '$3');
    assert.equal(res.pane, '%21');
  }),
);

test(
  'a task whose folder is gone opens nothing, although its space is open',
  withHome(async (home) => {
    mkdirSync(join(home, 'Proyectos'));
    const tmux: string[][] = [];
    const folders: SavedFolder[] = [{ name: 'shop', path: '~/shop' }, { name: 'Proyectos', path: '~/Proyectos', subfolders: true }];
    const host = fakeHost(home, tmux, [{ id: '$3', name: 'shop' }, { id: '$4', name: 'blog' }]);
    const launch = (target: { folder: string; sub?: string }) => launchTask(host, { folders, command: 'claude' }, { target, prompt: 'hola', name: 'Tarjeta' });
    // The words of a launch with no space open, not a window in whatever folder the space is in.
    await assert.rejects(launch({ folder: '~/shop' }), { message: 'La carpeta ~/shop no está en Mac' });
    await assert.rejects(launch({ folder: '~/Proyectos', sub: 'blog' }), { message: 'No existe la carpeta ~/Proyectos/blog' });
    assert.deepEqual(tmux.filter((a) => a[0] !== 'list-sessions'), []);
  }),
);

test(
  'an open space with a folder gets a new window in that folder',
  withHome(async (home) => {
    mkdirSync(join(home, 'Proyectos/blog'), { recursive: true });
    const tmux: string[][] = [];
    const folders: SavedFolder[] = [{ name: 'Proyectos', path: '~/Proyectos', subfolders: true }];
    const host = fakeHost(home, tmux, [{ id: '$3', name: 'twb' }]);
    const res = await launchTask(host, { folders, command: 'claude' }, { target: { session: '$3', folder: '~/Proyectos', sub: 'blog' }, prompt: 'hola', name: 'Tarjeta' });
    assert.ok(!tmux.some((a) => a[0] === 'new-session'));
    assert.deepEqual(tmux.find((a) => a[0] === 'new-window'), ['new-window', '-P', '-F', '#{window_id} #{pane_id}', '-t', '$3:', '-c', join(home, 'Proyectos/blog'), '-n', 'Tarjeta']);
    assert.equal(ran(tmux)[0], "claude --permission-mode auto 'hola'");
    assert.deepEqual([res.session, res.space, res.createdSpace], ['$3', 'twb', false]);
    await assert.rejects(launchTask(host, { folders, command: 'claude' }, { target: { session: '$3', folder: '~/Proyectos', sub: 'nuevo' }, prompt: 'x' }), /No existe la carpeta/);
    await assert.rejects(launchTask(host, { folders, command: 'claude' }, { target: { session: '$3', folder: '/etc' }, prompt: 'x' }), /no está entre las de Mac/);
  }),
);

test(
  'an open space gets a new window; without a name, the kit names it',
  withHome(async (home) => {
    const tmux: string[][] = [];
    const res = await launchTask(fakeHost(home, tmux, [{ id: '$3', name: 'otro' }]), { folders: [], command: '' }, { target: { session: '$3' }, prompt: 'hola' });
    assert.deepEqual(tmux.find((a) => a[0] === 'new-window'), ['new-window', '-P', '-F', '#{pane_id}', '-t', '$3:', '-c', '#{pane_current_path}']);
    assert.ok(!tmux.some((a) => a[0] === 'set-option'));
    assert.equal(ran(tmux)[0], "claude --permission-mode auto 'hola'");
    assert.equal(res.space, 'otro');
  }),
);

// ---------------------------------------------------------------- a task in a temporary folder

/** The account file the trust of Claude Code writes on the fake host (its HOME is `home`), or null. */
const accountFile = (home: string) => (existsSync(join(home, '.claude.json')) ? JSON.parse(readFileSync(join(home, '.claude.json'), 'utf8')) : null);

test(
  'a task in the temporary folder opens a new space tmp-xxxx in a new folder, marked, trusts it for Claude Code and starts the task with its instruction',
  withHome(async (home) => {
    const tmux: string[][] = [];
    const host = fakeHost(home, tmux);
    host.snapshot.kit = '1.57.0';
    const run = host.exec.run.bind(host.exec);
    let trustedWhenTyped: unknown = 'never typed';
    host.exec.run = async (args: string[]) => {
      if (args[0] === 'send-keys') trustedWhenTyped = accountFile(home);
      return run(args);
    };
    const prompt = 'Revisa el correo https://mail.example.com/m/abc';
    const item = { kind: 'mail' as const, title: 'Factura de diciembre' };
    const res = await launchTask(host, { folders: [], command: 'claude' }, { target: { temp: true }, prompt, name: 'Factura de diciembre', skipPermissions: true }, { item: Promise.resolve(item) });
    const [suffix] = readdirSync(join(home, 'twb-tmp'));
    const dir = join(home, 'twb-tmp', suffix);
    assert.match(suffix, /^[a-z0-9]{4}$/);
    // A new space in the new folder, marked for TempFolders; no other window or space is opened.
    assert.deepEqual(tmux.find((a) => a[0] === 'new-session'), ['new-session', '-d', '-E', '-P', '-F', '#{session_id} #{window_id} #{pane_id}', '-s', `tmp-${suffix}`, '-c', dir]);
    assert.deepEqual(tmux.find((a) => a[0] === 'set-option' && a.includes('@twb_temp')), ['set-option', '-w', '-t', '@7', '@twb_temp', dir]);
    assert.ok(!tmux.some((a) => a[0] === 'new-window'));
    // The window takes the task's title and keeps it, as a task in a folder does; the agent renames it later.
    assert.ok(tmux.some((a) => a.join(' ') === 'rename-window -t %20 Factura de diciembre'));
    assert.ok(tmux.some((a) => a.join(' ') === 'set-option -w -t %20 @name_pinned 1'));
    assert.ok(!tmux.some((a) => a.includes('@name_auto')));
    // Claude Code was trusted, in twb's folder, before the line was typed.
    const parent = join(home, 'twb-tmp');
    assert.deepEqual(trustedWhenTyped, { projects: { [parent]: { hasTrustDialogAccepted: true } } });
    const commands = ran(tmux);
    assert.equal(commands.length, 1);
    const prefix = 'claude --dangerously-skip-permissions ';
    assert.ok(commands[0].startsWith(prefix) && !commands[0].includes('--settings'), commands[0]);
    assert.equal(await shellArg('/bin/bash', commands[0].slice(prefix.length)), `${renameInstruction(item)}\n\n${prompt}`);
    assert.deepEqual(res, { host: 'mac', hostName: 'Mac', session: '$9', space: `tmp-${suffix}`, window: '@7', windowName: 'la ##tarjeta', pane: '%20', createdSpace: true });
  }),
);

test(
  'a task in the temporary folder with Antigravity gets --settings with its folder, with its prompt and instruction, and touches no account file',
  withHome(async (home) => {
    const tmux: string[][] = [];
    const host = fakeHost(home, tmux);
    host.snapshot.kit = '1.57.0';
    const item = { kind: 'github' as const, title: 'Arreglar el login en móvil' };
    await launchTask(host, { folders: [], command: 'claude' }, { target: { temp: true }, prompt: 'Haz el issue', name: 'Arreglar el login', agent: 'agy' }, { item: Promise.resolve(item) });
    const [suffix] = readdirSync(join(home, 'twb-tmp'));
    const dir = join(home, 'twb-tmp', suffix);
    const command = ran(tmux)[0];
    const prefix = `agy --mode auto --settings '{"trustedWorkspaces":["${dir}"]}' -i `;
    assert.ok(command.startsWith(prefix), command);
    assert.equal(await shellArg('/bin/bash', command.slice(prefix.length)), `${renameInstruction(item)}\n\nHaz el issue`);
    assert.equal(accountFile(home), null);
  }),
);

test(
  'a task in the temporary folder needs no folder of the machine, and without a name leaves the window as tmux named it; a hub-named one is marked as a generated title',
  withHome(async (home) => {
    const tmux: string[][] = [];
    await launchTask(fakeHost(home, tmux), { folders: [], command: '' }, { target: { temp: true }, prompt: 'hola' });
    assert.ok(!tmux.some((a) => a[0] === 'rename-window' || a.includes('@name_pinned') || a.includes('@name_auto')));
    assert.match(ran(tmux)[0], /^claude --permission-mode auto 'hola'$/);
    const named: string[][] = [];
    await launchTask(fakeHost(home, named), { folders: [], command: 'claude' }, { target: { temp: true }, prompt: 'hola', name: 'Una #tarea' });
    assert.ok(named.some((a) => a.join(' ') === 'rename-window -t %20 Una ##tarea'));
    assert.ok(named.some((a) => a.join(' ') === 'set-option -w -t %20 @name_auto 1'));
  }),
);

test(
  'a task in the temporary folder is never in a worktree, and opens nothing when it is asked to be',
  withHome(async (home) => {
    const tmux: string[][] = [];
    await assert.rejects(
      launchTask(fakeHost(home, tmux), { folders: [], command: 'claude' }, { target: { temp: true }, prompt: 'hola', worktree: 'feature/12-informe' }),
      /Una tarea en una carpeta temporal no va en un worktree/,
    );
    assert.deepEqual(tmux, []);
    assert.equal(existsSync(join(home, 'twb-tmp')), false);
  }),
);

// ---------------------------------------------------------------- where tasks can go

test(
  'the targets answer each machine as before and, for this hub, tempTasks: true and the agents it launches',
  withHome(async (home) => {
    const mac = fakeHost(home, [], [{ id: '$3', name: 'shop' }]);
    const off = fakeHost(home, [], [], 'error');
    const out = await extTargets([mac, off], () => ({ folders: [], command: 'agy' }), () => ({ running: 0, limit: 10 }));
    assert.equal(out.tempTasks, true);
    // The extension offers only these: pins the ids of the payload.
    assert.deepEqual(out.agents, ['claude', 'agy', 'copilot']);
    assert.deepEqual(out.hosts.map((h) => [h.id, h.status, h.spaces, h.agent]), [['mac', 'ok', [{ id: '$3', name: 'shop', windows: 0 }], 'agy'], ['mac', 'error', [], 'agy']]);
    assert.deepEqual(out.hosts[0].folders, []);
    assert.equal(out.hosts[1].folders, undefined);
    // A machine with no folders is a target of the temporary folder all the same: tempTasks is the hub's, not a machine's.
    assert.deepEqual(Object.keys(out).sort(), ['agents', 'hosts', 'tempTasks']);
  }),
);

test(
  'the targets answer each machine with its tasks in course and its limit, one that does not answer too',
  withHome(async (home) => {
    const mac = fakeHost(home, []);
    const off = fakeHost(home, [], [], 'error');
    const out = await extTargets([mac, off], () => ({ folders: [], command: '' }), (id) => (id === 'mac' ? { running: 4, limit: 4 } : { running: 0, limit: 10 }));
    assert.deepEqual(out.hosts.map((h) => [h.status, h.running, h.limit]), [['ok', 4, 4], ['error', 4, 4]]);
  }),
);

test('the targets offer to dictate to a read and write token with dictation on, with its permit, the recording mode and the shortcut', () => {
  const dir = tempDir('twb-offer-');
  try {
    const tokens = new AccessTokenStore(dir);
    const { entry } = tokens.make('Extensión', 'write');
    const settings = { dictation: true, dictationButton: 'toggle', dictationShortcut: 'ctrl+alt+KeyD' } as const;
    const permit = tokens.dictationPermit(entry.id)!;
    assert.deepEqual(dictationOffer(settings, permit), { permit, button: 'toggle', shortcut: 'ctrl+alt+KeyD' });
    assert.equal(dictationOffer({ ...settings, dictation: false }, permit), undefined);
    assert.equal(dictationOffer(settings, tokens.dictationPermit(tokens.make('Widget', 'read').entry.id)), undefined);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------- a card's task renames its window

const CARD: TrelloCard = {
  id: '6650a1b2c3d4e5f6a7b8c9d0',
  name: 'Permitir reintentar las subidas de vídeo que fallan por timeout',
  url: 'https://trello.com/c/aB3dE6fG',
  shortLink: 'aB3dE6fG',
  idShort: 481,
  idList: 'todo',
  board: { id: 'b1', name: 'Shop' },
  labels: [],
};

test('a card task first asks the agent to rename its window after the card (pins the instruction)', () => {
  assert.equal(
    renameInstruction({ kind: 'trello', title: CARD.name }),
    'Antes de nada, cambia el nombre de la ventana de tmux en la que estás por un resumen del título de esta tarjeta de Trello: ' +
      '«Permitir reintentar las subidas de vídeo que fallan por timeout». Sin el número de la tarjeta y de 30 caracteres como máximo. ' +
      `Ejecuta: tmux rename-window -t "$TMUX_PANE" '<resumen>'`,
  );
});

test('an issue task first asks the agent to rename its window after the issue (pins the instruction)', () => {
  assert.equal(
    renameInstruction({ kind: 'github', title: 'Arreglar el login en móvil' }),
    'Antes de nada, cambia el nombre de la ventana de tmux en la que estás por un resumen del título de este issue de GitHub: ' +
      '«Arreglar el login en móvil». Sin el número del issue y de 30 caracteres como máximo. ' +
      `Ejecuta: tmux rename-window -t "$TMUX_PANE" '<resumen>'`,
  );
});

test('an email task first asks the agent to rename its window after the subject, naming no number (pins the instruction)', () => {
  assert.equal(
    renameInstruction({ kind: 'mail', title: 'Factura de diciembre' }),
    'Antes de nada, cambia el nombre de la ventana de tmux en la que estás por un resumen del título de este correo: ' +
      '«Factura de diciembre». De 30 caracteres como máximo. ' +
      `Ejecuta: tmux rename-window -t "$TMUX_PANE" '<resumen>'`,
  );
});

test('a task written by hand first asks the agent to rename its window after its title (pins the instruction)', () => {
  assert.equal(
    withInstructions('Quita los avisos del build', { kind: 'own', title: 'Quita los avisos del build' }),
    'Antes de nada, cambia el nombre de la ventana de tmux en la que estás por un resumen del título de esta tarea: ' +
      '«Quita los avisos del build». De 30 caracteres como máximo. ' +
      `Ejecuta: tmux rename-window -t "$TMUX_PANE" '<resumen>'` +
      '\n\nQuita los avisos del build',
  );
});

test('a title reaches the instruction on one line, cut when it is very long', () => {
  const title = renameInstruction({ kind: 'github', title: 'dos\nlíneas\tjuntas' });
  assert.ok(title.includes('«dos líneas juntas»'));
  const long = renameInstruction({ kind: 'trello', title: 'x'.repeat(500) });
  const quoted = long.slice(long.indexOf('«') + 1, long.indexOf('»'));
  assert.equal([...quoted].length, 200);
  assert.ok(quoted.endsWith('…'));
});

test('the renaming instruction goes before the prompt, for a task of any origin, and alone when there is no prompt', () => {
  const prompt = 'Haz la tarjeta https://trello.com/c/aB3dE6fG';
  for (const kind of ['trello', 'github', 'mail', 'own'] as const) {
    const item = { kind, title: CARD.name };
    assert.equal(withInstructions(prompt, item), `${renameInstruction(item)}\n\n${prompt}`, kind);
    assert.equal(withInstructions('', item), renameInstruction(item), kind);
  }
});

test('without a card or an issue the prompt goes alone', () => {
  assert.equal(withInstructions('hola', undefined), 'hola');
});

test('a kit version is at least another by its numbers, not by its text', () => {
  assert.equal(kitAtLeast('1.40.0', '1.40.0'), true);
  assert.equal(kitAtLeast('1.100.0', '1.40.0'), true);
  assert.equal(kitAtLeast('v2.0.1', '1.40.0'), true);
  assert.equal(kitAtLeast('1.39.12', '1.40.0'), false);
  assert.equal(kitAtLeast('1.40', '1.40.0'), true);
  assert.equal(kitAtLeast('dev', '1.40.0'), false);
  assert.equal(kitAtLeast(undefined, '1.40.0'), false);
});

test(
  'a launch with a card gives the agent the instruction and then the prompt, in a window named and pinned as before',
  withHome(async (home) => {
    const tmux: string[][] = [];
    const host = fakeHost(home, tmux, [{ id: '$3', name: 'shop' }]);
    host.snapshot.kit = '1.57.0';
    const prompt = 'Haz la tarjeta https://trello.com/c/aB3dE6fG';
    await launchTask(host, { folders: [], command: 'claude' }, { target: { session: '$3' }, prompt, name: 'feat/481-permitir' }, { item: Promise.resolve({ kind: 'trello', title: CARD.name }) });
    assert.deepEqual(tmux.find((a) => a[0] === 'new-window')?.slice(-2), ['-n', 'feat/481-permitir']);
    assert.ok(tmux.some((a) => a.join(' ') === 'set-option -w -t %21 @name_pinned 1'));
    assert.ok(!tmux.some((a) => a.includes('@name_auto')));
    const command = ran(tmux)[0];
    const prefix = 'claude --permission-mode auto ';
    assert.ok(command.startsWith(prefix));
    assert.equal(await shellArg('/bin/bash', command.slice(prefix.length)), `${renameInstruction({ kind: 'trello', title: CARD.name })}\n\n${prompt}`);
  }),
);

test(
  'a launch with an issue gives the agent the GitHub instruction and then the prompt',
  withHome(async (home) => {
    const tmux: string[][] = [];
    const prompt = 'Haz el issue https://github.com/acme/shop/issues/42';
    const item = { kind: 'github' as const, title: 'Arreglar el login en móvil' };
    await launchTask(fakeHost(home, tmux, [{ id: '$3', name: 'shop' }]), { folders: [], command: 'claude' }, { target: { session: '$3' }, prompt }, { item: Promise.resolve(item) });
    const command = ran(tmux)[0];
    const prefix = 'claude --permission-mode auto ';
    const text = await shellArg('/bin/bash', command.slice(prefix.length));
    assert.equal(text, `${renameInstruction(item)}\n\n${prompt}`);
    assert.ok(text.includes('este issue de GitHub: «Arreglar el login en móvil»'));
  }),
);

test(
  'a launch with an email gives the agent the instruction for the subject and then the prompt',
  withHome(async (home) => {
    const tmux: string[][] = [];
    const host = fakeHost(home, tmux, [{ id: '$3', name: 'shop' }]);
    host.snapshot.kit = '1.57.0';
    const prompt = 'Revisa el correo https://mail.example.com/m/abc';
    const item = { kind: 'mail' as const, title: 'Factura de diciembre' };
    await launchTask(host, { folders: [], command: 'claude' }, { target: { session: '$3' }, prompt }, { item: Promise.resolve(item) });
    const command = ran(tmux)[0];
    const text = await shellArg('/bin/bash', command.slice('claude --permission-mode auto '.length));
    assert.equal(text, `${renameInstruction(item)}\n\n${prompt}`);
    assert.ok(text.includes('este correo: «Factura de diciembre»'));
    assert.ok(!text.includes('Sin '));
  }),
);

test(
  'an agy launch of a card or issue gets the same instruction in its -i prompt',
  withHome(async (home) => {
    const tmux: string[][] = [];
    const host = fakeHost(home, tmux, [{ id: '$3', name: 'shop' }]);
    host.snapshot.kit = '1.57.0';
    const item = { kind: 'github' as const, title: 'Arreglar el login en móvil' };
    await launchTask(host, { folders: [], command: 'claude' }, { target: { session: '$3' }, prompt: 'Haz el issue', agent: 'agy' }, { item: Promise.resolve(item) });
    const command = ran(tmux)[0];
    const prefix = 'agy --mode auto -i ';
    assert.ok(command.startsWith(prefix), command);
    assert.equal(await shellArg('/bin/bash', command.slice(prefix.length)), `${renameInstruction(item)}\n\nHaz el issue`);
  }),
);

test(
  'a launch whose card or issue could not be read, or without one, gives the prompt alone',
  withHome(async (home) => {
    for (const opts of [{ item: Promise.resolve(null) }, {}, undefined]) {
      const tmux: string[][] = [];
      await launchTask(fakeHost(home, tmux, [{ id: '$3', name: 'otro' }]), { folders: [], command: 'claude' }, { target: { session: '$3' }, prompt: 'hola' }, opts);
      assert.equal(ran(tmux)[0], "claude --permission-mode auto 'hola'");
    }
  }),
);

test(
  'nothing is launched without a prompt, or somewhere it should not go',
  withHome(async (home) => {
    const tmux: string[][] = [];
    const host = fakeHost(home, tmux, [{ id: '$3', name: 'otro' }]);
    const machine = { folders: [{ name: 'twb', path: '~/twb' }], command: 'claude' };
    await assert.rejects(launchTask(host, machine, { target: { session: '$3' }, prompt: '   ' }), /Falta el prompt/);
    await assert.rejects(launchTask(host, machine, { target: { session: '$3; kill-server' }, prompt: 'x' }), /Espacio inválido/);
    await assert.rejects(launchTask(host, machine, { target: { session: '$4' }, prompt: 'x' }), /ya no está abierto/);
    await assert.rejects(launchTask(host, machine, { target: { folder: '/etc' }, prompt: 'x' }), /no está entre las de Mac/);
    await assert.rejects(launchTask(host, machine, { target: { folder: '~/twb', sub: 'nuevo' }, prompt: 'x' }), /no está entre las de Mac/);
    await assert.rejects(launchTask(host, machine, { target: {} as never, prompt: 'x' }), /Falta el destino/);
    assert.ok(!tmux.some((a) => ['new-session', 'new-window', 'send-keys'].includes(a[0])));
  }),
);

test(
  'targets: open spaces and folders of a machine; a machine down gives only what is known',
  withHome(async (home) => {
    mkdirSync(join(home, 'Proyectos/b'), { recursive: true });
    mkdirSync(join(home, 'Proyectos/a'), { recursive: true });
    const folders: SavedFolder[] = [{ name: 'Proyectos', path: '~/Proyectos', subfolders: true }];
    const up = await hostTargets(fakeHost(home, [], [{ id: '$1', name: 'twb' }]), { folders, command: 'claude' });
    assert.deepEqual(up.spaces, [{ id: '$1', name: 'twb', windows: 0 }]);
    assert.deepEqual(up.folders?.[0].children, ['a', 'b']);
    const down = await hostTargets(fakeHost(home, [], [], 'error'), { folders, command: 'claude' });
    assert.equal(down.folders, undefined);
    assert.equal(down.status, 'error');
  }),
);

test(
  'targets: each machine gives the agent its «Comando al abrir» starts, Claude Code when it starts none',
  withHome(async (home) => {
    const agentOf = async (command: string, status: HostInfo['status'] = 'ok') => (await hostTargets(fakeHost(home, [], [], status), { folders: [], command })).agent;
    assert.equal(await agentOf('claude --model opus'), 'claude');
    assert.equal(await agentOf('/usr/local/bin/agy --model fast'), 'agy');
    assert.equal(await agentOf('nvim'), 'claude');
    assert.equal(await agentOf(''), 'claude');
    // A machine that is down still says it: the extension proposes it before the machine answers.
    assert.equal(await agentOf('agy', 'error'), 'agy');
  }),
);

test(
  'a launch starts the agent asked for, else the machine\'s; an unknown one opens nothing',
  withHome(async (home) => {
    const ranFor = async (command: string, agent?: 'claude' | 'agy') => {
      const tmux: string[][] = [];
      await launchTask(fakeHost(home, tmux, [{ id: '$3', name: 'otro' }]), { folders: [], command }, { target: { session: '$3' }, prompt: 'hola', agent });
      return ran(tmux)[0];
    };
    assert.equal(await ranFor('claude', 'agy'), "agy --mode auto -i 'hola'");
    assert.equal(await ranFor('claude --model opus'), "claude --model opus --permission-mode auto 'hola'");
    assert.equal(await ranFor('agy'), "agy --mode auto -i 'hola'");
    assert.equal(await ranFor('agy', 'claude'), "claude --permission-mode auto 'hola'");
    assert.equal(await ranFor('nvim'), "claude --permission-mode auto 'hola'");

    const tmux: string[][] = [];
    const host = fakeHost(home, tmux, [{ id: '$3', name: 'otro' }]);
    await assert.rejects(launchTask(host, { folders: [], command: 'claude' }, { target: { session: '$3' }, prompt: 'hola', agent: 'gemini' as never }), /^Error: Agente desconocido: gemini$/);
    assert.deepEqual(tmux, []);
  }),
);

test('a body that stores a launch and names no agent gets the machine\'s; one that names an agent, or is not an object, is left as it is', () => {
  const body = { name: 'x', host: 'mac' };
  assert.deepEqual(withMachineAgent(body, 'agy --model fast'), { ...body, agent: 'agy' });
  assert.deepEqual(withMachineAgent(body, 'claude --model opus'), { ...body, agent: 'claude' });
  assert.deepEqual(withMachineAgent(body, 'nvim'), { ...body, agent: 'claude' });
  assert.deepEqual(body, { name: 'x', host: 'mac' });
  // A typo is the store's to refuse, not the machine's agent to hide.
  assert.deepEqual(withMachineAgent({ ...body, agent: 'gemini' }, 'agy'), { ...body, agent: 'gemini' });
  assert.deepEqual(withMachineAgent({ ...body, agent: 'claude' }, 'agy'), { ...body, agent: 'claude' });
  for (const other of [null, undefined, 'texto', 7, [1]]) assert.equal(withMachineAgent(other, 'agy'), other);
});

// ---------------------------------------------------------------- the base branch of a worktree

test(
  "a target's folder: the added folder, or where a new window of the open space starts",
  withHome(async (home) => {
    mkdirSync(join(home, 'Proyectos/twb'), { recursive: true });
    const tmux: string[][] = [];
    const host = fakeHost(home, tmux, [{ id: '$3', name: 'otro' }]);
    const machine = { folders: [{ name: 'Proyectos', path: '~/Proyectos', subfolders: true }], command: 'claude' };
    assert.equal(await targetFolder(host, machine, { folder: '~/Proyectos', sub: 'twb' }), join(home, 'Proyectos/twb'));
    assert.equal(await targetFolder(host, machine, { session: '$3', folder: '~/Proyectos', sub: 'twb' }), join(home, 'Proyectos/twb'));
    assert.equal(await targetFolder(host, machine, { session: '$3' }), join(home, 'espacio'));
    assert.deepEqual(tmux.find((a) => a[0] === 'display-message'), ['display-message', '-p', '-t', '$3:', '#{pane_current_path}']);
    await assert.rejects(targetFolder(host, machine, { session: '$4' }), /ya no está abierto/);
    await assert.rejects(targetFolder(host, machine, { session: '$3;x' }), /Espacio inválido/);
    await assert.rejects(targetFolder(host, machine, { folder: '/etc' }), /no está entre las de Mac/);
    await assert.rejects(targetFolder(host, machine, {} as never), /Falta el destino/);
  }),
);

/**
 * A clone at home/repo of a bare origin with master and release/2.0 (one commit ahead), and
 * the machine's folders with it, for a launch with a base.
 */
function cloneAt(home: string) {
  const env = { PATH: process.env.PATH, HOME: home };
  const git = (cwd: string, ...args: string[]) => execFileSync('git', ['-C', cwd, ...args], { env, stdio: 'pipe' }).toString().trim();
  writeFileSync(join(home, '.gitconfig'), '[user]\n\tname = t\n\temail = t@example.org\n[init]\n\tdefaultBranch = master\n');
  const seed = join(home, 'seed');
  mkdirSync(seed);
  git(seed, 'init', '-q');
  writeFileSync(join(seed, 'a'), '1');
  git(seed, 'add', 'a');
  git(seed, 'commit', '-qm', 'one');
  git(seed, 'branch', 'feature/login');
  git(seed, 'checkout', '-qb', 'release/2.0');
  git(seed, 'commit', '-q', '--allow-empty', '-m', 'release');
  git(seed, 'checkout', '-q', 'master');
  execFileSync('git', ['clone', '-q', '--bare', seed, join(home, 'origin.git')], { env, stdio: 'pipe' });
  execFileSync('git', ['clone', '-q', join(home, 'origin.git'), join(home, 'repo')], { env, stdio: 'pipe' });
  return { git, repo: join(home, 'repo'), machine: { folders: [{ name: 'repo', path: '~/repo' }], command: 'claude' } };
}

test(
  'with a base, the worktree is prepared before any window opens, and claude starts in it',
  withHome(async (home) => {
    const { git, repo, machine } = cloneAt(home);
    const tmux: string[][] = [];
    const res = await launchTask(fakeHost(home, tmux), machine, { target: { folder: '~/repo' }, prompt: 'hola', worktree: 'feature/14-login', base: 'release/2.0' });
    const path = join(repo, '.claude/worktrees/feature-14-login');
    assert.equal(git(path, 'rev-parse', 'HEAD'), git(repo, 'rev-parse', 'origin/release/2.0'));
    assert.equal(ran(tmux)[0], `cd '${path}' && claude --permission-mode auto 'hola'`);
    assert.equal(res.notice, undefined);
  }),
);

test(
  "an existing worktree branch is reused, and the launch says the base was not applied",
  withHome(async (home) => {
    const { machine } = cloneAt(home);
    mkdirSync(join(home, '.claude'));
    writeFileSync(join(home, '.claude/settings.json'), '{ "hooks": { "WorktreeCreate": [] } }');
    const tmux: string[][] = [];
    const res = await launchTask(fakeHost(home, tmux), machine, { target: { folder: '~/repo' }, prompt: '', worktree: 'feature/login', base: 'release/2.0' });
    assert.equal(ran(tmux)[0], "claude --permission-mode auto --worktree 'feature/login'");
    assert.match(res.notice ?? '', /La rama feature\/login ya existía: se usa tal cual, sin partir de release\/2\.0/);
  }),
);

test(
  'a base that is not valid, or that origin does not have, launches nothing; without a worktree it is ignored',
  withHome(async (home) => {
    const { machine } = cloneAt(home);
    const tmux: string[][] = [];
    const host = fakeHost(home, tmux, [{ id: '$3', name: 'otro' }]);
    await assert.rejects(launchTask(host, machine, { target: { folder: '~/repo' }, prompt: 'x', worktree: 'w', base: 'a b' }), /no es un nombre de rama válido/);
    await assert.rejects(launchTask(host, machine, { target: { folder: '~/repo' }, prompt: 'x', worktree: 'w', base: 'no-existe' }), /No existe la rama base «no-existe» en origin/);
    assert.equal(tmux.length, 0);
    await launchTask(host, machine, { target: { session: '$3' }, prompt: 'hola', base: 'master' });
    assert.ok(!tmux.some((a) => a[0] === 'display-message' && a.includes('#{pane_current_path}')));
    assert.equal(ran(tmux)[0], "claude --permission-mode auto 'hola'");
  }),
);

/** A WorktreeCreate hook in the user's Claude settings, as the koalarnes plugin adds. */
function withHook(home: string) {
  mkdirSync(join(home, '.claude'), { recursive: true });
  writeFileSync(join(home, '.claude/settings.json'), '{ "hooks": { "WorktreeCreate": [] } }');
}

test(
  'a task in a worktree needs no prompt, and its window is named after the worktree',
  withHome(async (home) => {
    const { machine } = cloneAt(home);
    withHook(home);
    const tmux: string[][] = [];
    const host = fakeHost(home, tmux);
    await launchTask(host, machine, { target: { folder: '~/repo' }, prompt: '', worktree: '142-login' });
    assert.deepEqual(tmux.find((a) => a[0] === 'new-session')?.slice(-2), ['-n', '142-login']);
    assert.equal(ran(tmux)[0], "claude --permission-mode auto --worktree '142-login'");
    await assert.rejects(launchTask(host, machine, { target: { folder: '~/repo' }, prompt: 'x', worktree: 'no vale' }), /solo admite/);
  }),
);

test(
  'a launch in a worktree with no work item names the window after its name, not the worktree, pinned for good, and gives the agent its prompt alone',
  withHome(async (home) => {
    const { machine } = cloneAt(home);
    for (const agent of ['claude', 'agy', 'copilot'] as const) {
      const tmux: string[][] = [];
      const req = { target: { folder: '~/repo' }, prompt: 'Haz los pagos', name: 'Revisar la seguridad del módulo de pagos', worktree: `pagos-${agent}`, agent };
      // As the board launches an agent's task: an item, which is none.
      await launchTask(fakeHost(home, tmux), machine, req, { item: Promise.resolve(null) });
      assert.deepEqual(tmux.find((a) => a[0] === 'new-session')?.slice(-2), ['-n', 'Revisar la seguridad del módu…'], agent);
      assert.ok(tmux.some((a) => a.join(' ') === 'set-option -w -t %20 @name_pinned 1'), agent);
      assert.ok(!tmux.some((a) => a.includes('@name_auto')), agent);
      assert.ok(ran(tmux)[0].endsWith(" 'Haz los pagos'"), `${agent}: ${ran(tmux)[0]}`);
    }
  }),
);

test(
  'a worktree without a base is prepared too: without a hook the hub makes it from the project base',
  withHome(async (home) => {
    const { git, repo, machine } = cloneAt(home);
    const tmux: string[][] = [];
    const res = await launchTask(fakeHost(home, tmux), machine, { target: { folder: '~/repo' }, prompt: 'hola', worktree: 'w1' });
    const path = join(repo, '.claude/worktrees/w1');
    assert.equal(git(path, 'rev-parse', 'HEAD'), git(repo, 'rev-parse', 'origin/master'));
    assert.equal(git(path, 'branch', '--show-current'), 'w1');
    assert.equal(ran(tmux)[0], `cd '${path}' && claude --permission-mode auto 'hola'`);
    assert.equal(res.notice, undefined);
  }),
);

test(
  'a branch checked out in another folder launches nothing',
  withHome(async (home) => {
    const { repo, machine } = cloneAt(home);
    const tmux: string[][] = [];
    await assert.rejects(
      launchTask(fakeHost(home, tmux), machine, { target: { folder: '~/repo' }, prompt: 'x', worktree: 'master', base: 'release/2.0' }),
      new RegExp(`La rama master está extraída en ${repo}: elige otro nombre para el worktree`),
    );
    assert.ok(!tmux.some((a) => ['new-session', 'new-window', 'send-keys'].includes(a[0])));
  }),
);

test(
  'an unreachable origin: the worktree starts from the known copy of the base, and the launch says so',
  withHome(async (home) => {
    const { git, repo, machine } = cloneAt(home);
    git(repo, 'remote', 'set-url', 'origin', join(home, 'no-existe.git'));
    const tmux: string[][] = [];
    const res = await launchTask(fakeHost(home, tmux), machine, { target: { folder: '~/repo' }, prompt: 'hola', worktree: 'w', base: 'release/2.0' });
    assert.equal(git(join(repo, '.claude/worktrees/w'), 'rev-parse', 'HEAD'), git(repo, 'rev-parse', 'origin/release/2.0'));
    assert.match(res.notice ?? '', /No se ha podido actualizar origin: el worktree parte de la copia local de origin\/release\/2\.0/);
  }),
);

test(
  'an existing branch already at the base, or one launched without a base, says nothing',
  withHome(async (home) => {
    const { machine } = cloneAt(home);
    withHook(home);
    const host = fakeHost(home, []);
    const atBase = await launchTask(host, machine, { target: { folder: '~/repo' }, prompt: '', worktree: 'feature/login', base: 'master' });
    assert.equal(atBase.notice, undefined);
    const noBase = await launchTask(host, machine, { target: { folder: '~/repo' }, prompt: '', worktree: 'feature/login' });
    assert.equal(noBase.notice, undefined);
  }),
);

// ---------------------------------------------------------------- Antigravity's worktree

/** A WorktreeCreate hook with a command, in the user's Claude settings. */
function withHookCommand(home: string, command: string) {
  mkdirSync(join(home, '.claude'), { recursive: true });
  writeFileSync(join(home, '.claude/settings.json'), JSON.stringify({ hooks: { WorktreeCreate: [{ hooks: [{ type: 'command', command }] }] } }));
}

/** What the shell runs to start Antigravity after the hook of `command` ran in `folder` for `worktree`. */
const hookRun = (command: string, folder: string, worktree: string, tail: string, root?: string) => {
  const input = JSON.stringify({ hook_event_name: 'WorktreeCreate', name: worktree, cwd: folder });
  const env = `CLAUDE_PROJECT_DIR='${folder}'${root ? ` CLAUDE_PLUGIN_ROOT='${root}'` : ''}`;
  return `cd '${folder}' && d=$(printf '%s\\n' '${input}' | ${env} sh -c '${command}') && [ -n "$d" ] && cd "$d" && ${tail}`;
};

test(
  'agy in a worktree of a repository without a hook starts in the worktree the hub made, from the base',
  withHome(async (home) => {
    const { git, repo, machine } = cloneAt(home);
    const tmux: string[][] = [];
    await launchTask(fakeHost(home, tmux), machine, { target: { folder: '~/repo' }, prompt: 'arregla el login', worktree: 'fix-login', base: 'release/2.0', agent: 'agy' });
    const path = join(repo, '.claude/worktrees/fix-login');
    assert.equal(git(path, 'branch', '--show-current'), 'fix-login');
    assert.equal(git(path, 'rev-parse', 'HEAD'), git(repo, 'rev-parse', 'origin/release/2.0'));
    assert.equal(ran(tmux)[0], `cd '${path}' && agy --mode auto -i 'arregla el login'`);
  }),
);

test(
  'agy in a worktree whose branch exists starts in the worktree of that branch, as claude would',
  withHome(async (home) => {
    const { repo, machine } = cloneAt(home);
    const tmux: string[][] = [];
    const res = await launchTask(fakeHost(home, tmux), machine, { target: { folder: '~/repo' }, prompt: 'hola', worktree: 'feature/login', base: 'release/2.0', agent: 'agy' });
    assert.equal(ran(tmux)[0], `cd '${join(repo, '.claude/worktrees/feature-login')}' && agy --mode auto -i 'hola'`);
    assert.match(res.notice ?? '', /La rama feature\/login ya existía/);
  }),
);

test(
  'agy with a worktree hook: its window runs the hook and starts agy where it printed; the branch of the base is made first',
  withHome(async (home) => {
    const { git, repo, machine } = cloneAt(home);
    withHookCommand(home, "echo $CLAUDE_PROJECT_DIR/wt; echo it's");
    const tmux: string[][] = [];
    await launchTask(fakeHost(home, tmux), machine, { target: { folder: '~/repo' }, prompt: 'hola', worktree: 'feature/14-login', base: 'release/2.0', agent: 'agy' });
    assert.equal(git(repo, 'rev-parse', 'feature/14-login'), git(repo, 'rev-parse', 'origin/release/2.0'));
    assert.equal(ran(tmux)[0], hookRun("echo $CLAUDE_PROJECT_DIR/wt; echo it'\\''s", repo, 'feature/14-login', "agy --mode auto -i 'hola'"));
    assert.ok(!ran(tmux)[0].includes('--worktree'));
  }),
);

test(
  'agy with a hook and no base, or with the branch already there, runs the hook too, and a prompt may be left out',
  withHome(async (home) => {
    const { repo, machine } = cloneAt(home);
    withHookCommand(home, 'make-it');
    const tmux: string[][] = [];
    const host = fakeHost(home, tmux);
    await launchTask(host, machine, { target: { folder: '~/repo' }, prompt: '', worktree: 'feature/15-otra', agent: 'agy' });
    await launchTask(host, machine, { target: { folder: '~/repo' }, prompt: '', worktree: 'feature/login', base: 'release/2.0', agent: 'agy', skipPermissions: true });
    assert.equal(ran(tmux)[0], hookRun('make-it', repo, 'feature/15-otra', 'agy --mode auto'));
    assert.equal(ran(tmux)[1], hookRun('make-it', repo, 'feature/login', 'agy --dangerously-skip-permissions'));
  }),
);

test(
  "agy with the hook of an enabled plugin: the plugin's folder is its CLAUDE_PLUGIN_ROOT",
  withHome(async (home) => {
    const { repo, machine } = cloneAt(home);
    mkdirSync(join(home, '.claude'), { recursive: true });
    writeFileSync(join(home, '.claude/settings.json'), JSON.stringify({ enabledPlugins: { 'ka@koalarnes': true } }));
    const root = join(home, '.claude/plugins/cache/koalarnes/ka/1.9.0');
    mkdirSync(join(root, 'hooks'), { recursive: true });
    writeFileSync(join(root, 'hooks/hooks.json'), JSON.stringify({ hooks: { WorktreeCreate: [{ hooks: [{ type: 'command', command: 'node "${CLAUDE_PLUGIN_ROOT}/cli.mjs"' }] }] } }));
    const tmux: string[][] = [];
    await launchTask(fakeHost(home, tmux), machine, { target: { folder: '~/repo' }, prompt: 'hola', worktree: 'w', base: 'master', agent: 'agy' });
    assert.equal(ran(tmux)[0], hookRun('node "${CLAUDE_PLUGIN_ROOT}/cli.mjs"', repo, 'w', "agy --mode auto -i 'hola'", root));
  }),
);

test(
  'claude with the same hook keeps starting with --worktree and runs no hook itself',
  withHome(async (home) => {
    const { machine } = cloneAt(home);
    withHookCommand(home, 'make-it');
    const tmux: string[][] = [];
    const out: string[] = [];
    const host = fakeHost(home, tmux);
    const shell = host.exec.shell.bind(host.exec);
    host.exec.shell = async (script: string, timeout?: number, input?: Buffer) => (out.push(script), shell(script, timeout, input));
    await launchTask(host, machine, { target: { folder: '~/repo' }, prompt: 'hola', worktree: 'feature/14-login', base: 'release/2.0', agent: 'claude' });
    assert.equal(ran(tmux)[0], "claude --permission-mode auto --worktree 'feature/14-login' 'hola'");
    // Claude's script is the one asked before: no hook definitions to print.
    assert.ok(out.every((s) => !s.includes("printf 'K")));
  }),
);

test(
  'a hook agy cannot read opens nothing, and says which file',
  withHome(async (home) => {
    const { machine } = cloneAt(home);
    mkdirSync(join(home, '.claude'), { recursive: true });
    writeFileSync(join(home, '.claude/settings.json'), '{ "hooks": { "WorktreeCreate": [ ');
    const tmux: string[][] = [];
    await assert.rejects(
      launchTask(fakeHost(home, tmux), machine, { target: { folder: '~/repo' }, prompt: 'hola', worktree: 'w', agent: 'agy' }),
      new RegExp(`No se ha podido leer el hook WorktreeCreate de ${join(home, '.claude/settings.json').replace(/[.]/g, '\\.')}`),
    );
    assert.ok(!tmux.some((a) => ['new-session', 'new-window', 'send-keys'].includes(a[0])));
  }),
);

// ---------------------------------------------------------------- a task of Copilot CLI

test(
  'a Copilot CLI task in a folder runs its line in the folder, its process named and the prompt in -i; skipping permissions adds --yolo and trusts the folder',
  withHome(async (home) => {
    mkdirSync(join(home, 'Proyectos/twb'), { recursive: true });
    const machine = { folders: [{ name: 'twb', path: '~/Proyectos/twb' }], command: 'claude' };
    for (const [skipPermissions, line] of [
      [false, "NODE_OPTIONS=--title=copilot copilot -i 'arregla el login'"],
      [true, "NODE_OPTIONS=--title=copilot COPILOT_ALLOW_ALL=true copilot --yolo -i 'arregla el login'"],
    ] as const) {
      const tmux: string[][] = [];
      await launchTask(fakeHost(home, tmux), machine, { target: { folder: '~/Proyectos/twb' }, prompt: 'arregla el login', agent: 'copilot', skipPermissions });
      assert.deepEqual(tmux.find((a) => a[0] === 'new-session')!.slice(-2), ['-c', join(home, 'Proyectos/twb')]);
      assert.deepEqual(ran(tmux), [line]);
    }
  }),
);

test(
  'Copilot CLI in a worktree of a repository without a hook starts in the worktree the hub made, from the base',
  withHome(async (home) => {
    const { git, repo, machine } = cloneAt(home);
    const tmux: string[][] = [];
    await launchTask(fakeHost(home, tmux), machine, { target: { folder: '~/repo' }, prompt: 'hola', worktree: 'fix-login', base: 'release/2.0', agent: 'copilot' });
    const path = join(repo, '.claude/worktrees/fix-login');
    assert.equal(git(path, 'branch', '--show-current'), 'fix-login');
    assert.equal(git(path, 'rev-parse', 'HEAD'), git(repo, 'rev-parse', 'origin/release/2.0'));
    assert.equal(ran(tmux)[0], `cd '${path}' && NODE_OPTIONS=--title=copilot copilot -i 'hola'`);
  }),
);

test(
  'Copilot CLI with a worktree hook: its window runs the hook and starts it where it printed, never with --worktree',
  withHome(async (home) => {
    const { repo, machine } = cloneAt(home);
    withHookCommand(home, 'make-it');
    const tmux: string[][] = [];
    await launchTask(fakeHost(home, tmux), machine, { target: { folder: '~/repo' }, prompt: 'hola', worktree: 'feature/15-otra', agent: 'copilot', skipPermissions: true });
    const line = "NODE_OPTIONS=--title=copilot COPILOT_ALLOW_ALL=true copilot --yolo -i 'hola'";
    assert.equal(ran(tmux)[0], hookRun('make-it', repo, 'feature/15-otra', line));
  }),
);

test(
  'a launch tells the window it typed its line into, for whoever follows the agent start',
  withHome(async (home) => {
    const told: string[] = [];
    const tmux: string[][] = [];
    const res = await launchTask(fakeHost(home, tmux, [{ id: '$3', name: 'otro' }]), { folders: [], command: 'claude' }, { target: { session: '$3' }, prompt: 'hola' }, {
      onTyped: ({ session, window, pane }) => told.push(`${session} ${window} ${pane} after ${ran(tmux).length}`),
    });
    assert.deepEqual(told, [`${res.session} ${res.window} ${res.pane} after 1`]);
  }),
);

/** A host of the folder «twb» whose shell runs the typed line and no agent ever takes the window. */
function noAgentHost(home: string): HostMonitor {
  mkdirSync(join(home, 'twb'), { recursive: true });
  const host = fakeHost(home, [], [{ id: '$3', name: 'twb' }]);
  const { run } = host.exec;
  const atItsShell: typeof run = async (args, ...rest) => (args.at(-1)!.includes('#{pane_current_command}') ? `${args[3]}\t0\tzsh\t\t\n` : run(args, ...rest));
  Object.assign(host.exec, { run: atItsShell, runFormat: atItsShell });
  return host;
}

test(
  'an agent that does not start is reported to whoever asked: the panel, an automation and a scheduled message',
  withHome(async (home) => {
    const host = noAgentHost(home);
    const machine = { folders: [{ name: 'twb', path: '~/twb' }], command: 'claude' };
    const reason = 'El agente no ha arrancado en 60 s: mira su terminal, que sigue abierto';
    const launch = (_from: unknown, req: Parameters<typeof launchTask>[2]) => launchTask(host, machine, req);

    // «Nuevo worktree» and the panel's action wait for no hook, and for an agent as anyone.
    await assert.rejects(launchTask(host, machine, { target: { folder: '~/twb' }, prompt: 'hola' }, { attended: true }), { message: reason });

    const automations = new Automations(home, { paneState: () => undefined, serverPid: () => undefined, launch });
    const { id } = automations.upsert({ name: 'Nocturna', host: 'mac', target: { folder: '~/twb' }, prompt: 'hola', worktree: false, skipPermissions: false, schedule: { kind: 'every', hours: 6, minute: 0 } });
    const run = await automations.runNow(id);
    assert.deepEqual([run.status, run.message], ['error', reason]);

    let now = Date.parse('2026-11-20T09:00:00Z');
    const scheduled = new ScheduledMessages(home, { now: () => new Date(now), check: () => null, launch });
    scheduled.upsert({ name: 'Repaso', host: 'mac', target: { folder: '~/twb' }, prompt: 'hola', worktree: false, skipPermissions: false, at: now + 60_000 });
    now += 60_000;
    await scheduled.tick();
    assert.deepEqual([scheduled.list[0]!.status, scheduled.list[0]!.message], ['error', reason]);
  }),
);
