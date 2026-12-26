import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:net';
import { dirname, join } from 'node:path';
import { mock, test, type TestContext } from 'node:test';
import type { Config, HostConfig } from './config.js';
import { shQuote, TmuxError } from './exec.js';
import { FIELDS, HostMonitor } from './host.js';
import { environmentScript, missingEnvironment, runNewSession, setEnvironment } from './tmux-env.js';

/** A machine as the hub reaches it: its tmux, its `locale` and the environment of the hub's session there. */
interface Machine {
  /** The global environment of its running tmux server; none runs when missing. */
  server?: Record<string, string>;
  /** The environment of the SSH session the script runs in. */
  env?: Record<string, string>;
  /** The locales installed there that read UTF-8. */
  utf8?: string[];
  /** Its `locale` behaves as macOS's (see MACOS_LOCALE). */
  macos?: boolean;
  /** It has no `locale` command. */
  noLocale?: boolean;
  /** The sockets of its SSH agents, and what `ssh-add -l` ends with on each ('hang': it never answers). */
  agents?: Record<string, 0 | 1 | 2 | 'hang'>;
  /** Links made there to what exists already, as `[link, target]`. */
  links?: [string, string][];
}

// Paths under the machine's root are written `~/…`: macOS's own agent is in one of launchd's two folders.
const VAR_RUN = '~/var/run/com.apple.launchd.a1/Listeners';
const PRIVATE_TMP = '~/private/tmp/com.apple.launchd.b2/Listeners';
const OWN = '~/own.sock';

const listen = (path: string) =>
  new Promise<Server>((resolve, reject) => {
    mkdirSync(dirname(path), { recursive: true });
    const server = createServer().once('error', reject);
    server.listen(path, () => resolve(server));
  });

/** The programs the script runs: the machine's PATH holds them and the fakes, nothing else. */
const TOOLS = ['env', 'mktemp', 'pgrep', 'rm', 'sleep'];

/**
 * `locale charmap` as macOS answers it: its `setlocale()` rejects every category when one fails,
 * and its `UTF-8` locale has no other category than LC_CTYPE. `full` are its complete locales.
 */
const macosLocale = (full: string[]) => `[ "$1" = charmap ] || exit 1
full() { case "$1" in ${["''", 'C', 'POSIX', ...full.map(shQuote)].join('|')}) ;; *) return 1 ;; esac; }
rejected() { echo US-ASCII; exit 0; }
if [ -n "$LC_ALL" ]; then full "$LC_ALL" || rejected; ctype=$LC_ALL
else full "$LANG" || rejected; [ "$LC_CTYPE" = UTF-8 ] || full "$LC_CTYPE" || rejected; ctype=\${LC_CTYPE:-$LANG}
fi
case "$ctype" in ''|C|POSIX) echo US-ASCII ;; *) echo UTF-8 ;; esac`;

/**
 * What the hub gives that machine's tmux server: `[name, value]` per variable. Every case also
 * checks that the script says whether a server runs there.
 */
