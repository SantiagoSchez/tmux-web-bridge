import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createServer as createHttpsServer } from 'node:https';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Duplex } from 'node:stream';
import { test, type TestContext } from 'node:test';
import { copilotMeters, copilotPlanName, creditsAsDollars, type CopilotUsage } from '../../shared/copilot.js';
import type { QuietReason } from '../../shared/mute.js';
import type { CopilotAccountsInfo, PushPayload } from '../../shared/types.js';
import { copilotUsageScript, copilotWarningNotice, copilotWarnings, CopilotUsageWatch, parseCopilotUsage } from './copilot-usage.js';
import type { Config, HostConfig } from './config.js';
import { EXTRA_PATH, shQuote, TmuxError, TmuxExec } from './exec.js';
import { fakeExec, stub } from './fixtures/gemini-machine.js';
import type { HostMonitor } from './host.js';

/** An answer of copilot_internal/user, trimmed to what is read, as GitHub gave it for a plan past its included credits. */
function answer(premium: Record<string, unknown>, extra: Record<string, unknown> = {}): string {
  return JSON.stringify({
    login: 'dev-user',
    copilot_plan: 'individual_max',
    quota_reset_date: '2027-01-01',
    quota_reset_date_utc: '2027-01-01T00:00:00.000Z',
    quota_snapshots: {
      chat: { unlimited: true, entitlement: 0, credits_used: 0 },
      premium_interactions: { entitlement: 20000, credits_used: 31365, overage_entitlement: 19900, overage_permitted: true, remaining: -11366, unlimited: false, ...premium },
    },
    ...extra,
  });
}

const RESET = Date.parse('2027-01-01T00:00:00Z') / 1000;

test('the usage of the month: included credits, those used, the additional budget and the reset', () => {
  assert.deepEqual(parseCopilotUsage(answer({})), {
    kind: 'ok',
    login: 'dev-user',
    usage: { plan: 'individual_max', entitlement: 20000, used: 31365, budget: 19900, unlimited: false, resetsAt: RESET },
  });
  // No additional usage allowed: no budget.
  const strict = parseCopilotUsage(answer({ credits_used: 1200, overage_permitted: false, overage_entitlement: 0 }));
  assert.equal(strict.kind === 'ok' && strict.usage.budget, 0);
  // Without credits_used, what remains says it.
  const older = parseCopilotUsage(answer({ credits_used: undefined, remaining: 500 }));
  assert.equal(older.kind === 'ok' && older.usage.used, 19500);
  // Only the date of the reset: midnight UTC.
  const dateOnly = parseCopilotUsage(answer({}, { quota_reset_date_utc: undefined }));
  assert.equal(dateOnly.kind === 'ok' && dateOnly.usage.resetsAt, RESET);
});

test('a machine with nothing to ask with is no error; a refusal or an answer without the usage is one', () => {
  for (const why of ['no-copilot', 'no-tools', 'no-login']) assert.deepEqual(parseCopilotUsage(`{"twb":"${why}"}\n`), { kind: 'none' });
  assert.deepEqual(parseCopilotUsage('{"message":"Bad credentials","status":"401"}'), { kind: 'error', message: 'GitHub: Bad credentials' });
  assert.equal(parseCopilotUsage('{"login":"dev-user","quota_snapshots":{}}').kind, 'error');
  assert.equal(parseCopilotUsage('<html>').kind, 'error');
});

test('the plans by the names people give them', () => {
  assert.equal(copilotPlanName('individual_max'), 'Max');
  assert.equal(copilotPlanName('individual_pro_plus'), 'Pro+');
  assert.equal(copilotPlanName('business'), 'Business');
  assert.equal(copilotPlanName('something_new'), 'something_new');
  assert.equal(copilotPlanName(undefined), undefined);
});

const usage = (used: number, budget = 19900): CopilotUsage => ({ plan: 'individual_max', entitlement: 20000, used, budget, unlimited: false, resetsAt: RESET });

test('the meters: the included credits past 100 % once spent, and the additional usage over the budget, in dollars', () => {
  assert.equal(creditsAsDollars(11366), '$113.66');
  assert.deepEqual(
    copilotMeters(usage(31365)).map((m) => [m.label, m.pct, m.detail]),
    [
      ['Mes', 157, '31.365 / 20.000 créditos'],
      ['Extra', 57, '$113.65 / $199.00'],
    ],
  );
  assert.deepEqual(copilotMeters(usage(5000)).map((m) => [m.label, m.pct]), [['Mes', 25], ['Extra', 0]]);
  // No budget: no Extra; an unlimited plan: no meter.
  assert.deepEqual(copilotMeters(usage(5000, 0)).map((m) => m.label), ['Mes']);
  assert.deepEqual(copilotMeters({ ...usage(5000), unlimited: true }), []);
});

test('the warnings of the month: most of the included credits, all of them, most of the budget', () => {
  assert.deepEqual(copilotWarnings(usage(17999)), []);
  assert.deepEqual(copilotWarnings(usage(18000)), ['included90']);
  assert.deepEqual(copilotWarnings(usage(31365)), ['included90', 'included100']);
  assert.deepEqual(copilotWarnings(usage(20000 + 17910)), ['included90', 'included100', 'extra90']);
  assert.deepEqual(copilotWarnings(usage(25000, 0)), ['included90', 'included100']);
});

/** A machine that answers the script with `out`, connected or not. */
function machine(id: string, out: () => string, status: 'ok' | 'error' = 'ok'): HostMonitor {
  return { id, name: id, snapshot: { status }, exec: { shell: async () => out() } } as unknown as HostMonitor;
}

const NOW = Date.parse('2026-12-22T12:00:00Z');
const NO_RESET = { quota_reset_date: undefined, quota_reset_date_utc: undefined };

/**
 * A hub that reads `octo-dev` on dev-box, with a budget of 19900 over its 20000 credits, and whose push
 * service the test sets: quiet, or with so many browsers accepting. `read` changes what dev-box answers,
 * lets the reading be due and returns the warnings the hub tried to send at it.
 */
function warningHub(t: TestContext) {
  const dir = tempDir(t);
  const state = {
    quiet: null as QuietReason | null,
    accepted: 1,
    clock: NOW,
    devBox: (): string => answer({ credits_used: 0 }, { login: 'octo-dev' }),
    laptop: (): string => '{"twb":"no-copilot"}',
  };
  const tried: PushPayload[] = [];
  const hosts = [machine('dev-box', () => state.devBox()), machine('laptop', () => state.laptop())];
  const make = () =>
    new CopilotUsageWatch({
      hosts: () => hosts,
      push: { quiet: () => state.quiet, send: async (p) => (tried.push(p), state.accepted) },
      dataDir: dir,
      now: () => state.clock,
    });
  let watch = make();
  const pass = async () => {
    const before = tried.length;
    state.clock += 11 * 60_000;
    await watch.readDue();
    return tried.slice(before).map((p) => p.tag.replace('copilot:', ''));
  };
  return {
    state,
    tried,
    pass,
    file: join(dir, 'copilot-warned.json'),
    watch: () => watch,
    restart: () => (watch = make()),
    read: (used: number, premium: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) => {
      state.devBox = () => answer({ credits_used: used, ...premium }, { login: 'octo-dev', ...extra });
      return pass();
    },
  };
}

test('each threshold warns as it is reached, and no reading repeats it', async (t) => {
  const hub = warningHub(t);
  assert.deepEqual(await hub.read(17000), []);
  assert.deepEqual(await hub.read(18500), ['octo-dev:included90']);
  assert.deepEqual(await hub.read(19000), []);
  assert.deepEqual(await hub.read(20500), ['octo-dev:included100']);
  assert.deepEqual(await hub.read(37910), ['octo-dev:extra90']);
  assert.deepEqual(await hub.read(38000), []);
  assert.deepEqual(
    hub.tried.map((p) => p.title),
    ['⚠️ Copilot Max (octo-dev): 90 % del mes', '⚠️ Copilot Max (octo-dev): créditos del mes agotados', '🛑 Copilot Max (octo-dev): 90 % del presupuesto extra'],
  );
});

test('a first reading past several thresholds sends only the furthest one', async (t) => {
  const spent = warningHub(t);
  assert.deepEqual(await spent.read(31365), ['octo-dev:included100']);
  assert.deepEqual(await spent.read(31365), []);
  const over = warningHub(t);
  assert.deepEqual(await over.read(39000), ['octo-dev:extra90']);
  assert.deepEqual(await over.read(39000), []);
});

