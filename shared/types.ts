// Types shared by the hub (server/) and the web app (web/). Type-only: both sides
// import them with `import type`, so nothing here exists at runtime.

import type { AgentId } from './agents.js';
import type { CopilotUsage } from './copilot.js';
import type { DictationButton } from './dictation.js';
import type { GeminiQuotaReading } from './gemini.js';
import type { KeybarButton } from './keybar.js';
import type { MuteHours } from './mute.js';
import type { Schedule } from './schedule.js';
import type { SpaceRef } from './space-order.js';

/** Agent/tmux pane states set by host-kit/tmux-window-title.sh (most urgent first); idle: an agent waiting with nothing to answer. */
export type PaneState = 'question' | 'attention' | 'done' | 'busy' | 'idle' | 'ssh';

export interface PaneInfo {
  id: string; // %12
  index: number;
  active: boolean;
  command: string;
  /** The agent whose process runs in it (from its command), or null: see agentOf in shared/agents.ts. */
  agent: AgentId | null;
  /** The agent the kit marks it with (@agent, from the agent's hooks), while it holds an agent's state: see markedAgentOf. */
  agentMark?: AgentId;
  /** Its folder: the one Claude Code works in when it runs there (@agent_cwd, from host-kit/tmux-window-title.sh), else tmux's pane_current_path. */
  path: string;
  title: string;
  icon: string; // @pane_icon
  state: PaneState | null;
  width: number;
  height: number;
  /** Where it starts in its window, in cells (pane_left, pane_top): which pane a cell of the terminal belongs to. */
  left: number;
  top: number;
  dead: boolean;
  inMode: boolean;
  /** Email of the Claude account of the Claude Code in it (@agent_account, from its statusline). */
  account?: string;
  /** Session id of the agent in it (@agent_session, from host-kit/tmux-window-title.sh), to resume it. */
  agentSession?: string;
  /** The git worktree or branch of its folder, when it is in a repo (read by the hub every few seconds). */
  git?: PaneGit;
  /** The linked worktree of its folder; null in a repository outside one, missing in no repository or not read. */
  worktreeAt?: WorktreeAt | null;
  /** The repository of its folder, «github.com/acme/shop», from the remote `origin` (read with `git`); missing with none. */
  repo?: string;
  /** The active OpenSpec changes of its repository, when it runs the ka harness (read with `git`); missing when there is none. */
  changes?: ChangeProgress[];
  /** When it got its current state (epoch ms), as the hub saw it; missing when it had it before the hub started. */
  since?: number;
}

/**
 * A linked worktree (its folder's name, and its branch unless it has none checked out) or, in
 * the repo's own folder, the branch checked out. `worktree` tells the two apart, never
 * `branch`, which both have: what shows one name shows the worktree's.
 */
export type PaneGit = { worktree: string; branch?: string } | { branch: string; worktree?: undefined };

/** A linked git worktree: its top folder and the git dir of its repository, both absolute. */
export interface WorktreeAt {
  folder: string;
  repo: string;
}

/** A linked git worktree the panes of a window work in, which its closing dialog offers to delete. */
export interface WindowWorktree {
  /** Its folder on the machine, absolute. */
  path: string;
  /** The folder's name. */
  name: string;
  /** The branch checked out; missing on a detached commit. */
  branch?: string;
  /** Files with uncommitted changes. */
  dirty: number;
  /** Files git does not track and does not ignore. */
  untracked: number;
  /** Commits of HEAD in no branch of origin the machine knows; without a branch, in no local branch either. */
  ahead: number;
  /** The machine's Claude Code has WorktreeRemove hooks, which delete it instead of git. */
  hook: boolean;
  /**
   * Why it is not offered: locked by something other than a Claude Code session, only hooks the hub
   * cannot run, or another window (`by`, «space › window») working in it.
   */
  blocked?: { why: 'locked' | 'hook' } | { why: 'used'; by: string };
}

/** A worktree the owner ticked in the closing dialog, to delete once its window closes. */
export interface WorktreeRemoval {
  /** `WindowWorktree.path`: only one the closing window works in is deleted. */
  path: string;
  /**
   * `WindowWorktree.dirty` and `untracked` as the dialog showed them when the box was ticked: the
   * most files of each kind the deletion may lose.
   */
  dirty: number;
  untracked: number;
  /** The commits no branch holds the dialog warned of, the most that may be lost; 0 with a branch. */
  commits: number;
}

/** An active OpenSpec change of a pane's repository (a folder of openspec/changes/ other than archive/). */
export interface ChangeProgress {
  name: string;
  /** Its folder on the machine, absolute. */
  path: string;
  /** Ticked checkboxes over all of them in its tasks.md; missing without tasks.md or without checkboxes. */
  tasks?: { done: number; total: number };
  /** Whether it has a proposal.md. */
  proposal: boolean;
  /** From its review.json, version 1 only: the pull request, the counted round over the budget limit, the open blockers. */
  review?: { pr?: number; round?: { n: number; of: number }; blockers: number };
}

/** A lane of a change's graph, in the order they show: «Plan», «Implementación», «Revisión», «Cierre». */
export type ChangeLane = 'plan' | 'implementation' | 'review' | 'closing';

/** A node of a change's graph (shared/change-graph.ts builds them from the change's files). */
export type ChangeGraphNode =
  /** An artifact of the change's folder; `count`: the capabilities with a spec delta. `na`: specs skipped. */
  | { id: string; kind: 'artifact'; lane: 'plan'; artifact: 'proposal' | 'design' | 'specs' | 'tasks'; state: 'done' | 'pending' | 'na'; count?: number }
  /** A `## ` group of tasks.md: its number («3b») when it has one, its ka-step marker, the line of its heading, its boxes and its section's text. */
  | { id: string; kind: 'group'; lane: ChangeLane; number?: string; title: string; step?: number; line: number; done: number; total: number; state: 'done' | 'doing' | 'pending' | 'empty'; text: string }
  /** A round of review.json: `sha` shortened to 7 characters, `counts` its findings by severity (lower case). */
  | { id: string; kind: 'round'; lane: 'review'; n: number; source?: string; mode?: string; sha?: string; at?: string; counts: Record<string, number> }
  /** A finding of review.json, nitpicks included; `round` (the one that opened it) and `fixedIn` are round numbers (`n`). */
  | { id: string; kind: 'finding'; lane: 'review'; findingId: string; severity: string; title: string; state: string; path?: string; line?: number; reason?: string; round?: number; fixedIn?: number }
  /** A reset or an extension of the review budget, after the round `afterRound`. */
  | { id: string; kind: 'mark'; lane: 'review'; mark: 'reset' | 'extension'; afterRound: number; reason?: string; at?: string };

export interface ChangeGraphEdge {
  from: string;
  to: string;
}

/** A change's graph: its nodes in a stable order and the edges between them, each from an earlier step to a later one. */
export interface ChangeGraph {
  nodes: ChangeGraphNode[];
  edges: ChangeGraphEdge[];
}

/** A change of a pane's worktree: active, or archived on its branch (`archived`: the date of its archive folder, YYYY-MM-DD). `path`: its folder. */
export interface ChangeEntry {
  name: string;
  path: string;
  archived?: string;
  graph: ChangeGraph;
}

/**
 * GET /api/openspec/changes: the changes of a pane's worktree (`root`, null outside a
 * repository), its active ones in name order, then those archived on its branch, newest first.
 */
export interface ChangesResult {
  root: string | null;
  changes: ChangeEntry[];
}

export interface WindowInfo {
  id: string; // @3
  index: number;
  name: string;
  active: boolean;
  icon: string; // @win_icon
  state: PaneState | null; // @win_state
  /** The agent of its most urgent pane, which the panel draws as that agent's mascot in that state; missing when it has no state or shows ssh. See rollUpStates. */
  agent?: AgentId;
  pinned: boolean; // @name_pinned, and not a generated title (@name_auto)
  /** tmux names the window on its own (its automatic-rename option is on): the command, «[tmux]» while scrolled back. */
  autoName: boolean;
  /** A throwaway window (a «Carpeta temporal»): its folder, removed by the hub once nothing uses it. @twb_temp */
  temp?: string;
  bell: boolean;
  activity: boolean;
  zoomed: boolean;
  panes: PaneInfo[];
}

export interface SessionInfo {
  id: string; // $1
  name: string;
  /** When tmux created it, in seconds: with `id`, tells it apart from a session of a later tmux server. */
  created: number;
  num: number | null; // @space_num
  icon: string; // @space_icon
  /** The agent of its most urgent window; missing when none of them has a state to draw as a mascot. */
  agent?: AgentId;
  attached: number;
  windows: WindowInfo[];
}

export type HostStatus = 'connecting' | 'ok' | 'error';

/** Claude usage limits of the account (5-hour and weekly windows), as Claude Code reports them. */
export interface RateLimits {
  fiveHour: { pct: number; resetsAt: number }; // resetsAt: epoch seconds
  sevenDay: { pct: number; resetsAt: number };
  /** When a statusline on that host last saw them (epoch seconds). */
  updatedAt: number;
  /** Email of the Claude account they belong to; missing from older statuslines. */
  account?: string;
}

/** One usage window of a Claude account: how much of it is used and when it starts over. */
export interface UsageWindow {
  pct: number;
  resetsAt: number; // epoch seconds; 0 when unknown
}

/** A Claude account's usage as the hub read it from Anthropic (api/oauth/usage). */
export interface AccountUsage {
  /** When it was read (epoch seconds). */
  t: number;
  fiveHour?: UsageWindow;
  sevenDay?: UsageWindow;
  /** Weekly limits of a single model (Fable...), by its name. */
  models: (UsageWindow & { name: string })[];
}

/** A Claude account the hub keeps logins of, to see its usage and switch machines to it. */
export interface ClaudeAccount {
  /** accountUuid:organizationUuid: one email may belong to several organizations. */
  id: string;
  alias: string;
  email: string;
  /** Its organization's name, if it has one worth showing. */
  org?: string;
  /** "Max 5x", "Team", "Pro"... */
  plan?: string;
  usage?: AccountUsage;
  /** Why its usage could not be read last time, if it could not. */
  usageError?: string;
  /** Machines whose Claude Code is logged in with it right now (host ids). */
  activeOn: string[];
  /**
   * Machines whose statusline published another account's limits under this account's
   * email (host ids): a Claude there is probably still on the previous account. The hub
   * keeps those readings from the panel and from the usage history.
   */
  mislabelledOn: string[];
  /** Logins the hub holds that no machine is using: each one can go to a machine without logging in again. */
  spare: number;
  /** Every login the hub had of it stopped working: it needs a new one. */
  needsLogin: boolean;
}

/** Everything about the Claude accounts the panel shows. */
export interface AccountsInfo {
  list: ClaudeAccount[];
  /** The account each machine's Claude Code is logged in with (id), as last seen; null when logged out or unknown. */
  hosts: Record<string, string | null>;
  /** Machines whose account is being switched right now. */
  switching: string[];
}

/** Account actions, from the panel. */
export type AccountOp =
  /** Starts a login: the URL to open, and the state that ties its code to it. */
  | { op: 'loginStart' }
  /**
   * Ends it with the code the login page shows; `host`: activate it there right after,
   * but only if it is `account` (when given): a login with another account is only kept.
   */
  | { op: 'loginFinish'; state: string; code: string; alias?: string; host?: string; account?: string }
  /** Makes `account` the one the machine's Claude Code uses, without restarting it. */
  | { op: 'switch'; account: string; host: string }
  | { op: 'rename'; account: string; alias: string }
  /** What removing `account` would do to each machine on it: answered with AccountRemovalStep[]. */
  | { op: 'removePlan'; account: string }
  /** Forgets `account` and moves each machine on it off it: answered with AccountRemovalOutcome[]. */
  | { op: 'remove'; account: string };

/**
 * What removing an account will do to one machine on it: switch it to `to` (an account
 * id), log its Claude Code out (no account with a spare login is left), or wait until it
 * connects (it is not connected now).
 */
export interface AccountRemovalStep {
  host: string;
  action: 'switch' | 'logout' | 'pending';
  to?: string;
}

/**
 * What removing an account did to one machine on it: switched to `to` (an account id),
 * logged out, left pending until it connects, or failed with `error` (tried again later).
 */
export interface AccountRemovalOutcome {
  host: string;
  did: 'switched' | 'loggedOut' | 'pending' | 'failed';
  to?: string;
  error?: string;
}

/** One of a Gemini account's quota buckets: its use and when it starts over. See shared/gemini.ts. */
export interface GeminiBucket {
  /** Whole percentage used, 0–100. */
  used: number;
  /** When the bucket starts over (epoch seconds); 0 when unknown (agy gives no reset time for an unused bucket). */
  reset: number;
}

/**
 * An Antigravity account's four quota buckets, each absent when not read: `g5` and `gw`, the Gemini
 * models' 5-hour and weekly ones (agy's `gemini-5h` and `gemini-weekly`); `t5` and `tw`, those of
 * the Claude and GPT models (`3p-5h` and `3p-weekly`).
 */
export interface GeminiBuckets {
  g5?: GeminiBucket;
  gw?: GeminiBucket;
  t5?: GeminiBucket;
  tw?: GeminiBucket;
}

