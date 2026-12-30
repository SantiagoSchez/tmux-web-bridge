// How the hub starts an agent with a text in the shell of a window. What starts it, the text
// included, is left in a private directory of the machine, and only a short line that reads it is
// typed: a shell still loading keeps at most 4095 bytes of a typed line on Linux (1024 on macOS)
// and drops the rest, its Enter too. The start is then followed until the agent is seen running.
//
// The directory says how far the start got. `go`, what the shell reads, is there: it has not been
// read. `hook` is there: the worktree hook runs. `run` is gone: the line ended. Removing `go` or
// `hook` also takes the start back, since only one of the hub and the shell can remove it.

import { agentById, agentByProcess } from '../../shared/agents.js';
import { shQuote, TmuxError } from './exec.js';
import type { HostMonitor } from './host.js';

/** The time of a start, which tests run ahead. */
export interface StartClock {
  now(): number;
  sleep(ms: number): Promise<void>;
}

/** How long each step of a start may take. */
export interface StartLimits {
  /** The shell reads what starts the agent. */
  shell: number;
  /** The worktree hook ends. */
  hook: number;
  /** The agent shows in the window. */
  agent: number;
}

export interface StartOptions {
  /** The line that starts the agent, with its text: one line. */
  command: string;
  /** What goes before it to run a worktree hook and enter the folder it printed (`hookLine`). */
  hookLine?: string;
  /** Called right before the line is typed, for what must be saved before anything can run. Throwing types nothing. */
  onTyping?: () => void;
  /** Called once the line is typed: the window then has all it needs from the hub. */
  onTyped?: () => void;
  /** The owner goes to the window: once the hook runs, the start is answered without waiting for the agent. */
  attended?: boolean;
  limits?: Partial<StartLimits>;
  clock?: StartClock;
}

/** Why an agent did not start, as the owner is told. */
export class AgentStartError extends Error {
  constructor(
    message: string,
    /** The line was typed: the window shows what happened. Before that, nothing ran in it. */
    readonly typed: boolean,
  ) {
    super(message);
  }
}

export const START_LIMITS: StartLimits = { shell: 60_000, hook: 300_000, agent: 60_000 };

const REAL_CLOCK: StartClock = { now: () => Date.now(), sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)) };

/** How often the window is read: often at first, when an agent usually shows, then every second. */
const QUICK_POLL = 300;
const QUICK_FOR = 5000;
const SLOW_POLL = 1000;
/** How long after it is first seen an agent is looked at again: one that leaves at once has not started. */
const SEEN_FOR = 1000;

/** What tmux names a window's program when it is a shell waiting or running a builtin. */
const SHELL_COMMAND = /^-?(sh|bash|zsh|fish|dash|ash|ksh|mksh|tcsh|csh|yash|nu|xonsh|elvish|pwsh)$/;

/** A line under what macOS keeps of one typed into a shell that is not ready. */
const MAX_TYPED = 1024;

/**
 * Writes what the shell reads into a new directory of the user alone, and prints it. Its input is
 * the line that starts the agent and, after it, what goes before that line: neither is ever part of
 * this script. It also removes what a hub that stopped left more than a day ago. What the shell
 * reads marks how far the start got with commands that work in sh, bash, zsh and fish. The command
 * between them is the one the hub builds for zsh and bash (`shellWord`): a text of several lines goes
 * as `$'…'`, which dash and fish do not read, so such a launch fails there.
 */
function writeScript(hook: boolean): string {
  return [
    'umask 077',
    't=${TMPDIR:-/tmp}',
    `find -H "$t" -maxdepth 1 -type d -name 'twb-start.*' -user "$(id -u)" -mtime +0 -exec rm -rf {} + 2>/dev/null`,
    'd=$(mktemp -d "$t/twb-start.XXXXXXXX") || exit 1',
    // The path goes between single quotes in what the shell reads.
    `case $d in *[\\\'\\\\]* | *[[:cntrl:]]*) rm -rf "$d"; echo 'La ruta de la carpeta temporal tiene caracteres que no se admiten' >&2; exit 1 ;; esac`,
    'IFS= read -r agent',
    [
      `{ printf "command rm '%s/go' 2>/dev/null || return\\n" "$d"`,
      'cat',
      ...(hook ? [`printf "command rm '%s/hook' 2>/dev/null && " "$d"`] : []),
      `printf '%s\\n' "$agent"`,
      // The hook's mark stays when the hook failed, and with it the directory.
      `printf "command rm '%s/run' 2>/dev/null; command rmdir '%s' 2>/dev/null\\n" "$d" "$d"; } > "$d/go"`,
      ': > "$d/run"',
      ...(hook ? [': > "$d/hook"'] : []),
    ].join(' && ') + ' || { rm -rf "$d"; exit 1; }',
    `printf '%s\\n' "$d"`,
  ].join('\n');
}

