import assert from 'node:assert/strict';
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmdirSync, rmSync, statSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import type { HostInfo } from '../../shared/types.js';
import { AgentTrust as ClaudeTrust, trustTempFolder } from './agent-trust.js';
import { fakeExec, stub } from './fixtures/gemini-machine.js';
import type { HostMonitor } from './host.js';

// The scripts run for real with /bin/sh in a made-up HOME (see fixtures/gemini-machine.ts), and a fake tmux
// that answers `show-environment -g CLAUDE_CONFIG_DIR` (COPILOT_HOME for Copilot CLI's). Nothing here touches this
// machine's own ~/.claude.json or ~/.copilot.

const PARENT = '/tmp/twb-tmp';
const mode = (path: string) => statSync(path).mode & 0o777;
const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));

interface Machine {
  home: string;
  /** The account file Claude Code of this machine uses. */
  file: string;
  host: HostMonitor;
  /** The scripts the hub ran, in order. */
  scripts: string[];
  /** Runs after the script number `n` (from 1) answered, before the next one starts: another Claude Code writing. */
  after: (n: number, fn: () => void) => void;
  /** A connection change, as the monitor emits it. */
  emit: (status: HostInfo['status']) => void;
}

/** A machine in `dir`; with `config`, the folder its tmux server names as CLAUDE_CONFIG_DIR. */
function machine(dir: string, config?: string): Machine {
  const bin = join(dir, 'bin');
  stub(bin, 'tmux', config ? `[ "$1" = show-environment ] && echo "CLAUDE_CONFIG_DIR=${config}" || exit 1` : '[ "$1" = show-environment ] && echo "-CLAUDE_CONFIG_DIR" || exit 1');
  const exec = fakeExec(dir, bin, join(bin, 'tmux'));
  const scripts: string[] = [];
  const hooks = new Map<number, () => void>();
  const real = exec.shell.bind(exec);
  exec.shell = async (script, timeout, input) => {
    scripts.push(script);
    const out = await real(script, timeout, input);
    hooks.get(scripts.length)?.();
    return out;
  };
  const listeners: ((info: HostInfo) => void)[] = [];
  const host = { name: 'Prueba', exec, on: (_: string, f: (info: HostInfo) => void) => listeners.push(f) } as unknown as HostMonitor;
  const emit = (status: HostInfo['status']) => listeners.forEach((f) => f({ id: 'h', name: 'h', status, sessions: [] }));
  return { home: dir, file: join(config ?? dir, config ? '.claude.json' : '.claude.json'), host, scripts, after: (n, fn) => hooks.set(n, fn), emit };
}

