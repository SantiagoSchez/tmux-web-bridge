import { EventEmitter } from 'node:events';
import { agentById, agentByProcess } from '../../shared/agents.js';
import { type GeminiQuotaReading, parseAgentQuota } from '../../shared/gemini.js';
import { bySpaceOrder } from '../../shared/list-order.js';
import { stateAgent } from '../../shared/mascots.js';
import type { HostInfo, PaneInfo, PaneState, RateLimits, SessionInfo, WindowInfo } from '../../shared/types.js';
import { mostUrgent } from '../../shared/window-details.js';
import type { Config, HostConfig } from './config.js';
import { TmuxError, TmuxExec } from './exec.js';
import { GitScanner } from './git.js';
import { holdPermissions } from './host-permission.js';
import { kitAtLeast, kitVersionScript } from './kit.js';
import { missingEnvironment, setEnvironment, warnEnvironment } from './tmux-env.js';

/**
 * Prefix of the grouped sessions opened by web terminals (hidden from the tree).
 * The host kit matches it too: host-kit/tmux-spaces.sh leaves these sessions out of the
 * spaces, and host-kit/tmux-window-title.sh does not count their clients as you looking
 * at a pane. Changing it needs both scripts changed and a kit release.
 */
export const WEB_SESSION_PREFIX = '_tw-';

/**
 * How long a host that stops answering keeps showing what it had open. Past a short
 * blip it is no longer known: a machine switched off would keep spaces that cannot be
 * opened or closed.
 */
const OFFLINE_GRACE_MS = 60_000;
/** How long the kit's version read from its clone holds, for a machine without tmux running. */
const CLONE_KIT_MS = 5 * 60_000;
/** How long refreshSoon() waits after its last call: a keyboard's resizes, and tmux applying them. */
const REFRESH_SOON_MS = 150;

const SEP = '\x1f';
/** The fields of the poll's list-panes, in order (@name_auto: the kit marks a window title it asked Claude for;
 *  automatic-rename: the window option, 1 while tmux names the window, empty on a tmux whose formats cannot read it). */
export const FIELDS = [
  'session_id', 'session_name', '@space_num', '@space_icon', 'session_attached', 'session_created',
  // A grouped session's group and the names of its sessions, comma separated (see mixedSpaces).
  'session_group', 'session_group_list',
  'window_id', 'window_index', 'window_name', 'window_active', '@win_icon', '@win_state', '@name_pinned', '@name_auto', 'automatic-rename', '@twb_temp',
  'window_bell_flag', 'window_activity_flag', 'window_zoomed_flag',
  'pane_id', 'pane_index', 'pane_active', 'pane_current_command', 'pane_current_path', 'pane_title',
  '@pane_icon', 'pane_width', 'pane_height', 'pane_left', 'pane_top', 'pane_dead', 'pane_in_mode',
  // What the kit publishes of the pane's agent: which one it marks the pane with (see
  // PaneInfo.agentMark), its account, its conversation and the folder it works in.
  '@agent', '@agent_account', '@agent_session', '@agent_cwd',
  // Global options, the same on every row: the agent's usage limits from the statusline (Claude Code's
  // @agent_rate_limits, agy's Gemini quota @agent_quota),
  // the version of the host-kit (its tmux.conf sets it), and the hub's settings the kit
  // reads: whether the statusline leaves the limits out, and whether the windows get no title.
  '@agent_rate_limits', '@agent_quota', '@twb_kit_version', '@agent_limits_in_status', '@twb_window_titles_off',
  // The tmux server's pid: a window id names that window only on the server that gave it.
  'pid',
] as const;
const FORMAT = FIELDS.map((f) => `#{${f}}`).join(SEP);

const ICON_STATES: Record<string, PaneState> = {
  '🙋': 'question',
  '💬': 'attention',
  '✅': 'done',
  '🔨': 'busy',
  '🤖': 'idle',
  '📡': 'ssh',
};
const STATES = new Set<string>(Object.values(ICON_STATES));