test('an unlimited plan never warns', async (t) => {
  const hub = warningHub(t);
  assert.deepEqual(await hub.read(31365, { unlimited: true }), []);
});

test('a hub started again does not repeat what it warned', async (t) => {
  const hub = warningHub(t);
  await hub.read(18000);
  hub.restart();
  assert.deepEqual(await hub.read(19000), []);
  assert.deepEqual(JSON.parse(readFileSync(hub.file, 'utf8')), { 'octo-dev': { resetsAt: RESET, sent: ['included90'] } });
});

test('a month with another reset warns again', async (t) => {
  const hub = warningHub(t);
  await hub.read(18500);
  assert.deepEqual(await hub.read(18500, {}, { quota_reset_date_utc: '2027-02-01T00:00:00.000Z' }), ['octo-dev:included90']);
});

test('a threshold the usage leaves is forgotten: a month with no reset date warns again, and so does a raised budget', async (t) => {
  const hub = warningHub(t);
  assert.deepEqual(await hub.read(18200, {}, NO_RESET), ['octo-dev:included90']);
  assert.deepEqual(await hub.read(400, {}, NO_RESET), []);
  assert.deepEqual(await hub.read(18200, {}, NO_RESET), ['octo-dev:included90']);

  assert.deepEqual(await hub.read(39000, {}, NO_RESET), ['octo-dev:extra90']);
  assert.deepEqual(await hub.read(39000, { overage_entitlement: 40000 }, NO_RESET), []);
  assert.deepEqual(await hub.read(57000, { overage_entitlement: 40000 }, NO_RESET), ['octo-dev:extra90']);
});

test('a warning held back by the quiet schedule or the mute goes out at a later reading, and nothing is tried meanwhile', async (t) => {
  const log = t.mock.method(console, 'log', () => {});
  const logged = () => log.mock.calls.map((c) => String(c.arguments[0])).filter((l) => l.startsWith('[copilot]'));
  for (const quiet of ['quiet hours', 'muted'] as const) {
    const hub = warningHub(t);
    log.mock.resetCalls();
    hub.state.quiet = quiet;
    assert.deepEqual(await hub.read(18000), [], quiet);
    assert.deepEqual(logged(), []);
    hub.state.quiet = null;
    assert.deepEqual(await hub.read(18600), ['octo-dev:included90']);
    assert.deepEqual(logged(), ['[copilot] ⚠️ Copilot Max (octo-dev): 90 % del mes']);
    assert.deepEqual(await hub.read(18600), []);
  }
});

test('a warning no browser accepted is tried again, with the furthest threshold reached then, until one does', async (t) => {
  const log = t.mock.method(console, 'log', () => {});
  const hub = warningHub(t);
  hub.state.accepted = 0;
  assert.deepEqual(await hub.read(18000), ['octo-dev:included90']);
  assert.deepEqual(await hub.read(18100), ['octo-dev:included90']);
  assert.equal(log.mock.callCount(), 0, 'nothing was sent, so nothing says it was');
  hub.restart();
  assert.deepEqual(await hub.read(20100), ['octo-dev:included100']);
  hub.state.accepted = 2;
  assert.deepEqual(await hub.read(20200), ['octo-dev:included100']);
  assert.deepEqual(await hub.read(20300), []);
});

test('what was warned is forgotten in the quiet schedule too', async (t) => {
  const hub = warningHub(t);
  await hub.read(18200, {}, NO_RESET);
  hub.state.quiet = 'quiet hours';
  await hub.read(400, {}, NO_RESET);
  hub.state.quiet = null;
  assert.deepEqual(await hub.read(18200, {}, NO_RESET), ['octo-dev:included90']);
});

test('a warning whose month ended before any new reading is never sent, and the record of that month is dropped', async (t) => {
  const hub = warningHub(t);
  await hub.read(18500);
  hub.state.quiet = 'quiet hours';
  await hub.read(20500);
  hub.state.quiet = null;
  hub.state.clock = Date.parse('2027-01-01T06:00:00Z');
  hub.state.devBox = () => {
    throw new Error('ssh: connect to host: Connection timed out');
  };
  hub.state.laptop = () => answer({ credits_used: 100 }, { login: 'octo-work', quota_reset_date_utc: '2027-02-01T00:00:00.000Z' });
  assert.deepEqual(await hub.pass(), []);
  assert.deepEqual(JSON.parse(readFileSync(hub.file, 'utf8')), {});
});

test('an account no machine uses any more is not warned about', async (t) => {
  const hub = warningHub(t);
  hub.state.quiet = 'quiet hours';
  await hub.read(18500);
  hub.state.quiet = null;
  hub.state.devBox = () => '{"twb":"no-login"}';
  assert.deepEqual(await hub.pass(), []);
});

test('a file of warnings that is broken or of another shape reads as empty', async (t) => {
  const others = [
    '{"octo-dev',
    'null',
    '[]',
    `{"octo-dev|included90|${RESET}":1797940000000}`,
    '{"octo-dev":null}',
    `{"octo-dev":{"resetsAt":${RESET},"sent":"included90"}}`,
    `{"octo-dev":{"sent":["included90"]}}`,
  ];
  for (const text of others) {
    const hub = warningHub(t);
    writeFileSync(hub.file, text);
    hub.restart();
    assert.deepEqual(await hub.read(18500), ['octo-dev:included90'], text);
    assert.deepEqual(JSON.parse(readFileSync(hub.file, 'utf8')), { 'octo-dev': { resetsAt: RESET, sent: ['included90'] } }, text);
  }
});