async function check(machine: Machine, asked: string[] = []): Promise<string[][]> {
  // In /tmp and not in $TMPDIR: a socket path holds about 100 characters.
  const home = realpathSync(mkdtempSync('/tmp/twb-env-'));
  const at = (path: string) => path.replace(/^~/, home);
  const inHome = (vars: Record<string, string> = {}) => Object.fromEntries(Object.entries(vars).map(([k, v]) => [k, at(v)]));
  const servers: Server[] = [];
  try {
    for (const path of Object.keys(machine.agents ?? {})) servers.push(await listen(at(path)));
    for (const [link, target] of machine.links ?? []) {
      mkdirSync(dirname(at(link)), { recursive: true });
      symlinkSync(at(target), at(link));
    }
    const bin = join(home, 'bin');
    mkdirSync(bin);
    const fake = (name: string, body: string) => {
      writeFileSync(join(bin, name), `#!/bin/sh\n${body}\n`);
      chmodSync(join(bin, name), 0o755);
    };
    for (const tool of TOOLS) symlinkSync(which(tool), join(bin, tool));
    fake(
      'tmux',
      machine.server
        ? `case "$*" in 'show-environment -g') exit 0 ;; ` +
            Object.entries(inHome(machine.server)).map(([k, v]) => `'show-environment -g ${k}') printf '%s\\n' ${shQuote(`${k}=${v}`)} ;; `).join('') +
            `*) echo 'unknown variable' >&2; exit 1 ;; esac`
        : `echo 'no server running' >&2; exit 1`,
    );
    // The locale that counts is LC_ALL, else LC_CTYPE, else LANG, as for any program.
    if (machine.macos) fake('locale', macosLocale(machine.utf8 ?? ['C.UTF-8']));
    else if (!machine.noLocale) {
      const utf8 = (machine.utf8 ?? ['C.UTF-8']).map(shQuote).join('|');
      fake('locale', `[ "$1" = charmap ] || exit 1; case "\${LC_ALL:-\${LC_CTYPE:-\${LANG:-}}}" in ${utf8 || "''"}) echo UTF-8 ;; *) echo ANSI_X3.4-1968 ;; esac`);
    }
    const log = join(home, 'asked');
    const answers = Object.entries(machine.agents ?? {}).map(([path, answer]) => `${shQuote(at(path))}) ${answer === 'hang' ? 'sleep 30' : `exit ${answer}`} ;; `);
    fake('ssh-add', `[ "$1" = -l ] || exit 2; printf '%s\\n' "$SSH_AUTH_SOCK" >> ${shQuote(log)}; case "$SSH_AUTH_SOCK" in ${answers.join('')}esac; exit 2`);
    const env = { PATH: bin, HOME: home, TMPDIR: home, ...inHome(machine.env) };
    const exec = {
      tmuxCommand: shQuote(join(bin, 'tmux')),
      shell: (script: string) =>
        new Promise<string>((resolve, reject) => execFile('/bin/sh', ['-c', script], { env }, (err, out) => (err ? reject(err) : resolve(out)))),
    };
    const { running, variables } = await missingEnvironment(exec, [at('~/var/run/com.apple.launchd.*/Listeners'), at('~/private/tmp/com.apple.launchd.*/Listeners')]);
    assert.equal(running, machine.server !== undefined);
    if (existsSync(log)) asked.push(...readFileSync(log, 'utf8').split('\n').filter(Boolean).map((p) => p.replace(home, '~')));
    return Object.entries(variables).map(([name, value]) => [name, value.replace(home, '~')]);
  } finally {
    for (const server of servers) server.close();
    rmSync(home, { recursive: true, force: true });
  }
}

/** Where a program of this machine is. */
function which(tool: string): string {
  for (const dir of ['/usr/bin', '/bin']) if (existsSync(join(dir, tool))) return join(dir, tool);
  throw new Error(`no ${tool} here`);
}

test('with no tmux server and no locale in the session, the server gets a UTF-8 LC_CTYPE', async () => {
  assert.deepEqual(await check({}), [['LC_CTYPE', 'C.UTF-8']]);
});

test('a server whose LANG is a UTF-8 locale installed there is left alone', async () => {
  assert.deepEqual(await check({ server: { LANG: 'es_ES.UTF-8' }, utf8: ['es_ES.UTF-8', 'C.UTF-8'] }), []);
});

test('a server with no locale of its own is judged by itself, not by the session the script runs in', async () => {
  assert.deepEqual(await check({ server: {}, env: { LANG: 'C.UTF-8' } }), [['LC_CTYPE', 'C.UTF-8']]);
});

test('a locale that is named but not installed counts as not UTF-8, and only LC_CTYPE is set', async () => {
  assert.deepEqual(await check({ server: { LANG: 'xx_XX.UTF-8' }, utf8: ['en_US.UTF-8'] }), [['LC_CTYPE', 'en_US.UTF-8']]);
});

test('the server\'s LC_CTYPE decides over its LANG', async () => {
  assert.deepEqual(await check({ server: { LC_CTYPE: 'C.UTF-8', LANG: 'xx_XX.UTF-8' } }), []);
});

test('with no tmux server, a UTF-8 locale of the session is kept: the server will inherit it', async () => {
  assert.deepEqual(await check({ env: { LANG: 'C.UTF-8' } }), []);
});

test('an LC_ALL set by the owner is never overridden', async () => {
  assert.deepEqual(await check({ server: { LC_ALL: 'C' } }), []);
  assert.deepEqual(await check({ env: { LC_ALL: 'C' } }), []);
});

test('a machine without the locale command is left alone', async () => {
  assert.deepEqual(await check({ noLocale: true }), []);
});

test('a machine where no UTF-8 locale is found is left alone', async () => {
  assert.deepEqual(await check({ utf8: [] }), []);
});

test('the last candidate, UTF-8, is used when it is the only one', async () => {
  assert.deepEqual(await check({ server: {}, utf8: ['UTF-8'] }), [['LC_CTYPE', 'UTF-8']]);
});