// An agent's process may set a title of its own (Claude Code's is its version, 2.1.301), or be a node
// that only its pane's title tells apart (Copilot CLI): show it as what it is.
function commandName(cmd: string, title = ''): string {
  return agentByProcess(cmd, title)?.processName ?? cmd;
}

function stateOf(icon: string, explicit = ''): PaneState | null {
  if (STATES.has(explicit)) return explicit as PaneState;
  return ICON_STATES[icon] ?? null;
}

const STATE_ICONS = Object.fromEntries(Object.entries(ICON_STATES).map(([icon, state]) => [state, icon])) as Record<PaneState, string>;

/**
 * A window's state is its most urgent pane's, and a space's its most urgent window's.
 * The host script keeps @win_icon and @space_icon for the tmux bar, but two Claudes
 * changing at once can leave them behind; the panes' own icons are the ground truth.
 * The panel draws that state as the mascot of the agent of the pane (or window) that gave it,
 * the first in tmux's order on a tie; ssh and no state have none.
 */
export function rollUpStates(sessions: SessionInfo[]): void {
  for (const s of sessions) {
    for (const w of s.windows) {
      // A pane-less window (none in practice) keeps what tmux says.
      if (!w.panes.length) continue;
      w.state = mostUrgent(w.panes.map((p) => p.state));
      w.icon = w.state ? STATE_ICONS[w.state] : '';
      const top = w.panes.find((p) => p.state === w.state);
      w.agent = w.state && w.state !== 'ssh' && top ? stateAgent(top) : undefined;
    }
    const top = mostUrgent(s.windows.map((w) => w.state));
    s.icon = top ? STATE_ICONS[top] : '';
    s.agent = top ? s.windows.find((w) => w.state === top)?.agent : undefined;
  }
}

/** Context of a pane, for notifications. */
export interface PaneContext {
  host: HostMonitor;
  session: SessionInfo;
  window: WindowInfo;
  pane: PaneInfo;
}

export interface PaneTransition extends PaneContext {
  from: PaneState | null;
  to: PaneState | null;
}

interface WebSessionRow {
  name: string;
  attached: number;
  created: number;
}

/**
 * "pct5h reset5h pct7d reset7d updated account;..." (see host-kit/statusline.sh), one
 * entry per account; older statuslines publish a single one without the account.
 * That one is stale once the host's statusline publishes the new kind (it drops it
 * on its first write anyway).
 */
function parseLimits(raw: string): RateLimits[] {
  const list: (RateLimits & { legacy: boolean })[] = [];
  for (const entry of raw.split(';')) {
    const v = entry.trim().split(/\s+/);
    const n = v.slice(0, 5).map(Number);
    if (v.length < 5 || n.some((x) => !Number.isFinite(x))) continue;
    const account = v[5] && v[5] !== '-' ? v[5] : undefined;
    list.push({ fiveHour: { pct: n[0], resetsAt: n[1] }, sevenDay: { pct: n[2], resetsAt: n[3] }, updatedAt: n[4], account, legacy: v.length === 5 });
  }
  const current = list.some((l) => !l.legacy) ? list.filter((l) => !l.legacy) : list;
  return current.map(({ legacy: _, ...l }) => l);
}

/** The hub's settings each machine's tmux carries as global options, for the kit to read. */
export interface MachineSettings {
  limitsInStatusLine: boolean;
  windowTitles: boolean;
}

/** What a machine's tmux holds of those options; null with no rows (no tmux server to ask). */
export interface HeldOptions {
  /** @agent_limits_in_status */
  limitsInStatus: string | null;
  /** @twb_window_titles_off */
  windowTitlesOff: string | null;
}

/**
 * The tmux commands that put the hub's settings back on a machine: when tmux lost them
 * (restarted) or its own config set them otherwise. Only a 1 turns a feature off, so an
 * unset option is left as it is while the feature is on.
 */
export function globalOptionWrites(want: MachineSettings, held: HeldOptions): string[][] {
  const writes: string[][] = [];
  const keep = (option: string, off: boolean, value: string | null) => {
    if (value !== null && (off ? value !== '1' : value === '1')) writes.push(['set-option', '-gq', option, off ? '1' : '0']);
  };
  keep('@agent_limits_in_status', !want.limitsInStatusLine, held.limitsInStatus);
  keep('@twb_window_titles_off', !want.windowTitles, held.windowTitlesOff);
  return writes;
}

