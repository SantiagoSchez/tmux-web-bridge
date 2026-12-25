// The environment of a machine's tmux server, which every pane it opens inherits. The server a
// «new-session» of the hub starts gets the environment of the hub's SSH session, where there may be
// no UTF-8 locale (zsh then turns each byte of an accented character into «?») nor, on macOS, the
// owner's SSH agent. A variable that works is never replaced, whoever set it.

import { TmuxError, tmuxFunction, tmuxValue, tmuxVariable, type TmuxExec } from './exec.js';
import type { HostMonitor } from './host.js';
import { AGENT_SECONDS, BOUNDED, LAUNCHD_SOCKETS } from './worktree-base.js';

/** How long the check may take: it delays the space that is being opened. */
const ENV_TIMEOUT_MS = 8_000;

/** The variables the script may ask the hub to set. */
const NAMES = ['LC_CTYPE', 'SSH_AUTH_SOCK'];

/**
 * The script that reports, one `name\tvalue` line each, what the machine's tmux server has to get.
 * It reads the server's global environment or, with no server, its own, which is the one the
 * server would inherit. `tmux` is TmuxExec.tmuxCommand.
 */
export function environmentScript(tmux: string, launchd: readonly string[] = LAUNCHD_SOCKETS): string {
  return [
    tmuxFunction('t', tmux),
    'if t show-environment -g >/dev/null; then',
    ...tmuxVariable('all', 'LC_ALL', tmux),
    ...tmuxVariable('ctype', 'LC_CTYPE', tmux),
    ...tmuxVariable('lang', 'LANG', tmux),
    ...tmuxVariable('sock', 'SSH_AUTH_SOCK', tmux),
    'else',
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
    // The agent the server has is not asked anything: one that hangs delays nothing.
    'if ! own "$sock"; then',
    `for a in ${launchd.join(' ')}; do`,
    'own "$a" || continue',
    // 1 is an agent with no keys, which is right for a pane: ssh can add the key on its first use.
    `bounded ${AGENT_SECONDS} env SSH_AUTH_SOCK="$a" ssh-add -l; r=$?`,
    'if [ "$r" -le 1 ]; then printf \'SSH_AUTH_SOCK\\t%s\\n\' "$a"; break; fi',
    'done',
    'fi',
  ].join('\n');
}

/**
 * The `set-environment` commands that give the machine's tmux server what it lacks; empty when it
 * lacks nothing. It rejects when the machine cannot be asked.
 */
export async function missingEnvironment(exec: Pick<TmuxExec, 'shell' | 'tmuxCommand'>, launchd?: readonly string[]): Promise<string[][]> {
  const out = await exec.shell(environmentScript(exec.tmuxCommand, launchd), ENV_TIMEOUT_MS);
  return out.split('\n').flatMap((line) => {
    const at = line.indexOf('\t');
    const name = line.slice(0, at);
    const value = line.slice(at + 1);
    // Text of the machine that reaches a tmux argument: a value with control characters is dropped.
    return at > 0 && NAMES.includes(name) && value && !/[\x00-\x1f\x7f]/.test(value) ? [['set-environment', '-g', name, tmuxValue(value)]] : [];
  });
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
 * `args`, a «new-session», preceded in the same command by what the machine's tmux lacks: a server
 * that this command starts gets it too. It never rejects, a space is opened whatever the check does.
 */
export async function withEnvironment(host: HostMonitor, args: string[]): Promise<string[]> {
  try {
    const missing = await missingEnvironment(host.exec);
    return [...missing.flatMap((command) => [...command, ';']), ...args];
  } catch (err) {
    warnEnvironment(host.name, err);
    return args;
  }
}