test("a Mac's UTF-8 locale, which is good as LC_CTYPE alone, is kept", async () => {
  assert.deepEqual(await check({ macos: true, server: { LC_CTYPE: 'UTF-8' } }), []);
  assert.deepEqual(await check({ macos: true, env: { LC_CTYPE: 'UTF-8' } }), []);
});

test('a LANG that is not installed on a Mac keeps no candidate from passing', async () => {
  assert.deepEqual(await check({ macos: true, server: { LANG: 'xx_XX.UTF-8' } }), [['LC_CTYPE', 'C.UTF-8']]);
  assert.deepEqual(await check({ macos: true, env: { LANG: 'xx_XX.UTF-8' } }), [['LC_CTYPE', 'C.UTF-8']]);
  assert.deepEqual(await check({ macos: true, server: { LANG: 'xx_XX.UTF-8' }, utf8: [] }), [['LC_CTYPE', 'UTF-8']]);
});

test('an LC_ALL of the session the script runs in does not judge the locale of a running server', async () => {
  assert.deepEqual(await check({ server: { LANG: 'xx_XX.UTF-8' }, env: { LC_ALL: 'C.UTF-8' } }), [['LC_CTYPE', 'C.UTF-8']]);
});

// The machine of these has a UTF-8 locale: only its SSH agent is in play.
const mac = (machine: Machine): Machine => ({ ...machine, server: { LANG: 'C.UTF-8', ...machine.server } });

test("a server without SSH_AUTH_SOCK gets macOS's agent, in /var/run or in /private/tmp", async () => {
  for (const path of [VAR_RUN, PRIVATE_TMP]) {
    assert.deepEqual(await check(mac({ agents: { [path]: 0 } })), [['SSH_AUTH_SOCK', path]]);
  }
});

test('an agent with no keys counts: ssh can add the key on its first use', async () => {
  assert.deepEqual(await check(mac({ agents: { [VAR_RUN]: 1 } })), [['SSH_AUTH_SOCK', VAR_RUN]]);
});

test('a launchd socket that ssh-add cannot talk to is not the agent: the next one is', async () => {
  assert.deepEqual(await check(mac({ agents: { [VAR_RUN]: 2, [PRIVATE_TMP]: 0 } })), [['SSH_AUTH_SOCK', PRIVATE_TMP]]);
});

test('an agent that hangs is given up for the next one', async () => {
  const asked: string[] = [];
  assert.deepEqual(await check(mac({ agents: { [VAR_RUN]: 'hang', [PRIVATE_TMP]: 0 } }), asked), [['SSH_AUTH_SOCK', PRIVATE_TMP]]);
  assert.deepEqual(asked, [VAR_RUN, PRIVATE_TMP]);
});

test("a socket of the user's own the server has is kept, and nothing is asked of any agent", async () => {
  const asked: string[] = [];
  assert.deepEqual(await check(mac({ server: { SSH_AUTH_SOCK: OWN }, agents: { [OWN]: 'hang', [VAR_RUN]: 0 } }), asked), []);
  assert.deepEqual(asked, []);
});

/** Paths a login session makes with a random name: launchd's, ssh-agent's (or a forwarded agent's) and OpenSSH 10.1's. */
const OF_A_SESSION = ['~/private/tmp/com.apple.launchd.x9/Listeners', '~/tmp/ssh-Xq3k/agent.4242', '~/.ssh/agent/s.Xq3k.sshd.Yz'];

/** Paths somebody wrote: gpg-agent's, one of their own under ~/.ssh and any other. */
const OF_THE_OWNER = ['~/.gnupg/S.gpg-agent.ssh', '~/.ssh/agent.sock', '~/gone.sock'];

test('a dead SSH_AUTH_SOCK with a path a login session made is replaced', async () => {
  for (const path of OF_A_SESSION) {
    assert.deepEqual(await check(mac({ server: { SSH_AUTH_SOCK: path }, agents: { [VAR_RUN]: 0 } })), [['SSH_AUTH_SOCK', VAR_RUN]], path);
    assert.deepEqual(await check({ env: { LANG: 'C.UTF-8', SSH_AUTH_SOCK: path }, agents: { [VAR_RUN]: 0 } }), [['SSH_AUTH_SOCK', VAR_RUN]], path);
  }
});