/** A space that shares its tmux group with a session with other windows, which its terminal would show in their place. */
export interface MixedSpace {
  name: string;
  /** Its windows, in their order. */
  windows: string[];
  /** The space of the owner's it is mixed with; null when none with those windows is left. */
  other: string | null;
  /** The names of every session of the machine, the hidden ones too. */
  taken: ReadonlySet<string>;
}

/** A session in a tmux group, a space or a terminal's, with its windows. */
interface GroupMember {
  id: string;
  name: string;
  group: string;
  list: string;
  windows: Set<string>;
}

/**
 * The spaces whose terminal would show another session's windows, by id. A session that joins a group
 * (the panel's terminal) takes the windows of the group's first other session: the first of
 * `session_group_list`, whose names may hold commas themselves. One reading tells a healthy group,
 * whose sessions always have the same windows, from two spaces tied together by their names (see
 * openTerminal).
 */
function mixedSpaces(members: GroupMember[], spaces: SessionInfo[], names: ReadonlySet<string>): Map<string, MixedSpace> {
  const mixed = new Map<string, MixedSpace>();
  const sameWindows = (a: Set<string>, b: Set<string>) => a.size === b.size && [...a].every((w) => b.has(w));
  for (const space of spaces) {
    const own = members.find((m) => m.id === space.id);
    if (!own) continue;
    const group = members.filter((m) => m.group === own.group);
    const [head] = group.filter((m) => own.list === m.name || own.list.startsWith(`${m.name},`)).sort((a, b) => b.name.length - a.name.length);
    if (!head || sameWindows(own.windows, head.windows)) continue;
    // A terminal's session is named to nobody: a space that holds its windows is.
    const other = group.find((m) => !m.name.startsWith(WEB_SESSION_PREFIX) && sameWindows(m.windows, head.windows));
    const owner = head.name.startsWith(WEB_SESSION_PREFIX) ? other : head;
    mixed.set(space.id, { name: space.name, windows: space.windows.map((w) => w.id), other: owner?.name ?? null, taken: names });
  }
  return mixed;
}

interface Parsed extends HeldOptions {
  sessions: SessionInfo[];
  mixed: Map<string, MixedSpace>;
  webSessions: WebSessionRow[];
  limits: RateLimits[];
  quota: GeminiQuotaReading[];
  kit?: string;
  serverPid?: number;
}

/**
 * The first kit that publishes the agent's options (`@agent`, `@agent_cwd`, `@agent_session`, `@agent_account`,
 * `@agent_rate_limits`): the release of the agent provider layer. An older kit never clears them, so on a machine
 * whose kit went back to one, what a newer kit left there is stale.
 */
export const AGENT_KIT = '1.48.0';

/**
 * The first kit whose agy statusline publishes the Gemini quota (`@agent_quota`) and the pane's agy account. An older
 * kit does not clear the option, so on a machine whose kit went back to one, what a newer kit left there is stale.
 */
export const QUOTA_KIT = '1.51.0';

/** Why a machine that has cut its lists short for OFFLINE_GRACE_MS does not answer (see cutShort). */
const CUT_SHORT = 'Tarda demasiado en responder: tmux deja a medias la lista de ventanas';

/** Where a row of the poll's list-panes ends and the next starts: a server's pid, the last field, before a session id. */
const NEXT_ROW = new RegExp(`(?<=${SEP}\\d+)\\n(?=\\$\\d+${SEP})`);

/** A row with all of FIELDS, from its session id to the server's pid. A field can hold line breaks. */
const WHOLE_ROW = new RegExp(`^\\$\\d+(${SEP}[^${SEP}]*){${FIELDS.length - 2}}${SEP}\\d+$`);

/** Where the first row starts. */
const FIRST_ROW = new RegExp(`^\\$\\d+${SEP}`, 'm');

