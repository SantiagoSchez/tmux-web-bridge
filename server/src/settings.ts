import { EventEmitter } from 'node:events';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DEFAULT_DICTATION_SHORTCUT, DICTATION_TIMEOUTS } from '../../shared/dictation.js';
import { parseShortcut, serializeShortcut } from '../../shared/shortcuts.js';
import { baseName, DEFAULT_COMMAND, sameFolder, sanitizeCommand, sanitizeFolderList } from '../../shared/folders.js';
import { ALL_STATS_SHOWN, MACHINE_STATS_INTERVALS, NO_STATS_SHOWN, sanitizeStatsShow } from '../../shared/machine-stats.js';
import { DEFAULT_KEYBAR, KEYBAR_SCALE_DEFAULT, sanitizeKeybar, sanitizeKeybarScale } from '../../shared/keybar.js';
import { isMuteHours, muteUntil, sanitizeMute } from '../../shared/mute.js';
import { DEFAULT_QUIET_HOURS, sanitizeQuietHours } from '../../shared/quiet-hours.js';
import { DEFAULT_GEMINI_WARNING, sanitizeGeminiWarning } from '../../shared/gemini.js';
import { DEFAULT_ACCOUNT_ROTATION, sanitizeAccountRotation } from '../../shared/rotation.js';
import { DEFAULT_GITHUB_TEMPLATE } from '../../shared/github.js';
import { DEFAULT_TASK_SETTINGS, sanitizeTaskSettings } from '../../shared/board.js';
import { isPalette } from '../../shared/mascot-palettes.js';
import { sanitizeExplorerHidden } from '../../shared/task-explorer.js';
import { DEFAULT_TEMPLATE } from '../../shared/trello.js';
import type { HubAddresses, HubSettings, HubSettingsPatch } from '../../shared/types.js';

/** What a glossary starts with: the terms of working with Claude Code, git and this homelab. */
export const DEFAULT_GLOSSARY = [
  'tmux', 'twb', 'Claude', 'Claude Code', 'pnpm', 'npm', 'git', 'commit', 'push', 'pull', 'rebase', 'merge', 'branch', 'master',
  'worktree', 'deploy', 'release', 'Docker', 'compose', 'TypeScript', 'typecheck', 'README', 'CLAUDE.md', 'hub', 'kit',
  'Tailscale', 'SSH', 'Proxmox', 'CT', 'Parakeet', 'Qwen',
].join('\n');

const DEFAULTS: HubSettings = {
  limitsInStatusLine: true,
  windowTitles: true,
  openspec: true,
  machineStatsShow: ALL_STATS_SHOWN,
  machineStatsInterval: 5,
  soloSpaces: true,
  dictation: false,
  dictationCleanup: 'llm',
  dictationGlossary: DEFAULT_GLOSSARY,
  dictationTimeout: 10,
  dictationButton: 'hold',
  dictationShortcut: DEFAULT_DICTATION_SHORTCUT,
  dictationSend: false,
  keybar: DEFAULT_KEYBAR,
  keybarScale: KEYBAR_SCALE_DEFAULT,
  folders: {},
  hubAddresses: { tailnet: '', lan: '', internal: '' },
  hubUrls: [],
  commands: {},
  browserExtension: {},
  trelloPromptTemplate: DEFAULT_TEMPLATE,
  githubPromptTemplate: DEFAULT_GITHUB_TEMPLATE,
  quietHours: DEFAULT_QUIET_HOURS,
  accountRotation: DEFAULT_ACCOUNT_ROTATION,
  geminiWarning: DEFAULT_GEMINI_WARNING,
  tasks: DEFAULT_TASK_SETTINGS,
  explorerHidden: [],
  mute: null,
  spacePalettes: {},
};

/** One of the reading intervals of the machines' load the settings offer. */
function isStatsInterval(value: unknown): value is number {
  return (MACHINE_STATS_INTERVALS as readonly unknown[]).includes(value);
}