test("a dead SSH_AUTH_SOCK with a path of the owner's stays, on a running server or for a new one: its agent may start later", async () => {
  for (const path of OF_THE_OWNER) {
    const asked: string[] = [];
    assert.deepEqual(await check(mac({ server: { SSH_AUTH_SOCK: path }, agents: { [VAR_RUN]: 0 } }), asked), [], path);
    assert.deepEqual(await check({ env: { LANG: 'C.UTF-8', SSH_AUTH_SOCK: path }, agents: { [VAR_RUN]: 0 } }, asked), [], path);
    assert.deepEqual(asked, []);
  }
});

test("with no tmux server, the session's own agent is kept: the server will inherit it", async () => {
  assert.deepEqual(await check({ env: { LANG: 'C.UTF-8', SSH_AUTH_SOCK: OWN }, agents: { [OWN]: 0, [VAR_RUN]: 0 } }), []);
  assert.deepEqual(await check({ env: { LANG: 'C.UTF-8' }, agents: { [VAR_RUN]: 0 } }), [['SSH_AUTH_SOCK', VAR_RUN]]);
});

test('a server without an agent does not take the one of the session the script runs in as its own', async () => {
  assert.deepEqual(await check(mac({ env: { SSH_AUTH_SOCK: OWN }, agents: { [OWN]: 0, [VAR_RUN]: 0 } })), [['SSH_AUTH_SOCK', VAR_RUN]]);
});

/** A socket of this machine that belongs to another user, if there is one to link to. */
const foreign = ['/run/systemd/journal/stdout', '/run/dbus/system_bus_socket', '/var/run/mDNSResponder'].find(
  (path) => existsSync(path) && statSync(path).isSocket() && statSync(path).uid !== process.getuid!(),
);
const noForeign = !foreign && 'no socket of another user here';

test('a launchd socket of another user is never taken', { skip: noForeign }, async () => {
  const asked: string[] = [];
  const machine = mac({ links: [[VAR_RUN, foreign!]], agents: { [PRIVATE_TMP]: 0 } });
  assert.deepEqual(await check(machine, asked), [['SSH_AUTH_SOCK', PRIVATE_TMP]]);
  assert.deepEqual(asked, [PRIVATE_TMP]);
});

test("a server's SSH_AUTH_SOCK of a login session that is another user's socket is replaced", { skip: noForeign }, async () => {
  const path = OF_A_SESSION[1]!;
  const machine = mac({ server: { SSH_AUTH_SOCK: path }, links: [[path, foreign!]], agents: { [VAR_RUN]: 0 } });
  assert.deepEqual(await check(machine), [['SSH_AUTH_SOCK', VAR_RUN]]);
});

test('a socket whose folder has a space in its name is taken whole', async () => {
  const spaced = '~/var/run/com.apple.launchd.a b/Listeners';
  assert.deepEqual(await check(mac({ agents: { [spaced]: 0 } })), [['SSH_AUTH_SOCK', spaced]]);
});

test('a machine where no agent answers gets no SSH_AUTH_SOCK', async () => {
  assert.deepEqual(await check(mac({})), []);
  assert.deepEqual(await check(mac({ agents: { [VAR_RUN]: 2 } })), []);
});

test('both variables are set at once on a machine that lacks both', async () => {
  assert.deepEqual(await check({ agents: { [VAR_RUN]: 0 } }), [['LC_CTYPE', 'C.UTF-8'], ['SSH_AUTH_SOCK', VAR_RUN]]);
});

// The line by which the script says whether a tmux server runs on the machine.
const RUNNING = 'tmux-server\trunning\n';
const NO_SERVER = 'tmux-server\tnone\n';

/** What the hub takes from a machine whose script printed `out`. */
const accepted = (out: string) => missingEnvironment({ tmuxCommand: 'false', shell: async () => out });

test('only LC_CTYPE and SSH_AUTH_SOCK are taken from the output, and a value with control characters is dropped', async () => {
  const out = `${RUNNING}LD_PRELOAD\t/tmp/x.so\nLANG\tC\nLC_CTYPE\tC.UTF-8\x1b[31m\nSSH_AUTH_SOCK\t/tmp/a\tb\nSSH_AUTH_SOCK\t\nwarning: something\n`;
  assert.deepEqual(await accepted(out), { running: true, variables: {} });
});

test('an output that does not say whether a server runs is not a check: nothing is taken from it', async () => {
  for (const out of ['', 'LC_CTYPE\tC.UTF-8\n', 'tmux-server\tmaybe\n']) await assert.rejects(accepted(out));
});