test('a machine whose reading fails keeps the account it had, with the error, and no account comes from none', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'copilot-usage-'));
  try {
    let out = answer({ credits_used: 100 });
    let clock = 0;
    const hosts = [machine('dev-box', () => out)];
    const watch = new CopilotUsageWatch({ hosts: () => hosts, push: { quiet: () => null, send: async () => 1 }, dataDir: dir, now: () => clock });
    await watch.readDue();
    out = '{"message":"Bad credentials"}';
    clock += 11 * 60_000;
    await watch.readDue();
    const [acc] = watch.info().accounts;
    assert.equal(acc?.usage?.used, 100);
    assert.equal(acc?.usageError, 'GitHub: Bad credentials');

    const mac = [machine('mac', () => '{"twb":"no-login"}')];
    const none = new CopilotUsageWatch({ hosts: () => mac, push: { quiet: () => null, send: async () => 1 }, dataDir: dir });
    await none.readDue();
    assert.deepEqual(none.info().accounts, []);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// The script the hub runs on a machine, for real with /bin/sh in a made-up HOME: fake `curl`, `gh` and tmux
// first on its PATH (never this machine's own login, gh or network) and the real jq, behind a recorder. The
// machine's `bin` also stands for the hub's extra folders, so no tool of this machine's own is found there.

const JQ = execFileSync('/bin/sh', ['-c', 'command -v jq'], { encoding: 'utf8' }).trim();

interface BoxSpec {
  /** Copilot CLI's config.json, written after its comment lines (a string as it is); absent: no Copilot CLI. */
  config?: unknown;
  /**
   * The logins gh keeps, each with its token, and its active one; absent: a gh that knows none. With `session`,
   * it answers only in the machine's own session (run by its tmux server), as with the Mac's Keychain.
   */
  gh?: { accounts: Record<string, string>; active?: string; session?: boolean };
  /** Variables of the tmux server's global environment. */
  tmuxEnv?: Record<string, string>;
  /** The folder the tmux server names as COPILOT_HOME, relative to the machine's HOME. */
  copilotHome?: string;
}

interface Box {
  host: HostMonitor;
  home: string;
  bin: string;
  /** Sets a variable of the tmux server's global environment. */
  setEnv: (name: string, value: string) => void;
  /** The command lines of every program the script ran, and what `curl` got on its stdin. */
  argv: () => string;
  stdin: () => string;
}

const textOf = (path: string) => (existsSync(path) ? readFileSync(path, 'utf8') : '');

/** A temporary folder of the test, gone with it. */
function tempDir(t: TestContext): string {
  const dir = mkdtempSync(join(tmpdir(), 'copilot-usage-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

/** A machine in `dir/<id>`. GitHub (the fake curl) answers each token `tok-<login>` with that login's usage. */
function box(dir: string, id: string, spec: BoxSpec): Box {
  const home = join(dir, id, 'home');
  const bin = join(dir, id, 'bin');
  mkdirSync(join(home, 'gh'), { recursive: true });
  const record = (name: string) => `printf '%s %s\\n' ${name} "$*" >> "$HOME/argv.log"`;
  stub(
    bin,
    'curl',
    `${record('curl')}
in=$(cat)
printf '%s\\n' "$in" >> "$HOME/stdin.log"
[ ! -f "$HOME/offline" ] || { echo "curl: (7) Failed to connect to api.github.com port 443: Connection refused" >&2; exit 7; }
tok=$(printf '%s\\n' "$in" | sed -n 's/^header = "Authorization: token \\(.*\\)"$/\\1/p')
cat "$HOME/answers/$tok" 2>/dev/null || echo '{"message":"Bad credentials"}'`,
  );
  // As gh does: without --user, the token of its active account; github.com is its default host here.
  stub(
    bin,
    'gh',
    `${record('gh')}
[ "$1 $2" = "auth token" ] || exit 1
shift 2
case " $* " in *" --user "*) ;; *) [ -z "\${GH_TOKEN:-\${GITHUB_TOKEN:-}}" ] || { echo "\${GH_TOKEN:-$GITHUB_TOKEN}"; exit 0; } ;; esac
${spec.gh?.session ? '[ -n "$TWB_GUI" ] || { echo "keyring: User interaction is not allowed." >&2; exit 1; }' : ''}
user=$(cat "$HOME/gh/.active" 2>/dev/null)
while [ $# -gt 0 ]; do
  case "$1" in --hostname) [ "$2" = github.com ] || exit 1 ;; --user) user=$2 ;; *) exit 1 ;; esac
  shift 2
done
[ -n "$user" ] && cat "$HOME/gh/$user" 2>/dev/null || { echo "no oauth token" >&2; exit 1; }`,
  );
  stub(bin, 'jq', `${record('jq')}\nexec ${JQ} "$@"`);
  const tmuxHome = spec.copilotHome === undefined ? undefined : join(home, spec.copilotHome);
  mkdirSync(join(home, 'tmuxenv'));
  const setEnv = (name: string, value: string) => writeFileSync(join(home, 'tmuxenv', name), value);
  for (const [name, value] of Object.entries({ ...spec.tmuxEnv, ...(tmuxHome ? { COPILOT_HOME: tmuxHome } : {}) })) setEnv(name, value);
  // `run-shell` runs its command as the tmux server does: in its own environment and PATH (no `bin`, where a
  // bare `gh` would be another one), expanding formats (`##` is `#`, any other `#x` is replaced).
  stub(
    bin,
    'tmux',
    `case "$1" in
show-environment)
  [ -f "$HOME/tmuxenv/$3" ] || { echo "unknown variable: $3" >&2; exit 1; }
  printf '%s=%s\\n' "$3" "$(cat "$HOME/tmuxenv/$3")" ;;
run-shell)
  printf 'tmux %s\\n' "$*" >> "$HOME/argv.log"
  cmd=$(printf %s "$2" | sed -e 's/##/@@HASH@@/g' -e 's/#./?/g' -e 's/@@HASH@@/#/g')
  set -- HOME="$HOME" PATH="$HOME/session:/usr/bin:/bin" TWB_GUI=1
  for f in "$HOME"/tmuxenv/*; do [ -f "$f" ] && set -- "$@" "\${f##*/}=$(cat "$f")"; done
  env -i "$@" /bin/sh -c "$cmd"
  echo $? >> "$HOME/tmux.rc"
  [ ! -f "$HOME/stop" ] || kill -TERM $PPID ;;
*) exit 1 ;;
esac`,
  );
  stub(join(home, 'session'), 'gh', `${record('bare-gh')}\nexit 1`);
  if (spec.config !== undefined) {
    const folder = tmuxHome ?? join(home, '.copilot');
    mkdirSync(folder, { recursive: true });
    const body = typeof spec.config === 'string' ? spec.config : JSON.stringify(spec.config, null, 2);
    writeFileSync(join(folder, 'config.json'), `// User settings belong in settings.json.\n// This file is managed automatically.\n${body}\n`);
  }
  for (const [login, token] of Object.entries(spec.gh?.accounts ?? {})) writeFileSync(join(home, 'gh', login), `${token}\n`);
  if (spec.gh?.active) writeFileSync(join(home, 'gh', '.active'), spec.gh.active);
  mkdirSync(join(home, 'answers'));
  for (const login of ['octo-dev', 'octo-work']) writeFileSync(join(home, 'answers', `tok-${login}`), answer({ credits_used: login === 'octo-dev' ? 100 : 200 }, { login }));
  const exec = fakeExec(home, bin, join(bin, 'tmux'));
  const shell = (script: string) => exec.shell(script.replaceAll(EXTRA_PATH, bin));
  const host = { id, name: id, snapshot: { status: 'ok' }, exec: { tmuxCommand: exec.tmuxCommand, shell } } as unknown as HostMonitor;
  return { host, home, bin, setEnv, argv: () => textOf(join(home, 'argv.log')), stdin: () => textOf(join(home, 'stdin.log')) };
}

/** The machine reached with a bare PATH: what every system has, and no jq, curl or gh but those of its `bin`. */
function bare(dir: string, { host, home, bin }: Box): HostMonitor {
  const tools = join(dir, 'bare');
  mkdirSync(tools);
  for (const tool of ['sh', 'cat', 'sed', 'grep', 'env', 'mktemp', 'rm']) symlinkSync(execFileSync('/bin/sh', ['-c', `command -v ${tool}`], { encoding: 'utf8' }).trim(), join(tools, tool));
  const shell = (script: string) =>
    new Promise<string>((resolve, reject) =>
      execFile('/bin/sh', ['-c', script.replaceAll(EXTRA_PATH, bin)], { env: { HOME: home, PATH: tools }, encoding: 'utf8' }, (err, out) => (err ? reject(err) : resolve(out))),
    );
  return { ...host, exec: { tmuxCommand: join(bin, 'tmux'), shell } } as unknown as HostMonitor;
}

/** What the hub knows after asking these machines once. */
async function read(dir: string, ...hosts: HostMonitor[]) {
  const watch = new CopilotUsageWatch({ hosts: () => hosts, push: { quiet: () => null, send: async () => 1 }, dataDir: dir });
  await watch.readDue();
  return watch.info().accounts.map((a) => ({ login: a.login, used: a.usage?.used, activeOn: a.activeOn, error: a.usageError }));
}

/** config.json of a Copilot CLI logged in as `login`; with `token`, stored in plain text there. */
const loggedIn = (login: string, { token, host = 'https://github.com' }: { token?: string; host?: string } = {}) => ({
  lastLoggedInUser: { host, login },
  ...(token ? { authTokens: { [`${host}:${login}`]: { token } } } : {}),
});

const account = (login: string, ...activeOn: string[]) => ({ login, used: login === 'octo-dev' ? 100 : 200, activeOn, error: undefined });

test('two machines with one account make one account, in use on both', async (t) => {
  const dir = tempDir(t);
  const one = box(dir, 'dev-box', { config: loggedIn('octo-dev', { token: 'tok-octo-dev' }) });
  const two = box(dir, 'laptop', { config: loggedIn('octo-dev'), gh: { accounts: { 'octo-dev': 'tok-octo-dev' }, active: 'octo-dev' } });
  assert.deepEqual(await read(dir, one.host, two.host), [account('octo-dev', 'dev-box', 'laptop')]);
});

test('the token reaches curl on its stdin and no command line, whether it comes from the settings or from gh', async (t) => {
  const dir = tempDir(t);
  const settings = box(dir, 'dev-box', { config: loggedIn('octo-dev', { token: 'tok-octo-dev' }) });
  const viaGh = box(dir, 'laptop', { config: loggedIn('octo-work'), gh: { accounts: { 'octo-work': 'tok-octo-work' } } });
  await read(dir, settings.host, viaGh.host);
  for (const [machine, token] of [[settings, 'tok-octo-dev'], [viaGh, 'tok-octo-work']] as const) {
    assert.match(machine.stdin(), new RegExp(`Authorization: token ${token}`));
    assert.match(machine.argv(), /^curl /m);
    assert.doesNotMatch(machine.argv(), /tok-/);
  }
});

test('a machine without Copilot CLI adds no account and no error, and asks nothing', async (t) => {
  const dir = tempDir(t);
  const bare = box(dir, 'media-box', { gh: { accounts: { 'octo-work': 'tok-octo-work' }, active: 'octo-work' } });
  assert.deepEqual(await read(dir, bare.host), []);
  assert.equal(bare.argv(), '');
});

test("Copilot CLI's settings are read in the folder the tmux server names as COPILOT_HOME", async (t) => {
  const dir = tempDir(t);
  const moved = box(dir, 'dev-box', { config: loggedIn('octo-dev', { token: 'tok-octo-dev' }), copilotHome: 'srv/copilot' });
  assert.deepEqual(await read(dir, moved.host), [account('octo-dev', 'dev-box')]);
});

test("the tools found only in Homebrew's folder are used, over the bare PATH of an SSH session", async (t) => {
  const dir = tempDir(t);
  const mac = box(dir, 'laptop', { config: loggedIn('octo-dev'), gh: { accounts: { 'octo-dev': 'tok-octo-dev' } } });
  // Homebrew's folder, which the test cannot touch, is stood for by the machine's `bin`.
  const host = bare(dir, mac);
  assert.deepEqual(await read(dir, host), [account('octo-dev', 'laptop')]);
});

test('with gh logged in only with another account, the machine shows no account at all', async (t) => {
  const dir = tempDir(t);
  const other = box(dir, 'dev-box', { config: loggedIn('octo-dev'), gh: { accounts: { 'octo-work': 'tok-octo-work' }, active: 'octo-work' } });
  assert.deepEqual(await read(dir, other.host), []);
  assert.equal(other.stdin(), '', 'GitHub was not asked');
});

test("with gh keeping both accounts, the one Copilot CLI names is read, not gh's active one", async (t) => {
  const dir = tempDir(t);
  const both = box(dir, 'dev-box', { config: loggedIn('octo-dev'), gh: { accounts: { 'octo-work': 'tok-octo-work', 'octo-dev': 'tok-octo-dev' }, active: 'octo-work' } });
  assert.deepEqual(await read(dir, both.host), [account('octo-dev', 'dev-box')]);
  // Pins the command line: github.com's login, whatever gh's default host is.
  assert.match(both.argv(), /^gh auth token --hostname github\.com --user octo-dev$/m);
});

test("when Copilot CLI names no account, gh's active one is read", async (t) => {
  const dir = tempDir(t);
  const unnamed = box(dir, 'dev-box', { config: { banner: 'never' }, gh: { accounts: { 'octo-work': 'tok-octo-work' }, active: 'octo-work' } });
  assert.deepEqual(await read(dir, unnamed.host), [account('octo-work', 'dev-box')]);
  assert.match(unnamed.argv(), /^gh auth token --hostname github\.com$/m);
});

test("an account of another GitHub host shows nothing, even with gh's login of the same name", async (t) => {
  const dir = tempDir(t);
  const company = box(dir, 'dev-box', { config: loggedIn('octo-dev', { token: 'tok-company', host: 'https://github.example.com' }), gh: { accounts: { 'octo-dev': 'tok-octo-dev' }, active: 'octo-dev' } });
  assert.deepEqual(await read(dir, company.host), []);
  assert.equal(company.stdin(), '', 'GitHub was not asked');
});

test("settings that cannot be parsed never fall back to gh's active account", async (t) => {
  const dir = tempDir(t);
  const broken = box(dir, 'dev-box', { config: '{ "lastLoggedInUser": ', gh: { accounts: { 'octo-work': 'tok-octo-work' }, active: 'octo-work' } });
  assert.deepEqual(await read(dir, broken.host), []);
  assert.equal(broken.stdin(), '', 'GitHub was not asked');
});

test('an account says why it failed only while every machine that uses it failed its last reading', async (t) => {
  const dir = tempDir(t);
  const ok = () => answer({ credits_used: 100 });
  const refused = () => '{"message":"Bad credentials"}';
  const unreachable = (): string => {
    const stderr = 'ssh: connect to host: Connection timed out\r\n';
    throw new TmuxError(stderr.trim(), stderr, 255);
  };
  let devBox = ok;
  let laptop = ok;
  let clock = 0;
  const hosts = [machine('dev-box', () => devBox()), machine('laptop', () => laptop())];
  const watch = new CopilotUsageWatch({ hosts: () => hosts, push: { quiet: () => null, send: async () => 1 }, dataDir: dir, now: () => clock });
  const later = async () => {
    clock += 11 * 60_000;
    await watch.readDue();
    const [acc] = watch.info().accounts;
    assert.deepEqual(acc?.activeOn, ['dev-box', 'laptop']);
    assert.equal(acc?.usage?.used, 100, 'the last reading is kept');
    return acc?.usageError;
  };
  assert.equal(await later(), undefined);
  laptop = refused;
  assert.equal(await later(), undefined, 'dev-box read it');
  laptop = unreachable;
  assert.equal(await later(), undefined, 'dev-box read it');
  devBox = refused;
  assert.equal(await later(), 'GitHub: Bad credentials', "both fail: the first machine's error");
  devBox = ok;
  assert.equal(await later(), undefined);
  devBox = unreachable;
  laptop = refused;
  assert.equal(await later(), 'No se pudo leer en dev-box: ssh: connect to host: Connection timed out');
  laptop = ok;
  assert.equal(await later(), undefined, 'laptop read it');
});

/**
 * A machine whose script runs through the real TmuxExec, with /bin/sh. Once the test sets `standIn`, its
 * lines go before the hub's script and end the run, so the error is the one the hub gets, script and all.
 */
function failingMachine(id: string) {
  const exec = new TmuxExec({ local: true, tmux: 'false', socketArgs: [], sshOptions: [] } as unknown as HostConfig, {} as Config);
  const state = { standIn: '', raised: '' };
  const shell = async (script: string) => {
    if (!state.standIn) return of('octo-dev')();
    // A tenth of a second stands for the hub's time limit, which the test cannot wait for.
    return exec.shell(`${state.standIn}\n${script}`, 100).catch((err: Error) => {
      state.raised = err.message;
      throw err;
    });
  };
  return { state, host: { id, name: id, snapshot: { status: 'ok' }, exec: { tmuxCommand: exec.tmuxCommand, shell } } as unknown as HostMonitor };
}

/** What the account says once `standIn` ends the reading that follows a good one. */
async function failure(t: TestContext, standIn: string) {
  const laptop = failingMachine('laptop');
  const hub = panelHub(t, [laptop.host]);
  await hub.watch.readDue();
  laptop.state.standIn = standIn;
  await hub.later();
  const [acc] = hub.watch.info().accounts;
  return { used: acc?.usage?.used, error: acc?.usageError, raised: laptop.state.raised };
}

test('a machine that does not answer in time says so, and none of the script', async (t) => {
  // `exec`, so that the time limit ends the sleep itself.
  const { used, error, raised } = await failure(t, 'exec sleep 5');
  assert.match(raised, /twb-unreachable/, "exec's own message is the end of the script");
  assert.equal(used, 100, 'the last reading is kept');
  assert.equal(error, 'No se pudo leer en laptop: no contestó a tiempo');
});

test('a script that fails with nothing on its error output says so, and none of the script', async (t) => {
  const { error, raised } = await failure(t, 'exit 3');
  assert.match(raised, /twb-unreachable/, "exec's own message is the end of the script");
  assert.equal(error, 'No se pudo leer en laptop: la orden falló sin decir por qué');
});

test('a script that fails saying why is reported in those words', async (t) => {
  const { error } = await failure(t, "echo 'ssh: Could not resolve hostname laptop' >&2; exit 255");
  assert.equal(error, 'No se pudo leer en laptop: ssh: Could not resolve hostname laptop');
});

test('the words of a script that fails are shown without control characters and cut', async (t) => {
  const { error, raised } = await failure(t, "printf '\\033[31mboom\\007\\t%05000d\\n' 0 >&2; exit 255");
  assert.match(raised, /boom.*0{5000}$/, 'the machine said all of it');
  assert.equal(error, `No se pudo leer en laptop: ${`[31mboom ${'0'.repeat(200)}`.slice(0, 200)}`);
});

/** A hub that reads `octo-dev` on dev-box and laptop; the test sets what each answers and which are connected. */
function pairHub(t: TestContext) {
  const good = of('octo-dev');
  const state = { 'dev-box': good, laptop: good };
  const hosts = [machine('dev-box', () => state['dev-box']()), machine('laptop', () => state.laptop())];
  const hub = panelHub(t, hosts);
  const connect = (id: string, yes: boolean) => {
    hosts.find((h) => h.id === id)!.snapshot.status = yes ? 'ok' : 'error';
  };
  const error = () => hub.watch.info().accounts[0]?.usageError;
  return { ...hub, state, good, connect, error };
}

const refusal = (why: string) => () => `{"message":"${why}"}`;

test('a machine that is off does not hide that the only one still read fails', async (t) => {
  const hub = pairHub(t);
  await hub.watch.readDue();
  hub.connect('laptop', false);
  hub.state['dev-box'] = refusal('Bad credentials');
  await hub.later();
  assert.equal(hub.error(), 'GitHub: Bad credentials');
  assert.equal(hub.watch.info().accounts[0]?.usage?.used, 100, 'the last reading is kept');
  assert.deepEqual(hub.logins(), ['octo-dev: dev-box laptop'], 'the account is still in use on both');
  // The same with the first of the two off: the error is that of the machine that counts.
  hub.connect('laptop', true);
  hub.state['dev-box'] = hub.good;
  await hub.later();
  hub.connect('dev-box', false);
  hub.state.laptop = refusal('Not Found');
  await hub.later();
  assert.equal(hub.error(), 'GitHub: Not Found');
});

test('with no machine of an account connected, the last readings of all of them count', async (t) => {
  const hub = pairHub(t);
  await hub.watch.readDue();
  hub.state['dev-box'] = refusal('Bad credentials');
  await hub.later();
  hub.connect('dev-box', false);
  hub.connect('laptop', false);
  assert.equal(hub.error(), undefined, 'laptop read it');
  hub.connect('dev-box', true);
  hub.connect('laptop', true);
  hub.state.laptop = refusal('Not Found');
  await hub.later();
  hub.connect('dev-box', false);
  hub.connect('laptop', false);
  assert.equal(hub.error(), 'GitHub: Bad credentials');
});

/** What the open panels are told of the first account's error from now on, one entry per message. */
function errorsTold(watch: CopilotUsageWatch): (string | undefined)[] {
  const told: (string | undefined)[] = [];
  watch.on('change', (info: CopilotAccountsInfo) => told.push(info.accounts[0]?.usageError));
  return told;
}

test('when the machine that failed goes off too, the open panels hear at once that the account says nothing', async (t) => {
  const hub = pairHub(t);
  const told = errorsTold(hub.watch);
  await hub.watch.readDue();
  hub.connect('laptop', false);
  hub.watch.recheck();
  hub.state['dev-box'] = refusal('Bad credentials');
  await hub.later();
  assert.equal(told.at(-1), 'GitHub: Bad credentials');
  told.length = 0;
  hub.connect('dev-box', false);
  hub.watch.recheck();
  assert.deepEqual(told, [undefined], 'laptop read it');
});

test('when the machine that read the account goes off, the open panels hear at once why the other failed', async (t) => {
  const hub = pairHub(t);
  const told = errorsTold(hub.watch);
  await hub.watch.readDue();
  hub.state['dev-box'] = refusal('Bad credentials');
  await hub.later();
  assert.equal(told.at(-1), undefined, 'laptop read it');
  told.length = 0;
  hub.connect('laptop', false);
  hub.watch.recheck();
  assert.deepEqual(told, ['GitHub: Bad credentials']);
});

test("a machine's change that leaves the accounts as they were sends the panels nothing", async (t) => {
  const hub = pairHub(t);
  const told = errorsTold(hub.watch);
  hub.watch.recheck();
  assert.deepEqual(told, [], 'no account read yet');
  await hub.watch.readDue();
  told.length = 0;
  // A pane of a connected machine changes state.
  hub.watch.recheck();
  hub.connect('laptop', false);
  hub.watch.recheck();
  assert.deepEqual(told, [], 'both read it, so it matters not which is connected');
  // What a removed machine already told the panels is not told again.
  hub.watch.forget('laptop');
  told.length = 0;
  hub.watch.recheck();
  assert.deepEqual(told, []);
});

/** A hub on a list of machines the test changes, and what it told the panel: the logins and their machines, per message. */
function panelHub(t: TestContext, hosts: HostMonitor[]) {
  const clock = { now: NOW };
  const watch = new CopilotUsageWatch({ hosts: () => [...hosts], push: { quiet: () => null, send: async () => 1 }, dataDir: tempDir(t), now: () => clock.now });
  const told: string[][] = [];
  const logins = () => watch.info().accounts.map((a) => `${a.login}: ${a.activeOn.join(' ')}`);
  watch.on('change', () => told.push(logins()));
  const later = async () => {
    clock.now += 11 * 60_000;
    await watch.readDue();
  };
  return { watch, told, logins, later, clock };
}

const of = (login: string) => () => answer({ credits_used: 100 }, { login });

test("removing an account's last machine takes it off the panel at once", async (t) => {
  const hosts = [machine('dev-box', of('octo-dev')), machine('laptop', of('octo-dev'))];
  const hub = panelHub(t, hosts);
  await hub.watch.readDue();
  hub.told.length = 0;
  hosts.shift();
  hub.watch.forget('dev-box');
  assert.deepEqual(hub.told, [['octo-dev: laptop']]);
  hosts.shift();
  hub.watch.forget('laptop');
  assert.deepEqual(hub.told, [['octo-dev: laptop'], []]);
});

test('a machine whose Copilot CLI changes account leaves only the new one', async (t) => {
  let login = 'octo-dev';
  const hub = panelHub(t, [machine('dev-box', () => of(login)())]);
  await hub.watch.readDue();
  login = 'octo-work';
  await hub.later();
  assert.deepEqual(hub.logins(), ['octo-work: dev-box']);
});

test('a reading still under way when its machine is removed is dropped, and a machine added with its id is read at once', async (t) => {
  let answerNow: (out: string) => void = () => {};
  const slow = { id: 'dev-box', name: 'dev-box', snapshot: { status: 'ok' }, exec: { shell: () => new Promise<string>((resolve) => (answerNow = resolve)) } } as unknown as HostMonitor;
  const hosts = [slow];
  const hub = panelHub(t, hosts);
  const pass = hub.watch.readDue();
  hosts.shift();
  hub.watch.forget('dev-box');
  answerNow(of('octo-dev')());
  await pass;
  hosts.push(machine('dev-box', of('octo-work')));
  assert.deepEqual(hub.logins(), []);
  await hub.watch.readDue();
  assert.deepEqual(hub.logins(), ['octo-work: dev-box']);
});

/** A machine whose Copilot CLI the test logs in again, and what its GitHub answers each account from then on. */
function relogin(dir: string, id: string, login: string) {
  const machineBox = box(dir, id, { config: loggedIn(login, { token: `tok-${login.toLowerCase()}` }) });
  const { home } = machineBox;
  return {
    ...machineBox,
    logIn: (next: string) => writeFileSync(join(home, '.copilot', 'config.json'), JSON.stringify(loggedIn(next, { token: `tok-${next.toLowerCase()}` }))),
    refuse: (who: string) => writeFileSync(join(home, 'answers', `tok-${who}`), '{"message":"Bad credentials"}'),
    accept: (who: string) => writeFileSync(join(home, 'answers', `tok-${who}`), answer({ credits_used: who === 'octo-dev' ? 100 : 200 }, { login: who })),
    offline: (yes = true) => (yes ? writeFileSync(join(home, 'offline'), '') : rmSync(join(home, 'offline'))),
  };
}

/** A hub that asks these machines again each time, and what it then knows. */
function again(dir: string, ...hosts: HostMonitor[]) {
  let clock = NOW;
  const watch = new CopilotUsageWatch({ hosts: () => hosts, push: { quiet: () => null, send: async () => 1 }, dataDir: dir, now: () => clock });
  return async () => {
    clock += 11 * 60_000;
    await watch.readDue();
    return watch.info().accounts.map((a) => ({ login: a.login, used: a.usage?.used, activeOn: a.activeOn, error: a.usageError }));
  };
}

const UNREACHABLE = 'No se pudo leer en dev-box: curl: (7) Failed to connect to api.github.com port 443: Connection refused';

test('when GitHub refuses the first reading of another account, the machine leaves the old one; the new one appears once read', async (t) => {
  const dir = tempDir(t);
  const devBox = relogin(dir, 'dev-box', 'octo-dev');
  const ask = again(dir, devBox.host);
  assert.deepEqual(await ask(), [account('octo-dev', 'dev-box')]);
  devBox.logIn('octo-work');
  devBox.refuse('octo-work');
  assert.deepEqual(await ask(), []);
  devBox.accept('octo-work');
  assert.deepEqual(await ask(), [account('octo-work', 'dev-box')]);
});

test('when the machine cannot reach GitHub with another account, it leaves the old one too', async (t) => {
  const dir = tempDir(t);
  const devBox = relogin(dir, 'dev-box', 'octo-dev');
  const ask = again(dir, devBox.host);
  await ask();
  devBox.logIn('octo-work');
  devBox.offline();
  assert.deepEqual(await ask(), []);
  devBox.offline(false);
  assert.deepEqual(await ask(), [account('octo-work', 'dev-box')]);
});

test("a machine that cannot reach GitHub with the same account keeps it, with curl's reason", async (t) => {
  const dir = tempDir(t);
  const devBox = relogin(dir, 'dev-box', 'octo-dev');
  const ask = again(dir, devBox.host);
  await ask();
  devBox.offline();
  assert.deepEqual(await ask(), [{ ...account('octo-dev', 'dev-box'), error: UNREACHABLE }]);
});

test('a login that differs only in case is the same account', async (t) => {
  const dir = tempDir(t);
  const devBox = relogin(dir, 'dev-box', 'Octo-Dev');
  const ask = again(dir, devBox.host);
  assert.deepEqual(await ask(), [account('octo-dev', 'dev-box')]);
  devBox.refuse('octo-dev');
  assert.deepEqual(await ask(), [{ ...account('octo-dev', 'dev-box'), error: 'GitHub: Bad credentials' }]);
});

test('a machine that fails with an account another one already read counts under it', async (t) => {
  const dir = tempDir(t);
  const devBox = relogin(dir, 'dev-box', 'octo-dev');
  const laptop = relogin(dir, 'laptop', 'octo-work');
  const ask = again(dir, devBox.host, laptop.host);
  await ask();
  devBox.logIn('Octo-Work');
  devBox.offline();
  assert.deepEqual(await ask(), [account('octo-work', 'dev-box', 'laptop')]);
});

test('an account left behind comes back only with a good reading', async (t) => {
  const dir = tempDir(t);
  const devBox = relogin(dir, 'dev-box', 'octo-dev');
  const ask = again(dir, devBox.host);
  await ask();
  devBox.logIn('octo-work');
  devBox.refuse('octo-work');
  await ask();
  devBox.logIn('octo-dev');
  devBox.refuse('octo-dev');
  assert.deepEqual(await ask(), []);
});

test('when Copilot CLI names no account, a failed reading keeps the one the machine was on', async (t) => {
  const dir = tempDir(t);
  const devBox = box(dir, 'dev-box', { config: {}, gh: { accounts: { 'octo-work': 'tok-octo-work' }, active: 'octo-work' } });
  const ask = again(dir, devBox.host);
  await ask();
  writeFileSync(join(devBox.home, 'answers', 'tok-octo-work'), '{"message":"Bad credentials"}');
  assert.deepEqual(await ask(), [{ ...account('octo-work', 'dev-box'), error: 'GitHub: Bad credentials' }]);
  writeFileSync(join(devBox.home, 'offline'), '');
  assert.deepEqual(await ask(), [{ ...account('octo-work', 'dev-box'), error: UNREACHABLE }]);
});

test('a machine removed and added again does not bring back the account it had without reading it', async (t) => {
  const dir = tempDir(t);
  const devBox = relogin(dir, 'dev-box', 'octo-dev');
  let hosts = [devBox.host];
  let clock = NOW;
  const watch = new CopilotUsageWatch({ hosts: () => hosts, push: { quiet: () => null, send: async () => 1 }, dataDir: dir, now: () => clock });
  await watch.readDue();
  hosts = [];
  watch.forget('dev-box');
  hosts = [{ ...devBox.host } as HostMonitor];
  devBox.refuse('octo-dev');
  clock += 11 * 60_000;
  await watch.readDue();
  assert.deepEqual(watch.info().accounts, []);
});

// The token variables of the machine's tmux, which come before any login.

test('a token in the environment comes before the login, even of another account', async (t) => {
  const dir = tempDir(t);
  const devBox = box(dir, 'dev-box', { config: loggedIn('octo-dev', { token: 'tok-octo-dev' }), tmuxEnv: { GH_TOKEN: 'tok-octo-work' } });
  assert.deepEqual(await read(dir, devBox.host), [account('octo-work', 'dev-box')]);
  assert.doesNotMatch(devBox.argv(), /tok-/);
});

test('of several token variables, COPILOT_GITHUB_TOKEN comes first, then GH_TOKEN, then GITHUB_TOKEN', async (t) => {
  const dir = tempDir(t);
  const first = box(dir, 'dev-box', { config: {}, tmuxEnv: { COPILOT_GITHUB_TOKEN: 'tok-octo-dev', GH_TOKEN: 'tok-octo-work' } });
  assert.deepEqual(await read(dir, first.host), [account('octo-dev', 'dev-box')]);
  const second = box(dir, 'laptop', { config: {}, tmuxEnv: { GH_TOKEN: 'tok-octo-work', GITHUB_TOKEN: 'tok-octo-dev' } });
  assert.deepEqual(await read(dir, second.host), [account('octo-work', 'laptop')]);
  const last = box(dir, 'media-box', { config: {}, tmuxEnv: { GITHUB_TOKEN: 'tok-octo-dev' } });
  assert.deepEqual(await read(dir, last.host), [account('octo-dev', 'media-box')]);
});

test('a classic token in the environment is skipped, for the next variable or the login', async (t) => {
  const dir = tempDir(t);
  const login = box(dir, 'dev-box', { config: loggedIn('octo-dev', { token: 'tok-octo-dev' }), tmuxEnv: { GH_TOKEN: 'ghp_classic' } });
  assert.deepEqual(await read(dir, login.host), [account('octo-dev', 'dev-box')]);
  assert.doesNotMatch(login.stdin(), /ghp_/);
  const next = box(dir, 'laptop', { config: loggedIn('octo-dev', { token: 'tok-octo-dev' }), tmuxEnv: { COPILOT_GITHUB_TOKEN: 'ghp_classic', GH_TOKEN: 'tok-octo-work' } });
  assert.deepEqual(await read(dir, next.host), [account('octo-work', 'laptop')]);
});

test("a classic token in Copilot CLI's settings gives way to gh's login of the same account", async (t) => {
  const dir = tempDir(t);
  const devBox = box(dir, 'dev-box', { config: loggedIn('octo-dev', { token: 'ghp_classic' }), gh: { accounts: { 'octo-dev': 'tok-octo-dev' } } });
  assert.deepEqual(await read(dir, devBox.host), [account('octo-dev', 'dev-box')]);
  assert.doesNotMatch(devBox.stdin(), /ghp_/);
});

test('a classic token of gh is never used, named or active, wherever gh answers', async (t) => {
  const dir = tempDir(t);
  const specs: BoxSpec[] = [
    { config: loggedIn('octo-dev'), gh: { accounts: { 'octo-dev': 'ghp_classic' } } },
    { config: {}, gh: { accounts: { 'octo-dev': 'ghp_classic' }, active: 'octo-dev' } },
    { config: {}, gh: { accounts: { 'octo-dev': 'ghp_classic' }, active: 'octo-dev', session: true } },
  ];
  for (const [i, spec] of specs.entries()) {
    const devBox = box(dir, `box-${i}`, spec);
    assert.deepEqual(await read(dir, devBox.host), [], `case ${i}`);
    assert.equal(devBox.stdin(), '', `case ${i}: GitHub was not asked`);
  }
});

test('gh is asked without the token variables, or it would answer with them', async (t) => {
  const dir = tempDir(t);
  const before = { GH_TOKEN: process.env.GH_TOKEN, GITHUB_TOKEN: process.env.GITHUB_TOKEN };
  t.after(() => {
    for (const [name, value] of Object.entries(before)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });
  // The SSH session and the tmux server both have classic ones, which Copilot CLI ignores.
  process.env.GH_TOKEN = 'ghp_session';
  process.env.GITHUB_TOKEN = 'ghp_session';
  const gh = { accounts: { 'octo-work': 'tok-octo-work' }, active: 'octo-work' };
  const tmuxEnv = { GH_TOKEN: 'ghp_tmux', GITHUB_TOKEN: 'ghp_tmux' };
  const direct = box(dir, 'dev-box', { config: {}, gh, tmuxEnv });
  assert.deepEqual(await read(dir, direct.host), [account('octo-work', 'dev-box')]);
  const session = box(dir, 'laptop', { config: {}, gh: { ...gh, session: true }, tmuxEnv });
  assert.deepEqual(await read(dir, session.host), [account('octo-work', 'laptop')]);
});

test('a token variable GitHub refuses names no login: the machine stays on the account it had', async (t) => {
  const dir = tempDir(t);
  const devBox = relogin(dir, 'dev-box', 'octo-dev');
  const ask = again(dir, devBox.host);
  await ask();
  devBox.logIn('octo-work');
  devBox.setEnv('GH_TOKEN', 'tok-refused');
  assert.deepEqual(await ask(), [{ ...account('octo-dev', 'dev-box'), error: 'GitHub: Bad credentials' }]);
});

test('a token variable is read with no config.json, on a machine that has Copilot CLI', async (t) => {
  const dir = tempDir(t);
  const tmuxEnv = { GH_TOKEN: 'tok-octo-dev' };
  const folder = box(dir, 'dev-box', { tmuxEnv });
  mkdirSync(join(folder.home, '.copilot'));
  const onPath = box(dir, 'laptop', { tmuxEnv });
  stub(onPath.bin, 'copilot', 'exit 0');
  const local = box(dir, 'media-box', { tmuxEnv });
  stub(join(local.home, '.local', 'bin'), 'copilot', 'exit 0');
  assert.deepEqual(await read(dir, folder.host, onPath.host, local.host), [account('octo-dev', 'dev-box', 'laptop', 'media-box')]);
});

test('with no config.json, a machine without Copilot CLI or without a usable token variable asks nothing', async (t) => {
  const dir = tempDir(t);
  const gh = { accounts: { 'octo-work': 'tok-octo-work' }, active: 'octo-work' };
  const noCli = box(dir, 'dev-box', { gh, tmuxEnv: { GH_TOKEN: 'tok-octo-dev' } });
  const noToken = box(dir, 'laptop', { gh });
  mkdirSync(join(noToken.home, '.copilot'));
  const classic = box(dir, 'media-box', { gh, tmuxEnv: { GH_TOKEN: 'ghp_classic' } });
  mkdirSync(join(classic.home, '.copilot'));
  assert.deepEqual(await read(dir, noCli.host, noToken.host, classic.host), []);
  for (const machine of [noCli, noToken, classic]) assert.equal(machine.argv(), '');
});

// gh's token where only the machine's own session reads it.

/** What the script left in its temporary folder. */
const leftBehind = (tmp: string) => readdirSync(tmp);

/** The machine with its temporary files under a folder whose name the shell and tmux would both mangle unquoted. */
function awkwardTmp(dir: string, devBox: Box): { host: HostMonitor; tmp: string } {
  const tmp = join(dir, "it's #1 tmp");
  mkdirSync(tmp);
  const shell = (script: string) => devBox.host.exec.shell(`export TMPDIR=${shQuote(tmp)}\n${script}`);
  return { host: { ...devBox.host, exec: { tmuxCommand: devBox.host.exec.tmuxCommand, shell } } as unknown as HostMonitor, tmp };
}

for (const [what, config] of [
  ['the account Copilot CLI names', loggedIn('octo-dev')],
  ["gh's active account", {}],
] as const) {
  test(`a gh that answers only in the machine's session is asked through its tmux, for ${what}`, async (t) => {
    const dir = tempDir(t);
    const mac = box(dir, 'dev-box', { config, gh: { accounts: { 'octo-dev': 'tok-octo-dev' }, active: 'octo-dev', session: true } });
    const { host, tmp } = awkwardTmp(dir, mac);
    assert.deepEqual(await read(dir, host), [account('octo-dev', 'dev-box')]);
    assert.match(mac.argv(), /^tmux run-shell /m);
    assert.match(mac.stdin(), /Authorization: token tok-octo-dev/);
    assert.doesNotMatch(mac.argv(), /tok-/);
    assert.doesNotMatch(mac.argv(), /^bare-gh /m, "gh by its path, not tmux's");
    assert.deepEqual(leftBehind(tmp), [], 'the token file and its folder are gone');
    assert.equal(textOf(join(mac.home, 'tmux.rc')), '0\n');
  });
}

test('when gh gives nothing in the session either, the command still ends well and leaves nothing', async (t) => {
  const dir = tempDir(t);
  const devBox = box(dir, 'dev-box', { config: loggedIn('octo-dev'), gh: { accounts: {}, session: true } });
  const { host, tmp } = awkwardTmp(dir, devBox);
  assert.deepEqual(await read(dir, host), []);
  assert.equal(textOf(join(devBox.home, 'tmux.rc')), '0\n', 'tmux shows a failed command in a pane');
  assert.deepEqual(leftBehind(tmp), []);
  assert.equal(devBox.stdin(), '', 'GitHub was not asked');
});

test("a script told to stop while it waits for the machine's session leaves no token file", async (t) => {
  const dir = tempDir(t);
  const devBox = box(dir, 'dev-box', { config: loggedIn('octo-dev'), gh: { accounts: { 'octo-dev': 'tok-octo-dev' }, session: true } });
  writeFileSync(join(devBox.home, 'stop'), '');
  assert.deepEqual(await read(dir, devBox.host), []);
  assert.match(devBox.argv(), /^tmux run-shell /m);
  assert.deepEqual(leftBehind(join(devBox.home, 'tmp')), []);
});

test('a machine without gh is not asked through its tmux', async (t) => {
  const dir = tempDir(t);
  const devBox = box(dir, 'dev-box', { config: loggedIn('octo-dev') });
  rmSync(join(devBox.bin, 'gh'));
  assert.deepEqual(await read(dir, bare(dir, devBox)), []);
  assert.doesNotMatch(devBox.argv(), /^tmux /m);
  assert.doesNotMatch(devBox.argv(), /gh /);
});

// Answers that no longer say what the row needs.

const NO_USAGE = 'GitHub no dio el uso de Copilot';

test('an answer counts only with the credits included and used, or left, as numbers', () => {
  const none = { credits_used: undefined, remaining: undefined, quota_remaining: undefined };
  const broken = [
    none,
    { ...none, credits_used: '31365' },
    { ...none, remaining: '500' },
    { ...none, used_credits: 31365 },
    { entitlement: undefined },
    { entitlement: '20000' },
    { entitlement: undefined, credits_used: undefined, remaining: 500 },
  ];
  for (const premium of broken) assert.deepEqual(parseCopilotUsage(answer(premium)), { kind: 'error', message: NO_USAGE }, JSON.stringify(premium));
  const left = parseCopilotUsage(answer({ ...none, quota_remaining: 500 }));
  assert.equal(left.kind === 'ok' && left.usage.used, 19500);
  const unlimited = parseCopilotUsage(answer({ ...none, entitlement: undefined, unlimited: true }));
  assert.deepEqual(unlimited.kind === 'ok' && [unlimited.usage.unlimited, unlimited.usage.entitlement, unlimited.usage.used], [true, 0, 0]);
});

test('an answer that no longer carries the credits is a failed reading, and the month is not warned twice', async (t) => {
  const hub = warningHub(t);
  const shown = () => hub.watch().info().accounts.map((a) => [a.usage?.used, a.usageError]);
  assert.deepEqual(await hub.read(18400), ['octo-dev:included90']);
  assert.deepEqual(await hub.read(0, { credits_used: undefined, remaining: undefined }), []);
  assert.deepEqual(shown(), [[18400, NO_USAGE]]);
  assert.deepEqual(await hub.read(18600), []);
  assert.deepEqual(shown(), [[18600, undefined]]);
});

// Which machines are asked, and how often.

test('a machine that is not connected is not asked', async (t) => {
  let asked = 0;
  const hub = panelHub(t, [machine('laptop', () => (asked++, of('octo-dev')()), 'error')]);
  await hub.watch.readDue();
  assert.equal(asked, 0);
  assert.deepEqual(hub.logins(), []);
});

test('a machine is not asked again until 10 minutes after its last reading', async (t) => {
  let asked = 0;
  const hub = panelHub(t, [machine('dev-box', () => (asked++, of('octo-dev')()))]);
  await hub.watch.readDue();
  hub.clock.now += 9 * 60_000;
  await hub.watch.readDue();
  assert.equal(asked, 1);
  hub.clock.now += 60_000;
  await hub.watch.readDue();
  assert.equal(asked, 2);
});

// The real curl, set by the ~/.curlrc of the machine's HOME.

/**
 * A stand-in for GitHub: a loopback proxy, for the machine's ~/.curlrc, that ends the TLS of what it is
 * asked to tunnel itself, with a certificate of its own, so that nothing leaves this computer. It answers
 * the usage, or drops the connection once it has the request.
 */
async function fakeGitHub(t: TestContext, dir: string, reply: 'answer' | 'drop') {
  const [key, cert] = [join(dir, 'key.pem'), join(dir, 'cert.pem')];
  execFileSync('openssl', ['req', '-x509', '-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:prime256v1', '-nodes', '-days', '1', '-subj', '/CN=api.github.com', '-keyout', key, '-out', cert], { stdio: 'ignore' });
  const asked: string[] = [];
  const github = createHttpsServer({ key: readFileSync(key), cert: readFileSync(cert) }, (req, res) => {
    asked.push(`${req.headers.host}${req.url} ${req.headers.authorization}`);
    if (reply === 'drop') return void req.socket.destroy();
    res.end(answer({ credits_used: 100 }, { login: 'octo-dev' }));
  });
  const tunnels: Duplex[] = [];
  const proxy = createServer().on('connect', (_req, socket) => {
    tunnels.push(socket);
    socket.write('HTTP/1.1 200 Connection established\r\n\r\n');
    github.emit('connection', socket);
  });
  await new Promise<void>((resolve) => proxy.listen(0, '127.0.0.1', resolve));
  t.after(() => {
    for (const socket of tunnels) socket.destroy();
    proxy.close();
  });
  return { asked, curlrc: `proxy = "http://127.0.0.1:${(proxy.address() as AddressInfo).port}"\ninsecure\n` };
}

/** What the script answers on `devBox` with the real curl and these lines in its ~/.curlrc, run in its HOME. */
function withRealCurl(devBox: Box, curlrc: string): Promise<string> {
  rmSync(join(devBox.bin, 'curl'), { force: true });
  writeFileSync(join(devBox.home, '.curlrc'), curlrc);
  // No settings nor proxy of whoever runs the tests; were the .curlrc's proxy not used, a closed port.
  const own = 'cd "$HOME"\nunset CURL_HOME XDG_CONFIG_HOME no_proxy NO_PROXY\nexport https_proxy=http://127.0.0.1:1';
  return devBox.host.exec.shell(`${own}\n${copilotUsageScript(devBox.host.exec.tmuxCommand)}`);
}

const REQUEST = 'api.github.com/copilot_internal/user token tok-octo-dev';

for (const setting of ['verbose', 'trace-ascii = "-"', 'trace-ascii = "%"']) {
  test(`a failed request with ${setting} in ~/.curlrc answers curl's error line and not the token`, async (t) => {
    const dir = tempDir(t);
    const github = await fakeGitHub(t, dir, 'drop');
    const devBox = box(dir, 'dev-box', { config: loggedIn('octo-dev', { token: 'tok-octo-dev' }) });
    const out = await withRealCurl(devBox, `${github.curlrc}${setting}\n`);
    assert.deepEqual(github.asked, [REQUEST]);
    assert.doesNotMatch(out, /tok-/);
    const result = parseCopilotUsage(out);
    assert.match(result.kind === 'unreachable' ? result.reason : '', /^curl: \(\d+\) /);
  });
}

// `libcurl` writes the request as C source, its headers included.
for (const setting of ['trace-ascii = "-"', 'libcurl = "-"']) {
  test(`a good request with ${setting} in ~/.curlrc is read, and does not answer the token`, async (t) => {
    const dir = tempDir(t);
    const github = await fakeGitHub(t, dir, 'answer');
    // Every character a token may have.
    const devBox = box(dir, 'dev-box', { config: {}, tmuxEnv: { GH_TOKEN: 'github_pat_Fake.word-1' } });
    const out = await withRealCurl(devBox, `${github.curlrc}${setting}\n`);
    assert.deepEqual(github.asked, ['api.github.com/copilot_internal/user token github_pat_Fake.word-1']);
    assert.doesNotMatch(out, /github_pat/);
    const result = parseCopilotUsage(out);
    assert.equal(result.kind === 'ok' && result.usage.used, 100);
  });
}

test('of what curl prints when it fails, only its error line is sent', async (t) => {
  const dir = tempDir(t);
  const github = await fakeGitHub(t, dir, 'drop');
  const devBox = box(dir, 'dev-box', { config: loggedIn('octo-dev', { token: 'tok-octo-dev' }) });
  const out = await withRealCurl(devBox, `${github.curlrc}write-out = "%{stderr}printed by a setting\\n"\n`);
  assert.deepEqual(github.asked, [REQUEST]);
  assert.match(out, /^twb-unreachable curl: \(\d+\) .*$/m);
  assert.doesNotMatch(out, /printed by a setting/);
});

test('with no error line of curl to send, the reason says so', async (t) => {
  const dir = tempDir(t);
  const github = await fakeGitHub(t, dir, 'drop');
  const devBox = box(dir, 'dev-box', { config: loggedIn('octo-dev', { token: 'tok-octo-dev' }) });
  const out = await withRealCurl(devBox, `${github.curlrc}stderr = "-"\n`);
  const result = parseCopilotUsage(out);
  assert.equal(result.kind === 'unreachable' && result.reason, 'curl falló sin decir por qué');
});

test('a token variable with a quote and a new line makes no request and writes no file', async (t) => {
  const dir = tempDir(t);
  const github = await fakeGitHub(t, dir, 'answer');
  const devBox = box(dir, 'dev-box', { config: {}, tmuxEnv: { GH_TOKEN: 'fake"\noutput = "marca' } });
  const out = await withRealCurl(devBox, github.curlrc);
  assert.equal(existsSync(join(devBox.home, 'marca')), false);
  assert.deepEqual(github.asked, []);
  assert.deepEqual(parseCopilotUsage(out), { kind: 'none' });
});

// What GitHub answers is only so much text.

test('a login of other characters or too long adds no account, as an answer without the usage', async (t) => {
  const NOT_LOGINS = ['octo\ndev', 'octo dev', 'octo.dev', 'a'.repeat(101), 'a'.repeat(5000)];
  for (const login of NOT_LOGINS) {
    assert.deepEqual(parseCopilotUsage(answer({}, { login })), { kind: 'error', message: NO_USAGE }, JSON.stringify(login.slice(0, 20)));
  }
  for (const login of ['octo-dev_corp', 'a'.repeat(100)]) assert.equal(parseCopilotUsage(answer({}, { login })).kind, 'ok', login);
  assert.deepEqual(await read(tempDir(t), machine('dev-box', () => answer({}, { login: 'a'.repeat(5000) }))), []);
});

test('the login a machine says it asked for is taken only when it can be one', () => {
  const refused = '{"message":"Bad credentials"}';
  const error = { kind: 'error', message: 'GitHub: Bad credentials' };
  assert.deepEqual(parseCopilotUsage(`twb-login octo_dev-1\n${refused}`), { ...error, asked: 'octo_dev-1' });
  for (const login of ['octo dev', 'a'.repeat(5000)]) assert.deepEqual(parseCopilotUsage(`twb-login ${login}\n${refused}`), error);
});

test("GitHub's message and curl's reason are shown without control characters and cut to 200", () => {
  const long = `\u001b[31mNo\tway\r\n\u0007\u009b${'x'.repeat(5000)}`;
  const shown = `[31mNo way ${'x'.repeat(200)}`.slice(0, 200);
  assert.deepEqual(parseCopilotUsage(JSON.stringify({ message: long })), { kind: 'error', message: `GitHub: ${shown}` });
  const reason = `curl: (6) \u001b]0;title\u0007${'x'.repeat(5000)}`;
  assert.deepEqual(parseCopilotUsage(`\ntwb-unreachable ${reason}\n`), { kind: 'unreachable', reason: `curl: (6)  ]0;title ${'x'.repeat(200)}`.slice(0, 200) });
});

test('the plan is shown without control characters and cut to 40', () => {
  const result = parseCopilotUsage(answer({}, { copilot_plan: `new\u001b\nplan_${'x'.repeat(5000)}` }));
  assert.equal(result.kind === 'ok' && copilotPlanName(result.usage.plan), `new plan_${'x'.repeat(31)}`);
});

test('a plan named like a property of every object is shown as that text, in the panel and in a warning', () => {
  for (const plan of ['__proto__', 'constructor', 'toString']) {
    const result = parseCopilotUsage(answer({}, { copilot_plan: plan }));
    assert.ok(result.kind === 'ok');
    assert.equal(copilotPlanName(result.usage.plan), plan);
    assert.equal(copilotWarningNotice('octo-dev', 'included90', result.usage).title, `⚠️ Copilot ${plan} (octo-dev): 90 % del mes`);
  }
});
