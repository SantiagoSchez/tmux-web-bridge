import { childPath } from '../../shared/folders.js';
import type { ChangeProgress, PaneGit, PaneInfo, SessionInfo, TaskTarget, WorktreeAt } from '../../shared/types.js';
import { CHANGES_SCRIPT, parseChanges } from './change-progress.js';
import { shPath, shQuote as quote, type TmuxExec } from './exec.js';

/** How often the folders already known are read again (a branch changed, a repo made). */
const RESCAN_MS = 15_000;
const MAX_PATHS = 100;

/** The public sites by each of their host names: their own, and the one that takes SSH where port 22 is closed. */
const SITE_OF = new Map([
  ['github.com', 'github.com'],
  ['gitlab.com', 'gitlab.com'],
  ['bitbucket.org', 'bitbucket.org'],
  ['ssh.github.com', 'github.com'],
  ['altssh.gitlab.com', 'gitlab.com'],
  ['altssh.bitbucket.org', 'bitbucket.org'],
]);

/**
 * The parts of a remote URL of another machine: `scheme://[user[:password]@]host[:port]/path`, or
 * ssh's short form `[user@]host:path`, whose scheme is `ssh`. The host is as written.
 */
function remoteParts(url: string): { scheme: string; host: string; path: string } | undefined {
  const m = /^(?:(https?|ssh|git|git\+ssh):\/\/([^/]*)\/|([^/:]{2,}):(?!\/\/))(.*)$/i.exec(url.trim());
  if (!m) return undefined;
  const authority = m[2] ?? m[3]!;
  const host = authority.slice(authority.lastIndexOf('@') + 1).replace(/:\d+$/, '');
  return { scheme: m[1]?.toLowerCase() ?? 'ssh', host, path: m[4]! };
}

/**
 * The repository a git remote names, «host/owner/name», the same over ssh and https and without
 * the credentials it may hold; nothing for a path of the machine itself. `sshName` is the host
 * name ssh gives an ssh remote's host, empty when it was not asked or could not tell: it counts only
 * when it is a public site, since a server of the owner's may have another address on each machine.
 * Compare two with repoKey: the path keeps its case.
 */