/** IP addresses (or ssh's from= patterns: CIDR, *), comma-separated; anything else is dropped. */
function sanitizeAddresses(raw: unknown): HubAddresses | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const one = (v: unknown) => {
    const s = typeof v === 'string' ? v.replace(/\s+/g, '') : '';
    return /^[0-9a-fA-F.:/*?,]{0,100}$/.test(s) ? s.replace(/^,+|,+$/g, '') : '';
  };
  return { tailnet: one(r.tailnet), lan: one(r.lan), internal: one(r.internal) };
}

/** http(s) URLs, without a trailing slash, each once (up to 10). */
function sanitizeUrls(raw: unknown): string[] | null {
  if (!Array.isArray(raw)) return null;
  const out: string[] = [];
  for (const v of raw) {
    const s = typeof v === 'string' ? v.trim().replace(/\/+$/, '') : '';
    if (!/^https?:\/\/[^\s'"`$\\]{1,200}$/.test(s) || out.includes(s)) continue;
    out.push(s);
  }
  return out.slice(0, 10);
}
/**
 * Kept in the file, not in the settings: the default glossary went into an empty one
 * once. Emptied on purpose afterwards, it stays empty.
 */
const SEEDED = 'dictationGlossarySeeded';
/** Hosts whose `projects` block of the config went into their folders already (once). */
const MIGRATED = 'projectsMigrated';
/** Plenty for a list of terms, and it goes into every cleanup prompt. */
const GLOSSARY_MAX = 2000;

/** The folder lists of `patch` replace those of the same hosts; an empty one removes its host. */
function mergeFolders(current: HubSettings['folders'], patch: unknown): HubSettings['folders'] {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return current;
  const next = { ...current };
  for (const [host, value] of Object.entries(patch)) {
    const list = sanitizeFolderList(value);
    if (!list) continue;
    if (list.length) next[host] = list;
    else delete next[host];
  }
  return next;
}

/** The commands of `patch` replace those of the same hosts; claude (the default) removes its host. */
function mergeCommands(current: HubSettings['commands'], patch: unknown): HubSettings['commands'] {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return current;
  const next = { ...current };
  for (const [host, value] of Object.entries(patch)) {
    const command = sanitizeCommand(value);
    if (command === null) continue;
    if (command === DEFAULT_COMMAND) delete next[host];
    else next[host] = command;
  }
  return next;
}

/** The machines with the browser extension, as kept: host id → an absolute folder. */
function sanitizeBrowserExtension(value: unknown): HubSettings['browserExtension'] {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).filter(([, dir]) => typeof dir === 'string' && dir.startsWith('/') && !/[\n\0]/.test(dir)));
}

/** The space palettes as kept: space name → palette 2 to 20; what is no palette, an empty name or palette 1 is dropped. */
function sanitizeSpacePalettes(value: unknown): HubSettings['spacePalettes'] {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  // fromEntries defines own properties: assigning `kept['__proto__']` would set a prototype, not an entry.
  return Object.fromEntries(Object.entries(value).flatMap(([name, n]): [string, number][] => (name !== '' && isPalette(n) && n !== 1 ? [[name, n]] : [])));
}

/**
 * The palettes an earlier version kept by machine and space name, now by name alone. Of two
 * machines with one name, the later in the file wins: that version wrote the machine it changed
 * after the others.
 */
function palettesByName(byMachine: unknown): HubSettings['spacePalettes'] {
  if (!byMachine || typeof byMachine !== 'object' || Array.isArray(byMachine)) return {};
  return Object.fromEntries(Object.values(byMachine).flatMap((spaces) => Object.entries(sanitizeSpacePalettes(spaces))));
}

/**
 * Settings of the whole hub, chosen in the web app and kept in dataDir so every
 * device sees the same ones.
 *
 * Events: 'change' (HubSettings).
 */
export class SettingsStore extends EventEmitter {
  private readonly path: string;
  private state: HubSettings = DEFAULTS;
  private migrated: string[] = [];

  constructor(dataDir: string) {
    super();
    this.path = join(dataDir, 'settings.json');
    try {
      if (!existsSync(this.path)) return;
      // machineStats: the switch of the machines' load before the choice of its values; off, none shows.
      // trelloExtension: the machines with the browser extension, before it was renamed.
      // mascotPalettes: the space palettes by machine, before they went by name alone. It has a key of
      // its own so that an earlier version run later keeps the new one, which it does not know.
      const { [SEEDED]: seeded, [MIGRATED]: migrated, machineStats: oldSwitch, trelloExtension: oldExtension, mascotPalettes: oldPalettes, ...saved } = JSON.parse(readFileSync(this.path, 'utf8'));
      if (Array.isArray(migrated)) this.migrated = migrated.map(String);
      this.state = {
        ...DEFAULTS,
        ...saved,
        openspec: typeof saved.openspec === 'boolean' ? saved.openspec : DEFAULTS.openspec,
        keybar: sanitizeKeybar(saved.keybar) ?? DEFAULTS.keybar,
        keybarScale: sanitizeKeybarScale(saved.keybarScale) ?? DEFAULTS.keybarScale,
        folders: mergeFolders({}, saved.folders),
        commands: mergeCommands({}, saved.commands),
        browserExtension: sanitizeBrowserExtension(saved.browserExtension ?? oldExtension),
        hubAddresses: sanitizeAddresses(saved.hubAddresses) ?? DEFAULTS.hubAddresses,
        hubUrls: sanitizeUrls(saved.hubUrls) ?? DEFAULTS.hubUrls,
        quietHours: sanitizeQuietHours(saved.quietHours) ?? DEFAULTS.quietHours,
        accountRotation: sanitizeAccountRotation(saved.accountRotation, DEFAULTS.accountRotation),
        geminiWarning: sanitizeGeminiWarning(saved.geminiWarning, DEFAULTS.geminiWarning),
        tasks: sanitizeTaskSettings(saved.tasks, DEFAULTS.tasks),
        explorerHidden: sanitizeExplorerHidden(saved.explorerHidden, DEFAULTS.explorerHidden),
        mute: sanitizeMute(saved.mute),
        spacePalettes: { ...palettesByName(oldPalettes), ...sanitizeSpacePalettes(saved.spacePalettes) },
        machineStatsShow: sanitizeStatsShow(saved.machineStatsShow, oldSwitch === false && saved.machineStatsShow === undefined ? NO_STATS_SHOWN : DEFAULTS.machineStatsShow),
        machineStatsInterval: isStatsInterval(saved.machineStatsInterval) ? saved.machineStatsInterval : DEFAULTS.machineStatsInterval,
      };
      // Settings from before the default glossary: an empty one gets it, once.
      if (!seeded && !this.state.dictationGlossary.trim()) {
        this.state = { ...this.state, dictationGlossary: DEFAULT_GLOSSARY };
        this.save();
      }
    } catch {
      /* unreadable: defaults */
    }
  }

  private save(): void {
    try {
      writeFileSync(this.path, JSON.stringify({ ...this.state, [SEEDED]: true, [MIGRATED]: this.migrated }, null, 2));
    } catch (err) {
      console.warn(`[settings] no se pudo guardar ${this.path}: ${(err as Error).message}`);
    }
  }

  get value(): HubSettings {
    return this.state;
  }

  /** Only known keys with a value of the right type are kept. */
  update(patch: HubSettingsPatch): void {
    const next = { ...this.state };
    if (typeof patch.limitsInStatusLine === 'boolean') next.limitsInStatusLine = patch.limitsInStatusLine;
    if (typeof patch.windowTitles === 'boolean') next.windowTitles = patch.windowTitles;
    if (typeof patch.openspec === 'boolean') next.openspec = patch.openspec;
    if (patch.machineStatsShow !== undefined) next.machineStatsShow = sanitizeStatsShow(patch.machineStatsShow, next.machineStatsShow);
    if (isStatsInterval(patch.machineStatsInterval)) next.machineStatsInterval = patch.machineStatsInterval;
    if (typeof patch.soloSpaces === 'boolean') next.soloSpaces = patch.soloSpaces;
    if (typeof patch.dictation === 'boolean') next.dictation = patch.dictation;
    if (patch.dictationCleanup === 'llm' || patch.dictationCleanup === 'none') next.dictationCleanup = patch.dictationCleanup;
    if (typeof patch.dictationGlossary === 'string') next.dictationGlossary = patch.dictationGlossary.slice(0, GLOSSARY_MAX);
    if ((DICTATION_TIMEOUTS as readonly number[]).includes(patch.dictationTimeout as number)) next.dictationTimeout = patch.dictationTimeout!;
    if (patch.dictationButton === 'hold' || patch.dictationButton === 'toggle') next.dictationButton = patch.dictationButton;
    if (typeof patch.dictationSend === 'boolean') next.dictationSend = patch.dictationSend;
    if (typeof patch.dictationShortcut === 'string') {
      const sc = parseShortcut(patch.dictationShortcut);
      if (sc) next.dictationShortcut = serializeShortcut(sc);
    }
    const keybar = sanitizeKeybar(patch.keybar);
    if (keybar) next.keybar = keybar;
    const keybarScale = sanitizeKeybarScale(patch.keybarScale);
    if (keybarScale !== null) next.keybarScale = keybarScale;
    if (patch.folders !== undefined) next.folders = mergeFolders(next.folders, patch.folders);
    if (patch.commands !== undefined) next.commands = mergeCommands(next.commands, patch.commands);
    if (typeof patch.trelloPromptTemplate === 'string') next.trelloPromptTemplate = patch.trelloPromptTemplate.trim().slice(0, 2000) || DEFAULT_TEMPLATE;
    if (typeof patch.githubPromptTemplate === 'string') next.githubPromptTemplate = patch.githubPromptTemplate.trim().slice(0, 2000) || DEFAULT_GITHUB_TEMPLATE;
    const addresses = sanitizeAddresses(patch.hubAddresses);
    if (addresses) next.hubAddresses = addresses;
    const urls = sanitizeUrls(patch.hubUrls);
    if (urls) next.hubUrls = urls;
    const quietHours = sanitizeQuietHours(patch.quietHours);
    if (quietHours) next.quietHours = quietHours;
    if (patch.accountRotation !== undefined) next.accountRotation = sanitizeAccountRotation(patch.accountRotation, next.accountRotation);
    if (patch.geminiWarning !== undefined) next.geminiWarning = sanitizeGeminiWarning(patch.geminiWarning, next.geminiWarning);
    if (patch.tasks !== undefined) next.tasks = sanitizeTaskSettings(patch.tasks, next.tasks);
    next.explorerHidden = sanitizeExplorerHidden(patch.explorerHidden, next.explorerHidden);
    this.state = next;
    this.save();
    this.emit('change', next);
  }

  /**
   * The top bar's bell: no push for `hours` (one of MUTE_HOURS) from `now` on the hub's
   * clock, or until further notice with null. Any other value, from a device, is ignored.
   * Not in update(): a patch would carry an end computed on the device's clock.
   */
  mute(hours: unknown, now: number): void {
    if (hours !== null && !isMuteHours(hours)) return;
    this.set({ mute: muteUntil(hours, now) });
  }

  /** The bell again: pushes go out from now on. */
  unmute(): void {
    this.set({ mute: null });
  }

  private set(patch: Partial<HubSettings>): void {
    this.state = { ...this.state, ...patch };
    this.save();
    this.emit('change', this.state);
  }

  /** A machine left the hub: its folders, command, browser extension and automatic account switch go with it. Space palettes stay: other machines may have spaces of those names. */
  forgetHost(hostId: string): void {
    const drop = <T>(rec: Record<string, T>) => Object.fromEntries(Object.entries(rec).filter(([id]) => id !== hostId));
    const accountRotation = { ...this.state.accountRotation, hosts: this.state.accountRotation.hosts.filter((id) => id !== hostId) };
    this.state = {
      ...this.state,
      folders: drop(this.state.folders),
      commands: drop(this.state.commands),
      browserExtension: drop(this.state.browserExtension),
      accountRotation,
    };
    this.save();
    this.emit('change', this.state);
  }

  /**
   * The palette of a space's mascots: 2 to 20 is kept under its name, for every machine, and 1
   * (the original colours) removes the entry. The caller has validated the name and the number.
   * Not in update(): a patch would replace the whole map, so two devices choosing at once would
   * undo each other.
   */
  setSpacePalette(name: string, palette: number): void {
    const { [name]: _old, ...rest } = this.state.spacePalettes;
    this.set({ spacePalettes: palette === 1 ? rest : { ...rest, [name]: palette } });
  }

  /**
   * The spaces of a machine renamed in one reading of it; `elsewhere` is the names the spaces of
   * the other machines have. A new name another machine has keeps the palette it has; any other
   * takes the one of the old name, or none, dropping what was left under it. The old name keeps
   * its entry, since a machine out of reach may have a space of that name, unless another renamed
   * space took it. The new map is built from the entries before the reading, never pair by pair,
   * so a chain (a to b, b to c) or a swap loses nothing whatever the order of the pairs.
   * Does nothing (no save, no event) when that leaves the palettes as they were.
   */
  renameSpacePalettes(pairs: readonly { from: string; to: string }[], elsewhere: ReadonlySet<string>): void {
    const before = this.state.spacePalettes;
    // A Map, then fromEntries: `after['__proto__'] = n` would set a prototype, not an entry.
    const after = new Map(Object.entries(before));
    for (const { from, to } of pairs) {
      if (from === to || (elsewhere.has(to) && Object.hasOwn(before, to))) continue;
      if (Object.hasOwn(before, from)) after.set(to, before[from]!);
      else after.delete(to);
    }
    const same = after.size === Object.keys(before).length && [...after].every(([name, palette]) => before[name] === palette);
    if (!same) this.set({ spacePalettes: Object.fromEntries(after) });
  }

  /**
   * A machine starts (its folder) or stops (null) keeping the browser extension up to date.
   * Not in update(): only the hub sets it, once install.sh did it on the machine.
   */
  setBrowserExtension(hostId: string, dir: string | null): void {
    const next = { ...this.state.browserExtension };
    if (dir) next[hostId] = dir;
    else delete next[hostId];
    this.state = { ...this.state, browserExtension: next };
    this.save();
    this.emit('change', this.state);
  }

  /**
   * The `projects` block a host had in the config (before the folders moved into the
   * panel) becomes one of its folders, with its subfolders, and its command: once per
   * host, so removing that folder afterwards sticks. Returns the hosts migrated now.
   */
  migrateProjects(hosts: { id: string; projects: { dir: string; command: string } | null }[]): string[] {
    const done: string[] = [];
    let next = this.state;
    for (const h of hosts) {
      if (!h.projects || this.migrated.includes(h.id)) continue;
      const list = next.folders[h.id] ?? [];
      const path = h.projects.dir.trim().replace(/(.)\/+$/, '$1');
      let name = baseName(path);
      for (let i = 2; list.some((f) => f.name === name); i++) name = `${baseName(path)}-${i}`;
      const folders = list.some((f) => sameFolder(f, path, true)) ? list : [...list, { name, path, subfolders: true }];
      next = {
        ...next,
        folders: mergeFolders(next.folders, { [h.id]: folders }),
        commands: mergeCommands(next.commands, { [h.id]: h.projects.command }),
      };
      this.migrated = [...this.migrated, h.id];
      done.push(h.id);
    }
    if (!done.length) return done;
    this.state = next;
    this.save();
    return done;
  }
}