/** One of Antigravity's Google accounts the hub keeps (GeminiAccounts, server/src/gemini-accounts.ts), never with its login. */
export interface GeminiAccount {
  /** `agy:<email>`: a Gemini account's key, apart from a Claude account of the same email. */
  id: string;
  alias: string;
  email: string;
  /** The plan agy's statusline reported (Google AI Pro…), when known. */
  plan?: string;
  /** The last reading of its quota, with `readAt` (epoch seconds) its time. */
  buckets?: GeminiBuckets;
  readAt?: number;
  /** Why the last reading of its quota failed. */
  usageError?: string;
  /** Machines (ids) whose agy is on this account. */
  activeOn: string[];
  /** Switches of a machine to this account that wait for the owner's «Reiniciar agy», with the agy panes (ids) of that machine that are working or waiting for an answer. */
  pending: { host: string; waiting: string[] }[];
  /** The login stopped working: it has to be added again. */
  needsLogin: boolean;
}

/** The Gemini accounts, as the hub sends them (`{ t: 'geminiAccounts' }`). */
export interface GeminiAccountsInfo {
  accounts: GeminiAccount[];
  /**
   * Every machine the hub found agy on, in the panel's order: `account` is the id of the kept account its agy is
   * signed in with; `email` the login of an account the hub does not keep (one the owner removed); neither when
   * agy is not signed in.
   */
  machines: { id: string; name: string; account?: string; email?: string }[];
  /** The machines that can add an account and read its quota: connected Linux machines with agy (id and name), in the panel's order. */
  runners: { id: string; name: string }[];
  /** The login dialog's state while one is open: the machine it runs on, agy's sign-in link once printed, and agy's last error. */
  login?: { host: string; url?: string; error?: string };
}

/** A GitHub Copilot account the hub found logged in to Copilot CLI on a machine, with its month's usage (shared/copilot.ts). */
export interface CopilotAccount {
  /** `copilot:<login>`. */
  id: string;
  login: string;
  usage?: CopilotUsage;
  /** When the usage was read, in epoch ms. */
  readAt?: number;
  /** Why its readings fail, while the last one failed on every connected machine that uses it (on every one when none is). */
  usageError?: string;
  /** The machines whose Copilot CLI is logged in with it, in the panel's order. */
  activeOn: string[];
}

/** The Copilot accounts, as the hub sends them (`{ t: 'copilotAccounts' }`). */
export interface CopilotAccountsInfo {
  accounts: CopilotAccount[];
}

/** Gemini account actions, from the panel. */
export type GeminiOp =
  /** Starts agy's login on the runner `host`: the link comes back in `GeminiAccountsInfo.login`. */
  | { op: 'loginStart'; host: string }
  /** Ends it with the code the sign-in page shows. */
  | { op: 'loginFinish'; code: string }
  /** Closes the open login. */
  | { op: 'loginCancel' }
  /** Moves the machine's agy to account `id` (`agy:<email>`): the login is written at once and the switch stays pending until `restart` (or until the machine has no agy pane). */
  | { op: 'switch'; id: string; host: string }
  /** The owner's «Reiniciar agy»: carries out the machine's pending switch (its login written again, the agy server stopped, each agy pane resumed on its conversation); an error when none is pending. */
  | { op: 'restart'; host: string }
  | { op: 'rename'; id: string; alias: string }
  /** Forgets account `id` and its login; the machines on it keep theirs. */
  | { op: 'remove'; id: string };

/**
 * One reading of the usage limits, kept by the hub to forecast when they run out. A Gemini
 * account's sample (`account`: `agy:<email>`) carries its four buckets in `buckets` and fills the
 * Claude fields from the Gemini ones, `five` and `fiveReset` from `g5` and `seven` and
 * `sevenReset` from `gw`, so the forecast of the 5-hour and weekly limits works on it unchanged.
 */
export interface UsageSample {
  account?: string;
  t: number; // epoch seconds
  five: number;
  fiveReset: number;
  seven: number;
  sevenReset: number;
  /** A Gemini account's four buckets. */
  buckets?: GeminiBuckets;
}

/**
 * A machine's load as the hub read it (server/src/machine-stats.ts), sent as
 * { t: 'machineStats' }. Every value the machine could not give is absent.
 */
export interface MachineStats {
  /** When the hub read it (ms). */
  at: number;
  /** Share of the whole machine's CPU time worked since the previous reading, 0–100. Absent on the first reading. */
  cpu?: number;
  /** Bytes of memory. */
  memTotal?: number;
  /** Bytes the system can hand out without swapping (MemAvailable; free + inactive + speculative on macOS). */
  memAvailable?: number;
  /** The hottest CPU sensor, °C. */
  temp?: number;
  cores?: number;
  /** The 5 processes with the most CPU, as a share of the whole machine (0–100). Absent on the first reading. */
  topCpu?: { name: string; cpu: number }[];
  /** The 5 processes with the most resident memory, in bytes. */
  topMem?: { name: string; bytes: number }[];
  /** The local disks, the main one first and then by mount point. */
  disks?: DiskUse[];
}

/** One local disk of a machine, as `df` gives it, in bytes. */
export interface DiskUse {
  mount: string;
  total: number;
  used: number;
  avail: number;
  /** The disk the load line shows: / on Linux, the data volume on macOS. */
  main: boolean;
}

/** Which of the machines' load values the panels show and the hub reads. */
export interface MachineStatsShow {
  cpu: boolean;
  mem: boolean;
  temp: boolean;
  disk: boolean;
}

export interface HostInfo {
  id: string;
  name: string;
  status: HostStatus;
  error?: string;
  /** While `status` is 'error': since when the hub has not reached it (epoch ms), counted again from a restart of the hub. */
  offlineSince?: number;
  /** The owner closed the notice of this machine out of reach (ClientMessage `closeOfflineNotice`): no panel shows it until the machine connects and is lost again. */
  offlineNoticeClosed?: true;
  sessions: SessionInfo[];
  /** tmux prefix key as tmux names it (C-a, C-b...). */
  prefix?: string;
  /** Published by the Claude Code statusline on that host (@agent_rate_limits), one per account. */
  limits?: RateLimits[];
  /** What agy's statusline published there of each Gemini account's quota (@agent_quota), one per email, from a kit that publishes it; the hub's own readings of Gemini accounts are separate. */
  quota?: GeminiQuotaReading[];
  /** Its menu offers to reboot it (SSH hosts; never the hub's own). */
  reboot?: boolean;
  /** Version of its host-kit (@twb_kit_version, set by the kit's tmux.conf); missing before 1.0.0. */
  kit?: string;
  /** Its home folder, to show the panes' folders under ~. */
  home?: string;
  /** The pid of the tmux server that answered the last poll; missing when no server runs there. A window id names a window only on that server. */
  serverPid?: number;
}

/** How the hub reaches a machine over SSH: straight, through the Tailscale SOCKS proxy, or its LAN address first and else the tailnet. */
export type MachineVia = 'direct' | 'tailnet' | 'lan';

/** A machine of the hub, as kept in dataDir/hosts.json and edited in Ajustes › Máquinas. */
export interface SavedHost {
  /** Fixed once added: the kit and the hub's settings know the machine by it. */
  id: string;
  name: string;
  /** tmux on the hub itself, without SSH (only those that came from the config). */
  local?: boolean;
  /** user@host (or an alias of the hub's ~/.ssh/config). */
  ssh?: string;
  port?: number;
  via?: MachineVia;
  /** With via 'lan': the address tried first. */
  lanAddress?: string;
  /** More ssh -o options, after the via's (Key=value). */
  sshOptions?: string[];
  identityFile?: string;
  /** tmux there, when not in the PATH (Homebrew: /opt/homebrew/bin/tmux). */
  tmux?: string;
  socketName?: string;
  socketPath?: string;
}

/** The machines for Ajustes › Máquinas, and what adding one needs. */
export interface MachinesInfo {
  list: SavedHost[];
  /** The hub's SSH public key (the line of its .pub), or null if it has none. */
  publicKey: string | null;
  /** config.yaml still lists hosts the hub could not take out of it (read-only): they are ignored. */
  configHostsLeft: boolean;
  /** The hub has a notifyToken: without it, the kit cannot be installed. */
  canInstallKit: boolean;
}

/** What «Probar» found on a machine. */
export interface MachineCheck {
  /** Reached over SSH, with tmux 3.2 or later. */
  ok: boolean;
  error?: string;
  system?: string;
  user?: string;
  home?: string;
  /** The tmux found (a path when it is not in the PATH of an SSH command). */
  tmux?: string;
  tmuxVersion?: string;
  /** What the kit needs and is not there (git, jq, curl). */
  missing: string[];
  /** A kit there already: its clone and version. */
  kit?: { dir: string; version?: string };
}

/** What installing or removing the kit did on a machine, as its script told it. */
export interface KitReport {
  ok: boolean;
  log: string;
  /** Left on the machine, to clean by hand (shared dotfiles, a clone with changes…). */
  left: string[];
}

/** The addresses the hub's SSH arrives from at the machines, for the from= of its key. */
export interface HubAddresses {
  tailnet: string;
  lan: string;
  internal: string;
}

/**
 * When the hub sends no push notification (Ajustes › Notificaciones), in the hub's local
 * time. See shared/quiet-hours.ts.
 */
export interface QuietHours {
  /** Off: pushes go out as if there were no schedule, which is kept as it is. */
  enabled: boolean;
  /** HH:MM. The window starts at this minute (inside) and ends at `to` (outside). */
  from: string;
  /** HH:MM, different from `from`. Earlier than `from`: the window crosses midnight. */
  to: string;
  /** The days the window starts on (0 Sunday … 6 Saturday). */
  days: number[];
  /** The days silenced from 00:00 to 24:00, whatever the window says. */
  allDay: number[];
}

/**
 * The bell of the top bar: no push notification goes out while it lasts, on every device.
 * Set by the hub on its own clock (ClientMessage `mute`). See shared/mute.ts.
 */
export interface NotificationMute {
  /** Epoch ms when it stops applying (that instant is no longer muted); null: until further notice. */
  until: number | null;
}

/** Settings of the whole hub (every device sees and changes the same ones). */
export interface HubSettings {
  /**
   * The 5h/7d limits at the end of the Claude Code status line on every machine. Off
   * when tmux's own bar shows them: the hub sets @agent_limits_in_status=1 there.
   */
  limitsInStatusLine: boolean;
  /**
   * On the first prompt of each new Claude Code session, the kit asks Claude to title its
   * window, unless the window has a name set by hand or by a task. Off: the hub sets
   * @twb_window_titles_off=1 in every machine's tmux.
   */
  windowTitles: boolean;
  /**
   * Everything of OpenSpec in the panel: the active changes of each pane's repository (the lines
   * of the list, the header buttons, the window details and the proposals of the window menu),
   * «Cambios de OpenSpec» and the «Cambios» tab. Off: the hub reads no `openspec/` folder on any
   * machine and `GET /api/openspec/changes` answers 409.
   */
  openspec: boolean;
  /** Which values of the machines' load show under their names (see machine-stats); with none, the hub reads no machine's load. */
  machineStatsShow: MachineStatsShow;
  /** Seconds between two readings of a machine's load, one of MACHINE_STATS_INTERVALS. */
  machineStatsInterval: number;
  /** A space with a single window is one row in the list (and one item in the palette and menus). */
  soloSpaces: boolean;
  /**
   * Dictation: the hub transcribes what you say (Parakeet) and types it into the pane.
   * Off by default: the speech model takes about 1 GB of the hub's memory.
   */
  dictation: boolean;
  /** "llm": a local model (llama-server) cleans the transcript up; "none": typed as heard. */
  dictationCleanup: 'llm' | 'none';
  /** Terms the speech model tends to mishear (one per line), handed to the cleanup. */
  dictationGlossary: string;
  /** Seconds the cleanup may take before the transcript is typed as heard (one of DICTATION_TIMEOUTS). */
  dictationTimeout: number;
  /** The recording mode of the 🎤 button and of the shortcut: hold to talk, or tap to start and tap again to send. */
  dictationButton: DictationButton;
  /** Starts dictating, in the recording mode of dictationButton. See parseShortcut. */
  dictationShortcut: string;
  /** «Enviar al terminar»: the hub presses Enter in the pane after typing a dictation (off: typed with a trailing space, no Enter). */
  dictationSend: boolean;
  /** The key bar under the terminal on touch screens, in order. See shared/keybar.ts. */
  keybar: KeybarButton[];
  /** The size of the key bar's buttons, in % (see KEYBAR_SCALE_* in shared/keybar.ts). */
  keybarScale: number;
  /**
   * The folders «Nuevo espacio» offers, by host id. A patch replaces the list of each
   * host it names (an empty list removes it) and keeps the others.
   */
  folders: Record<string, SavedFolder[]>;
  /** Where the hub's SSH comes from (see HubAddresses): the from= of the key shown to add a machine. */
  hubAddresses: HubAddresses;
  /** The hub's URLs a machine's kit can send its notices to (install.sh --hub): the public one, the internal notifyListen… */
  hubUrls: string[];
  /**
   * What is typed into a space opened from a folder, by host id (missing: claude,
   * which gets the permission mode chosen; empty: only the shell). Patched like folders.
   */
  commands: Record<string, string>;
  /**
   * Machines that keep the browser extension up to date with their kit (install.sh
   * --browser-extension), by host id: the folder it is in there, for «Cargar descomprimida».
   * Only the hub changes it, after running install.sh on the machine (op browserExtension) or
   * updating its kit. Kept before as `trelloExtension`, read from there once.
   */
  browserExtension: Record<string, string>;
  /** The prompt of a task launched on a Trello card (panel and extension), with {url}, {name}, {shortLink} and {board}. */
  trelloPromptTemplate: string;
  /** The prompt of a task launched on a GitHub issue (extension), with {url}, {title}, {number} and {repo}. */
  githubPromptTemplate: string;
  /** When the hub sends no push notification, for every device. */
  quietHours: QuietHours;
  /** The automatic account switch: its thresholds and the machines it is on for (Ajustes › Claude Code). */
  accountRotation: AccountRotationSettings;
  /** When the hub warns that a machine's Gemini account is near its limits (Ajustes › Antigravity). It never switches on its own. */
  geminiWarning: GeminiWarningSettings;
  /** The «Agentes» board's limits and its pause. */
  tasks: TaskSettings;
  /**
   * The Trello boards and GitHub repositories the explorer of «Agentes» shows under «Ocultos»,
   * as «trello:<board id>» or «github:<owner>/<name>» (see shared/task-explorer.ts). A patch
   * replaces the whole list.
   */
  explorerHidden: string[];
  /**
   * The mute of the top bar's bell, or null when not muted. Only the hub sets it
   * (ClientMessage `mute` and `unmute`): a settings patch cannot.
   */
  mute: NotificationMute | null;
  /**
   * The palette of each space's mascots: the space's name, then the palette's number (2 to 20; a
   * space with palette 1, the original colours, has no entry), for the spaces of that name on
   * every machine. Only the hub sets it (ClientMessage `spacePalette`): a settings patch cannot,
   * since two devices choosing at once would undo each other. See shared/mascot-palettes.ts.
   */
  spacePalettes: Record<string, number>;
}

