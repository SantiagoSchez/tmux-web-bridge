import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { TmuxError } from './exec.js';
import type { HostMonitor } from './host.js';
import { agentTokenScript, browserExtensionScript, installKit, kitDir, kitScript, kitTag, kitVersionScript, updateKit } from './kit.js';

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
  const s = kitScript(kitDir(null), 'v1.1.0');
  assert.match(s, /^dir="\$HOME"\/tmux-web-bridge$/m);
  assert.match(s, /core\.hooksPath=\/dev\/null .*checkout --quiet 'v1\.1\.0'/);
  assert.ok(s.indexOf('git status --porcelain') < s.indexOf('git fetch'));
  assert.ok(s.indexOf('git remote get-url origin') < s.indexOf('git fetch'));
  assert.match(s, /TWB_NO_TMUX_RELOAD=1 host-kit\/install\.sh --quiet/);
});

test('kitScript asks a kit that knows it for the browser extension, only when the machine has it on, and then says where it is', () => {
  const off = kitScript(kitDir(null), 'v1.1.0');
  assert.match(off, /^ext=$/m);
  assert.doesNotMatch(off, /TWB_BROWSER_EXTENSION_DIR=/);
  const on = kitScript(kitDir(null), 'v1.1.0', true);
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