test("a socket path that ends in ';' is not taken by tmux as the end of the command", () => {
  assert.deepEqual(setEnvironment({ SSH_AUTH_SOCK: '/tmp/agent;' }), ['set-environment', '-g', 'SSH_AUTH_SOCK', '/tmp/agent\\;']);
});

/** A machine whose script prints `out`, or fails with it; `ran` holds the tmux commands and the environment of each. */
function opening(out: string | Error) {
  const ran: { args: string[]; env?: Record<string, string> }[] = [];
  const host = {
    name: 'Prueba',
    exec: {
      tmuxCommand: 'false',
      shell: () => (out instanceof Error ? Promise.reject(out) : Promise.resolve(out)),
      run: async (args: string[], _timeout?: number, _input?: string, env?: Record<string, string>) => {
        ran.push({ args, ...(env && Object.keys(env).length ? { env } : {}) });
        return '$1 %1\n';
      },
    },
  } as unknown as HostMonitor;
  return { host, ran };
}

const NEW_SESSION = ['new-session', '-d'];

test('with no server running, the variables are the environment of the tmux that runs new-session, as they are', async () => {
  const { host, ran } = opening(`${NO_SERVER}LC_CTYPE\tC.UTF-8\nSSH_AUTH_SOCK\t/tmp/agent;\n`);
  assert.equal(await runNewSession(host, NEW_SESSION), '$1 %1\n');
  assert.deepEqual(ran, [{ args: NEW_SESSION, env: { LC_CTYPE: 'C.UTF-8', SSH_AUTH_SOCK: '/tmp/agent;' } }]);
});

test('with a server running, the variables are set on it before new-session, in the same command', async () => {
  const { host, ran } = opening(`${RUNNING}LC_CTYPE\tC.UTF-8\nSSH_AUTH_SOCK\t/tmp/agent\n`);
  assert.equal(await runNewSession(host, NEW_SESSION), '$1 %1\n');
  assert.deepEqual(ran, [{ args: ['set-environment', '-g', 'LC_CTYPE', 'C.UTF-8', ';', 'set-environment', '-g', 'SSH_AUTH_SOCK', '/tmp/agent', ';', ...NEW_SESSION] }]);
});

test('a machine that lacks nothing runs new-session alone', async () => {
  for (const out of [RUNNING, NO_SERVER]) {
    const { host, ran } = opening(out);
    await runNewSession(host, NEW_SESSION);
    assert.deepEqual(ran, [{ args: NEW_SESSION }]);
  }
});

test('a check that cannot be done runs new-session as it was, and the log says why without what the machine wrote', async () => {
  const warn = mock.method(console, 'warn', () => {});
  try {
    for (const out of [new TmuxError('Command failed: ssh SECRET', 'SECRET', 255), new TmuxError('SECRET', '', 'timeout'), new Error('SECRET'), 'LC_CTYPE\tSECRET\n']) {
      const { host, ran } = opening(out);
      assert.equal(await runNewSession(host, NEW_SESSION), '$1 %1\n');
      assert.deepEqual(ran, [{ args: NEW_SESSION }]);
    }
    const head = '[tmux] No se ha podido comprobar el entorno de tmux en Prueba: ';
    assert.deepEqual(
      warn.mock.calls.map((c) => c.arguments),
      [[`${head}no se puede conectar con la máquina`], [`${head}no ha respondido a tiempo`], [`${head}la comprobación ha fallado`], [`${head}la comprobación ha fallado`]],
    );
  } finally {
    warn.mock.restore();
  }
});

test('a new-session that fails is an error, not a check that could not be done', async () => {
  const { host } = opening(NO_SERVER);
  host.exec.run = async () => {
    throw new TmuxError('duplicate session: shop', 'duplicate session: shop', 1);
  };
  await assert.rejects(runNewSession(host, NEW_SESSION), /duplicate session/);
});

/** Waits for what a poll leaves running in the background. */
const settle = () => new Promise((resolve) => setImmediate(resolve));

/**
 * A monitor of a machine whose tmux server, `server.pid`, lacks LC_CTYPE: `check` answers for the
 * script (`server.checks` counts them) and `server.set` holds what the hub set.
 */