/**
 * What a panel changes of the settings: only the keys it sends. Of the board's, only those it names:
 * another device may have changed the others since it last heard of them.
 */
export type HubSettingsPatch = Partial<Omit<HubSettings, 'tasks'>> & { tasks?: Partial<TaskSettings> };

/** A Claude account's general usage limit: the 5-hour one or the weekly one. */
export type UsageLimit = 'fiveHour' | 'sevenDay';

/**
 * When the hub switches a machine's Claude account on its own: once its account
 * reaches `fiveHour` % of the 5-hour limit or `sevenDay` % of the weekly one (whole
 * numbers, 1 to 100), on the machines listed in `hosts` (ids). See shared/rotation.ts.
 */
export interface AccountRotationSettings {
  fiveHour: number;
  sevenDay: number;
  hosts: string[];
}

/**
 * When the hub warns that a machine's Gemini account is near its limits: once it reaches `fiveHour` %
 * of its Gemini 5-hour bucket or `sevenDay` % of its weekly one (whole numbers, 1 to 100). See shared/gemini.ts.
 */
export interface GeminiWarningSettings {
  fiveHour: number;
  sevenDay: number;
}

/** A folder of a machine added in the panel: «Nuevo espacio» opens a space there. */
export interface SavedFolder {
  name: string;
  /** On that machine: absolute, or under ~ (written ~/…). */
  path: string;
  /** Offers each folder inside (read every time, so always current) instead of this one. */
  subfolders?: boolean;
}

/** What the hub's dictation can do right now. */
export interface DictationInfo {
  /** The speech model: off (setting off), being downloaded or loaded, ready, or failed. */
  state: 'off' | 'downloading' | 'loading' | 'ready' | 'error';
  /** Download progress, 0 to 1. */
  progress?: number;
  error?: string;
  /** The cleanup model: not configured, answering, or not answering. */
  llm: 'unset' | 'ok' | 'down';
  /** Its name, as llama-server reports it. */
  llmModel?: string;
}

/**
 * Why a dictation's phrases stayed as heard instead of being replaced by the cleaned text: the cleanup
 * took too long, failed, has no model, or the pane did not take the replacement (not Claude Code with
 * its input box free, see inputBoxFree).
 */
export type DictateFallback = 'timeout' | 'error' | 'unavailable' | 'pane' | 'attachment';

/**
 * The panel's text messages on /ws/dictate (its binary frames are 16 kHz 16-bit mono samples):
 * stop and end the dictation (last phrase, cleanup, Enter), or discard it. A socket closed before
 * either counts as discarded.
 */
export type DictateClientMessage = { t: 'stop' } | { t: 'cancel' };

/**
 * The hub's messages on /ws/dictate: a phrase typed into the pane, the dictation ended (`text` is what
 * the pane got last, '' when nothing was understood), or an error (Spanish), after which it closes.
 */
export type DictateServerMessage =
  | { t: 'phrase'; text: string }
  | { t: 'done'; text: string; fallback?: DictateFallback }
  | { t: 'error'; error: string };

/** The pane states the status route reports: waiting for the owner (🙋 💬 ✅), or working (🔨). */
export type StatusPaneState = 'question' | 'attention' | 'done' | 'busy';

/** A pane running an agent in one of the reported states (GET /api/status). */
export interface StatusPane {
  /** The machine's id. */
  host: string;
  hostName: string;
  /** The space: its tmux session's name, and the number its machine's tmux gives it when it has one (not the panel's list's). */
  space: string;
  spaceNum: number | null;
  /** @3 */
  window: string;
  windowIndex: number;
  windowName: string;
  /** %12 */
  pane: string;
  paneIndex: number;
  /** The agent whose mascot the panel draws for the pane: the kit's mark, else the agent running in it, else Claude Code (`stateAgent` of shared/mascots.ts). */
  agent: AgentId;
  /** The palette of the space's mascots, 1 to 20 (1: the original colours, also for a space that chose none): what the panel draws the pane's mascot with. */
  palette: number;
  state: StatusPaneState;
  /** When the hub saw it get this state (epoch ms); missing when it had it before the hub started. */
  since?: number;
  /** The pane in the panel, as a hash route to append to the panel's address: #/h/<host>/w/<window>/p/<pane>. */
  link: string;
}

/** A connected machine's load in the status route, as the panel shows it under its name: whole numbers; a value the hub does not read is absent. */
export interface StatusLoad {
  /** CPU use, 0–100. */
  cpu?: number;
  /** Memory the system cannot hand out, 0–100 (memUse of shared/machine-stats.ts). */
  mem?: number;
  /** The hottest CPU sensor, °C. */
  temp?: number;
  /** The main disk's use, 0–100 (diskUse of shared/machine-stats.ts). */
  disk?: number;
}

/** One limit of an account in the status route: its use as the panel's usage strip shows it (0 once it started over), and when it starts over. */
export interface StatusLimit {
  /** Whole percentage, 0–100. */
  pct: number;
  /** Epoch seconds; 0 when unknown. */
  resetsAt: number;
}

/**
 * An account the hub keeps, in the status route: its 5-hour and weekly limits, never its email.
 * A Gemini account's are those of its Gemini buckets.
 */
export interface StatusAccount {
  /** accountUuid:organizationUuid, as ClaudeAccount.id; for a Gemini account `agy:` and a digest of its email, never `GeminiAccount.id`, which carries the address. */
  id: string;
  /** The agent whose account it is. */
  agent: AgentId;
  alias: string;
  plan?: string;
  fiveHour?: StatusLimit;
  sevenDay?: StatusLimit;
}

/** A machine of the hub in the status route, in the panel's order. */
export interface StatusMachine {
  id: string;
  name: string;
  status: HostStatus;
  /** Why the hub cannot reach it, when it cannot. */
  error?: string;
  /** Its reported panes, most urgent first; none unless it is connected (`ok`). */
  panes: StatusPane[];
  /** Its load, while it is connected and the panel shows any of it. */
  load?: StatusLoad;
  /** The panel link of its first space's first window (`#/h/<machine>/w/<window>`), while it is connected and has one. */
  link?: string;
  /** Its folders of «Nuevo espacio», in the panel's order, whatever its connection. */
  folders?: StatusFolder[];
}

/** A folder of «Nuevo espacio» of a machine, in the status route. */
export interface StatusFolder {
  name: string;
  /** On that machine: absolute, or under ~ (written ~/…). */
  path: string;
  /** It offers the folders inside it instead of itself. */
  subfolders?: true;
}

/**
 * GET /api/status, the read-only status route (opened by an access token of Settings › Tokens de acceso). Programs outside this
 * repository read it (a button box's script, a desktop widget): a change to these fields
 * breaks them, and needs the owner's go-ahead.
 */
export interface HubStatus {
  /** When the hub answered (epoch ms). */
  at: number;
  machines: StatusMachine[];
  /** How many reported panes have each state, across every machine. */
  counts: Record<StatusPaneState, number>;
  /** How many tasks the «Agentes» board holds in the Inbox, waiting to launch, and in Doing, whatever column shows them. */
  tasks: { inbox: number; doing: number };
  /** The accounts the hub keeps, Claude Code's then Antigravity's, by alias, with their 5-hour and weekly limits. */
  accounts: StatusAccount[];
}

/** Where the browser extension can launch a task on one machine (GET /api/ext/targets). */
export interface ExtHostTargets {
  id: string;
  name: string;
  status: HostStatus;
  error?: string;
  /** Its open spaces (not the panel's own terminals). */
  spaces: { id: string; name: string; windows: number }[];
  /** Its folders of «Nuevo espacio», as listProjects reads them; missing when they could not be read. */
  folders?: ProjectList['folders'];
  foldersError?: string;
  /**
   * The agent the machine starts when a launch names none, from its «Comando al abrir» (`machineAgent` of
   * shared/agents.ts, Claude Code when the command starts none). Missing from a hub that does not launch
   * Antigravity: the extension offers only Claude Code then.
   */
  agent?: AgentId;
  /**
   * Its tasks in course, and those the queue allows on it (MachineLoad of shared/board.ts).
   * Advice only: nothing refuses a launch for them. Missing from a hub with no queue per machine.
   */
  running?: number;
  limit?: number;
}

export interface ExtTargets {
  hosts: ExtHostTargets[];
  /**
   * Set by a hub whose tasks can go in a temporary folder (`target: { temp: true }`); missing from an
   * older hub, which refuses that target: the extension offers «Carpeta temporal» only with it.
   */
  tempTasks?: true;
  /**
   * The agents the hub launches: every one of `AGENTS` of shared/agents.ts. Missing from a hub that does
   * not list them: the extension then deduces them from `ExtHostTargets.agent`.
   */
  agents?: AgentId[];
}

/**
 * An open space (its id), an added folder (or `sub`, one inside a folder with subfolders),
 * whose space is opened or reused, or both: a new window of that space, in that folder. Or
 * `{ temp: true }`: a new temporary folder with a new space in it, made when the task launches.
 */
export type ExtLaunchTarget = { session: string } | { folder: string; sub?: string } | { session: string; folder: string; sub?: string } | { temp: true };

/**
 * Where a task of the board runs: a folder of «Nuevo espacio» of its machine (or `sub` inside one with
 * subfolders), whose space is opened or reused at launch, or `{ temp: true }`, a new temporary folder
 * made at launch (never in a worktree). `isTempTarget` of shared/board.ts tells them apart.
 */
export type TaskTarget = { folder: string; sub?: string } | { temp: true };

/**
 * A task the hub launches (a task of the board, an automation run, a scheduled message,
 * «Nuevo worktree»): a new window in the target's space (the space is made first for a
 * folder without one) running claude with the prompt.
 */
export interface ExtLaunchRequest {
  host: string;
  target: ExtLaunchTarget;
  prompt: string;
  /** The window's name (pinned); the worktree's, or the kit's automatic title, when missing. */
  name?: string;
  skipPermissions?: boolean;
  /** The agent to start; missing: the machine's (`launchAgent` of shared/agents.ts). */
  agent?: AgentId;
  /**
   * Start the agent in a new git worktree of this name; the prompt may be left out then. Claude Code
   * makes it with `--worktree`; the hub prepares Antigravity's and Copilot CLI's, directly or through the
   * repository's WorktreeCreate hook typed in the window.
   */
  worktree?: string;
  /**
   * The branch of `origin` the new worktree starts from (with `worktree`). Missing: the
   * machine's WorktreeCreate hook decides, as for Claude Code's `--worktree`; without a hook, the
   * project's base.
   */
  base?: string;
}

export interface ExtLaunchResult {
  host: string;
  hostName: string;
  session: string;
  /** The space's name. */
  space: string;
  window: string;
  /** The window's name as tmux took it. */
  windowName: string;
  pane: string;
  /** The space was made for this task. */
  createdSpace: boolean;
  /** Something to tell the user about the launch: the worktree's branch already existed, so the base was not applied. */
  notice?: string;
}

/** Where a work item a task is launched on comes from; `own` is a task written by hand, with nothing outside twb behind it. */
export type WorkItemKind = 'trello' | 'github' | 'mail' | 'own';

/** A GitHub issue as a launch needs it (never a pull request). */
export interface GitHubIssue {
  /** «owner/name». */
  repo: string;
  number: number;
  title: string;
  /** https://github.com/<owner>/<name>/issues/<number> */
  url: string;
  /** Its labels' names, which pick its worktree's branch prefix (see itemWorktreeName). */
  labels: { name: string }[];
  state: 'open' | 'closed';
}

/** A repository the hub's GitHub token reaches (GET /api/github/repos). */
export interface GitHubRepo {
  /** «owner/name». */
  repo: string;
  description: string;
  /** When it was last updated (ISO 8601). */
  updatedAt: string;
  private: boolean;
}

/** An open issue as the board's explorer lists it (GET /api/github/repos/:owner/:repo/issues). */
export interface GitHubIssueSummary extends GitHubIssue {
  /** Its assignees' logins. */
  assignees: string[];
  /** The start of its description, in Markdown. */
  body: string;
  /** When it was last updated (ISO 8601). */
  updatedAt: string;
}

/**
 * A card or an issue whole, for the explorer's detail (GET /api/trello/cards/:id/detail,
 * GET /api/github/repos/:owner/:repo/issues/:number/detail).
 */
