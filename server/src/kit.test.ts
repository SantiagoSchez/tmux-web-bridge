import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import type { Config, HostConfig } from './config.js';
import { TmuxError, TmuxExec } from './exec.js';
import { stub } from './fixtures/gemini-machine.js';
import { HostMonitor } from './host.js';
import { agentTokenScript, browserExtensionScript, checkMachine, installKit, kitDir, kitScript, kitTag, kitVersionScript, uninstallKit, updateKit } from './kit.js';
import { REPO } from './updates.js';

test('kitTag takes only plain X.Y.Z versions', () => {
  assert.equal(kitTag('1.2.3'), 'v1.2.3');
  assert.throws(() => kitTag(null), /No hay ninguna release/);
  assert.throws(() => kitTag(''), /No hay ninguna release/);
  for (const bad of ['v1.2.3', '1.2', '1.2.3-beta', '1.2.3; rm -rf ~', "1.2.3'", '1.2.3\n']) assert.throws(() => kitTag(bad), /inválida/, bad);
});

test('kitDir uses @twb_kit_dir, or ~/tmux-web-bridge for kits without it', () => {
  assert.equal(kitDir('/home/ana/tmux-web-bridge\n'), "'/home/ana/tmux-web-bridge'");
  assert.equal(kitDir("/Users/o'neil/twb"), `'/Users/o'\\''neil/twb'`);
  for (const none of [null, undefined, '', '\n', 'relative/path']) assert.equal(kitDir(none), '"$HOME"/tmux-web-bridge');
});

test('kitScript checks out the tag without hooks and then applies the kit', () => {
  const s = kitScript(kitDir(null), 'v1.1.0', 'tmux');
  assert.match(s, /^dir="\$HOME"\/tmux-web-bridge$/m);
  assert.match(s, /core\.hooksPath=\/dev\/null .*checkout --quiet 'v1\.1\.0'/);
  assert.ok(s.indexOf('git status --porcelain') < s.indexOf('git fetch'));
  assert.ok(s.indexOf('git remote get-url origin') < s.indexOf('git fetch'));
  assert.match(s, /TWB_NO_TMUX_RELOAD=1 host-kit\/install\.sh --quiet/);
});

test('kitScript asks a kit that knows it for the browser extension, only when the machine has it on, and then says where it is', () => {
  const off = kitScript(kitDir(null), 'v1.1.0', 'tmux');
  assert.match(off, /^ext=$/m);
  assert.doesNotMatch(off, /TWB_BROWSER_EXTENSION_DIR=/);
  const on = kitScript(kitDir(null), 'v1.1.0', 'tmux', true);
  // An older install.sh refuses unknown options: the flag goes only to one that has it.
  assert.match(on, /^ext=; grep -q -- '--browser-extension\)' host-kit\/install\.sh && ext=--browser-extension$/m);
  assert.match(on, /install\.sh --quiet \$ext /);
  assert.ok(on.indexOf('ext=;') > on.indexOf('checkout --quiet'));
  // After install.sh: a machine that had the Trello extension has it in a new folder now.
  assert.ok(on.indexOf('TWB_BROWSER_EXTENSION_DIR=') > on.indexOf('install.sh --quiet'));
});

test('browserExtensionScript turns it on or off without touching tmux or Claude Code, and says where it is', () => {
  const on = browserExtensionScript(kitDir('/home/ana/twb'), true);
  assert.match(on, /^dir='\/home\/ana\/twb'$/m);
  assert.match(on, /anterior a la extensión de twb/);
  assert.match(on, /install\.sh --quiet --skip-tmux --skip-claude --browser-extension /);
  assert.match(on, /TWB_BROWSER_EXTENSION_DIR=.*tmux-web-bridge\/browser-extension/);
  const off = browserExtensionScript(kitDir(null), false);
  assert.match(off, /--no-browser-extension /);
  assert.doesNotMatch(off, /TWB_BROWSER_EXTENSION_DIR=/);
});