/**
 * Whether tmux left a line of the poll's list-panes unfinished: past 100 ms on one line, which a
 * loaded machine reaches, tmux 3.8 stops expanding its format, so the line ends before some field,
 * or is empty. Rows are not taken by lines, and one starts only after a pid, which no path holds
 * before a line break, as each starts with «/»: a folder's name never passes for a cut.
 *
 * Text before the first row is not tmux's: over SSH, a machine's shell may write before its command
 * runs. Behind such text, a first row left empty is not seen.
 */
function cutShort(output: string): boolean {
  const first = output.search(FIRST_ROW);
  // Empty lines and nothing else where the first row should be: tmux's.
  if (/^\n+$/.test(first < 0 ? output : output.slice(0, first))) return true;
  if (first < 0) return false;
  // The last line break ends the output, it opens no line.
  return output.slice(first).replace(/\n$/, '').split(NEXT_ROW).some((row) => !WHOLE_ROW.test(row));
}

/** Reads the poll's list-panes output (one line per pane, the fields of FIELDS) into the host's tree. */
export function parse(output: string): Parsed {
  let limits: RateLimits[] | null = null;
  let quota: GeminiQuotaReading[] | null = null;
  let kit: string | undefined;
  let limitsInStatus: string | null = null;
  let windowTitlesOff: string | null = null;
  let serverPid: number | undefined;
  const sessions = new Map<string, SessionInfo>();
  const windows = new Map<string, WindowInfo>();
  const webSessions = new Map<string, WebSessionRow>();
  const members = new Map<string, GroupMember>();
  for (const line of output.split('\n')) {
    if (!line) continue;
    const v = line.split(SEP);
    if (v.length < FIELDS.length) continue;
    const r = Object.fromEntries(FIELDS.map((f, i) => [f, v[i]])) as Record<(typeof FIELDS)[number], string>;
    // A kit that says its version and is older than AGENT_KIT leaves the agent's options unread.
    const agentOptions = !r['@twb_kit_version'] || kitAtLeast(r['@twb_kit_version'], AGENT_KIT);
    if (agentOptions) limits ??= parseLimits(r['@agent_rate_limits']);
    if (!r['@twb_kit_version'] || kitAtLeast(r['@twb_kit_version'], QUOTA_KIT)) quota ??= parseAgentQuota(r['@agent_quota']);
    kit ||= r['@twb_kit_version'] || undefined;
    limitsInStatus ??= r['@agent_limits_in_status'];
    windowTitlesOff ??= r['@twb_window_titles_off'];
    serverPid ??= Number(r.pid) || undefined;

    if (r.session_group) {
      let member = members.get(r.session_id);
      if (!member) members.set(r.session_id, (member = { id: r.session_id, name: r.session_name, group: r.session_group, list: r.session_group_list, windows: new Set() }));
      member.windows.add(r.window_id);
    }

    if (r.session_name.startsWith(WEB_SESSION_PREFIX)) {
      webSessions.set(r.session_name, { name: r.session_name, attached: Number(r.session_attached), created: Number(r.session_created) });
      continue;
    }

    let session = sessions.get(r.session_id);
    if (!session) {
      session = {
        id: r.session_id,
        name: r.session_name,
        created: Number(r.session_created),
        num: r['@space_num'] ? Number(r['@space_num']) : null,
        icon: r['@space_icon'],
        attached: Number(r.session_attached),
        windows: [],
      };
      sessions.set(r.session_id, session);
    }
    // A window linked into several sessions is listed once per session.
    const wkey = `${r.session_id}/${r.window_id}`;
    let win = windows.get(wkey);
    if (!win) {
      win = {
        id: r.window_id,
        index: Number(r.window_index),
        name: r.window_name,
        active: r.window_active === '1',
        icon: r['@win_icon'],
        state: stateOf(r['@win_icon'], r['@win_state']),
        // A title the kit asked Claude for is pinned so the kit keeps it, but it is not a name set by hand.
        pinned: r['@name_pinned'] === '1' && r['@name_auto'] !== '1',
        autoName: r['automatic-rename'] === '1',
        temp: r['@twb_temp'] || undefined,
        bell: r.window_bell_flag === '1',
        activity: r.window_activity_flag === '1',
        zoomed: r.window_zoomed_flag === '1',
        panes: [],
      };
      windows.set(wkey, win);
      session.windows.push(win);
    }
    const agent = agentByProcess(r.pane_current_command, r.pane_title)?.id ?? null;
    const agentMark = agentOptions ? agentById(r['@agent'])?.id : undefined;
    win.panes.push({
      id: r.pane_id,
      index: Number(r.pane_index),
      active: r.pane_active === '1',
      command: commandName(r.pane_current_command, r.pane_title),
      agent,
      agentMark,
      // Claude Code's own folder when the kit publishes it: tmux reports the foreground process
      // group's, which is the launching shell's when that shell has no job control.
      path: (agentOptions && r['@agent_cwd']) || r.pane_current_path,
      title: r.pane_title,
      icon: r['@pane_icon'],
      state: stateOf(r['@pane_icon']),
      width: Number(r.pane_width),
      height: Number(r.pane_height),
      left: Number(r.pane_left),
      top: Number(r.pane_top),
      dead: r.pane_dead === '1',
      inMode: r.pane_in_mode === '1',
      account: agentOptions && r['@agent_account'] && r['@agent_account'] !== '-' ? r['@agent_account'] : undefined,
      agentSession: (agentOptions && r['@agent_session']) || undefined,
    });
  }
  const list = [...sessions.values()];
  list.sort(bySpaceOrder);
  for (const s of list) {
    s.windows.sort((a, b) => a.index - b.index);
    for (const w of s.windows) w.panes.sort((a, b) => a.index - b.index);
  }
  rollUpStates(list);
  const mixed = mixedSpaces([...members.values()], list, new Set([...list.map((s) => s.name), ...webSessions.keys()]));
  return { sessions: list, mixed, webSessions: [...webSessions.values()], limits: limits ?? [], quota: quota ?? [], kit, limitsInStatus, windowTitlesOff, serverPid };
}