export interface WorkItemDetail {
  /** Its whole description, in Markdown. */
  body: string;
  /** Its comments, oldest first, at most 100: who wrote each (a Trello name or a GitHub login), when (ISO 8601) and what, in Markdown. */
  comments: { author: string; at: string; body: string }[];
  /** A Trello card's attachments, files and links (when each was added, ISO 8601); a GitHub issue has none of its own. */
  attachments: { name: string; url: string; at: string }[];
  /** A Trello card's checklists; a GitHub issue's task lists stay inside its body's Markdown. */
  checklists: { name: string; items: { name: string; done: boolean }[] }[];
}

/** GET /api/ext/issue: an issue, and the prompt template of Settings › GitHub. */
export interface GitHubIssueContext {
  issue: GitHubIssue;
  promptTemplate: string;
}

/** How a pull request is: open, merged, or closed without being merged. */
export type PullRequestState = 'open' | 'merged' | 'closed';

/**
 * A link the hub found for a task (server/src/task-links.ts): a pull request of its branch, or
 * the issue or Trello card of the number its branch starts with. The link of the task's origin
 * is not one of them: shared/task-links.ts joins both.
 */
export interface TaskLink {
  kind: 'issue' | 'card' | 'pr';
  number: number;
  /** Where it lives: «owner/name» for an issue or a pull request, the board's name for a card. */
  place: string;
  url: string;
  /** A pull request's, as GitHub said it last; missing for one known only from a change's review. */
  state?: PullRequestState;
}

/** GitHub in Settings › GitHub: whether the hub has a token, and whose. */
export interface GitHubInfo {
  configured: boolean;
  /** The token's user (its login), when GitHub answered. */
  user?: string;
  /** Why it did not answer. */
  error?: string;
  /**
   * The repositories («owner/name») whose pull requests the token may not read, for want of its
   * «Pull requests» permission of reading; missing when there is none.
   */
  pullsDenied?: string[];
}

/** After a task on an issue: whether it was assigned and commented, and what went wrong (the task was launched anyway). */
export interface GitHubAfterLaunch {
  assigned: boolean;
  commented: boolean;
  warnings: string[];
}

/** Where a task of the «Agentes» board comes from: a Trello card, a GitHub issue, an email a mail client sent, or the owner, who wrote it by hand. */
export type TaskOrigin =
  | {
      kind: 'trello';
      /** The card's id. */
      card: string;
      shortLink: string;
      /** Its number on the board. */
      idShort: number;
      board: { id: string; name: string };
      title: string;
      /** https://trello.com/c/<shortLink> */
      url: string;
    }
  | {
      kind: 'github';
      /** «owner/name». */
      repo: string;
      number: number;
      title: string;
      /** https://github.com/<owner>/<name>/issues/<number> */
      url: string;
    }
  | {
      kind: 'mail';
      /** The email's account address, in lower case. */
      account: string;
      /** Its `Message-ID`, without the angle brackets. */
      messageId: string;
      /** Its subject. */
      title: string;
      /** Its address in the mail client: an absolute http: or https: URL. */
      url: string;
    }
  | {
      kind: 'own';
      /** The first line of its prompt, as the hub named it: it follows the prompt on edit. */
      title: string;
    }
  | {
      /** A launch of another agent (AgentLaunch), once accepted: the hub writes its task itself, and no other route takes one. */
      kind: 'agent';
      /** The launch's title. */
      title: string;
    }
  | {
      /** A window where an agent runs that no task launched: the hub writes its task itself, and no route takes one. */
      kind: 'session';
      /** The window's name, as it is while it is open and as it was last once it is closed. */
      title: string;
    };

/** A task's stage, which rules the queue, the limits and what is told to Trello and GitHub. The board shows other columns (BoardColumn). */
export type TaskColumn = 'inbox' | 'doing' | 'done';

/** The columns the board shows, by what each task's agent does (boardColumn of shared/board.ts, design D1). */
export type BoardColumn = 'queued' | 'resting' | 'working' | 'needsOwner' | 'done';

/** The window a task was launched in, as the hub found it then. */
export interface TaskWindow {
  session: string;
  /** The space's name. */
  space: string;
  window: string;
  windowName: string;
  pane: string;
  /** The pid of the machine's tmux server at launch: a window id means that window only on that server. Null when the hub had not read it yet. */
  serverPid: number | null;
}

/** The agent that opened a card's agent through twb, its orchestrator (shared/board.ts familyOf). */
export interface TaskParent {
  /** The orchestrator's card. */
  task: string;
  /** Where the orchestrator was, to name it once its card is gone. */
  host: string;
  space: string;
  windowName: string;
}

/**
 * A task of the «Agentes» board (dataDir/tasks.json, agent-tasks.json for those of kind `agent`
 * and task-sessions.json for those of kind `session`). Times are epoch milliseconds.
 */
export interface BoardTask {
  id: string;
  origin: TaskOrigin;
  host: string;
  /** A folder of «Nuevo espacio» of the machine (its path), or `sub` inside one with subfolders: its space is opened, or reused when open; or the temporary folder, made when it launches. A session's: the folder its agent works in, absolute. */
  target: TaskTarget;
  /**
   * An agent's launch in a space: the session its window opens in while it is open, in the folder's
   * own space once it has closed. Dropped when the task is edited to another machine or folder.
   */
  space?: string;
  prompt: string;
  /** Run in a new git worktree of this name. */
  worktree?: string;
  /** The branch of origin the worktree starts from. */
  base?: string;
  skipPermissions: boolean;
  /** The agent it launches. A task saved before agents were chosen loads as Claude Code. */
  agent: AgentId;
  column: TaskColumn;
  /** When it was added: the queue launches the Inbox in this order. */
  addedAt: number;
  doingAt?: number;
  doneAt?: number;
  /**
   * The column its card is in and since when it has been there (design D18). The hub works it out to
   * remember the order of the cards, the last one that moved on top, and nothing else is decided by
   * it. Missing in a task saved without it until the hub sees where it is.
   */
  moved?: { column: BoardColumn; at: number };
  /**
   * The panes of its agents whose mark asks but that ask nothing any more, as the hub's reading of the
   * questions found: the hub and the panel both show them as answered (`withAnswered`). The hub keeps
   * them, through its restarts, while the mark is there.
   */
  unasked?: string[];
  /** The hub is launching it; it counts as Doing for the limits. */
  launching?: boolean;
  /** Why it could not launch (an Inbox task): the queue skips it until the owner retries or edits it. */
  error?: string;
  /** Why the queue is not launching it yet, for a reason that may pass (a machine offline, at its limit…). */
  waiting?: string;
  /** Once launched; a session's from the start, with the pane its folder and agent are read from (which one it speaks for now: taskWindow). */
  window?: TaskWindow;
  /** A poll has seen its window since the launch: only then can its window's absence mean it was closed. */
  windowSeen?: boolean;
  /** The machine answers, but its window is not on the tmux server it was launched on. */
  windowLost?: boolean;
  /** What went wrong with its card or issue, or with the launch, the last time the hub updated them. */
  warnings: string[];
  /** A session's: the branch or worktree its agent was last seen in, as the panel showed it. */
  git?: PaneGit;
  /** What the hub found of its branch, kept once its window is gone; missing when there is nothing. Only the hub writes them. */
  links?: TaskLink[];
  /**
   * In Done: the panes of its window whose agent has been at work, or asking, in every look since it
   * got there, those that did not count for the task then included (taskAgents); missing until the
   * first look. What is under way does not bring it back to Doing.
   */
  underway?: string[];
  /** In Done: no agent was seen in its window for 30 s, so any agent brings it back to Doing. */
  emptied?: boolean;
  /** It came back to Doing on its own: when it reaches Done again, nothing outside the hub is told. */
  returned?: boolean;
  /** The agent that opened its agent; missing when none did, or once separated. */
  parent?: TaskParent;
  /** The owner separated it from its family: nothing ties it to an orchestrator again. */
  separated?: true;
  /** The repository of its folder, «github.com/acme/shop», from the remote `origin`; missing with none. */
  repo?: string;
}

/** POST /api/tasks and POST /api/ext/tasks: a new task, last in the Inbox or launched at once. */
export interface TaskRequest {
  /** A task written by hand is sent with nothing else, and only to /api/tasks: the hub names it after its prompt. A session is never sent: the hub finds them. */
  origin: Exclude<TaskOrigin, { kind: 'agent' | 'session' }> | { kind: 'own' };
  host: string;
  /** A folder of the machine, or `{ temp: true }` (with no worktree and no base). */
  target: TaskTarget;
  prompt: string;
  worktree?: string;
  base?: string;
  skipPermissions?: boolean;
  /** The agent to launch; missing: the machine's. */
  agent?: AgentId;
  run: 'queue' | 'now';
}

/** PATCH /api/tasks/:id: a new machine, folder, prompt or worktree for an Inbox task. */
export type TaskEdit = Omit<TaskRequest, 'origin' | 'run'>;

/** What adding a task answers: the task as kept, and its place in the Inbox (from 1) when it was queued. */
export interface TaskAddResult {
  task: BoardTask;
  place?: number;
  /** Launched at once: what its card or issue went through, «tarjeta movida a Doing» or «issue asignado»; missing when it did not (its warnings say why). */
  followed?: string;
}

/** POST /api/tasks/:id/move: Doing to Done, or Done back to Doing. */
export interface TaskMoveRequest {
  to: 'doing' | 'done';
}

/** «Limpiar» of «Hechas»: the tasks the panel counted as going. */
export interface ClearDoneRequest {
  ids: string[];
}

/** What came of it: how many left, and how many stayed with their agent open or their machine not answering. */
export interface ClearDoneResult {
  removed: number;
  open: number;
  offline: number;
}

/** The board's limits and its pause, the same for every device (HubSettings.tasks). */
export interface TaskSettings {
  /**
   * Tasks in course the queue allows on each machine, by id: a whole number from 1. A machine
   * with no entry has DEFAULT_TASK_LIMIT of shared/board.ts. In a patch, only the machines it
   * changes.
   */
  limits: Record<string, number>;
  /** The queue launches nothing on its own; «Ejecutar ya» still does. */
  paused: boolean;
}

/** The question or permission the agent of a task in Doing asks, as read from its pane (GET /api/tasks/questions). */
export interface TaskQuestion {
  /** Ties an answer to this very question, with its ticks. */
  fingerprint: string;
  /** The pane that asks it, which an answer names. */
  pane: string;
  kind: 'question' | 'permission';
  /** Its text, or what a permission asks to do; it may have line breaks. */
  text: string;
  /** In the agent's order; `checked` in a question with several answers. */
  options: { key: string; label: string; checked?: boolean }[];
  /** Takes several answers: the answer names all the ticked ones. */
  multiple: boolean;
  /** The agent draws a field for the owner's words that the hub knows how to fill. */
  freeText: boolean;
  /** The questions the agent asks at once, when its machine says which and the screen shows one of them. */
  pages?: TaskQuestionPages;
}

/** One of the questions an agent asks at once. */
export interface TaskQuestionPage {
  /** Its name, when the agent gives one. */
  header?: string;
  text: string;
  /** In the agent's order; a page with none is its text box. */
  options: { key: string; label: string }[];
  multiple: boolean;
  freeText: boolean;
  /**
   * What the page starts with: what the agent proposes (option keys, or the text of a page with no options)
   * or, in the page the window shows, the options marked or ticked there.
   */
  initial?: { options?: string[]; text?: string };
}

export interface TaskQuestionPages {
  /** Hash of the published list, its time included. */
  fingerprint: string;
  /** The page on the agent's screen; as many as pages there are in the step that confirms them. */
  at: number;
  /** What the agent says of them all, over the pages. */
  message?: string;
  pages: TaskQuestionPage[];
}

/**
 * GET /api/tasks/questions: each agent of a task in Doing that waits for an answer or a permission (a
 * launched task's own, every one of a session's window), by task and pane (paneKey of board.ts): null
 * when its screen cannot be read as one, and absent until it is read: its menu may be about to be drawn.
 * Which of them ask nothing any more, though still marked, goes with their tasks (`unasked`).
 */
export interface TaskQuestionsResponse {
  questions: Record<string, TaskQuestion | null>;
}

/** POST /api/tasks/:id/answer: an option or a text for one answer; every ticked option, a text or both for several. */
export interface TaskAnswerRequest {
  /** The pane the panel showed: a launched task's own, or one of its window's with an agent for a session. */
  pane: string;
  /** The `fingerprint` of the question answered. */
  fingerprint: string;
  /** Option keys. */
  options?: string[];
  text?: string;
}

/** The answer of one of the questions asked at once: option keys, a text, or both when it takes several. */
export interface TaskPageAnswer {
  options?: string[];
  text?: string;
}

/** A question of the ones asked at once that is sent with no answer. */
export interface TaskPageUnanswered {
  /** `keep`: not touched on the card, what its window holds stays. `clear`: its ticks or text were taken off there. */
  unanswered: 'keep' | 'clear';
}

/**
 * POST /api/tasks/:id/answers: every question asked at once, answered together, at least one with an
 * answer. A 409 names in `page` (from 0) the one it is about: with no answer in the window nor in the
 * request, which also says `unanswered`, or with something else written there.
 */
export interface TaskAnswersRequest {
  /** As in TaskAnswerRequest. */
  pane: string;
  /** The `fingerprint` of the pages answered. */
  fingerprint: string;
  /** One for each page, in order; null for a page answered in the window. */
  answers: (TaskPageAnswer | TaskPageUnanswered | null)[];
}

/** POST /api/tasks/:id/message: a text for the input box of the task's agent. */
export interface TaskMessageRequest {
  /** As in TaskAnswerRequest. */
  pane: string;
  text: string;
}

