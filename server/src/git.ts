import { childPath } from '../../shared/folders.js';
import type { ChangeProgress, PaneGit, PaneInfo, SessionInfo, TaskTarget } from '../../shared/types.js';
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
 * The repository a git remote names, «host/owner/name», the same over ssh and https and without
 * the credentials it may hold; nothing for a path of the machine itself. `sshName` is the host
 * name ssh gives an ssh remote's host (ORIGIN_FUNCTION), empty when it was not asked: it counts only
 * when it is a public site, since a server of the owner's may have another address on each machine.
 * Compare two with repoKey: the path keeps its case.
 */
export function remoteRepo(url: string, sshName = ''): string | undefined {
  // `scheme://[user[:password]@]host[:port]/path`, or ssh's short form `[user@]host:path`.
  const m = /^(?:(?:https?|ssh|git|git\+ssh):\/\/([^/]*)\/|([^/:]{2,}):(?!\/\/))(.*)$/i.exec(url.trim());
  if (!m) return undefined;
  const authority = m[1] ?? m[2];
  const host = authority.slice(authority.lastIndexOf('@') + 1).replace(/:\d+$/, '').toLowerCase();
  const path = m[3].replace(/[?#].*$/, '').replace(/^\/+|\/+$/g, '').replace(/\.git$/i, '');
  // A host with anything else in it is a piece of `user:password` whose password broke the address.
  if (!path || !/^(?:[\w.-]+|\[[0-9a-f:]+\])$/.test(host)) return undefined;
  return `${SITE_OF.get(sshName.toLowerCase()) ?? SITE_OF.get(host) ?? host}/${path}`;
}

/**
 * A shell function `read_origin <folder>`, for the scripts that run on a machine: it leaves in
 * `$url` the URL of the folder's `origin` and in `$sshname` the HostName ssh gives the host of an
 * ssh one, so that a name of the machine's SSH configuration (`git@work:acme/shop`) counts as the
 * site it stands for. `ssh -G` only reads that configuration and connects to nothing. It is asked
 * once per host and script, never for the sites themselves nor for what is no plain host name (nor
 * starts like an option), and where ssh is missing or fails `$sshname` stays empty. The two go to
 * remoteRepo.
 */
export const ORIGIN_FUNCTION =
  `ssh_names=; read_origin() { url=$(git -C "$1" remote get-url origin 2>/dev/null); sshname=; ` +
  `case $url in ssh://*|git+ssh://*) host=\${url#*://}; host=\${host%%/*} ;; *://*) return ;; *:*) host=\${url%%:*} ;; *) return ;; esac; ` +
  `host=\${host##*@}; host=\${host%:*}; ` +
  `case $host in github.com|gitlab.com|bitbucket.org|''|-*|*[!A-Za-z0-9._-]*) return ;; esac; ` +
  `case $ssh_names in *"|$host="*) sshname=\${ssh_names##*"|$host="}; sshname=\${sshname%%"|"*}; return ;; esac; ` +
  `sshname=$(ssh -G -- "$host" 2>/dev/null </dev/null | while read -r key value; do [ "$key" = hostname ] && printf '%s' "$value"; done); ` +
  `ssh_names="$ssh_names|$host=$sshname|"; }; `;

/** The repository of a task's folder, read on its machine; nothing for a temporary folder. */
export async function folderRepo(exec: Pick<TmuxExec, 'shell'>, target: TaskTarget): Promise<string | undefined> {
  if (!('folder' in target)) return undefined;
  const path = target.sub ? childPath(target.folder, target.sub) : target.folder;
  const out = await exec.shell(`${ORIGIN_FUNCTION}read_origin ${shPath(path)}; printf '%s\\t%s\\n' "$url" "$sshname"`);
  const [url = '', sshName] = out.split('\n')[0]!.split('\t');
  return remoteRepo(url, sshName);
}

/**
 * One shell script for every folder: $HOME, then each one's top folder, git dir and branch
 * (or N: not in a repo), and the URL of its `origin` remote when it has one, with the name ssh
 * gives its host (ORIGIN_FUNCTION); then, once per top
 * folder, its active OpenSpec changes when it runs the ka harness (change-progress.ts). With
 * `changes: false` the script leaves that part out and reads nothing under `openspec/`.
 */
export function gitScript(paths: string[], { changes = true }: { changes?: boolean } = {}): string {
  const each = paths.map(quote).join(' ');
  const tail = changes ? `printf '%s' "$tops" | sort -u | while IFS= read -r top; do ${CHANGES_SCRIPT}done; ` : '';
  return (
    `printf 'H\\t%s\\n' "$HOME"; tops=; ${ORIGIN_FUNCTION}for p in ${each}; do ` +
    `top=$(git -C "$p" rev-parse --show-toplevel 2>/dev/null) || { printf 'N\\t%s\\n' "$p"; continue; }; ` +
    `gd=$(git -C "$p" rev-parse --absolute-git-dir 2>/dev/null); ` +
    `b=$(git -C "$p" symbolic-ref --short -q HEAD 2>/dev/null); ` +
    `printf 'G\\t%s\\t%s\\t%s\\t%s\\n' "$p" "$top" "$gd" "$b"; ` +
    `read_origin "$p"; [ -n "$url" ] && printf 'R\\t%s\\t%s\\t%s\\n' "$p" "$url" "$sshname"; ` +
    `tops="$tops$top\n"; done; ` +
    `${tail}true`
  );
}

/**
 * What gitScript printed: the home folder; for each folder its branch and, in a linked
 * worktree (whose git dir is …/worktrees/<id>), the worktree's name, that of its folder;
 * the active changes of each folder in a repository that has any; and the repository of each one
 * with a remote (remoteRepo).
 */
export function parseGit(out: string): { home?: string; git: Map<string, PaneGit | null>; changes: Map<string, ChangeProgress[]>; repos: Map<string, string> } {
  let home: string | undefined;
  const git = new Map<string, PaneGit | null>();
  const repos = new Map<string, string>();
  const topOf = new Map<string, string>();
  const lines = out.split('\n');
  for (const line of lines) {
    const [kind, path, top, gitDir, branch] = line.split('\t');
    if (kind === 'H') home = path || undefined;
    else if (kind === 'N' && path) git.set(path, null);
    else if (kind === 'R' && path) {
      // Here the third and fourth fields are the URL and the name ssh gives its host.
      const repo = remoteRepo(top ?? '', gitDir);
      if (repo) repos.set(path, repo);
    }
    else if (kind === 'G' && path) {
      if (top) topOf.set(path, top);
      if (/\/worktrees\/[^/]+$/.test(gitDir ?? '') && top) git.set(path, { worktree: top.replace(/\/+$/, '').split('/').pop()!, ...(branch && { branch }) });
      else git.set(path, branch ? { branch } : null);
    }
  }
  const byTop = parseChanges(lines);
  const changes = new Map<string, ChangeProgress[]>();
  for (const [path, top] of topOf) {
    const found = byTop.get(top);
    if (found?.length) changes.set(path, found);
  }
  return { home, git, changes, repos };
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
      const { home, git, repos } = read;
      // Read at the end: the setting may have gone off while the machine was answering.
      const changes = this.showChanges ? read.changes : new Map<string, ChangeProgress[]>();
      const held = () => JSON.stringify([this.home, [...this.known], [...this.changes], [...this.repos]]);
      const before = held();
      this.home = home;
      this.known = git;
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