/**
 * Keeps an up-to-date tree of one host's tmux by polling `list-panes -a`
 * (cheap over a multiplexed SSH connection) and reports changes.
 *
 * Events: 'change' (HostInfo), 'transition' (PaneTransition).
 */
export class HostMonitor extends EventEmitter {
  readonly exec: TmuxExec;
  readonly id: string;
  readonly name: string;
  private info: HostInfo;
  private lastJson = '';
  private timer: NodeJS.Timeout | null = null;
  private stopped = false;
  private failures = 0;
  private offlineSince: number | null = null;
  /** Since when the machine's lists have come cut short (see cutShort), with no whole one between. */
  private cutSince: number | null = null;
  private polling: Promise<void> | null = null;
  /** The poll that follows the running one, shared by every read asked for meanwhile (see refresh). */
  private nextPoll: Promise<void> | null = null;
  /** The read refreshSoon() put off. */
  private soonTimer: NodeJS.Timeout | null = null;
  /** The panes whose permission request the kit told of and no reading has taken (see permissionAsked). */
  private toldAsking = new Set<string>();
  private prefixLoaded = false;
  /** The pid of the tmux server whose environment was last checked (see repairEnvironment). */
  private environmentChecked: number | undefined;
  /** The panes with a permission notice open for that tmux server: the hub knows they waited (index.ts). */
  noticedPanes: (serverPid: number | undefined) => Iterable<string> = () => [];
  /** The panes the last good reading could not tell whether they wait (host-permission.ts). */
  private unread: ReadonlySet<string> = new Set();
  /** The spaces the last good reading found mixed with another (see mixedSpaces), null before the first one; not part of HostInfo: only the terminal asks. */
  private mixed: ReadonlyMap<string, MixedSpace> | null = null;
  /** The kit's version as its clone has it, for while tmux has no panes to publish it (see poll). */
  private cloneKit: { at: number; version?: string } | null = null;
  private readonly git: GitScanner;
  /** Each pane's state and since when (0: it had it when first seen), for PaneInfo.since. */
  private stateSince = new Map<string, { state: PaneState | null; at: number }>();
  /** Web terminal sessions with a live pty on this hub (never reaped). */
  readonly liveWebSessions = new Set<string>();
  /**
   * Whether the Claude statusline shows the 5h/7d limits (the hub's setting). Polling
   * puts @agent_limits_in_status back when tmux lost it (restarted) or its own
   * config set it otherwise (see globalOptionWrites).
   */
  limitsInStatusLine = true;
  /** Whether the kit asks Claude to title its window (the hub's setting), carried as @twb_window_titles_off like the limits. */
  windowTitles = true;