/** A Trello card as a launch needs it. */
export interface TrelloCard {
  id: string;
  name: string;
  /** https://trello.com/c/<shortLink> */
  url: string;
  shortLink: string;
  /** Its number on the board. */
  idShort: number;
  idList: string;
  board: { id: string; name: string };
  /** Its labels, which pick its worktree's branch prefix (see itemWorktreeName). */
  labels: TrelloLabel[];
}

/** A card's label: its name may be empty (a colour only), its colour null (no colour). */
export interface TrelloLabel {
  name: string;
  color: string | null;
}

/** GET /api/ext/card/:id and /api/trello/card/:id: a card, and the prompt template of Settings › Trello. */
export interface TrelloCardContext {
  card: TrelloCard;
  promptTemplate: string;
}

export interface TrelloBoard {
  id: string;
  name: string;
  /** When anything on it last changed (ISO 8601), as Trello says. */
  updatedAt?: string;
}

/** An open list of a board with its open cards (GET /api/trello/boards/:id). */
export interface TrelloList {
  id: string;
  name: string;
  cards: {
    id: string;
    name: string;
    idShort: number;
    url: string;
    labels: TrelloLabel[];
    /** Its description, in Markdown. */
    desc: string;
    /** When it last changed (ISO 8601). */
    updatedAt: string;
    /** Its members' names. */
    members: string[];
  }[];
}

/** The URL of a Trello card found by its board and short number (GET /api/trello/card-url), for a `Trello #N` link. */
export interface TrelloCardUrl {
  url: string;
}

/** Where a terminal reference (`PR #N`, `Issue #N`, `pipeline #N`) can point: a GitHub or Bitbucket repository. */
export interface RefRepo {
  host: 'github' | 'bitbucket';
  /** «owner/repo» (GitHub) or «workspace/repo» (Bitbucket). */
  path: string;
}

/**
 * What a pane's project lets the terminal link (GET /api/refs/context): its repository, from
 * the harness configuration (.claude/ka.json) or else the origin
 * remote, and its Trello board (the harness configuration only).
 */
export interface RefContext {
  repo?: RefRepo;
  /** The board's shortLink or id, for `Trello #N`. */
  trelloBoard?: string;
}

/**
 * Where the images an agent's line stands for are on the pane's machine (GET /api/agent-images):
 * the files Claude Code saved for `[Image #N]`, or those of the Antigravity message a `📎 N image(s) (T)`
 * line is, in the message's order; an error when none is found.
 */
export type AgentImagesResult = { paths: string[] } | { error: string };

/** Trello in Settings › Trello: whether the hub has an account, and whose. */
export interface TrelloInfo {
  configured: boolean;
  /** «Full Name (@username)», when it answered. */
  member?: string;
  /** Why it did not answer. */
  error?: string;
}

/** After a task on a card: where the card went, and what went wrong (the task was launched anyway). */
export interface TrelloAfterLaunch {
  /** The list it moved to, if it moved (or was there already). */
  movedTo?: string;
  commented: boolean;
  warnings: string[];
}

/** The daily check for a new release of twb on GitHub, set for the whole hub. */
export interface UpdateInfo {
  enabled: boolean;
  /** Version of the running hub. */
  current: string;
  /** The branch the hub was deployed from; null for a release tag or a hub installed by hand. */
  branch: string | null;
  /** Last published release, as of the last check. */
  latest: { version: string; url: string } | null;
  /** Release whose notice was closed: it does not come back until a newer one. */
  dismissed: string | null;
  /** The release of the running version (missing for a version never released, or with the check off). */
  released: { date: string; url: string } | null;
}

/**
 * A host's folders for «Nuevo espacio», as they are now: missing, the folder is not
 * there (moved, deleted, or a disk not mounted); children, the folders inside one
 * with subfolders (hidden ones left out).
 */
export interface ProjectList {
  folders: (SavedFolder & { missing: boolean; children: string[] })[];
  /** The host's home folder, to show the paths under ~ in full. */
  home: string;
}

/**
 * The answer of addFolder: the folder as openProject, newWindow and listWorktrees take it
 * (an added folder, or `sub` inside one with subfolders), and the name it shows with.
 * With `group`, it is a folder with subfolders, which opens nothing: the list shows it.
 */
export interface AddedFolderTarget {
  name: string;
  folder: string;
  sub?: string;
  group?: true;
}

/** The repo of a folder of «Nuevo espacio», to pick where claude starts. */
export type WorktreeList =
  | { repo: false }
  | {
      repo: true;
      /** The branch checked out in the folder itself, if any (detached otherwise). */
      branch?: string;
      /** The repo's other worktrees (the main one, if the folder is a linked one): their folder's name, where it opens (the folder's place inside it, if there) and its branch. */
      worktrees: { name: string; path: string; branch?: string }[];
    };

/**
 * GET /api/ext/branches and the listBranches action: the branches of `origin` of a launch
 * target's repository, read after a fetch, to pick a new worktree's base.
 */
export type BranchList =
  | { repo: false }
  | {
      repo: true;
      /** Without `origin/`, sorted. */
      branches: string[];
      /** The project's base: `git.baseBranch` of ka.json, else `origin`'s default branch, when `origin` has it. */
      base?: string;
      /** Why the branches could not be refreshed (git's message): the list is what the machine knew. */
      fetchError?: string;
    };

/** A folder of a host, for the file explorer (`GET /api/dir`): where it is and what it holds. */
export interface DirListing {
  /** Absolute, or ~/… under the home folder. */
  path: string;
  /** null at the root. */
  parent: string | null;
  /** Names of the folders inside (links to folders too), hidden ones (leading '.') included, in name order. */
  dirs: string[];
  /** The files inside, hidden ones included, in name order. */
  files: DirFile[];
  /** Entries left out (beyond the first 2000 folders, or the first 2000 files, by name); absent when none. */
  left?: number;
  /**
   * The names of `dirs` and `files` the folder's git repository ignores (its `.gitignore`
   * files, `.git/info/exclude`, the global excludes), for the project tree; absent outside a
   * repository or on a machine without git, empty in a repository that ignores none of them.
   */
  ignored?: string[];
}

/** A file of a DirListing. */
export interface DirFile {
  name: string;
  /** Bytes. */
  size: number;
}

/** The error body of `GET /api/files`, `POST /api/files/page` and `POST /api/files/reveal`; `dir` when the path is a folder (absolute), which the viewer opens in the explorer (never from the reveal, which takes folders). */
export interface FilesError {
  error: string;
  dir?: string;
}

/**
 * A file as the viewer knows it, its path given as to `GET /api/files` (seen in a pane, maybe
 * relative): the body of `POST /api/files/page` (an HTML file to render) and, as `FileReveal`,
 * of `POST /api/files/reveal` («Abrir carpeta»).
 */
export interface FileRef {
  host: string;
  window?: string;
  pane?: string;
  path: string;
}

/**
 * The body of `POST /api/files/reveal` («Abrir carpeta»): a file or a folder, shown in the
 * folder that holds it; `open`, a folder opened itself instead (the explorer's tab), ignored
 * for a file.
 */
export interface FileReveal extends FileRef {
  open?: boolean;
}

// ---------------------------------------------------------------- «Abrir carpeta» on the panel's computer

/**
 * What the twb extension asks its native messaging helper (host-kit/twb-native-host.sh), on
 * the computer the panel's browser runs on: `ping`, whether it answers; `reveal`, open the
 * folder that holds `path` (a file's or a folder's whole path on its machine) there, or with
 * `open` the folder itself, looking it up under the local home when it is under `home`, its
 * machine's home.
 */
export type LocalHelperRequest = { type: 'ping' } | ({ type: 'reveal' } & LocalRevealRequest);

/**
 * A file or a folder to show in the file manager of the panel's computer: its whole path and
 * its machine's home, when known; `open`, a folder opened itself instead of shown in the one
 * above (an older helper ignores it).
 */
export interface LocalRevealRequest {
  path: string;
  home?: string;
  open?: boolean;
}

/** The helper's answer: the computer's name, or a Spanish sentence saying why nothing opened. */
export type LocalRevealResult = { ok: true; machine: string } | { ok: false; error: string };

/** What the panel posts on its own page to the extension's content script (window.postMessage). */
export type PanelToExt = { twb: 'panel'; type: 'hello' } | ({ twb: 'panel'; type: 'reveal'; id: string } & LocalRevealRequest);

/**
 * What the extension's content script posts back to the panel: `ready`, whether its helper
 * answers (and the computer's name); `revealed`, the result of the reveal `id`.
 */
export type ExtToPanel = { twb: 'ext'; type: 'ready'; reveal: boolean; machine?: string } | { twb: 'ext'; type: 'revealed'; id: string; result: LocalRevealResult };

/**
 * The body of `POST /api/files/save`: a file's new text, written only while the file is still
 * the `version` its tab read (the `X-File-Version` of `GET /api/files`, a SHA-256); null
 * writes anyway («Sobrescribir»). Answered with a `FileSaved`, or 409 when it changed.
 */
export interface FileSave extends FileRef {
  text: string;
  version: string | null;
}

/** The answer of `POST /api/files/save`: the file's version now. */
export interface FileSaved {
  version: string;
}

/**
 * The body of `POST /api/files/new` («Nuevo fichero»): an empty file `name` (a path inside
 * `dir`, checked with `newFileName`) in the folder `dir` of the machine (absolute or ~/…).
 * Answered with a `FileCreated`, or 409 when the name exists.
 */
export interface FileNew {
  host: string;
  dir: string;
  name: string;
}

/** The answer of `POST /api/files/new`: the new file's absolute path. */
export interface FileCreated {
  path: string;
}

/** The answer of `POST /api/files/trash` (a `FileRef`): where the file went, or null when the desktop's own tool (gio) moved it. */
export interface FileTrashed {
  where: string | null;
}

/** The answer of `POST /api/files/page`: where the page is served, with a token for its folder. */
export interface FilePage {
  /** `/api/page/<token>/<file name>`; the page's relative URLs resolve under it. */
  url: string;
  /** The file's whole path on the machine. */
  path: string;
  /** Bytes. */
  size: number;
}

/** A pane's screen for the windows grid, as `capture-pane -e` prints it (text with SGR colours). */
export interface PanePreview {
  /** Place and size of the pane in its window, in cells. */
  left: number;
  top: number;
  width: number;
  height: number;
  /** Size of the whole window, in cells. */
  cols: number;
  rows: number;
  text: string;
}

/**
 * GET /api/previews?since=<rev>: the panes whose screen changed after that revision
 * (keyed "host:%pane"), and the keys of every pane with a preview, to drop the rest.
 * With `pane=<machine>:<pane>` it reads that pane only: `alive` holds its key, or nothing
 * when the pane is gone or its machine does not answer.
 */
export interface PreviewsResponse {
  rev: number;
  panes: Record<string, PanePreview>;
  alive: string[];
}

export interface ViewInfo {
  host: string;
  session?: string;
  window?: string;
  pane?: string;
}

export interface ConnectionInfo {
  id: string;
  login?: string;
  userName?: string;
  device?: string;
  os?: string;
  ip?: string;
  userAgent?: string;
  connectedAt: number;
  visible: boolean;
  /** You are using that device (it reports system-wide activity): pushes go only there, and none while the app is on screen. */
  present?: boolean;
  terminals: number;
  view?: ViewInfo;
}

