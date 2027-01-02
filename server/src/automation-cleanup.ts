// The windows of an automation's earlier runs, closed once a new one has launched (see the change
// unify-automations, D7). One closes only when there is nothing left to see in it and nothing is
// lost: as «Cerrar» does from the panel, and its worktree deleted with it. A run left open says why.

import { posix } from 'node:path';
import type { AutomationRun, PaneState, WindowInfo, WindowWorktree } from '../../shared/types.js';
import { worktreeStays } from '../../shared/worktree-removal.js';
import { runAction } from './actions.js';
import type { ConnectionRegistry } from './connections.js';
import type { HostMonitor } from './host.js';
import { readWorktrees, scriptFailure, windowWorktrees, type WorktreeRemovals } from './worktree-remove.js';

export interface CleanupDeps {
  /** The devices with the panel open: a window one of them shows is not closed. */
  conns: Pick<ConnectionRegistry, 'isWatched'>;
  removals: Pick<WorktreeRemovals, 'close'>;
}

/** What a pane that does not wait with nothing to show is up to. */
const NOT_IDLE: Record<Exclude<PaneState, 'idle'>, string> = {
  busy: 'su agente está trabajando',
  question: 'su agente espera una respuesta',
  attention: 'su agente espera una respuesta',
  done: 'su agente ha terminado y no lo has visto',
  ssh: 'no se sabe qué hace su agente',
};

/** A run whose window is not closed, with the reason it keeps from now on: none once it has no window. */
class Left extends Error {
  constructor(readonly kept?: string) {
    super(kept);
  }
}

/**
 * Closes the windows that `runs`, all of them of `host`, left open, and writes in each one what
 * became of it: `closed`, or `kept` with the reason in Spanish. It never rejects.
 */
export async function closeEarlier(deps: CleanupDeps, host: HostMonitor, runs: readonly AutomationRun[]): Promise<void> {
  for (const run of runs) {
    if (run.closed || !run.window || !run.pane) continue;
    try {
      await close(deps, host, run);
      run.closed = true;
      delete run.kept;
    } catch (err) {
      let kept: string | undefined;
      if (err instanceof Left) kept = err.kept;
      else {
        console.warn(`[automations] no se pudo cerrar ${run.window} de ${host.id}: ${scriptFailure(err)}`);
        kept = `no se ha podido cerrar: ${scriptFailure(err)}`;
      }
      if (kept) run.kept = kept;
      else delete run.kept;
    }
  }
}

/** Why a window with an agent stays, whatever its worktree holds; null when nothing is left to see in it. */
function whyStays(deps: CleanupDeps, host: HostMonitor, window: WindowInfo): string | null {
  if (window.panes.length > 1) return 'tiene varios paneles';
  const { id, state } = window.panes[0]!;
  // No state: a machine without the kit, or an agent that is gone.
  if (state === null) return 'no se sabe qué hace su agente';
  if (state !== 'idle') return NOT_IDLE[state];
  return deps.conns.isWatched(host.id, id, window.id) ? 'un dispositivo la está mostrando' : null;
}

/** The window of a run, read now, once it may close; throws Left when it may not. */
async function itsWindow(deps: CleanupDeps, host: HostMonitor, run: AutomationRun): Promise<WindowInfo> {
  await host.refresh().catch(() => {});
  const { status, serverPid } = host.snapshot;
  if (status !== 'ok') throw new Left(run.kept);
  // Each tmux server counts its own windows and panes: another one's are not the run's.
  const at = run.serverPid != null && run.serverPid === serverPid ? host.findPane(run.pane!) : null;
  if (!at || at.window.id !== run.window) throw new Left();
  const why = whyStays(deps, host, at.window);
  if (why) throw new Left(why);
  return at.window;
}

function leaveIfHeld(worktrees: readonly WindowWorktree[]): void {
  for (const worktree of worktrees) {
    const why = worktreeStays(worktree);
    if (why) throw new Left(why);
  }
}

const unreadable = (failure: string) => new Left(`no se ha podido leer el worktree: ${failure}`);

/** What a reading of worktrees gives, or Left when the machine cannot give it. */
const orLeft = <T>(reading: Promise<T>) =>
  reading.catch((err: unknown) => {
    throw unreadable(scriptFailure(err));
  });

/**
 * The linked worktrees `folder` is in: the owner's, when an automation launches its agents there.
 * The folders around it are read too, since it may be gone by now.
 */
async function ownersWorktrees(host: HostMonitor, folder: string): Promise<Set<string>> {
  const folders = [folder];
  for (let at = folder; at !== posix.dirname(at); ) folders.push((at = posix.dirname(at)));
  return new Set((await orLeft(readWorktrees(host.exec, folders))).map((w) => w.worktree.path));
}

/** Closes the window of a run along with its worktree; throws Left, or why the machine could not. */
async function close(deps: CleanupDeps, host: HostMonitor, run: AutomationRun): Promise<void> {
  const { id: window } = await itsWindow(deps, host, run);
  const found = await orLeft(windowWorktrees(host, window));
  // The owner's worktree is not the run's: neither deleted with its window nor a reason to keep it.
  const owners = found.length && run.folder ? await ownersWorktrees(host, run.folder) : new Set<string>();
  const worktrees = found.filter((w) => !owners.has(w.path));
  leaveIfHeld(worktrees);
  // Nothing may be lost: the deletion stops at a file written after this.
  const removals = worktrees.map(({ path }) => ({ path, dirty: 0, untracked: 0, commits: 0 }));
  await deps.removals.close(host, { op: 'killWindow', window, worktrees: removals }, async (read, failure) => {
    // Reading takes a while: the window as it is now, and its worktrees as read again.
    await itsWindow(deps, host, run);
    if (failure) throw unreadable(failure);
    if (worktrees.some((w) => !read.some((r) => r.path === w.path))) throw new Left('el worktree ha cambiado mientras se leía');
    leaveIfHeld(read);
    await runAction(host, { op: 'killWindow', window });
  });
  await host.refresh().catch(() => {});
}