  /** Whether the hub reads the OpenSpec changes of the panes' repositories (the hub's setting); handed to the git scanner. */
  get openspec(): boolean {
    return this.git.changesOn;
  }

  set openspec(on: boolean) {
    this.git.changesOn = on;
  }

  constructor(
    readonly hostConfig: HostConfig,
    private readonly config: Config,
  ) {
    super();
    this.id = hostConfig.id;
    this.name = hostConfig.name;
    this.exec = new TmuxExec(hostConfig, config);
    // Read after the tree went out: it goes again with the worktrees and branches in.
    this.git = new GitScanner(this.exec, () => {
      if (this.info.status !== 'ok') {
        // Not answering: the sessions still held keep what was read, unless the setting went off.
        // Nothing is asked of the machine (apply would read its folders): the held panes are only emptied.
        if (this.git.changesOn) return;
        for (const s of this.info.sessions) for (const w of s.windows) for (const p of w.panes) delete p.changes;
        this.update({ ...this.info });
        return;
      }
      this.git.apply(this.info.sessions);
      this.update({ ...this.info, home: this.git.home });
    });
    this.info = { id: this.id, name: this.name, status: 'connecting', sessions: [], reboot: hostConfig.local ? undefined : true };
  }

  get snapshot(): HostInfo {
    return this.info;
  }

  start(): void {
    this.stopped = false;
    void this.tick();
  }

  stop(): void {
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
    if (this.soonTimer) clearTimeout(this.soonTimer);
    this.soonTimer = null;
  }

  /** The kit was installed, updated or removed: its clone is read again at the next poll. */
  forgetKit(): void {
    this.cloneKit = null;
  }

  /** The version of the kit's clone, read at most every CLONE_KIT_MS (one SSH call). */
  private async kitFromClone(): Promise<string | undefined> {
    if (this.cloneKit && Date.now() - this.cloneKit.at < CLONE_KIT_MS) return this.cloneKit.version;
    const version = (await this.exec.shell(kitVersionScript(this.exec.tmuxCommand), 10_000).catch(() => '')).trim() || undefined;
    this.cloneKit = { at: Date.now(), version };
    return version;
  }

  /**
   * The kit told the hub that a pane asks for a permission: the next reading that starts from now
   * reads its menu, since another agent of the pane may have marked it 🔨 already (host-permission.ts).
   */
  permissionAsked(paneId: string): void {
    this.toldAsking.add(paneId);
  }

  /**
   * Polls right away (after an action) instead of waiting for the next tick, and resolves with a
   * poll that started after the call: a poll already running may have read tmux before what asks
   * for this one, so one more follows it, shared by every call made meanwhile.
   */
  refresh(): Promise<void> {
    if (this.polling) {
      const next = () => {
        this.nextPoll = null;
        return this.refresh();
      };
      return (this.nextPoll ??= this.polling.then(next, next));
    }
    if (this.timer) clearTimeout(this.timer);
    return this.tick();
  }

  /**
   * Polls REFRESH_SOON_MS after the last call: what changes tmux in bursts (a web terminal resizing
   * the window while the phone keyboard comes up, a window switch) gets one poll, after tmux has
   * applied it, instead of waiting for the next tick.
   */
  refreshSoon(): void {
    if (this.soonTimer) clearTimeout(this.soonTimer);
    this.soonTimer = setTimeout(() => {
      this.soonTimer = null;
      void this.refresh();
    }, REFRESH_SOON_MS);
  }

  private tick(): Promise<void> {
    if (this.polling) return this.polling;
    this.polling = this.poll().finally(() => {
      this.polling = null;
      if (this.stopped) return;
      // Back off on errors: 1s, 2s, 4s... up to 30s.
      const delay = this.failures === 0 ? this.config.pollIntervalMs : Math.min(30_000, 1000 * 2 ** Math.min(this.failures - 1, 5));
      this.timer = setTimeout(() => void this.tick(), delay);
    });
    return this.polling;
  }