export type ActionOp =
  | { op: 'newSession'; name?: string }
  | { op: 'listProjects' }
  /**
   * Opens a space in an added folder (its path), or in `sub`, a folder inside one with
   * subfolders, created first with `create`. An open space of that name gets a new window
   * there instead: answered `{ session }` for a new space, `{ window, pane }` for that window.
   */
  | { op: 'openProject'; folder: string; sub?: string; create?: boolean; skipPermissions?: boolean; agent?: AgentId }
  /**
   * Makes the folder `name` inside `parent` and opens a space there: one more inside a
   * folder with subfolders, or, anywhere else, a new one added to the host's folders.
   * With `subfolders` (not inside a folder with subfolders) it is added as one of those,
   * and no space opens: it offers the folders made inside it. With `session` (from «Nuevo
   * agente»), it opens in a new window of that space instead.
   */
  | { op: 'createFolder'; parent: string; name: string; subfolders?: boolean; skipPermissions?: boolean; session?: string; agent?: AgentId }
  /**
   * «Abrir esta» of «Otra carpeta»: a folder already on the disk becomes one of the host's
   * folders, named like it, unless it already is one or sits inside a folder with
   * subfolders. With `subfolders`, it is added as one of those; the folder of one of those is
   * answered as it is. A hidden folder is named without its leading dots. Opens nothing:
   * answers an AddedFolderTarget, which the panel opens as a folder picked from the list.
   */
  | { op: 'addFolder'; path: string; subfolders?: boolean }
  /** A task, as the browser extension launches it (ExtLaunchRequest without `host`): answers an ExtLaunchResult. */
  | ({ op: 'launchTask' } & Omit<ExtLaunchRequest, 'host' | 'prompt'> & { prompt?: string })
  /** Whether the machine's kit downloads the browser extension of its release (and keeps it up to date). */
  | { op: 'browserExtension'; on: boolean }
  /** The branches of `origin` of a launch target's repository, after a fetch: answers a BranchList. */
  | { op: 'listBranches'; target: ExtLaunchTarget }
  /** The git worktrees of an added folder's repo (or of `sub`, inside one): answers a WorktreeList. */
  | { op: 'listWorktrees'; folder: string; sub?: string }
  /**
   * Opens one of those worktrees (its `path`, as listWorktrees gave it): a new window named
   * after it, in it, running the host's command, in the folder's space (opened first if it
   * is not) or, with `session`, in that space. Answers { session, window, pane }.
   */
  | { op: 'openWorktree'; folder: string; sub?: string; path: string; session?: string; skipPermissions?: boolean; agent?: AgentId }
  | { op: 'renameSession'; session: string; name: string }
  /** `worktrees` only for a space with one window, as in killWindow. */
  | { op: 'killSession'; session: string; worktrees?: WorktreeRemoval[] }
  /**
   * The space's windows in this order (every window id, first to last), on the indices the
   * space already has. Refused when the ids are not exactly the space's windows.
   */
  | { op: 'orderWindows'; session: string; windows: string[] }
  /**
   * A new window in the space. With `folder` (an added one, or `sub` inside it, made first
   * with `create`), in that folder and running the host's command, as openProject does.
   */
  | { op: 'newWindow'; session: string; name?: string; folder?: string; sub?: string; create?: boolean; skipPermissions?: boolean; agent?: AgentId }
  /**
   * A space in a new folder of the machine's temp dir, running its command, or, with
   * `session`, a new window of that space there. The hub removes the folder once nothing
   * uses it. Answers { session } or { window, pane }.
   */
  | { op: 'tempSpace'; session?: string; skipPermissions?: boolean; agent?: AgentId }
  | { op: 'renameWindow'; window: string; name: string }
  /** Worktrees of the window's panes, for its closing dialog: WindowWorktree[]. */
  | { op: 'windowWorktrees'; window: string }
  /** `worktrees`: deleted by the hub once the window is closed; the answer does not wait for it. */
  | { op: 'killWindow'; window: string; worktrees?: WorktreeRemoval[] }
  | { op: 'splitPane'; pane: string; direction: 'h' | 'v' }
  | { op: 'killPane'; pane: string }
  | { op: 'selectPane'; pane: string }
  | { op: 'zoomPane'; pane: string }
  /** Back to the end of the output: out of copy mode, or Ctrl+End to a full-screen program (Claude Code). */
  | { op: 'scrollToEnd'; pane: string }
  /** One page through the output: copy mode's page-up/down, or Page Up/Down to a full-screen program (Claude Code). */
  | { op: 'page'; pane: string; dir: 'up' | 'down' }
  | { op: 'reloadWindow'; window: string; skipPermissions?: boolean }
  | { op: 'reboot' }
  /** Moves the host's kit to the last release the hub knows of (the hub picks the version). */
  | { op: 'updateKit' };

/**
 * The last message of the terminal's socket (`/ws/term`): its tmux client ended, or the hub opened
 * no terminal.
 */
export interface TerminalExit {
  t: 'exit';
  /** The tmux client's exit code, when a terminal ran. */
  code?: number;
  /** Why no terminal was opened, in Spanish, for the panel. */
  reason?: string;
  /** What the owner runs on the machine to solve it. */
  command?: string;
}

/** Messages from the browser to the hub over /ws. */
export type ClientMessage =
  | { t: 'hello'; visible: boolean }
  /** Is the socket still alive? (the app came back to the front, or the network changed) */
  | { t: 'ping' }
  | { t: 'view'; view: ViewInfo | null; visible: boolean }
  | { t: 'presence'; present: boolean }
  /** This browser's Web Push subscription (null: none), so pushes can go only to the device you are at. */
  | { t: 'pushEndpoint'; endpoint: string | null }
  /** The machines' order in the list (host ids), kept by the hub for every device. */
  | { t: 'hostOrder'; hosts: string[] }
  /** Moves a space of the panel's list ahead of `before` (null: last), both named by machine and space name; answered with `result`. */
  | { t: 'moveSpace'; id: number; host: string; session: string; before: SpaceRef | null }
  /** Closes, for every device, the notice of a machine out of reach; a connected machine has none to close. Answered with `result`. */
  | { t: 'closeOfflineNotice'; id: number; host: string }
  | { t: 'updateCheck'; enabled: boolean }
  | { t: 'updateDismiss'; version: string }
  | { t: 'settings'; settings: HubSettingsPatch }
  /** The top bar's bell: no push for that many hours (one of MUTE_HOURS), or until further notice (null). The hub sets the end. */
  | { t: 'mute'; hours: MuteHours | null }
  /** The bell again: pushes go out from now on. */
  | { t: 'unmute' }
  /** «Actividad» is open and on screen: the notices about what it keeps are resolved. */
  | { t: 'activitySeen' }
  /** The palette (1 to 20) of the mascots of the spaces of one name, on every machine; the hub keeps it for every device. */
  | { t: 'spacePalette'; session: string; palette: number }
  /** The owner's decision on an agent's message or launch waiting in «Pendientes», by their one id. */
  | { t: 'agentDecide'; id: number; decision: AgentDecision }
  /** «Revocar» on a rule of «Ajustes › Mensajes entre agentes». */
  | { t: 'agentRuleRevoke'; id: string }
  /** «Revocar» on a team permission of the same list. */
  | { t: 'agentTeamRevoke'; id: string }
  | ({ t: 'action'; id: number; host: string } & ActionOp)
  | ({ t: 'account'; id: number } & AccountOp)
  /** `req` pairs the answer (`{ t: 'result', id: req }`) with the request: `id` of an op is the account's. */
  | ({ t: 'gemini'; req: number } & GeminiOp);

/** Messages from the hub to the browser over /ws. */
export type ServerMessage =
  | { t: 'welcome'; clientId: string; vapidPublicKey: string | null }
  | { t: 'pong' }
  | { t: 'tree'; hosts: HostInfo[] }
  | { t: 'host'; host: HostInfo }
  | { t: 'hostOrder'; hosts: string[] }
  /** The order of every machine's spaces (on connect, and after every change), those of a machine out of reach included. */
  | { t: 'spaceOrder'; spaces: SpaceRef[] }
  /** A machine's load (on connect, then at the interval of the hub's settings); null once it is no longer read (disconnected, removed, readings failing, the load turned off). */
  | { t: 'machineStats'; host: string; stats: MachineStats | null }
  /** Usage limit readings of the last hours (on connect and on each new one). */
  | { t: 'usage'; samples: UsageSample[] }
  | { t: 'connections'; list: ConnectionInfo[] }
  | { t: 'updates'; info: UpdateInfo }
  | { t: 'settings'; settings: HubSettings }
  /** The machines changed (one added, edited or removed): Ajustes › Máquinas. The tree comes apart. */
  | { t: 'machines'; info: MachinesInfo }
  | { t: 'dictation'; info: DictationInfo }
  | { t: 'accounts'; info: AccountsInfo }
  /** The Gemini accounts, the machines that can add one and the open login (on connect, and after every change). */
  | { t: 'geminiAccounts'; info: GeminiAccountsInfo }
  | { t: 'copilotAccounts'; info: CopilotAccountsInfo }
  /** The activity of the last days, newest first (on connect), and each new event. */
  | { t: 'activity'; events: ActivityEvent[] }
  | { t: 'activityAdd'; event: ActivityEvent }
  /**
   * The notices still open, by their `at` (on connect, and after every change), and the hub's time of this
   * list: a shown notification with an older `at` that is not here is resolved.
   */
  | { t: 'openNotices'; open: number[]; at: number }
  /** The agents' messages waiting for the owner's decision (on connect, and after every change). */
  | { t: 'agentMessages'; list: AgentMessage[] }
  /** The messages the board shows on its agents, apart from those that wait for the owner; sent before `agentMessages`. */
  | { t: 'agentMail'; list: AgentMail[] }
  /** The rules that let two spaces message each other without asking (on connect, and after every change). */
  | { t: 'agentRules'; rules: AgentRule[] }
  /** The agents' launches waiting for the owner's decision (on connect, and after every change). */
  | { t: 'agentLaunches'; list: AgentLaunch[] }
  /** The team permissions in force (on connect, and after every change). */
  | { t: 'agentTeams'; teams: AgentTeam[] }
  /** The notes of the five scratchpads (on connect, and after every change). */
  | { t: 'scratchpads'; pads: Scratchpads }
  /** The scheduled messages, pending and the results of the last 7 days (on connect, and after every change). */
  | { t: 'scheduled'; list: ScheduledMessage[] }
  /** The automations, as the panel connects and on each change of one of them or of its runs. */
  | { t: 'automations'; list: AutomationInfo[] }
  /** The tasks of the «Agentes» board, in the order they were added (on connect, and after every change). */
  /** `now`: the hub's time, by which a device reads the times of the tasks by its own clock. */
  | { t: 'tasks'; tasks: BoardTask[]; now: number }
  /** code: what kind of failure, when the panel can do something about it ('needsLogin'). */
  | { t: 'result'; id: number; ok: boolean; error?: string; code?: string; data?: unknown };

/** A note of a scratchpad: plain text to paste into a pane later. */
export interface ScratchpadNote {
  id: string;
  text: string;
  /** Stays in its scratchpad when pasted (an unpinned note is removed). */
  pinned: boolean;
  /** The window the panel showed when the note was added; absent when it showed none, and on notes saved before. */
  origin?: ScratchpadNoteOrigin;
}

/**
 * Where a note was added, as the hub saw that window then: the ids, to find it again
 * while it is open, and the names, to show it once it is closed.
 */
export interface ScratchpadNoteOrigin {
  host: string;
  window: string; // @3
  hostName: string;
  session: string;
  /** The session's id and creation time: the window is still the note's while it is in that session, renamed or not. */
  sessionId: string;
  sessionCreated: number;
  index: number;
  name: string;
}

/** The five scratchpads by storage position (blue, green, orange, yellow, purple), each with its notes in order. */
export type Scratchpads = [ScratchpadNote[], ScratchpadNote[], ScratchpadNote[], ScratchpadNote[], ScratchpadNote[]];

/** Body of POST /api/scratchpads/notes: a new note at the end of scratchpad `pad` (its storage position, 0..4). Answers { id }. */
export interface ScratchpadAddRequest {
  pad: number;
  text: string;
  /** The ids of the window the panel shows; the hub stores its names with the note, or nothing when it does not know it. */
  origin?: { host: string; window: string };
}

/** Body of POST /api/scratchpads/notes/:id: its new text (empty removes it) and/or whether it is pinned. */
export interface ScratchpadEditRequest {
  text?: string;
  pinned?: boolean;
}

/** Body of POST /api/scratchpads/notes/:id/paste: the pane it is typed into, without Enter. */
export interface ScratchpadPasteRequest {
  host: string;
  pane: string;
}

/** Body of POST /api/notify, sent by tmux-window-title.sh on each host. */
export interface NotifyRequest {
  host: string;
  pane: string;
  /**
   * What the pane's agent is at. `task-done` is no alert and changes nothing: the command of an
   * older kit, which the hub answers with `{ done: false }`.
   */
  state: 'question' | 'attention' | 'done' | 'task-done';
  title?: string;
  message?: string;
  viewed?: boolean;
}

/** Payload of a Web Push message, read by web/public/sw.js. */
export interface PushPayload {
  title: string;
  body: string;
  tag: string;
  url: string;
  /** Answer buttons for a Claude choice menu: the service worker posts them to /api/respond. */
  actions?: { action: string; title: string }[];
  /** `fingerprint`: the hub's SHA-256 of the whole menu on screen, which /api/respond compares before typing. */
  respond?: { host: string; pane: string; fingerprint: string };
  /** An agent's message waiting for the owner: the service worker posts its buttons to /api/agent-messages/<id>/decide. */
  agentMessage?: { id: number };
  /** The hub's time of a notice that closes once resolved; one without it stays until the owner dismisses it. */
  at?: number;
}

/**
 * The Web Push message that shows nothing: the service worker closes the notices of the tag `close`
 * whose `at` is not newer than this one.
 */
export interface PushClose {
  close: string;
  at: number;
}

/**
 * Body of POST /api/push/gone: the browser subscribed at `endpoint` no longer shows the notice of `tag`
 * sent at `at` (nor an older one), so it needs no closing push.
 */
export interface PushGoneRequest {
  endpoint: string;
  tag: string;
  at: number;
}

/** Body of POST /api/respond: pick an option of a choice menu from a notification. */
export interface RespondRequest {
  host: string;
  pane: string;
  key: string;
  /** The `respond.fingerprint` of the push, untouched. */
  fingerprint: string;
}

/**
 * When an automation runs: at times of its own that repeat (shared/schedule.ts), `once` at a moment
 * (epoch milliseconds), or `limits`: `hours` before the weekly limit of its machine's Claude account
 * resets, while more than `left` % of it remains.
 */
export type AutomationSchedule = Schedule | { kind: 'once'; at: number } | { kind: 'limits'; hours: number; left: number };

/** What every automation has, whatever it does. */
interface AutomationBase {
  id: string;
  name: string;
  enabled: boolean;
  host: string;
  /** What is launched or written. */
  prompt: string;
  schedule: AutomationSchedule;
  /** Set by the hub as a repeating automation is saved to run once (epoch ms): only a run since then finishes it. */
  onceSince?: number;
  /** Set by the hub: the keys of the last 10 weekly windows the schedule of the limits ran in (windowKey). */
  ranIn?: string[];
}

/** A prompt the hub launches as a new agent, on a schedule. One stored with no `does` is one of these. */
export interface LaunchAutomation extends AutomationBase {
  does?: 'launch';
  /** An added folder (or `sub`, one inside a folder with subfolders): a new window in its space. */
  target: { folder: string; sub?: string };
  /** Each run in a new worktree, «<name>-<date>». */
  worktree: boolean;
  /** The branch of `origin` each run's worktree starts from; missing: each run launches without one (ExtLaunchRequest.base). */
  base?: string;
  skipPermissions: boolean;
  /** The agent each run launches: an automation saved before agents were chosen launches Claude Code. */
  agent: AgentId;
  /** Once a run has launched, the windows of the earlier ones that have nothing left to see are closed. Missing: no. */
  closeEarlier?: boolean;
}