/** Leaves what starts the agent on the machine, and gives the directory it is in. */
async function leave(host: HostMonitor, command: string, hookLine: string | undefined): Promise<string> {
  const failed = (why: string) => new AgentStartError(`No se ha podido dejar el prompt en ${host.name}: ${why}`, false);
  if (/[\r\n]/.test(command)) throw failed('la orden del agente tiene saltos de línea');
  let dir: string;
  try {
    dir = (await host.exec.shell(writeScript(hookLine !== undefined), 15_000, Buffer.from(`${command}\n${hookLine ?? ''}`))).replace(/\n$/, '');
  } catch (err) {
    throw failed((err as Error).message);
  }
  if (!/^\/[^\x00-\x1f\x7f'\\]*$/.test(dir)) throw failed('su carpeta temporal no es una ruta válida');
  return dir;
}

/** Removes what is left of a start, when the machine can be reached: otherwise a later start does, a day on. */
async function discard(host: HostMonitor, dir: string): Promise<void> {
  await host.exec.shell(`rm -rf ${shQuote(dir)}`).catch(() => {});
}

/** Removes `go` or `hook` before the shell does: true when the shell will now not go on. */
async function takeBack(host: HostMonitor, dir: string, file: 'go' | 'hook'): Promise<boolean> {
  return (await host.exec.shell(`command rm ${shQuote(`${dir}/${file}`)} 2>/dev/null && echo taken || :`)).trim() === 'taken';
}

/** How far a start got: the step under way, or how its line ended without an agent. */
type Step = keyof StartLimits | 'ended' | 'hookFailed';

interface Reading {
  step: Step;
  /** The window's program, the process tmux started in it and whether an agent is recognised or marked; null when the window is gone. */
  pane: { command: string; pid: string; agent: boolean } | null;
}

async function readStart(host: HostMonitor, pane: string, dir: string): Promise<Reading> {
  const files = (await host.exec.shell(`for f in go hook run; do [ -e ${shQuote(dir)}/$f ] && echo $f; done; :`)).split('\n');
  const has = (file: string) => files.includes(file);
  const step: Step = has('go') ? 'shell' : has('hook') ? (has('run') ? 'hook' : 'hookFailed') : has('run') ? 'agent' : 'ended';
  let out: string;
  try {
    out = await host.exec.runFormat(['display-message', '-p', '-t', pane, '#{pane_id}\t#{pane_dead}\t#{pane_current_command}\t#{pane_pid}\t#{@agent}\t#{pane_title}']);
  } catch (err) {
    if (err instanceof TmuxError && err.noServer) return { step, pane: null };
    throw err;
  }
  const [id, dead, command = '', pid = '', mark = '', ...title] = out.replace(/\n$/, '').split('\t');
  // tmux answers empty fields for a pane that is not there.
  if (id !== pane || dead === '1') return { step, pane: null };
  return { step, pane: { command, pid, agent: !!(agentByProcess(command, title.join('\t')) ?? agentById(mark)) } };
}

/**
 * Whether the window's shell runs a program: the terminal's foreground group is then not the one of
 * the process tmux started in the pane, which holds it while it waits or runs a builtin or a
 * function. The program's name does not tell, since a script is run by a shell too: it decides only
 * where `ps` does not say.
 */
async function runsProgram(host: HostMonitor, pane: { command: string; pid: string }): Promise<boolean> {
  const byName = !SHELL_COMMAND.test(pane.command);
  if (!/^\d+$/.test(pane.pid)) return byName;
  const group = (await host.exec.shell(`ps -o tpgid= -p ${pane.pid} 2>/dev/null || :`).catch(() => '')).trim();
  return /^[1-9]\d*$/.test(group) ? group !== pane.pid : byName;
}

/** A limit as the owner reads it: in minutes from two on, else in seconds. */
const duration = (ms: number) => (ms >= 120_000 ? `${Math.round(ms / 60_000)} min` : `${Math.round(ms / 1000)} s`);

const ENDED = 'La orden ha terminado sin arrancar el agente: mira en su terminal, que sigue abierto, por qué';
const HOOK_FAILED = 'El hook del worktree ha fallado y el agente no ha arrancado: míralo en su terminal, que sigue abierto';
/** The reason of a start whose window closed. */
export const WINDOW_CLOSED = 'El terminal se ha cerrado antes de que arrancara el agente';
const UNRECOGNISED = 'twb no ha reconocido el agente en el terminal: comprueba en él que ha arrancado';
const HOOK_RUNNING = 'El hook del worktree está preparando la carpeta: el agente arranca cuando termine';

const TIMED_OUT: Record<keyof StartLimits, (limit: string) => string> = {
  shell: (limit) => `El shell de ese terminal no ha leído la orden en ${limit} y el agente no se ha arrancado: míralo en él, que sigue abierto`,
  hook: (limit) => `El hook del worktree no ha terminado en ${limit} y el agente no se arrancará: míralo en su terminal, que sigue abierto`,
  agent: (limit) => `El agente no ha arrancado en ${limit}: mira su terminal, que sigue abierto`,
};

/**
 * Follows a typed start until its agent is seen in the window twice, a second apart, and throws
 * when the line ends or the window closes before that, or a step takes too long.
 */
async function follow(host: HostMonitor, pane: string, dir: string, o: StartOptions): Promise<{ notice?: string }> {
  const clock = o.clock ?? REAL_CLOCK;
  const limits = { ...START_LIMITS, ...o.limits };
  const began = clock.now();
  const fail = (message: string) => new AgentStartError(message, true);
  let step: keyof StartLimits = 'shell';
  let since = began;
  let seen: number | null = null;
  for (;;) {
    await clock.sleep(clock.now() - began < QUICK_FOR ? QUICK_POLL : SLOW_POLL);
    let reading: Reading | null = null;
    let unreachable: Error | null = null;
    try {
      reading = await readStart(host, pane, dir);
    } catch (err) {
      unreachable = err as Error;
    }
    if (reading) {
      if (!reading.pane) throw fail(WINDOW_CLOSED);
      if (reading.step === 'ended') throw fail(ENDED);
      if (reading.step === 'hookFailed') throw fail(HOOK_FAILED);
      if (reading.step !== step) {
        step = reading.step;
        since = clock.now();
      }
      if (step === 'hook' && o.attended) return { notice: HOOK_RUNNING };
      if (step === 'agent') {
        if (!reading.pane.agent) seen = null;
        else if (seen === null) seen = clock.now();
        else if (clock.now() - seen >= SEEN_FOR) return {};
        // One that shows now is looked at again, whatever the time.
        if (seen !== null) continue;
      }
    }
    if (clock.now() - since < limits[step]) continue;

    const lost = (err: Error) => fail(`${host.name} ha dejado de contestar antes de que se viera arrancar el agente, mira su terminal: ${err.message}`);
    if (step !== 'agent') {
      let taken: boolean;
      try {
        taken = await takeBack(host, dir, step === 'shell' ? 'go' : 'hook');
      } catch (err) {
        throw lost(err as Error);
      }
      if (taken) throw fail(TIMED_OUT[step](duration(limits[step])));
      // The shell got there first: the next reading says where it is.
      if (reading) continue;
    }
    if (!reading) throw lost(unreachable!);
    // Another program still runs: it may be the agent under a name of its own, and failing would leave the task to be launched twice.
    if (await runsProgram(host, reading.pane!)) return { notice: UNRECOGNISED };
    throw fail(TIMED_OUT.agent(duration(limits.agent)));
  }
}

/**
 * Starts an agent in the shell of `pane` with `command`, whatever its length and however long the
 * shell takes to be ready, and answers once the agent runs. Throws an AgentStartError with the
 * reason when it did not start: the window stays, and nothing the hub left can start it later,
 * unless the machine has stopped answering, when the hub cannot take back what it holds.
 */
export async function startAgent(host: HostMonitor, pane: string, o: StartOptions): Promise<{ notice?: string }> {
  const dir = await leave(host, o.command, o.hookLine);
  try {
    // The space keeps it out of the history of a shell set to ignore such lines.
    const line = ` . ${shQuote(`${dir}/go`)}`;
    try {
      if (Buffer.byteLength(line) >= MAX_TYPED) throw new Error('la ruta de su carpeta temporal es demasiado larga');
      o.onTyping?.();
      await host.exec.run(['send-keys', '-t', pane, '-l', line]);
      await host.exec.run(['send-keys', '-t', pane, 'Enter']);
    } catch (err) {
      throw new AgentStartError(`No se ha podido escribir en el terminal de ${host.name}: ${(err as Error).message}`, false);
    }
    o.onTyped?.();
    const started = await follow(host, pane, dir, o);
    // With the hook still running, the shell has yet to go on: it removes the directory itself.
    if (started.notice !== HOOK_RUNNING) await discard(host, dir);
    return started;
  } catch (err) {
    await discard(host, dir);
    throw err;
  }
}