function withDir(fn: (dir: string) => Promise<void>): () => Promise<void> {
  return async () => {
    const dir = mkdtempSync(join(tmpdir(), 'twb-claude-trust-'));
    try {
      await fn(dir);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };
}

const ACCOUNT = { numStartups: 42, oauthAccount: { emailAddress: 'ana@example.com' }, projects: { '/home/ana/shop': { hasTrustDialogAccepted: true, allowedTools: ['Read'] } }, tips: { seen: [1, 2] } };

test(
  'a missing entry is added and everything else the file holds is kept, with its mode',
  withDir(async (dir) => {
    const m = machine(dir);
    writeFileSync(m.file, JSON.stringify(ACCOUNT, null, 2));
    chmodSync(m.file, 0o640);
    await new ClaudeTrust(m.host).ensure(PARENT);
    assert.deepEqual(read(m.file), { ...ACCOUNT, projects: { ...ACCOUNT.projects, [PARENT]: { hasTrustDialogAccepted: true } } });
    assert.equal(mode(m.file), 0o640);
    // No temporary file is left next to it.
    assert.deepEqual(readdirSync(dir).filter((f) => f.includes('.twb')), []);
  }),
);

test(
  'an entry of that folder that holds other keys keeps them',
  withDir(async (dir) => {
    const m = machine(dir);
    writeFileSync(m.file, JSON.stringify({ projects: { [PARENT]: { hasTrustDialogAccepted: false, allowedTools: ['Bash'] } } }));
    await new ClaudeTrust(m.host).ensure(PARENT);
    assert.deepEqual(read(m.file), { projects: { [PARENT]: { hasTrustDialogAccepted: true, allowedTools: ['Bash'] } } });
  }),
);

test(
  'an entry already true writes nothing',
  withDir(async (dir) => {
    const m = machine(dir);
    const text = JSON.stringify({ ...ACCOUNT, projects: { [PARENT]: { hasTrustDialogAccepted: true } } });
    writeFileSync(m.file, text);
    const old = new Date('2026-01-02T03:04:05Z');
    utimesSync(m.file, old, old);
    await new ClaudeTrust(m.host).ensure(PARENT);
    assert.equal(readFileSync(m.file, 'utf8'), text);
    assert.equal(statSync(m.file).mtimeMs, old.getTime());
    assert.equal(m.scripts.length, 1, 'only the read ran');
  }),
);

test(
  'with CLAUDE_CONFIG_DIR in the tmux server it writes <folder>/.claude.json, never ~/.claude.json',
  withDir(async (dir) => {
    const config = join(dir, 'acct');
    mkdirSync(config);
    const m = machine(dir, config);
    writeFileSync(join(config, '.claude.json'), JSON.stringify(ACCOUNT));
    writeFileSync(join(dir, '.claude.json'), JSON.stringify({ projects: {} }));
    await new ClaudeTrust(m.host).ensure(PARENT);
    assert.equal(read(join(config, '.claude.json')).projects[PARENT].hasTrustDialogAccepted, true);
    assert.deepEqual(read(join(dir, '.claude.json')), { projects: {} });
  }),
);

test(
  'a missing file is created with only that entry, readable by its user only',
  withDir(async (dir) => {
    const m = machine(dir);
    await new ClaudeTrust(m.host).ensure(PARENT);
    assert.deepEqual(read(m.file), { projects: { [PARENT]: { hasTrustDialogAccepted: true } } });
    assert.equal(mode(m.file), 0o600);
  }),
);

test(
  'a file that is not JSON, or not an object, is left as it is and the trust fails',
  withDir(async (dir) => {
    const m = machine(dir);
    for (const text of ['{"projects": {', '[1,2]', 'null', '{"projects": 3}']) {
      writeFileSync(m.file, text);
      await assert.rejects(new ClaudeTrust(m.host).ensure(PARENT), /Claude Code/);
      assert.equal(readFileSync(m.file, 'utf8'), text);
    }
    assert.deepEqual(readdirSync(dir).filter((f) => f.includes('.twb')), []);
  }),
);

test(
  'a file that changed between the read and the write is not overwritten: the hub reads it again and keeps what the other Claude Code wrote',
  withDir(async (dir) => {
    const m = machine(dir);
    writeFileSync(m.file, JSON.stringify(ACCOUNT));
    // Another Claude Code writes right after the hub's first read.
    m.after(1, () => writeFileSync(m.file, JSON.stringify({ ...ACCOUNT, numStartups: 43, lastCost: 1.5 })));
    await new ClaudeTrust(m.host).ensure(PARENT);
    assert.equal(m.scripts.length, 4, 'read, refused write, read, write');
    assert.deepEqual(read(m.file), { ...ACCOUNT, numStartups: 43, lastCost: 1.5, projects: { ...ACCOUNT.projects, [PARENT]: { hasTrustDialogAccepted: true } } });
  }),
);

test(
  'a file that keeps changing is tried 3 times and then left to the other Claude Code, for this launch',
  withDir(async (dir) => {
    const m = machine(dir);
    writeFileSync(m.file, JSON.stringify(ACCOUNT));
    let n = 0;
    for (const read of [1, 3, 5]) m.after(read, () => writeFileSync(m.file, JSON.stringify({ ...ACCOUNT, numStartups: 100 + ++n })));
    const trust = new ClaudeTrust(m.host);
    await assert.rejects(trust.ensure(PARENT), /cambiando/);
    assert.equal(m.scripts.length, 6);
    assert.deepEqual(read(m.file), { ...ACCOUNT, numStartups: 103 });
    // The next launch tries again.
    await trust.ensure(PARENT);
    assert.equal(read(m.file).projects[PARENT].hasTrustDialogAccepted, true);
    assert.equal(read(m.file).numStartups, 103);
  }),
);

test(
  'a second launch on the same connection runs no script; after the host drops and comes back it checks again',
  withDir(async (dir) => {
    const m = machine(dir);
    const trust = new ClaudeTrust(m.host);
    await trust.ensure(PARENT);
    const ran = m.scripts.length;
    await trust.ensure(PARENT);
    assert.equal(m.scripts.length, ran);
    // A snapshot that says ok again changes nothing.
    m.emit('ok');
    await trust.ensure(PARENT);
    assert.equal(m.scripts.length, ran);
    // The entry was removed while the host was away (an account switch, a new Claude Code login).
    writeFileSync(m.file, '{}');
    m.emit('error');
    m.emit('ok');
    await trust.ensure(PARENT);
    assert.equal(m.scripts.length, ran + 2);
    assert.equal(read(m.file).projects[PARENT].hasTrustDialogAccepted, true);
  }),
);

test(
  'two launches at once run the scripts once',
  withDir(async (dir) => {
    const m = machine(dir);
    const trust = new ClaudeTrust(m.host);
    await Promise.all([trust.ensure(PARENT), trust.ensure(PARENT)]);
    assert.equal(m.scripts.length, 2, 'read and write');
  }),
);

test(
  'a file that is a link to another (dotfiles) keeps being a link, and the target is written',
  withDir(async (dir) => {
    const m = machine(dir);
    const target = join(dir, 'dotfiles-claude.json');
    writeFileSync(target, JSON.stringify(ACCOUNT));
    symlinkSync(target, m.file);
    await new ClaudeTrust(m.host).ensure(PARENT);
    assert.ok(lstatSync(m.file).isSymbolicLink());
    assert.equal(read(target).projects[PARENT].hasTrustDialogAccepted, true);
    assert.equal(read(target).numStartups, 42);
  }),
);

test(
  'the folder of a CLAUDE_CONFIG_DIR that does not exist is not made: the trust fails',
  withDir(async (dir) => {
    const config = join(dir, 'nowhere');
    const m = machine(dir, config);
    await assert.rejects(new ClaudeTrust(m.host).ensure(PARENT), /Claude Code/);
    assert.equal(existsSync(config), false);
  }),
);

// The account switch of the hub (host-creds.ts) holds <file>.lock, a folder made with mkdir, from its read of the
// account file to its whole rewrite of it.
const lockOf = (m: Machine) => `${m.file}.lock`;
const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

test(
  'a write waits for the lock of an account switch, and the file keeps both the new account and the trust',
  withDir(async (dir) => {
    const m = machine(dir);
    writeFileSync(m.file, JSON.stringify(ACCOUNT));
    const switched = { ...ACCOUNT, oauthAccount: { emailAddress: 'bea@example.com' } };
    let rewrite = Promise.resolve();
    // The switch takes the lock right after the hub's read and writes the whole file a moment later.
    m.after(1, () => {
      mkdirSync(lockOf(m));
      rewrite = sleep(600).then(() => {
        writeFileSync(m.file, JSON.stringify(switched));
        rmdirSync(lockOf(m));
      });
    });
    await new ClaudeTrust(m.host).ensure(PARENT);
    await rewrite;
    assert.deepEqual(read(m.file), { ...switched, projects: { ...ACCOUNT.projects, [PARENT]: { hasTrustDialogAccepted: true } } });
    assert.equal(m.scripts.length, 4, 'read, write held back and refused, read, write');
    assert.equal(existsSync(lockOf(m)), false);
  }),
);

test(
  'a lock left behind for over a minute is taken over',
  withDir(async (dir) => {
    const m = machine(dir);
    writeFileSync(m.file, JSON.stringify(ACCOUNT));
    mkdirSync(lockOf(m));
    const old = new Date(Date.now() - 2 * 60_000);
    utimesSync(lockOf(m), old, old);
    await new ClaudeTrust(m.host).ensure(PARENT);
    assert.equal(read(m.file).projects[PARENT].hasTrustDialogAccepted, true);
    assert.equal(existsSync(lockOf(m)), false);
  }),
);

test(
  'the lock is gone after a write, after a write that finds the file changed and when the file is a link',
  withDir(async (dir) => {
    const m = machine(dir);
    writeFileSync(m.file, JSON.stringify(ACCOUNT));
    m.after(1, () => writeFileSync(m.file, JSON.stringify({ ...ACCOUNT, numStartups: 43 })));
    m.after(2, () => assert.equal(existsSync(lockOf(m)), false, 'released when the write found the file changed'));
    await new ClaudeTrust(m.host).ensure(PARENT);
    assert.equal(existsSync(lockOf(m)), false);

    const linked = machine(mkdtempSync(join(dir, 'l-')));
    const target = join(dir, 'dotfiles-claude.json');
    writeFileSync(target, JSON.stringify(ACCOUNT));
    symlinkSync(target, linked.file);
    await new ClaudeTrust(linked.host).ensure(PARENT);
    assert.equal(read(target).projects[PARENT].hasTrustDialogAccepted, true);
    assert.equal(existsSync(lockOf(linked)), false, 'the lock is the one of the path the read script reports, as host-creds names it');
  }),
);

test(
  'a lock that stays held makes the write give up for this launch: the file and the other lock are left alone, and the next launch tries again',
  withDir(async (dir) => {
    const m = machine(dir);
    const text = JSON.stringify(ACCOUNT);
    writeFileSync(m.file, text);
    mkdirSync(lockOf(m));
    const trust = new ClaudeTrust(m.host, 1);
    await assert.rejects(trust.ensure(PARENT), /ocupado/);
    assert.equal(readFileSync(m.file, 'utf8'), text);
    assert.equal(existsSync(lockOf(m)), true, 'a lock it never took is not its to remove');
    assert.deepEqual(readdirSync(dir).filter((f) => f.includes('.twb')), []);
    rmdirSync(lockOf(m));
    await trust.ensure(PARENT);
    assert.equal(read(m.file).projects[PARENT].hasTrustDialogAccepted, true);
  }),
);

// Copilot CLI keeps the folders it trusts in the config.json of its folder, which starts with two comment lines.

const HEAD = '// User settings belong in settings.json.\n// This file is managed automatically.\n';
const SETTINGS = { firstLaunchAt: '2026-12-01T10:00:00.000Z', loggedInUsers: [{ host: 'https://github.com', login: 'ana' }], trustedFolders: ['/home/ana/shop', '/tmp/twb'] };
const settingsText = (doc: unknown) => `${HEAD}${JSON.stringify(doc, null, 2)}\n`;

/** A machine where Copilot CLI ran (its folder is there); with `copilotHome`, the folder its tmux server names as COPILOT_HOME. */
function copilotMachine(dir: string, copilotHome?: string): Machine {
  const m = machine(dir);
  const answer = copilotHome ? `COPILOT_HOME=${copilotHome}` : '-COPILOT_HOME';
  stub(join(dir, 'bin'), 'tmux', `[ "$1" = show-environment ] && [ "$3" = COPILOT_HOME ] && echo "${answer}" || exit 1`);
  const folder = copilotHome ?? join(dir, '.copilot');
  mkdirSync(folder, { recursive: true });
  return { ...m, file: join(folder, 'config.json') };
}

/** What the hub logged as a warning during the test. */
function warnings(t: TestContext): () => string[] {
  const warn = t.mock.method(console, 'warn', () => {});
  return () => warn.mock.calls.map((c) => String(c.arguments[0]));
}

test(
  'Copilot CLI: twb\'s folder is added to trustedFolders, keeping the comment lines, the other folders and settings, and the mode',
  withDir(async (dir) => {
    const m = copilotMachine(dir);
    writeFileSync(m.file, settingsText(SETTINGS));
    chmodSync(m.file, 0o640);
    await trustTempFolder(m.host, PARENT, 'copilot');
    // «/tmp/twb» starts the same but is not above it.
    assert.equal(readFileSync(m.file, 'utf8'), settingsText({ ...SETTINGS, trustedFolders: [...SETTINGS.trustedFolders, PARENT] }));
    assert.equal(mode(m.file), 0o640);
    assert.equal(existsSync(join(dir, '.claude.json')), false, "Claude Code's file is not its business");
  }),
);

test(
  'a Copilot CLI settings file made from nothing holds only trustedFolders, readable by its user only',
  withDir(async (dir) => {
    const m = copilotMachine(dir);
    await trustTempFolder(m.host, PARENT, 'copilot');
    assert.deepEqual(read(m.file), { trustedFolders: [PARENT] });
    assert.equal(mode(m.file), 0o600);
  }),
);

test(
  'with COPILOT_HOME in the tmux server it writes <folder>/config.json, never ~/.copilot/config.json',
  withDir(async (dir) => {
    const home = join(dir, 'elsewhere');
    const m = copilotMachine(dir, home);
    mkdirSync(join(dir, '.copilot'));
    const own = settingsText({ trustedFolders: [] });
    writeFileSync(join(dir, '.copilot', 'config.json'), own);
    writeFileSync(m.file, settingsText(SETTINGS));
    await trustTempFolder(m.host, PARENT, 'copilot');
    assert.equal(readFileSync(m.file, 'utf8'), settingsText({ ...SETTINGS, trustedFolders: [...SETTINGS.trustedFolders, PARENT] }));
    assert.equal(readFileSync(join(dir, '.copilot', 'config.json'), 'utf8'), own);
  }),
);

test(
  'a folder Copilot CLI already trusts, by itself or from a folder above it, leaves the file untouched',
  withDir(async (dir) => {
    for (const trusted of [PARENT, '/tmp', '/tmp/', '/']) {
      const m = copilotMachine(mkdtempSync(join(dir, 't-')));
      const text = `${HEAD}{"trustedFolders": [${JSON.stringify(trusted)}]}`;
      writeFileSync(m.file, text);
      await trustTempFolder(m.host, PARENT, 'copilot');
      assert.equal(readFileSync(m.file, 'utf8'), text, trusted);
      assert.equal(m.scripts.length, 1, 'only the read ran');
    }
  }),
);

test('a Copilot CLI file the hub cannot read as JSON, or whose trustedFolders is no list, is left as it is and the log says why', async (t) => {
  const logged = warnings(t);
  await withDir(async (dir) => {
    for (const [text, why] of [
      [`${HEAD}{"trustedFolders": [`, /no es JSON/],
      [`{\n  // a note further down\n  "trustedFolders": []\n}`, /no es JSON/],
      [`${HEAD}[1]`, /no es un objeto JSON/],
      [`${HEAD}{"trustedFolders": "/tmp"}`, /«trustedFolders» no es una lista/],
    ] as const) {
      const m = copilotMachine(mkdtempSync(join(dir, 'b-')));
      writeFileSync(m.file, text);
      await trustTempFolder(m.host, PARENT, 'copilot');
      assert.equal(readFileSync(m.file, 'utf8'), text);
      assert.match(logged().at(-1) ?? '', why);
      assert.match(logged().at(-1) ?? '', /ajustes de Copilot CLI en Prueba/);
    }
  })();
});

test('a missing Copilot CLI folder is not made: the log says so and the launch goes on', async (t) => {
  const logged = warnings(t);
  await withDir(async (dir) => {
    const m = copilotMachine(dir);
    rmSync(join(dir, '.copilot'), { recursive: true });
    await trustTempFolder(m.host, PARENT, 'copilot');
    assert.equal(existsSync(join(dir, '.copilot')), false);
    assert.match(logged().join('\n'), /No existe la carpeta de Copilot CLI en Prueba/);
  })();
});

test(
  'Antigravity records nothing: it trusts on its launch line',
  withDir(async (dir) => {
    const m = copilotMachine(dir);
    await trustTempFolder(m.host, PARENT, 'agy');
    assert.equal(m.scripts.length, 0);
    assert.equal(existsSync(m.file), false);
    assert.equal(existsSync(join(dir, '.claude.json')), false);
  }),
);