/** A host whose shell fails like `err` (tmux answers nothing: no @twb_kit_dir). */
function fakeHost(err: Error) {
  return {
    name: 'MacBook Air',
    exec: { run: async () => '', shell: async () => Promise.reject(err) },
  } as unknown as HostMonitor;
}

test('kitVersionScript reads the version of the clone in ~/tmux-web-bridge when tmux cannot say where it is', () => {
  const home = mkdtempSync(join(tmpdir(), 'twb-kitv-'));
  try {
    // A tmux that does not exist: the script never reaches a real tmux server.
    const run = () =>
      execFileSync('/bin/sh', ['-c', kitVersionScript('twb-no-such-tmux')], { env: { PATH: process.env.PATH ?? '', HOME: home } }).toString();
    assert.equal(run(), '');
    mkdirSync(join(home, 'tmux-web-bridge', '.git'), { recursive: true });
    writeFileSync(join(home, 'tmux-web-bridge', 'VERSION'), '1.22.0\n');
    assert.equal(run().trim(), '1.22.0');
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('installKit says the kit loads when tmux starts, on a machine without tmux running', async () => {
  let forgot = false;
  const host = {
    name: 'MacBook Air',
    forgetKit: () => void (forgot = true),
    exec: {
      run: async () => Promise.reject(new TmuxError('tmux failed', 'no server running on /private/tmp/tmux-501/default', 1)),
      shell: async () => 'Kit aplicado\nTWB_KIT_DIR=/Users/ana/tmux-web-bridge\n',
    },
  } as unknown as HostMonitor;
  const report = await installKit(host, '1.22.0', 'https://hub', 'token');
  assert.equal(report.ok, true);
  assert.equal(report.log, 'Kit aplicado\ntmux no está abierto en la máquina: el kit se cargará al abrirlo');
  assert.ok(forgot, 'the clone is read again for the new version');
});

test('updateKit explains a machine that does not answer, and needs a known release', async () => {
  await assert.rejects(updateKit(fakeHost(new TmuxError('ssh: connect timed out', '', 255)), '1.1.0'), /^Error: MacBook Air no responde/);
  await assert.rejects(updateKit(fakeHost(new TmuxError('', '', 'timeout')), '1.1.0'), /no responde/);
  await assert.rejects(updateKit(fakeHost(new TmuxError('Cambios locales en el clon del kit (/x): no se toca', '', 1)), '1.1.0'), /^Error: MacBook Air: Cambios locales/);
  await assert.rejects(updateKit(fakeHost(new Error('unused')), null), /No hay ninguna release/);
});

test("agentTokenScript writes the token it reads on stdin to the kit's config, readable by its user alone", () => {
  const home = mkdtempSync(join(tmpdir(), 'twb-agent-token-'));
  try {
    const script = agentTokenScript();
    const run = (token: string, env: Record<string, string> = {}) =>
      execFileSync('/bin/sh', ['-c', script], { input: `${token}\n`, env: { PATH: process.env.PATH ?? '', HOME: home, ...env } }).toString();
    assert.match(run('twba_uno'), /agent-token/);
    const file = join(home, '.config', 'tmux-web-bridge', 'agent-token');
    assert.equal(readFileSync(file, 'utf8'), 'twba_uno\n');
    assert.equal(statSync(file).mode & 0o777, 0o600);
    // A new token replaces the old one, and a file left readable by others is closed again.
    execFileSync('chmod', ['644', file]);
    run('twba_dos');
    assert.equal(statSync(file).mode & 0o777, 0o600);
    assert.equal(readFileSync(file, 'utf8'), 'twba_dos\n');
    // XDG_CONFIG_HOME moves the kit's config, as install.sh and the uninstall read it.
    run('twba_tres', { XDG_CONFIG_HOME: join(home, 'xdg') });
    assert.equal(readFileSync(join(home, 'xdg', 'tmux-web-bridge', 'agent-token'), 'utf8'), 'twba_tres\n');
    // The token never goes into the script, which the hub may log.
    assert.ok(!script.includes('twba_'));
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

/** A tmux whose server names `folder` as COPILOT_HOME in its global environment. */
const tmuxWithCopilotHome = (folder: string) => `[ "$1" = show-environment ] && [ "$3" = COPILOT_HOME ] && echo 'COPILOT_HOME=${folder}' || exit 1`;

/**
 * A machine in a temporary HOME: the hub's kit scripts run for real there with /bin/sh, with nothing of
 * this one's environment, and its tmux is a stub with the body `tmux`, so no real server is reached.
 */
async function onMachine(fn: (m: { home: string; host: (tmux: string, env?: Record<string, string>) => HostMonitor }) => Promise<void>): Promise<void> {
  const home = mkdtempSync(join(tmpdir(), 'twb-kit-'));
  const host = (tmux: string, env: Record<string, string> = {}) => {
    stub(join(home, 'bin'), 'tmux', tmux);
    const shell = async (script: string, _timeout?: number, input?: Buffer) =>
      execFileSync('/bin/sh', ['-c', script], { input: input ?? '', env: { PATH: process.env.PATH ?? '', HOME: home, ...env }, encoding: 'utf8' });
    return { id: 'dev-box', name: 'dev-box', forgetKit: () => {}, exec: { tmuxCommand: join(home, 'bin', 'tmux'), run: async () => '', shell } } as unknown as HostMonitor;
  };
  try {
    await fn({ home, host });
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
}

/** The kit's clone in ~/tmux-web-bridge, at the release v1.0.0 of a local origin, whose install.sh only prints the COPILOT_HOME it got. */
function cloneKit(home: string): void {
  const origin = join(home, 'origin', `${REPO}.git`);
  const git = (...args: string[]) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { env: { PATH: process.env.PATH ?? '', HOME: home } });
  mkdirSync(join(origin, 'host-kit'), { recursive: true });
  writeFileSync(join(origin, 'host-kit', 'install.sh'), '#!/bin/sh\necho "COPILOT_HOME=${COPILOT_HOME-<none>}"\n', { mode: 0o755 });
  git('-C', origin, 'init', '-q');
  git('-C', origin, 'add', '.');
  git('-C', origin, 'commit', '-qm', 'kit');
  git('-C', origin, 'tag', 'v1.0.0');
  git('clone', '-q', origin, join(home, 'tmux-web-bridge'));
}

test("installing and updating the kit give install.sh the COPILOT_HOME of the machine's tmux server, which the SSH session lacks", () =>
  onMachine(async ({ home, host }) => {
    cloneKit(home);
    const folder = join(home, "work's copilot");
    const machine = host(tmuxWithCopilotHome(folder.replace("'", `'\\''`)));
    assert.equal((await updateKit(machine, '1.0.0')).changes, `COPILOT_HOME=${folder}`);
    const report = await installKit(machine, '1.0.0', 'https://hub', 'token');
    assert.equal(report.ok, true, report.log);
    assert.equal(report.log, `COPILOT_HOME=${folder}`);
  }));

test('install.sh gets no COPILOT_HOME when no tmux runs on the machine or its server lacks the variable', () =>
  onMachine(async ({ home, host }) => {
    cloneKit(home);
    for (const tmux of ['echo "no server running" >&2; exit 1', '[ "$1" = show-environment ] && echo "-COPILOT_HOME" || exit 1']) {
      assert.equal((await updateKit(host(tmux), '1.0.0')).changes, 'COPILOT_HOME=<none>', tmux);
    }
  }));

test("a COPILOT_HOME of the script's own environment wins over the tmux server's", () =>
  onMachine(async ({ home, host }) => {
    cloneKit(home);
    const machine = host(tmuxWithCopilotHome(join(home, 'of-tmux')), { COPILOT_HOME: join(home, 'own') });
    assert.equal((await updateKit(machine, '1.0.0')).changes, `COPILOT_HOME=${join(home, 'own')}`);
  }));

/** The kit's hooks file and one of the owner's in `folder`, a folder of Copilot CLI; returns both paths. */
function copilotHooks(folder: string): { kit: string; own: string } {
  const files = { kit: join(folder, 'hooks', 'tmux-web-bridge.json'), own: join(folder, 'hooks', 'own.json') };
  mkdirSync(dirname(files.kit), { recursive: true });
  writeFileSync(files.kit, '{}');
  writeFileSync(files.own, '{}');
  return files;
}

/** Leaves `folder` as the one install.sh remembers for Copilot CLI. */
function remember(home: string, folder: string): void {
  mkdirSync(join(home, '.config', 'tmux-web-bridge'), { recursive: true });
  writeFileSync(join(home, '.config', 'tmux-web-bridge', 'copilot-dir'), `${folder}\n`);
}

test("uninstalling takes the kit's hooks file out of the folder install.sh remembered, the tmux server's and ~/.copilot, and no other file", () =>
  onMachine(async ({ home, host }) => {
    const remembered = copilotHooks(join(home, 'old copilot'));
    const ofTmux = copilotHooks(join(home, 'work copilot'));
    const usual = copilotHooks(join(home, '.copilot'));
    remember(home, join(home, 'old copilot'));
    const report = await uninstallKit(host(tmuxWithCopilotHome(join(home, 'work copilot'))), null);
    assert.equal(report.ok, true, report.log);
    for (const files of [remembered, ofTmux, usual]) {
      assert.equal(existsSync(files.kit), false, files.kit);
      assert.equal(existsSync(files.own), true, files.own);
    }
    assert.deepEqual(report.left, []);
    assert.equal(existsSync(join(home, '.config', 'tmux-web-bridge')), false);
  }));

test('a hooks file of Copilot CLI in shared dotfiles stays and is told once, and the others go', () =>
  onMachine(async ({ home, host }) => {
    const folder = join(home, 'work copilot');
    const shared = join(folder, 'hooks', 'tmux-web-bridge.json');
    mkdirSync(dirname(shared), { recursive: true });
    writeFileSync(join(home, 'dotfile.json'), '{}');
    symlinkSync(join(home, 'dotfile.json'), shared);
    const usual = copilotHooks(join(home, '.copilot'));
    remember(home, folder);
    // The same folder written with a closing slash.
    const report = await uninstallKit(host(tmuxWithCopilotHome(`${folder}/`)), null);
    assert.deepEqual(report.left, [`${shared} es compartido (dotfiles): se deja`]);
    assert.equal(existsSync(shared), true);
    assert.equal(existsSync(usual.kit), false);
  }));

/** The tmux of this computer, if it has one: without it, the tests that need a server are skipped. */
function findTmux(): string | null {
  try {
    return execFileSync('/bin/sh', ['-c', 'command -v tmux'], { encoding: 'utf8' }).trim() || null;
  } catch {
    return null;
  }
}

const realTmux = findTmux();
const noTmux = !realTmux && 'no tmux here';

interface TmuxMachine {
  /** The machine as the hub has it, with the socket its configuration names. */
  hub: () => HostMonitor;
  /** A clone of the kit in `folder` of the machine's HOME; returns its path. */
  clone: (folder: string, version: string) => string;
  /** Leaves a server with no spaces, on the named socket or the default one, that says the kit is in `dir` if given. */
  serve: (socket: 'named' | 'default', dir?: string) => Promise<unknown>;
}

/**
 * A machine whose configuration names a tmux socket, on a real tmux of its own: its HOME and its
 * TMUX_TMPDIR are a temporary folder, so its default server is never the developer's either.
 */
async function onTmuxMachine(fn: (m: TmuxMachine) => Promise<void>): Promise<void> {
  // In /tmp and not in $TMPDIR: a tmux socket path holds about 100 characters.
  const dir = mkdtempSync('/tmp/twb-kit-tmux-');
  const wrapper = join(dir, 'tmux');
  writeFileSync(wrapper, `#!/bin/sh\nunset TMUX TMUX_PANE\nexport TMUX_TMPDIR=${dir} HOME=${dir} SHELL=/bin/sh\nexec ${realTmux} -f /dev/null "$@"\n`, { mode: 0o755 });
  const config = { pollIntervalMs: 60_000, sshControlDir: dir } as Config;
  const named: HostConfig = { id: 'dev-box', name: 'dev-box', local: true, sshOptions: [], tmux: wrapper, socketArgs: ['-S', join(dir, 's')] };
  const servers = { named: new TmuxExec(named, config), default: new TmuxExec({ ...named, socketArgs: [] }, config) };
  // The hub runs a local machine's scripts with its own environment.
  const home = process.env.HOME;
  process.env.HOME = dir;
  try {
    await fn({
      hub: () => {
        const host = new HostMonitor(named, config);
        host.stop(); // no polling: the test reads the machine when it needs to
        return host;
      },
      clone: (folder, version) => {
        mkdirSync(join(dir, folder, '.git'), { recursive: true });
        writeFileSync(join(dir, folder, 'VERSION'), `${version}\n`);
        return join(dir, folder);
      },
      serve: (socket, kit) => {
        const says = kit ? [';', 'set-option', '-g', '@twb_kit_dir', kit] : [];
        return servers[socket].run(['start-server', ';', 'set-option', '-s', 'exit-empty', 'off', ...says]);
      },
    });
  } finally {
    process.env.HOME = home;
    for (const server of Object.values(servers)) await server.run(['kill-server']).catch(() => {});
    rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
  }
}

/** The kit's version the hub says a machine has after reading it. */
async function readKit(host: HostMonitor): Promise<string | undefined> {
  await host.refresh();
  assert.equal(host.snapshot.status, 'ok');
  return host.snapshot.kit;
}

test('a machine with a socket of its own and no spaces open has the kit its server on that socket names', { skip: noTmux }, () =>
  onTmuxMachine(async ({ hub, clone, serve }) => {
    await serve('named', clone('tools/twb', '1.57.0'));
    assert.equal(await readKit(hub()), '1.57.0');
  }));

test("the check of a machine gives the kit of the server on its socket, not the default server's", { skip: noTmux }, () =>
  onTmuxMachine(async ({ hub, clone, serve }) => {
    const kit = clone('tools/twb', '1.57.0');
    await serve('named', kit);
    await serve('default', clone('old/twb', '1.40.0'));
    const host = hub();

    const check = await checkMachine(host);

    assert.deepEqual(check.kit, { dir: kit, version: '1.57.0' });
    assert.equal(check.tmux, host.hostConfig.tmux);
    assert.match(check.tmuxVersion ?? '', /\d\.\d/);
  }));

test('with no tmux server on its socket, a machine has the kit of ~/tmux-web-bridge, whatever the default server says', { skip: noTmux }, () =>
  onTmuxMachine(async ({ hub, clone, serve }) => {
    clone('tmux-web-bridge', '1.50.0');
    await serve('default', clone('old/twb', '1.40.0'));
    assert.equal(await readKit(hub()), '1.50.0');
  }));

test('a machine whose server does not say where the kit is has the kit of ~/tmux-web-bridge', { skip: noTmux }, () =>
  onTmuxMachine(async ({ hub, clone, serve }) => {
    const kit = clone('tmux-web-bridge', '1.50.0');
    await serve('named');

    const check = await checkMachine(hub());

    assert.deepEqual(check.kit, { dir: kit, version: '1.50.0' });
  }));