  private async poll(): Promise<void> {
    let sessions: SessionInfo[] = [];
    let webSessions: WebSessionRow[] = [];
    let limits: RateLimits[] = [];
    let quota: GeminiQuotaReading[] = [];
    let kit: string | undefined;
    let serverPid: number | undefined;
    let mixed = new Map<string, MixedSpace>();
    // Those told of from here on are the next reading's: this one may have read tmux before.
    const asked = this.toldAsking;
    this.toldAsking = new Set();
    try {
      const out = await this.exec.runFormat(['list-panes', '-a', '-F', FORMAT]);
      // What such a reading lacks is not gone: the last whole one stands until the next.
      if (cutShort(out)) {
        this.cutSince ??= Date.now();
        // Not for ever: a machine that always cut them would show that tree with no sign of it.
        if (Date.now() - this.cutSince > OFFLINE_GRACE_MS) throw new Error(CUT_SHORT);
        for (const pane of asked) this.toldAsking.add(pane);
        return;
      }
      const parsed = parse(out);
      ({ sessions, mixed, webSessions, limits, quota, kit, serverPid } = parsed);
      const writes = globalOptionWrites({ limitsInStatusLine: this.limitsInStatusLine, windowTitles: this.windowTitles }, parsed);
      if (writes.length) await this.exec.run(writes.flatMap((w, i) => (i ? [';', ...w] : w))).catch(() => {});
      if (!this.prefixLoaded) {
        const prefix = (await this.exec.run(['show-options', '-gv', 'prefix'])).trim();
        this.info = { ...this.info, prefix };
        this.prefixLoaded = true;
      }
    } catch (err) {
      if (!(err instanceof TmuxError && err.noServer)) {
        for (const pane of asked) this.toldAsking.add(pane);
        this.failures++;
        this.offlineSince ??= Date.now();
        // Past the grace, its sessions and its statusline readings are no longer believed.
        const stale = Date.now() - this.offlineSince > OFFLINE_GRACE_MS;
        this.update({
          ...this.info,
          status: 'error',
          error: (err as Error).message,
          offlineSince: this.offlineSince,
          sessions: stale ? [] : this.info.sessions,
          limits: stale ? [] : this.info.limits,
          quota: stale ? [] : this.info.quota,
        });
        return;
      }
    }
    this.failures = 0;
    this.offlineSince = null;
    this.cutSince = null;
    this.mixed = mixed;
    // The kit's version comes with the panes: with none (tmux not started there), from its clone.
    if (!kit && !sessions.length && !webSessions.length) kit = await this.kitFromClone();
    // A permission whose menu is still on screen keeps 💬, whatever the kit marked since (host-permission.ts).
    const capture = (pane: string) => this.exec.run(['capture-pane', '-p', '-J', '-t', pane]);
    const known = { asked, noticed: this.noticedPanes(serverPid), unread: this.unread };
    const { changed, unread, late } = await holdPermissions({ sessions, serverPid }, this.info, capture, known);
    this.unread = unread;
    if (changed) rollUpStates(sessions);
    const prev = this.info;
    this.git.apply(sessions);
    this.stamp(sessions, prev.status === 'ok');
    this.update({ id: this.id, name: this.name, status: 'ok', sessions, prefix: this.info.prefix, limits, quota, kit, home: this.git.home, serverPid });
    this.detectTransitions(prev, this.info, late);
    void this.reapWebSessions(webSessions);
    if (serverPid && serverPid !== this.environmentChecked && !this.stopped) void this.repairEnvironment(serverPid);
  }

