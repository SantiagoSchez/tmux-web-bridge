// The environment of a machine's tmux server, which every pane it opens inherits. The server a
// «new-session» of the hub starts gets the environment of the hub's SSH session, where there may be
// no UTF-8 locale (zsh then turns each byte of an accented character into «?») nor, on macOS, the
// owner's SSH agent. A variable that works is never replaced, whoever set it, nor an agent's socket
// the owner chose where nothing listens yet, and what the owner's tmux.conf sets wins: a server that
// is starting takes the hub's values from the environment of the client that starts it, before it
// loads that file; one already running, from «set-environment».

import { TmuxError, tmuxFunction, tmuxValue, tmuxVariable, type TmuxExec } from './exec.js';
import type { HostMonitor } from './host.js';
import { AGENT_SECONDS, BOUNDED, LAUNCHD_SOCKETS } from './worktree-base.js';

/** How long the check may take: it delays the space that is being opened. */
const ENV_TIMEOUT_MS = 8_000;

/** The variables the script may ask the hub to set. */
const NAMES = ['LC_CTYPE', 'SSH_AUTH_SOCK'];

/**
 * The SSH_AUTH_SOCK paths, as `case` patterns, that a login session makes with a random name, so a
 * dead one never comes back: launchd's, that of `ssh-agent` or of a forwarded agent, and theirs
 * under `~/.ssh/agent` since OpenSSH 10.1.
 */
const SESSION_SOCKETS = ['*/com.apple.launchd.*/Listeners', '*/ssh-*/agent.*', '*/.ssh/agent/s.*'];

/**
 * The line by which the script says which environment it read: a running server's, or its own
 * because there is none. No variable has a name with a '-', so no line of one is taken for it.
 */
const SERVER = 'tmux-server';

/** What a machine's tmux server has to get, and whether one is running there. */
export interface MissingEnvironment {
  running: boolean;
  variables: Record<string, string>;
}

/**
 * The script that reports whether a tmux server runs on the machine and, one `name\tvalue` line
 * each, the variables it has to get. It reads the server's global environment or, with no server,
 * its own, which is the one the server would inherit. `tmux` is TmuxExec.tmuxCommand.
 */
export function environmentScript(tmux: string, launchd: readonly string[] = LAUNCHD_SOCKETS): string {
  return [
    tmuxFunction('t', tmux),
    'if t show-environment -g >/dev/null; then',
    `printf '${SERVER}\\trunning\\n'`,
    ...tmuxVariable('all', 'LC_ALL', tmux),
    ...tmuxVariable('ctype', 'LC_CTYPE', tmux),
    ...tmuxVariable('lang', 'LANG', tmux),
    ...tmuxVariable('sock', 'SSH_AUTH_SOCK', tmux),
    'else',
    `printf '${SERVER}\\tnone\\n'`,
    'all=${LC_ALL:-}; ctype=${LC_CTYPE:-}; lang=${LANG:-}; sock=${SSH_AUTH_SOCK:-}',
    'fi',
    // A locale that is named but not installed answers with another charmap. It is tried as LC_CTYPE
    // alone, beside a LANG that exists: macOS rejects every category when one fails, and its
    // «UTF-8» locale has no other.
    'utf8() { [ "$(LC_ALL= LANG=C LC_CTYPE="$1" locale charmap 2>/dev/null)" = UTF-8 ]; }',
    // LC_ALL wins over LC_CTYPE: with it set there is nothing to repair without overriding the owner.
    'if [ -z "$all" ] && command -v locale >/dev/null 2>&1; then',
    'now=${ctype:-$lang}',
    'if [ -z "$now" ] || ! utf8 "$now"; then',
    'for l in C.UTF-8 en_US.UTF-8 UTF-8; do if utf8 "$l"; then printf \'LC_CTYPE\\t%s\\n\' "$l"; break; fi; done',
    'fi',
    'fi',
    BOUNDED,
    'own() { [ -S "$1" ] && [ -O "$1" ]; }',
    // Replaced only when it is not a live socket of the user and is empty or a login session's: any
    // other path the owner wrote, in tmux.conf for example, and its agent may start later. The agent
    // the server has is not asked anything: one that hangs delays nothing.
    'if ! own "$sock"; then',
    'case "$sock" in',
    `''|${SESSION_SOCKETS.join('|')})`,
    `for a in ${launchd.join(' ')}; do`,
    'own "$a" || continue',
    // 1 is an agent with no keys, which is right for a pane: ssh can add the key on its first use.
    `bounded ${AGENT_SECONDS} env SSH_AUTH_SOCK="$a" ssh-add -l; r=$?`,
    'if [ "$r" -le 1 ]; then printf \'SSH_AUTH_SOCK\\t%s\\n\' "$a"; break; fi',
    'done ;;',
    'esac',
    'fi',
  ].join('\n');
}

/**
 * Asks the machine what its tmux server lacks. It rejects when the machine cannot be asked, or
 * what it answers does not say whether a server runs there.
 */
export async function missingEnvironment(exec: Pick<TmuxExec, 'shell' | 'tmuxCommand'>, launchd?: readonly string[]): Promise<MissingEnvironment> {
  const lines = (await exec.shell(environmentScript(exec.tmuxCommand, launchd), ENV_TIMEOUT_MS)).split('\n');
  const running = lines.includes(`${SERVER}\trunning`);
  if (!running && !lines.includes(`${SERVER}\tnone`)) throw new Error('The check of the environment does not say whether a tmux server runs');
  const variables = lines.flatMap((line) => {
    const at = line.indexOf('\t');
    const name = line.slice(0, at);
    const value = line.slice(at + 1);
    // Text of the machine that reaches a command line: a value with control characters is dropped.
    return at > 0 && NAMES.includes(name) && value && !/[\x00-\x1f\x7f]/.test(value) ? [[name, value]] : [];
  });
  return { running, variables: Object.fromEntries(variables) };
}

/** The tmux command that sets `variables` on a running server; empty when there are none. */
export function setEnvironment(variables: Record<string, string>): string[] {
  return Object.entries(variables).flatMap(([name, value], i) => [...(i ? [';'] : []), 'set-environment', '-g', name, tmuxValue(value)]);
}

/** Why the check could not be done, without the command or what it wrote: they name the machine. */
function reason(err: unknown): string {
  if (err instanceof TmuxError && err.transport) return 'no se puede conectar con la máquina';
  if (err instanceof TmuxError && err.code === 'timeout') return 'no ha respondido a tiempo';
  return 'la comprobación ha fallado';
}

/** Says in the log that the machine's tmux keeps the environment it has, and why. */
export function warnEnvironment(name: string, err: unknown): void {
  console.warn(`[tmux] No se ha podido comprobar el entorno de tmux en ${name}: ${reason(err)}`);
}

/**
 * Runs `args`, a «new-session», giving the machine's tmux what it lacks: a server that this
 * command starts, in the environment of the client; a running one, set on it first, in the same
 * command. Resolves with what «new-session» prints. A space is opened whatever the check does.
 */
export async function runNewSession(host: HostMonitor, args: string[]): Promise<string> {
  let missing: MissingEnvironment | undefined;
  try {
    missing = await missingEnvironment(host.exec);
  } catch (err) {
    warnEnvironment(host.name, err);
  }
  if (!missing) return host.exec.run(args);
  if (!missing.running) return host.exec.run(args, undefined, undefined, missing.variables);
  const set = setEnvironment(missing.variables);
  return host.exec.run(set.length ? [...set, ';', ...args] : args);
}