/** A text the hub writes to an agent that is already open, on a schedule. */
export interface MessageAutomation extends AutomationBase {
  does: 'message';
  /** The agent it writes to, followed as its window is renamed, moved or closed; `host` is its machine. */
  to: AgentRef;
}

export type Automation = LaunchAutomation | MessageAutomation;

/** The sender of the message an automation writes to an agent, in place of an `AgentRef`. */
export interface AutomationSender {
  /** The automation's id. */
  automation: string;
  name: string;
}

/** Who a message is from: an agent, or an automation of the owner, which nobody can answer. */
export type MessageSender = AgentRef | AutomationSender;

/** One run of an automation. */
export interface AutomationRun {
  /** Epoch milliseconds. */
  at: number;
  /**
   * launching: its agent is starting, or its message is being handed over; launched; sending: the
   * message waits for its agent to take it; sent; skipped: the previous run was still at it;
   * error: it could not launch or deliver.
   */
  status: 'launching' | 'launched' | 'skipped' | 'error' | 'sending' | 'sent';
  /** Ran from «Ejecutar ahora». */
  manual?: boolean;
  /** A one-off that ran after its time, because the hub was stopped then. */
  late?: boolean;
  /** skipped or error: why. */
  message?: string;
  /** launched: what to tell of its launch, such as that twb has not recognised the agent (ExtLaunchResult.notice). */
  notice?: string;
  /** sending, sent or error of a message: the id of its AgentMessage. */
  messageId?: number;
  /** A later run closed its window. */
  closed?: true;
  /** A later run left its window open: why, in Spanish. */
  kept?: string;
  /** The machine its window was opened on, kept once the line that starts the agent is typed there. */
  host?: string;
  /** The pid of that machine's tmux server then, since each server counts its own windows and panes; null when tmux did not say. */
  serverPid?: number | null;
  session?: string;
  window?: string;
  pane?: string;
  worktree?: string;
  /** The folder its launch opened it in: a linked worktree that holds it is the owner's, never deleted with the window. */
  folder?: string;
}

/** A prompt the hub launches once, at `at` (the right panel's «Programados»). */
export interface ScheduledMessage {
  id: string;
  name: string;
  host: string;
  /** An added folder (or `sub`, one inside a folder with subfolders): a new window in its space. */
  target: { folder: string; sub?: string };
  prompt: string;
  /** In a new worktree, «<name>-<planned date>». */
  worktree: boolean;
  /** The branch of `origin` the worktree starts from (ExtLaunchRequest.base). */
  base?: string;
  skipPermissions: boolean;
  /** The agent it launches: a message saved before agents were chosen launches Claude Code. */
  agent: AgentId;
  /** When it launches, epoch milliseconds. */
  at: number;
  /** pending; launching: the hub started launching it; launched; error: it could not launch. */
  status: 'pending' | 'launching' | 'launched' | 'error';
  /** launched or error: when it ran, epoch milliseconds. */
  ranAt?: number;
  /** It launched after its time, because the hub was stopped at `at`. */
  late?: boolean;
  /** error: why. */
  message?: string;
  /** launched: what to tell of its launch (ExtLaunchResult.notice). */
  notice?: string;
  session?: string;
  window?: string;
  pane?: string;
  /** The worktree it launched in. */
  worktreeName?: string;
}

/** POST /api/scheduled: a new one (no id), or a change to a pending one. */
export type ScheduledMessageInput = Pick<ScheduledMessage, 'name' | 'host' | 'target' | 'prompt' | 'worktree' | 'base' | 'skipPermissions' | 'at'> & { id?: string; agent?: AgentId };

/**
 * Why an automation of the limits does not run yet: its machine is not connected (away), the agent
 * of its earlier run is at work (working), the account's limit is not known (unknown), its reset
 * is still too far (early), too little is left (spent), or it already ran in this window (ran).
 */
export type LimitsWait = 'away' | 'working' | 'unknown' | 'early' | 'spent' | 'ran';

/** What the panel shows of an automation of the limits. */
export interface AutomationLimits {
  /** When the weekly limit of its account resets, epoch milliseconds; missing when not known. */
  reset?: number;
  /** The % of it that is left; missing when not known. */
  left?: number;
  /** Missing when nothing holds it back. */
  waiting?: LimitsWait;
}

/** POST /api/automations/:id/enabled: pauses or resumes one. */
export interface AutomationEnabledRequest {
  enabled: boolean;
}

/** GET /api/automations and the message `automations`: each one, with its next run and its last ones (newest first). */
export type AutomationInfo = Automation & {
  /** Epoch milliseconds; null when disabled, with no time to come, or waiting for the limits. */
  nextRun: number | null;
  runs: AutomationRun[];
  /** Only with the schedule of the limits. */
  limits?: AutomationLimits;
};

/** «Ficheros cambiados»: since HEAD (what has no commit yet), or since the branch left the one it started from (else the main one). */
export type GitDiffMode = 'head' | 'branch';

/** A changed file: M modified, A added, D deleted, R renamed (from), ? untracked, U in conflict. */
export interface GitChange {
  /** Relative to the repo's root. */
  path: string;
  status: 'M' | 'A' | 'D' | 'R' | '?' | 'U';
  from?: string;
}

/** GET /api/git/stat: how much a window's repo changed since HEAD (null: not in a repo). */
export interface GitStat {
  /**
   * What it counts: the whole branch on any branch but the one it is compared with (the
   * main one, on a branch with no creation note), else what has no commit yet.
   */
  mode: GitDiffMode;
  /**
   * The branch it is compared with (branch mode): the one the current branch was created
   * from, as git noted it, else the repo's main branch.
   */
  base?: string;
  added: number;
  removed: number;
  files: number;
}

/**
 * GET /api/git/changes: the repo a pane is in and its changed files. Its optional `base`
 * parameter names a branch of origin to compare with in branch mode, instead of `defaultBase`.
 */
export interface GitChanges {
  root: string;
  branch: string;
  mode: GitDiffMode;
  /** The branch it is compared with, and the commit where they part (branch mode). */
  base?: { ref: string; commit: string };
  /**
   * What branch mode compares with when no branch is asked: the branch the current one
   * was created from, as git noted it, else the repo's main branch.
   */
  defaultBase?: string;
  /** The branches of origin the machine knows, without `origin/`, to compare with instead. */
  branches: string[];
  files: GitChange[];
}

/**
 * GET /api/files/list (`host`, `window`, `pane`): every file under the folder of a window's
 * pane, for the search's «Ficheros». In a repository, its tracked and new files, never an
 * ignored one; elsewhere, the folder's files without hidden entries nor node_modules.
 */
export interface FileList {
  /** Where the paths hang from, absolute: the repository's top folder, else the pane's folder. */
  root: string;
  /** Paths from `root`, in no particular order, at most 20 000. */
  files: string[];
  /** Some files are left out: there are more than the hub lists. */
  truncated: boolean;
}

/**
 * What happened, for the panel's «Actividad»: a Claude asked, wanted permission or
 * finished (and how long it worked), a task was launched (from where), an automation
 * was skipped or failed, a scheduled message failed, the hub switched a machine's
 * Claude account on its own (or could not), or warned that a machine's Gemini account
 * is near its limits, or the worktree of a closed window was deleted or could not be.
 */
export interface ActivityEvent {
  id: number;
  /** Epoch milliseconds. */
  at: number;
  kind: 'question' | 'attention' | 'done' | 'launch' | 'skipped' | 'error' | 'account' | 'message' | 'worktree' | 'agentLaunch';
  /** agentLaunch: an agent's launch that opened its window, was rejected, expired or failed (host is where it was launched). */
  agentLaunch?: ActivityAgentLaunch;
  /** worktree: the deletion of a closed window's worktree (window and pane are gone, so only the names come). */
  worktree?: ActivityWorktree;
  /** message: an agent's message that reached its end (host, window and pane are its receiver's). */
  message?: ActivityMessage;
  /** account: what the automatic account switch did on the machine, or the Gemini account's warning. */
  account?: ActivityAccount;
  host: string;
  hostName: string;
  /** The space's name. */
  space?: string;
  window?: string;
  windowName?: string;
  pane?: string;
  /** done: how long it had been working (ms), when the hub saw it start. */
  worked?: number;
  /** launch: where the task came from. */
  source?: 'trello' | 'extension' | 'automation' | 'scheduled' | 'panel' | 'board';
  /** launch: the worktree (or, from an automation or a scheduled message, its name); skipped and error: why (windowName is the automation's or the scheduled message's name); worktree: why it was not deleted. */
  text?: string;
}

/** A worktree the hub was asked to delete when its window closed. */
export interface ActivityWorktree {
  path: string;
  name: string;
  /** Missing on a detached commit. */
  branch?: string;
  removed: boolean;
  /** git deleted the worktree and left its branch, which has commits origin does not. Missing when a hook deleted it. */
  branchKept?: boolean;
}

/**
 * What happened to a machine's account, with the accounts' aliases at the time. A Claude Code
 * account (no `agent`) is the automatic account switch: `to` without `error`, the machine
 * went from `from` to `to`; no `to`, no account had margin and it stayed on `from`; `error`,
 * the switch to `to` failed. A Gemini account (`agent: 'agy'`) is never switched by the hub.
 * With `restart` it says the owner's switch of the machine to `to` (from `from`) waits only for
 * the owner to restart the machine's agy, and carries no limit. Without it, it is a warning: the
 * machine is still on `from`, past a threshold of `geminiWarning`, and `suggest` is the Gemini
 * account with most margin (absent when none has any), which the panel offers to switch the
 * machine to. `limit` is the limit of `from` that was passed (a Gemini account's 5-hour bucket is
 * `fiveHour`, its weekly one `sevenDay`) and `pct` how far it was used: both absent from a
 * `restart` entry (see `ActivityAccountLimit`).
 */
export interface ActivityAccount {
  /** The agent of the account; absent: Claude Code, as before Antigravity's accounts. */
  agent?: AgentId;
  from: string;
  to?: string;
  /** agy: the account to suggest, by id (`agy:<email>`) and alias. */
  suggest?: { id: string; alias: string };
  /** agy: the switch to `to` is written on the machine and its agy can be restarted on it: the panel offers «Reiniciar agy». */
  restart?: boolean;
  limit?: UsageLimit;
  pct?: number;
  error?: string;
}

/** An `ActivityAccount` that says how far a limit was used: Claude Code's automatic switch and a Gemini warning, never a `restart` entry. */
export type ActivityAccountLimit = ActivityAccount & { limit: UsageLimit; pct: number };

// ---------------------------------------------------------------- agents' messages

/**
 * One end of an agent's message: a pane that runs an agent, with the names the hub saw when it
 * took the message, so the panel can show it after the pane closed. The receiver may be a window
 * that is not open yet, which twb opens once the message is accepted: it has no window nor pane
 * until then.
 */
export interface AgentRef {
  host: string;
  hostName: string;
  /** The space's (tmux session's) name. */
  space: string;
  /** null while the window is not open. */
  window: string | null;
  windowName: string;
  /** null while the window is not open. */
  pane: string | null;
  /** The agent that ran in the pane then; missing for a window never open, and in a message stored before Antigravity, which was between Claude Code panes. */
  agent?: AgentId;
  /** The pid of the machine's tmux server then: a pane id names a pane only on the server that gave it. */
  serverPid: number | null;
  /**
   * Its window is gone, or its ids were emptied: the tmux server that had it and the highest window
   * id open in the first reading without it, never below its own, or its own when the ids were
   * emptied before any reading saw it gone. On that server only a window of its name opened later,
   * with a higher id, takes its place.
   */
  closed?: { serverPid: number | null; window: string };
  /** Another window of its space had its name and ran an agent: after a restart of tmux its name decides nothing. */
  namesake?: true;
  /** The linked worktree its agent was last seen working in: where twb opens its window again. */
  worktree?: WorktreeAt;
}

/**
 * Where an agent's message is: waiting for the owner (pending), accepted and not yet delivered
 * (its receiver asks its owner something or shows no input box), being pasted (delivering), or
 * ended: delivered, rejected, expired or undeliverable (failed).
 */
export type AgentMessageStatus = 'pending' | 'accepted' | 'delivering' | 'delivered' | 'rejected' | 'expired' | 'failed';

/**
 * What the owner does with a waiting message or launch: «Aceptar», «Rechazar», «Permitir siempre»
 * (a message to an open window) or «Permitir a su equipo» (a launch, or a message that opens a
 * window), which gives the sender the team permission (AgentTeam).
 */
export type AgentDecision = 'accept' | 'reject' | 'always' | 'team';

/** Where the notice to the sender of a rejected, expired or undeliverable message is. */
export type AgentNoticeStatus = 'pending' | 'delivering' | 'delivered' | 'dropped';

/** What accepting a message makes twb open: a window that never was (new), or one that closed (again). */
export type AgentWindowOpening = 'new' | 'again';

/**
 * Why an accepted message could not be delivered: its receiver's window runs no agent, or more
 * than one does; twb could not open the window, or its agent did not start; typing into it
 * failed; the window twb opened for it closed (it opens one per message at most); or tmux
 * restarted and another agent had its receiver's name, so that none is chosen.
 */
