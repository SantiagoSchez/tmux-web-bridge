import { randomInt } from 'node:crypto';
import type { HostInfo } from '../../shared/types.js';
import { shQuote as quote, tmuxArg, tmuxValue } from './exec.js';
import type { HostMonitor } from './host.js';
import { withEnvironment } from './tmux-env.js';

// Throwaway windows: a new folder in twb's own folder of the machine's temp dir, a space or a window there
// marked with @twb_temp (its folder), and the folder removed once nothing uses it.

/** The window option that marks a temporary window: its folder. */
export const TEMP_OPTION = '@twb_temp';

/** Only folders made here are ever removed: …/twb-tmp/xxxx, or the old …/twb-tmp-xxxx. */
const TEMP_DIR = /^\/.+\/twb-tmp[/-][a-z0-9]{4,}$/;

/** Whether `path` is a folder made here (never one that climbs with `..`). */
export function isTempDir(path: string): boolean {
  return TEMP_DIR.test(path) && !path.split('/').includes('..');
}

/** A short random name: tmp-k3f9 for the space or window, k3f9 for its folder. */
export function tempSuffix(): string {
  const abc = 'abcdefghijkmnpqrstuvwxyz23456789';
  return Array.from({ length: 4 }, () => abc[randomInt(abc.length)]).join('');
}

/** A temporary folder and the folder of twb's own that holds it, both real paths. */
export interface TempDir {
  dir: string;
  parent: string;
}

/**
 * Makes <temp dir>/twb-tmp (only its user can enter it) and <temp dir>/twb-tmp/<suffix> in the
 * host's temp dir, in one script. It stops when twb-tmp is a symbolic link or belongs to another
 * user: a folder in it would be trusted by an agent. Answers both real paths.
 */
export async function makeTempDir(host: HostMonitor, suffix: string): Promise<TempDir> {
  const script = [
    't="${TMPDIR:-/tmp}/twb-tmp"',
    'mkdir -m 700 "$t" 2>/dev/null',
    'if [ -L "$t" ]; then echo link; exit 0; fi',
    'if [ ! -d "$t" ]; then echo missing; exit 0; fi',
    'set -- $(ls -nd "$t")',
    'if [ "$3" != "$(id -u)" ]; then echo owner; exit 0; fi',
    'chmod 700 "$t" || exit 1',
    `mkdir -m 700 "$t/${suffix}" || exit 1`,
    `cd "$t/${suffix}" && pwd -P && cd .. && pwd -P`,
  ].join('\n');
  const out = (await host.exec.shell(script)).trim();
  if (out === 'link') throw new Error(`La carpeta temporal de twb en ${host.name} es un enlace simbólico: no se usa`);
  if (out === 'owner') throw new Error(`La carpeta temporal de twb en ${host.name} es de otro usuario: no se usa`);
  const [dir, parent] = out.split('\n');
  if (!dir || !parent || !isTempDir(dir) || dir !== `${parent}/${suffix}`) throw new Error(`No se pudo crear la carpeta temporal en ${host.name}`);
  return { dir, parent };
}

/**
 * A new temporary folder and, there, a space named tmp-xxxx or, with `session`, a window of
 * that space (named and pinned so, marked as a generated title that the first prompt replaces).
 * It carries its folder in @twb_temp: TempFolders removes it. Types nothing: the caller types its
 * own line into `pane`.
 */
export async function openTempSpace(host: HostMonitor, session?: string): Promise<TempDir & { session: string; name: string; window: string; pane: string }> {
  const suffix = tempSuffix();
  const { dir, parent } = await makeTempDir(host, suffix);
  const name = `tmp-${suffix}`;
  const args = session
    ? ['new-window', '-P', '-F', '#{session_id} #{window_id} #{pane_id}', '-t', `${session}:`, '-c', tmuxArg(dir), '-n', tmuxArg(name)]
    : ['new-session', '-d', '-E', '-P', '-F', '#{session_id} #{window_id} #{pane_id}', '-s', tmuxArg(name), '-c', tmuxArg(dir)];
  // Only a new space can be what starts the tmux server: with `session` one is running already.
  const [sid, window, pane] = (await host.exec.run(session ? args : await withEnvironment(host, args))).trim().split(' ');
  await host.exec.run([
    'set-option', '-w', '-t', window, TEMP_OPTION, tmuxValue(dir),
    ...(session ? [';', 'set-option', '-w', '-t', window, '@name_pinned', '1', ';', 'set-option', '-w', '-t', window, '@name_auto', '1'] : []),
  ]);
  return { dir, parent, session: session ?? sid, name, window, pane };
}

/** The script that lists the temp folders of both layouts older than 2 minutes: so none just being made. */
export function sweepScript(): string {
  return (
    'base="${TMPDIR:-/tmp}"; ' +
    'for d in "$base"/twb-tmp-* "$base"/twb-tmp/*; do ' +
    '[ -d "$d" ] && [ ! -L "$d" ] || continue; ' +
    'case "$d" in "$base"/twb-tmp/*) [ -L "$base/twb-tmp" ] && continue;; esac; ' +
    '[ -n "$(find "$d" -maxdepth 0 -mmin +2 2>/dev/null)" ] && (cd "$d" && pwd -P); done; true'
  );
}

/** Whether a pane's folder is that one or inside it. */
const inside = (path: string, dir: string) => path === dir || path.startsWith(`${dir}/`);

/**
 * Removes the temp folders of a host's windows when nothing uses them any more: no
 * window marked with it, no pane in it. After the hub (re)connects to the host, the ones
 * it no longer knows about (a window closed meanwhile) are swept too.
 */
export class TempFolders {
  /** Folders of the marked windows seen so far. */
  private readonly known = new Set<string>();
  private wasOk = false;

  constructor(private readonly host: HostMonitor) {
    host.on('change', (info: HostInfo) => this.check(info));
  }

  check(info: HostInfo): void {
    const ok = info.status === 'ok';
    const fresh = ok && !this.wasOk;
    this.wasOk = ok;
    if (!ok) return;
    const windows = info.sessions.flatMap((s) => s.windows);
    const marked = new Set(windows.flatMap((w) => (w.temp ? [w.temp] : [])));
    const paths = windows.flatMap((w) => w.panes.map((p) => p.path));
    const used = (dir: string) => marked.has(dir) || paths.some((p) => inside(p, dir));
    const gone = [...this.known].filter((d) => !used(d));
    for (const d of gone) this.known.delete(d);
    for (const d of marked) this.known.add(d);
    if (gone.length) void this.remove(gone);
    if (fresh) void this.sweep(used);
  }

  private async remove(dirs: string[]): Promise<void> {
    const safe = dirs.filter(isTempDir);
    if (!safe.length) return;
    await this.host.exec.shell(`rm -rf -- ${safe.map(quote).join(' ')}`, 60_000).catch(() => {});
  }

  /** The temp folders of the host that no window uses: older than 2 minutes, so none just being made. */
  private async sweep(used: (dir: string) => boolean): Promise<void> {
    const out = await this.host.exec.shell(sweepScript(), 20_000).catch(() => '');
    const orphans = [...new Set(out.split('\n').filter(Boolean))].filter((d) => !used(d));
    if (orphans.length) await this.remove(orphans);
  }
}