function monitor(t: TestContext) {
  const machine: HostConfig = { id: 'mac', name: 'Prueba', local: true, sshOptions: [], tmux: 'false', socketArgs: [] };
  const host = new HostMonitor(machine, { pollIntervalMs: 600_000 } as Config);
  t.after(() => host.stop());
  const server = {
    pid: '100' as string | undefined,
    checks: 0,
    set: [] as string[][],
    check: (): Promise<string> => Promise.resolve(`${RUNNING}LC_CTYPE\tC.UTF-8\n`),
  };
  const values: Partial<Record<(typeof FIELDS)[number], string>> = { session_id: '$1', session_name: 'twb', window_id: '@1', pane_id: '%1' };
  t.mock.method(host.exec, 'runFormat', async () => FIELDS.map((f) => (f === 'pid' ? (server.pid ?? '') : (values[f] ?? ''))).join('\x1f'));
  t.mock.method(host.exec, 'run', async (args: string[]) => {
    if (args[0] === 'set-environment') server.set.push(args);
    return '';
  });
  t.mock.method(host.exec, 'shell', (script: string) => {
    if (script !== environmentScript(host.exec.tmuxCommand)) return Promise.resolve('');
    server.checks++;
    return server.check();
  });
  const poll = async () => {
    await host.refresh();
    await settle();
  };
  return { host, server, poll };
}

const SET_LC_CTYPE = ['set-environment', '-g', 'LC_CTYPE', 'C.UTF-8'];

test('a machine is repaired at the first reading of its tmux server, and not again while it is the same one', async (t) => {
  const { server, poll } = monitor(t);
  await poll();
  await poll();
  assert.equal(server.checks, 1);
  assert.deepEqual(server.set, [SET_LC_CTYPE]);
});

test('another tmux server is checked again', async (t) => {
  const { server, poll } = monitor(t);
  await poll();
  server.pid = '200';
  await poll();
  assert.equal(server.checks, 2);
});

test('when the script finds no server there, the reading sets nothing', async (t) => {
  const { server, poll } = monitor(t);
  server.check = () => Promise.resolve(`${NO_SERVER}LC_CTYPE\tC.UTF-8\n`);
  await poll();
  assert.equal(server.checks, 1);
  assert.deepEqual(server.set, []);
});

test('several variables are set in one command', async (t) => {
  const { server, poll } = monitor(t);
  server.check = () => Promise.resolve(`${RUNNING}LC_CTYPE\tC.UTF-8\nSSH_AUTH_SOCK\t/tmp/agent\n`);
  await poll();
  assert.deepEqual(server.set, [[...SET_LC_CTYPE, ';', 'set-environment', '-g', 'SSH_AUTH_SOCK', '/tmp/agent']]);
});

test('the reading does not wait for the check, and the readings made meanwhile do not start another', async (t) => {
  const { host, server, poll } = monitor(t);
  let answer!: (out: string) => void;
  server.check = () => new Promise((resolve) => (answer = resolve));
  await poll();
  assert.equal(host.snapshot.status, 'ok');
  await poll();
  assert.equal(server.checks, 1);
  answer(`${RUNNING}LC_CTYPE\tC.UTF-8\n`);
  await settle();
  assert.deepEqual(server.set, [SET_LC_CTYPE]);
});

test('a check that could not reach the machine is made again at the next reading', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const { server, poll } = monitor(t);
  const answer = server.check;
  server.check = () => Promise.reject(new TmuxError('', '', 255));
  await poll();
  server.check = answer;
  await poll();
  assert.deepEqual(server.set, [SET_LC_CTYPE]);
});

test('a check that runs out of time is not repeated on every reading', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const { server, poll } = monitor(t);
  server.check = () => Promise.reject(new TmuxError('', '', 'timeout'));
  await poll();
  await poll();
  assert.equal(server.checks, 1);
});

test('a check that fails on the machine is not repeated on the same server, and the log says so', async (t) => {
  const warn = t.mock.method(console, 'warn', () => {});
  const { host, server, poll } = monitor(t);
  server.check = () => Promise.reject(new TmuxError('', '', 2));
  await poll();
  await poll();
  assert.equal(server.checks, 1);
  assert.equal(host.snapshot.status, 'ok');
  assert.deepEqual(warn.mock.calls.map((c) => c.arguments), [['[tmux] No se ha podido comprobar el entorno de tmux en Prueba: la comprobación ha fallado']]);
});

test('a stopped monitor sets nothing, whether it was stopped before the reading or during the check', async (t) => {
  const stopped = monitor(t);
  stopped.host.stop();
  await stopped.poll();
  assert.equal(stopped.server.checks, 0);

  const { host, server, poll } = monitor(t);
  let answer!: (out: string) => void;
  server.check = () => new Promise((resolve) => (answer = resolve));
  await poll();
  host.stop();
  answer(`${RUNNING}LC_CTYPE\tC.UTF-8\n`);
  await settle();
  assert.deepEqual(server.set, []);
});