export type AgentFailure = 'no-agent' | 'several' | 'not-opened' | 'not-started' | 'not-typed' | 'closed' | 'unsure';

/** Where the window twb opened for a message started. */
export interface AgentOpenedIn {
  /** Its folder, an absolute path. */
  folder: string;
  /**
   * For an agent that closed in a worktree: `its`, it is that one; `gone`, that one is there no
   * longer; `not-added`, that one is of no folder the owner added, and nobody was asked. Missing
   * when none was known.
   */
  worktree?: 'its' | 'gone' | 'not-added';
  /** That worktree, when it is not `its`: the window is still the one of that agent. */
  left?: WorktreeAt;
  /** `its`: the other agents open in that worktree then, each as a header names it. */
  others?: string[];
}

/** A message from one agent (a pane running it) to another, carried by the hub. */
export interface AgentMessage {
  id: number;
  /** When the hub took it (epoch ms). */
  at: number;
  from: MessageSender;
  to: AgentRef;
  text: string;
  /** The message it answers, when sent with «twb-agent.sh reply». */
  replyTo?: number;
  status: AgentMessageStatus;
  /**
   * Who accepted it: the owner, a rule between the two spaces or the team permission. `automation`
   * for the message of one, accepted as it is added: the owner set it up.
   */
  by?: 'owner' | 'rule' | 'team' | 'automation';
  /** When the owner (or a rule, or the team permission) decided (epoch ms). */
  decidedAt?: number;
  /** accepted under the team permission: why twb does not open its window yet, in Spanish. */
  waiting?: string;
  /** When it reached its end (delivered, rejected, expired, failed). */
  endedAt?: number;
  /** expired, failed: why, in Spanish, for the panel. */
  reason?: string;
  /** failed: the cause, for the notice to its sender; missing in a message stored before the hub kept it. */
  failure?: AgentFailure;
  /** The receiver's window was not open when the hub took or checked the message: what accepting it opens, or opened. */
  opens?: AgentWindowOpening;
  /** When twb started to open the receiver's window (epoch ms), saved right before it does; missing while it has not. */
  openedAt?: number;
  /** Where that window started, saved with its ids. */
  openedIn?: AgentOpenedIn;
  /**
   * The message is the prompt of the agent started in the window opened for it, saved right before
   * its line is typed: it is never pasted. Accepted until that agent is seen to take it.
   */
  prompted?: boolean;
  /** rejected, expired, failed: the notice from twb to its sender. */
  notice?: AgentNoticeStatus;
}

/**
 * A message as the board shows it on its agents: one accepted and not delivered yet, or the last
 * one delivered to its receiver's window (shared/board-messages.ts boardMail).
 */
export interface AgentMail {
  id: number;
  /** When the hub took it (epoch ms). */
  at: number;
  /** When it was accepted (epoch ms). */
  decidedAt?: number;
  /** When it was delivered (epoch ms). */
  endedAt?: number;
  from: MessageSender;
  to: AgentRef;
  /** The message it answers. */
  replyTo?: number;
  /** The receiver's window is being opened for it, or was. */
  opens?: AgentWindowOpening;
  /** Why twb does not open that window yet, in Spanish. */
  waiting?: string;
  status: 'accepted' | 'delivering' | 'delivered';
  /** Its text without format marks, its first 400 characters. */
  text: string;
  /** There is more text than `text`: the whole of it is in the conversation. */
  cut?: true;
}

/** Answer of `GET /api/tasks/:id/messages`: every message the hub keeps with that card at one end, whole, the oldest first. */
export interface AgentConversation {
  messages: AgentMessage[];
}

/** A space of a machine: one side of a rule. */
export interface AgentSpace {
  host: string;
  space: string;
}

/** «Permitir siempre»: messages between any pane of `a` and any pane of `b`, either way, are accepted without asking. */
export interface AgentRule {
  id: string;
  a: AgentSpace;
  b: AgentSpace;
  createdAt: number;
}

/** An activity event's message: both ends' names and what became of it. */
export interface ActivityMessage {
  id: number;
  from: Pick<AgentRef, 'hostName' | 'space' | 'windowName'>;
  to: Pick<AgentRef, 'hostName' | 'space' | 'windowName'>;
  outcome: 'delivered' | 'rejected' | 'expired' | 'failed';
  by?: 'owner' | 'rule' | 'team';
  /** Only when twb opened the receiver's window for it. */
  opened?: AgentWindowOpening;
}

/** An agent another agent can message, as `GET /api/agents` lists it. */
export interface AgentInfo {
  /** What `twb-agent.sh send` takes: `<machine id>:%<pane>`. */
  address: string;
  host: string;
  hostName: string;
  space: string;
  windowName: string;
  pane: string;
  /** The agent that runs in the pane, by its name for people: «Claude Code», «Antigravity», «GitHub Copilot CLI». */
  agent: string;
  state: PaneState | null;
  /**
   * Its window's number in the panel's list, «4.3»: the space's there and the window's index in tmux,
   * always with the window. Missing when its machine does not answer.
   */
  num?: string;
  /** The caller opened it, and its card is still on the board. */
  openedByYou?: true;
  /** One the caller opened whose machine does not answer: what its card knows of it, and no state. */
  unreachable?: true;
}

/**
 * Answer of `GET /api/agents`: the agent panes (Claude Code, Antigravity, Copilot CLI) of the
 * connected machines but the caller's own, and the open sessions of each of those machines, where
 * a window can be named for a message.
 */
export interface AgentList {
  agents: AgentInfo[];
  /** `spaceNums` holds each session's number in the panel's list, in the order of `spaces`. */
  machines: { host: string; hostName: string; spaces: string[]; spaceNums: number[] }[];
  /** The number of the caller's window, «2.3»; missing when the hub does not see it. */
  you?: string;
}

/** A receiver named by its session and window, open or not: `machine` is the id `twb-agent.sh list` prints. */
export interface AgentTarget {
  machine: string;
  session: string;
  window: string;
}

/**
 * Body of `POST /api/agents/messages`: the sending pane of the token's machine, the receiver (its
 * address, its number in the panel's list as `AgentInfo.num` or a space's alone when it has one
 * window, or its session and window) and the text.
 */
export interface AgentSendRequest {
  from: string;
  to: string | AgentTarget;
  text: string;
}

/** Body of `POST /api/agents/messages/:id/reply`: the pane the message was delivered to, and the text. */
export interface AgentReplyRequest {
  from: string;
  text: string;
}

/** One end of a message as the answers to the kit name it. */
export interface AgentEnd {
  host: string;
  hostName: string;
  space: string;
  windowName: string;
  /** `<machine id>:%<pane>`, or null while the window is not open. */
  address: string | null;
  /** The agent, by its name for people; missing while the window is not open and none is known. */
  agent?: string;
}

/**
 * Answer of a send or a reply: the new message, whether it waits for the owner or a rule accepted
 * it, its two ends and what twb does with the receiver's window.
 */
export interface AgentSendResult {
  id: number;
  status: AgentMessageStatus;
  from: AgentEnd;
  to: AgentEnd;
  /** What accepting the message opens, or opened; missing when its receiver's window is open. */
  opens?: AgentWindowOpening;
  /** twb already opened the window. */
  opened?: boolean;
  /** The window is still to open again: the worktree where the agent that closed worked, which it starts in if that is still there. */
  worktree?: string;
  /** opened: the folder the window started in. */
  folder?: string;
  /** `team`: the team permission let it through, with no rule of the owner. */
  by?: 'team';
  /** Accepted under the team permission: why twb does not open its window yet, in English. */
  waiting?: string;
}

/** Answer of `GET /api/agents/messages/:id`. */
export interface AgentStatusResult extends AgentSendResult {
  /** expired, failed: why, in Spanish. */
  reason?: string;
}

/**
 * Where an agent's launch is: waiting for the owner (pending), accepted and a task of the board
 * not launched yet, its window opened (launched), or ended with nothing opened: rejected,
 * expired, failed, or removed by the owner from the queue.
 */
export type AgentLaunchStatus = 'pending' | 'accepted' | 'launched' | 'rejected' | 'expired' | 'failed' | 'removed';

/**
 * An agent's launch of another agent (dataDir/agent-launches.json). Its ids come from the same
 * counter as the messages', so `status`, `reply` and the owner's decision take one number with one
 * meaning. Once accepted, its task holds what happens to it.
 */
export interface AgentLaunch {
  id: number;
  /** When the hub took it (epoch ms). */
  at: number;
  /** The launching agent. */
  from: AgentRef;
  /** The machine it launches on, chosen already when it asked for `auto`. */
  host: string;
  hostName: string;
  /** The folder by the name `twb-agent.sh machines` prints: «shop», or «projects/shop». */
  folder: string;
  target: TaskTarget;
  /**
   * The session the window was asked to open in, when the launch named a space: it opens there while
   * it is open, and in the folder's own space once it has closed. Once launched, the session it
   * opened in.
   */
  space?: string;
  title: string;
  prompt: string;
  worktree?: string;
  base?: string;
  agent: AgentId;
  status: AgentLaunchStatus;
  /** Who accepted it. */
  by?: 'owner' | 'team';
  decidedAt?: number;
  /** When it reached its end (launched, rejected, expired, failed, removed). */
  endedAt?: number;
  /** The id of its task, once accepted. */
  task?: string;
  /** The window opened for it, once launched: the pane that may `reply` to it. */
  window?: TaskWindow;
  /** failed: why, in Spanish. */
  reason?: string;
  /** The notice from twb to the launching agent: of one rejected, expired, failed or removed, or launched after it failed. */
  notice?: AgentNoticeStatus;
  /** It failed and the owner retried it: once it opens, its agent is told. */
  failedBefore?: true;
  /** Asked with `auto`: what its machine had when twb chose it, for the card to say why. */
  chosen?: { running: number; waiting: number; limit: number; cpu?: number; mem?: number };
}

/**
 * The team permission of an orchestrator (dataDir/agent-teams.json): twb accepts, without asking,
 * its launches and openings in the owner's folders and the messages between it and the agents it
 * opened (shared/agent-messages.ts teamAllows). It names one window of one tmux server.
 */
export interface AgentTeam {
  id: string;
  host: string;
  serverPid: number;
  window: string;
  /** The orchestrator's card, when it had one. */
  task?: string;
  /** For «Ajustes › Mensajes entre agentes», as they were when it was given. */
  names: { hostName: string; space: string; windowName: string };
  createdAt: number;
}

/** An activity event's launch: who launched what, and what became of it (the event names the machine). */
export interface ActivityAgentLaunch {
  id: number;
  title: string;
  folder: string;
  from: Pick<AgentRef, 'hostName' | 'space' | 'windowName'>;
  outcome: 'launched' | 'rejected' | 'expired' | 'failed';
  by?: 'owner' | 'team';
  /** failed: why, in Spanish. */
  reason?: string;
}

/**
 * Body of `POST /api/agents/launches`: the launching pane of the token's machine, where, the new
 * window's title and its prompt. Where is a machine (its id, or `auto` for the best one) and the
 * folder by name, or else the number of a space in the panel's list («3»). There is no way to skip
 * permissions: the hub refuses a request that asks for it.
 */
export type AgentLaunchRequest = ({ machine: string; folder: string; space?: never } | { space: string; machine?: never; folder?: never }) & {
  from: string;
  title: string;
  prompt: string;
  /** A new git worktree of this name, and the branch of origin it starts from. */
  worktree?: string;
  base?: string;
  /** The machine's default agent when missing. */
  agent?: AgentId;
}

/** Answer of `POST /api/agents/launches`, and of `GET /api/agents/messages/:id` for a launch's id. */
export interface AgentLaunchResult {
  /** Tells a launch from a message in the answer of `GET /api/agents/messages/:id`. */
  kind: 'launch';
  id: number;
  status: AgentLaunchStatus;
  /** What became of it, in English, as twb-agent.sh prints it (launchStateText). */
  state: string;
  host: string;
  hostName: string;
  folder: string;
  /** The session it was asked to open in, when the launch named a space; once launched, the one it opened in. */
  space?: string;
  /** `<machine id>:%<pane>` of the launched agent; null until it has a window. */
  address: string | null;
  /** Asked with `auto`: why this machine, in English. */
  why?: string;
}

/** A machine as `GET /api/agents/machines` lists it. */
export interface AgentMachine {
  /** What `twb-agent.sh launch` takes. */
  host: string;
  hostName: string;
  /** Its folders by name, never by path, each with its repository when known. */
  folders: { name: string; repo?: string }[];
  /** The agents it has. */
  agents: AgentId[];
  /** Its tasks running, those waiting (queued, and launches the owner has not decided) and its limit. */
  running: number;
  waiting: number;
  limit: number;
  /** Share of its CPU and memory in use, 0–100; missing when not known. */
  cpu?: number;
  mem?: number;
  /** Why a launch there would wait or cannot be taken now, in English. */
  why?: string;
}

/** Answer of `GET /api/agents/machines` (with `?folder=`, only those that have it): the best machine first. */
export interface AgentMachines {
  machines: AgentMachine[];
}

/** Body of `POST /api/agent-messages/:id/decide`, from a notification's button. */
export interface AgentDecideRequest {
  decision: 'accept' | 'reject';
}

/** What an access token lets its client do: read, or read and write (Settings › Tokens de acceso). */
export type AccessLevel = 'read' | 'write';

/** An access token as the list shows it: never the token nor its hash. */
export interface AccessToken {
  id: string;
  name: string;
  access: AccessLevel;
  /** Epoch milliseconds. */
  createdAt: number;
  /** Epoch milliseconds of its last use; absent while it has none. */
  lastUsedAt?: number;
}