export function remoteRepo(url: string, sshName = ''): string | undefined {
  const parts = remoteParts(url);
  if (!parts) return undefined;
  const host = parts.host.toLowerCase();
  const path = parts.path.replace(/[?#].*$/, '').replace(/^\/+|\/+$/g, '').replace(/\.git$/i, '');
  // A host with anything else in it is a piece of `user:password` whose password broke the address.
  if (!path || !/^(?:[\w.-]+|\[[0-9a-f:]+\])$/.test(host)) return undefined;
  return `${SITE_OF.get(sshName.toLowerCase()) ?? SITE_OF.get(host) ?? host}/${path}`;
}

/**
 * The host of an ssh remote that only the machine's SSH configuration can tell the site of
 * (`git@work:acme/shop`): nothing for another protocol, for the public sites themselves, nor for
 * what is no plain host name or starts like an option of ssh.
 */
function sshHost(url: string): string | undefined {
  const parts = remoteParts(url);
  if (!parts || (parts.scheme !== 'ssh' && parts.scheme !== 'git+ssh') || !remoteRepo(url)) return undefined;
  const { host } = parts;
  return !SITE_OF.has(host.toLowerCase()) && /^[A-Za-z0-9._][A-Za-z0-9._-]*$/.test(host) ? host : undefined;
}

/** How long a machine has to say which host its SSH configuration gives a name. */
const SSH_NAME_MS = 2500;
/** How long what it said is kept, the failure to say it included. */
const SSH_NAME_KEPT_MS = 60 * 60_000;

/**
 * What each machine was asked of each host, the answers still on their way included. By its exec,
 * which is one for as long as the hub holds the machine with those settings.
 */
const sshNames = new WeakMap<Pick<TmuxExec, 'shell'>, Map<string, { at: number; name: Promise<string> }>>();

/**
 * The HostName the machine's SSH configuration gives that host; empty when it could not tell.
 * `ssh -G` opens no connection, but it runs the `Match exec` commands of the configuration and may
 * look a name up, and either can take long. So it goes in a command of its own with a short limit,
 * never in a script that reads something else, and it is asked once an hour.
 */
function sshName(exec: Pick<TmuxExec, 'shell'>, host: string): Promise<string> {
  let asked = sshNames.get(exec);
  if (!asked) sshNames.set(exec, (asked = new Map()));
  let answer = asked.get(host);
  if (!answer || Date.now() - answer.at >= SSH_NAME_KEPT_MS) {
    const name = exec.shell(`ssh -G -- ${quote(host)} 2>/dev/null </dev/null`, SSH_NAME_MS).then(
      (out) => /^hostname (.+)$/m.exec(out)?.[1] ?? '',
      () => '',
    );
    asked.set(host, (answer = { at: Date.now(), name }));
  }
  return answer.name;
}

/** The shell command that prints the URL of the `origin` remote of the folder that shell word names. */
export const originCommand = (folder: string): string => `git -C ${folder} remote get-url origin 2>/dev/null`;

/**
 * The repository each of those `origin` URLs read on a machine names (remoteRepo), under the same
 * keys; none for a URL that names none. It asks the machine, all at once, for the ssh names it does
 * not know, so it waits SSH_NAME_MS at most and never fails.
 */
export async function repositories<K>(exec: Pick<TmuxExec, 'shell'>, urls: ReadonlyMap<K, string>): Promise<Map<K, string>> {
  const named = await Promise.all(
    [...urls].map(async ([key, url]) => {
      const host = sshHost(url);
      return { key, repo: remoteRepo(url, host ? await sshName(exec, host) : '') };
    }),
  );
  return new Map(named.flatMap(({ key, repo }) => (repo ? [[key, repo]] : [])));
}

/** The repository of a task's folder, read on its machine; nothing for a temporary folder. */
export async function folderRepo(exec: Pick<TmuxExec, 'shell'>, target: TaskTarget): Promise<string | undefined> {
  if (!('folder' in target)) return undefined;
  const path = target.sub ? childPath(target.folder, target.sub) : target.folder;
  const out = await exec.shell(`${originCommand(shPath(path))}; true`);
  return (await repositories(exec, new Map([[path, out.split('\n')[0]!]]))).get(path);
}

/**
 * The line of a folder that answers no top folder: F when it is there with a `.git` at it or above
 * and git fails, so nothing is known of it; else N, also where git answers that it is in no work tree.
 */
const NO_TOP_SCRIPT =
  `k=N; if [ -d "$p" ]; then d=$(cd "$p" 2>/dev/null && pwd -P) || d=$p; while :; do ` +
  `if [ -e "$d/.git" ] || [ -L "$d/.git" ]; then [ "$(git -C "$p" rev-parse --is-inside-work-tree 2>/dev/null)" = false ] || k=F; break; fi; ` +
  `case $d in /) break;; */*) d=\${d%/*}; d=\${d:-/};; *) break;; esac; done; fi; ` +
  `printf '%s\\t%s\\n' "$k" "$p"`;

/**
 * One shell script for every folder: $HOME, then each one's top folder, git dir and branch
 * (or N: not in a repo, F: git failed on one that is), and the URL of its `origin` remote when it
 * has one; then, once per top folder, its active OpenSpec changes when it runs the ka harness (change-progress.ts). With
 * `changes: false` the script leaves that part out and reads nothing under `openspec/`.
 */
export function gitScript(paths: string[], { changes = true }: { changes?: boolean } = {}): string {
  const each = paths.map(quote).join(' ');
  const tail = changes ? `printf '%s' "$tops" | sort -u | while IFS= read -r top; do ${CHANGES_SCRIPT}done; ` : '';
  return (
    `printf 'H\\t%s\\n' "$HOME"; tops=; for p in ${each}; do ` +
    `top=$(git -C "$p" rev-parse --show-toplevel 2>/dev/null) || { ${NO_TOP_SCRIPT}; continue; }; ` +
    `gd=$(git -C "$p" rev-parse --absolute-git-dir 2>/dev/null); ` +
    `b=$(git -C "$p" symbolic-ref --short -q HEAD 2>/dev/null); ` +
    `printf 'G\\t%s\\t%s\\t%s\\t%s\\n' "$p" "$top" "$gd" "$b"; ` +
    `url=$(${originCommand('"$p"')}); [ -n "$url" ] && printf 'R\\t%s\\t%s\\n' "$p" "$url"; ` +
    `tops="$tops$top\n"; done; ` +
    `${tail}true`
  );
}

/**
 * What gitScript printed: the home folder; for each folder its branch and, in a linked
 * worktree (whose git dir is …/worktrees/<id>), the worktree's name, that of its folder;
 * for each folder in a repository the linked worktree it is in, null outside one, and the git
 * dir its repository's worktrees share; the active changes of each folder in a repository that
 * has any; and the URL of the `origin` remote of each one that has it (repositories).
 * `failed` holds the folders git failed on: they read as outside a repository, but may not be.
 */
export function parseGit(out: string): {
  home?: string;
  git: Map<string, PaneGit | null>;
  worktrees: Map<string, WorktreeAt | null>;
  gitDirs: Map<string, string>;
  changes: Map<string, ChangeProgress[]>;
  remotes: Map<string, string>;
  failed: Set<string>;
} {
  let home: string | undefined;
  const git = new Map<string, PaneGit | null>();
  const worktrees = new Map<string, WorktreeAt | null>();
  const gitDirs = new Map<string, string>();
  const remotes = new Map<string, string>();
  const topOf = new Map<string, string>();
  const failed = new Set<string>();
  const lines = out.split('\n');
  for (const line of lines) {
    const [kind, path, top, gitDir, branch] = line.split('\t');
    if (kind === 'H') home = path || undefined;
    else if (kind === 'N' && path) git.set(path, null);
    else if (kind === 'F' && path) {
      git.set(path, null);
      failed.add(path);
    }
    // Here the third field is the URL.
    else if (kind === 'R' && path && top) remotes.set(path, top);
    else if (kind === 'G' && path) {
      if (top) topOf.set(path, top);
      const repo = /^(\/.*)\/worktrees\/[^/]+$/.exec(gitDir ?? '')?.[1];
      if (repo && top) git.set(path, { worktree: top.replace(/\/+$/, '').split('/').pop()!, ...(branch && { branch }) });
      else git.set(path, branch ? { branch } : null);
      if (top && gitDir) {
        worktrees.set(path, repo ? { folder: top, repo } : null);
        gitDirs.set(path, repo ?? gitDir);
      } else if (top) failed.add(path);
    }
  }
  const byTop = parseChanges(lines);
  const changes = new Map<string, ChangeProgress[]>();
  for (const [path, top] of topOf) {
    const found = byTop.get(top);
    if (found?.length) changes.set(path, found);
  }
  return { home, git, worktrees, gitDirs, changes, remotes, failed };
}

/**
 * The worktree or branch of the panes' folders, and the OpenSpec changes of their
 * repositories, for the detailed list. Read apart from the poll (one script for all of
 * them), when a folder shows up, when a pane changes state (a Claude turn may have ticked
 * tasks or reviewed its change) and every RESCAN_MS.
 */
export class GitScanner {
  home?: string;
  private known = new Map<string, PaneGit | null>();
  private worktrees = new Map<string, WorktreeAt | null>();
  private changes = new Map<string, ChangeProgress[]>();
  private repos = new Map<string, string>();
  private scanning = false;
  private lastScan = 0;
  /** The state of each pane at the last apply, to notice a change. */
  private states = new Map<string, PaneInfo['state']>();
  /** A pane changed state and no reading has started since. */
  private due = false;
  private showChanges = true;

  constructor(
    private readonly exec: Pick<TmuxExec, 'shell'>,
    /** Something read is new: the tree has to go out again. */
    private readonly onChange: () => void,
  ) {}

  /** Whether the OpenSpec changes are read (the hub's OpenSpec setting). */
  get changesOn(): boolean {
    return this.showChanges;
  }

  /**
   * Off: the changes held are dropped and the tree goes out without them at once, and no reading
   * asks the machine for them (nor keeps those of one already running). On: the next apply reads.
   */
  set changesOn(on: boolean) {
    if (on === this.showChanges) return;
    this.showChanges = on;
    if (on) {
      this.due = true;
      return;
    }
    this.changes = new Map();
    this.onChange();
  }

  /** Puts what is known into the panes, and reads the folders again when it is time. */
  apply(sessions: SessionInfo[]): void {
    const paths = new Set<string>();
    const states = new Map<string, PaneInfo['state']>();
    for (const s of sessions)
      for (const w of s.windows)
        for (const p of w.panes) {
          states.set(p.id, p.state);
          // A pane seen for the first time is no change: it showed up, its folder is read if new.
          if (this.states.has(p.id) && this.states.get(p.id) !== p.state) this.due = true;
          if (!p.path) continue;
          paths.add(p.path);
          const g = this.known.get(p.path);
          if (g) p.git = g;
          else delete p.git;
          const at = this.worktrees.get(p.path);
          if (at !== undefined) p.worktreeAt = at;
          else delete p.worktreeAt;
          const r = this.repos.get(p.path);
          if (r) p.repo = r;
          else delete p.repo;
          const c = this.changes.get(p.path);
          if (c) p.changes = c;
          else delete p.changes;
        }
    this.states = states;
    const list = [...paths].slice(0, MAX_PATHS);
    const unknown = list.some((p) => !this.known.has(p));
    // A state change seen during a reading stays due and reads once that reading ends.
    if (!this.scanning && list.length && (unknown || this.due || Date.now() - this.lastScan > RESCAN_MS)) void this.scan(list);
  }

  private async scan(paths: string[]): Promise<void> {
    this.scanning = true;
    this.due = false;
    try {
      const read = parseGit(await this.exec.shell(gitScript(paths, { changes: this.showChanges })));
      const { home, git } = read;
      // Waited for before anything goes out, so a folder never shows under one project and then
      // under another; a slow name costs that wait once an hour and nothing of what was read.
      const repos = await repositories(this.exec, read.remotes);
      // Read at the end: the setting may have gone off while the machine was answering.
      const changes = this.showChanges ? read.changes : new Map<string, ChangeProgress[]>();
      const held = () => JSON.stringify([this.home, [...this.known], [...this.worktrees], [...this.changes], [...this.repos]]);
      const before = held();
      this.home = home;
      this.known = git;
      this.worktrees = read.worktrees;
      this.changes = changes;
      this.repos = repos;
      if (held() !== before) this.onChange();
    } catch {
      // No shell or no git there: the list goes without it, and it is tried again later.
      for (const p of paths) if (!this.known.has(p)) this.known.set(p, null);
    } finally {
      this.lastScan = Date.now();
      this.scanning = false;
    }
  }
}