  /**
   * Gives a tmux server not checked yet what its environment lacks (tmux-env.ts), whoever started
   * it, without the reading waiting for it. Once per server, so the readings do not put back what the
   * owner removes later (opening a space checks again): its pid is noted before the check, for the
   * readings made meanwhile, and forgotten when SSH could not reach the machine. One that runs out of
   * time is not repeated: it would be on every reading.
   */
  private async repairEnvironment(serverPid: number): Promise<void> {
    this.environmentChecked = serverPid;
    try {
      const { running, variables } = await missingEnvironment(this.exec);
      const set = setEnvironment(variables);
      // With no server there is nothing to set: the one a new space starts takes it from its client.
      if (!running || !set.length || this.stopped) return;
      await this.exec.run(set);
    } catch (err) {
      if (this.stopped) return;
      warnEnvironment(this.name, err);
      if (err instanceof TmuxError && err.transport && this.environmentChecked === serverPid) this.environmentChecked = undefined;
    }
  }

  private update(next: HostInfo): void {
    if (!this.hostConfig.local) next = { ...next, reboot: true };
    this.info = next;
    const json = JSON.stringify(next);
    if (json === this.lastJson) return;
    this.lastJson = json;
    this.emit('change', next);
  }

  /**
   * Sets each pane's `since`: when its state changed, as of this poll. Panes already
   * there on the first poll (after starting, or back from offline) get no time: it is not known.
   */
  private stamp(sessions: SessionInfo[], known: boolean): void {
    const now = Date.now();
    const next = new Map<string, { state: PaneState | null; at: number }>();
    for (const s of sessions) {
      for (const w of s.windows) {
        for (const p of w.panes) {
          let entry = next.get(p.id);
          if (!entry) {
            const old = this.stateSince.get(p.id);
            entry = old && old.state === p.state ? old : { state: p.state, at: known || old ? now : 0 };
            next.set(p.id, entry);
          }
          if (entry.at) p.since = entry.at;
        }
      }
    }
    this.stateSince = next;
  }

  /** `untold`: the panes whose new state is no change, only one the hub could not read before. */
  private detectTransitions(prev: HostInfo, next: HostInfo, untold: ReadonlySet<string>): void {
    if (prev.status !== 'ok') return; // First successful poll: nothing to compare with.
    const before = new Map<string, PaneState | null>();
    for (const s of prev.sessions) for (const w of s.windows) for (const p of w.panes) before.set(p.id, p.state);
    const seen = new Set<string>();
    for (const session of next.sessions) {
      for (const window of session.windows) {
        for (const pane of window.panes) {
          if (seen.has(pane.id)) continue;
          seen.add(pane.id);
          const from = before.has(pane.id) ? before.get(pane.id)! : null;
          if (from !== pane.state && !untold.has(pane.id)) this.emit('transition', { host: this, session, window, pane, from, to: pane.state } satisfies PaneTransition);
        }
      }
    }
  }

  /** Kills web terminal sessions left behind (hub restarted, tmux-resurrect restore...). */
  private async reapWebSessions(rows: WebSessionRow[]): Promise<void> {
    const now = Date.now() / 1000;
    for (const row of rows) {
      if (row.attached > 0 || this.liveWebSessions.has(row.name) || now - row.created < 30) continue;
      await this.exec.run(['kill-session', '-t', `=${row.name}`]).catch(() => {});
    }
  }

  /** What a space is mixed with as of the last good reading; null when with nothing, or while there is none (hasReading). */
  mixedWith(session: string): MixedSpace | null {
    return this.mixed?.get(session) ?? null;
  }

  /** Whether the machine has been read well at least once: until then «mixed with nothing» is not known. */
  get hasReading(): boolean {
    return this.mixed !== null;
  }

  /** With no good reading yet, waits for the one under way, or asks for one; false when it failed. */
  async firstReading(): Promise<boolean> {
    if (!this.hasReading) await (this.polling ?? this.refresh()).catch(() => {});
    return this.hasReading;
  }

  findPane(paneId: string): PaneContext | null {
    for (const session of this.info.sessions)
      for (const window of session.windows)
        for (const pane of window.panes) if (pane.id === paneId) return { host: this, session, window, pane };
    return null;
  }

  findWindow(windowId: string): { session: SessionInfo; window: WindowInfo } | null {
    for (const session of this.info.sessions) for (const window of session.windows) if (window.id === windowId) return { session, window };
    return null;
  }
}
