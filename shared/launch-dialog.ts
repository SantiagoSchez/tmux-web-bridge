// What the dialog that adds a task (the hub's launch-dialog.html) shares with the program that
// shows it in a frame over its own page, the client: their messages, and what a client keeps for
// the dialog and sends the hub for it. The two update apart: each ignores the messages and the
// fields it does not know, and a new field is optional.

import { agentById, type AgentId } from './agents.js';
import { isTempTarget, type AddedNotice } from './board.js';
import { keyTarget, TEMP_KEY, targetKey, type SavedPlace } from './launch-choices.js';
import type { ExtLaunchTarget, ExtTargets, TaskRequest, TaskTarget } from './types.js';

/** What every message carries as `twb`, so neither side takes another script's for its own. */
export const LAUNCH_DIALOG = 'launch-dialog';

/** The dialog has loaded and listens. It goes to whoever holds the frame, so it says nothing else. */
export interface LaunchDialogReady {
  twb: typeof LAUNCH_DIALOG;
  type: 'ready';
  /** The version of the hub the dialog comes from. */
  version: string;
}

/** A button the client gives: pressing it sends the client `action` with its `id`. */
export interface LaunchAction {
  id: string;
  label: string;
}

/** Something the client has to say in the dialog. */
export interface LaunchNotice {
  text: string;
  action?: LaunchAction;
}

export type LaunchTheme = 'light' | 'dark';

/** The client's answer to `ready`, once the frame has the focus: what the dialog is drawn with. */
export interface LaunchDialogInit {
  twb: typeof LAUNCH_DIALOG;
  type: 'init';
  title: string;
  theme: LaunchTheme;
  subtitle?: string;
  /** Said beside the prompt field. */
  promptHelp?: string;
  /** The agents' mascots; missing: shown. */
  mascots?: boolean;
  notice?: LaunchNotice;
  /** The client's frame lets the dialog use the microphone (`allow="microphone"`); missing: no dictation is offered. */
  microphone?: true;
  /** `destination`: only a folder, its machine and its agent are chosen, and nothing is added. Missing: `task`. */
  mode?: 'task' | 'destination';
}

/** The client's answer to a request: its data, or why there is none. */
export type LaunchAnswer = { twb: typeof LAUNCH_DIALOG; type: 'answer'; id: number } & ({ ok: true; data: unknown } | { ok: false; error: string; action?: LaunchAction });

/** What the client says after `init`: a new theme, mascots or notice (null removes it). */
export interface LaunchUpdate {
  twb: typeof LAUNCH_DIALOG;
  type: 'update';
  theme?: LaunchTheme;
  mascots?: boolean;
  notice?: LaunchNotice | null;
}

/** The back button of the client's phone: the open list or sheet closes, or a recording dictation is discarded. */
export interface LaunchCloseList {
  twb: typeof LAUNCH_DIALOG;
  type: 'closeList';
}

export type ClientMessage = LaunchDialogInit | LaunchAnswer | LaunchUpdate | LaunchCloseList;

/** The data of `context`: what the dialog is filled with. */
export interface LaunchContext {
  /** What GET /api/ext/targets answers. */
  targets: ExtTargets;
  /** What the task starts from. It may come here and not in `init`: a client can learn it with the dialog open. */
  item?: { subtitle?: string; prompt?: string; worktree?: string };
  /** What the client kept from before (`LaunchMemory`), as it kept it. */
  remembered?: unknown;
}

/** What the client keeps for the dialog and hands it back the next time. */
export interface LaunchMemory {
  place?: PlaceMemory;
  agents: Record<string, AgentId>;
  worktree: boolean;
  skipPermissions: boolean;
}

/** Where the client's tasks go, as saved in destination mode. */
export interface LaunchDestination {
  host: string;
  hostName: string;
  target: TaskTarget;
  /** The folder's name. */
  name: string;
  agent: AgentId;
  /** What to keep, and hand back as `remembered`. */
  remember: LaunchMemory;
}

type Request = { twb: typeof LAUNCH_DIALOG; type: 'request'; id: number };

/** What the page asks its client for, answered with the same `id`. */
export type LaunchRequest = Request &
  (
    | { what: 'context' }
    | { what: 'branches'; host: string; target: ExtLaunchTarget }
    /** `request` is the body of POST /api/ext/tasks without `origin`; the data answered is the hub's. */
    | { what: 'add'; request: Omit<TaskRequest, 'origin'>; remember: LaunchMemory }
  );

export type PageMessage =
  | LaunchDialogReady
  | LaunchRequest
  /** A list or a sheet opened or closed, or a dictation started or ended: while open, `closeList` closes or discards it. */
  | { twb: typeof LAUNCH_DIALOG; type: 'list'; open: boolean }
  | { twb: typeof LAUNCH_DIALOG; type: 'action'; id: string }
  /** The owner wants out. With `pending` a task is on its way: the client hides the frame and waits for `done`. */
  | { twb: typeof LAUNCH_DIALOG; type: 'close'; pending: boolean }
  /** It is over: the client removes the frame and says the notices. */
  | { twb: typeof LAUNCH_DIALOG; type: 'done'; notices: AddedNotice[]; saved?: LaunchDestination };

// ---------------------------------------------------------------- what the client remembers

/** Where the last task of a place (a Trello board, a GitHub repository) went. */
export interface PlaceMemory {
  /** The machine it went to: it only tells which folder it was, and is not proposed again. */
  host: string;
  /** The folder's key on that machine (folderKey); '' when none. */
  folder: string;
  /** The name of the folder's row, by which another machine's is found; missing in a memory from before. */
  name?: string;
  /** The last task went to a temporary folder; `folder` is '' then. */
  temp?: true;
  /** The last base branch of a worktree. */
  base?: string;
}

/** A place's memory as saved: one of before (a folder key in `destination`, an open space in `space` or `destination`) still reads, its space left out. */
export function placeMemory(raw: unknown): PlaceMemory | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as { host?: unknown; folder?: unknown; destination?: unknown; base?: unknown; temp?: unknown; name?: unknown };
  if (typeof r.host !== 'string') return undefined;
  const key = typeof r.folder === 'string' ? r.folder : typeof r.destination === 'string' ? r.destination : '';
  const m: PlaceMemory = { host: r.host, folder: /^(folder|sub):/.test(key) ? key : '' };
  if (r.temp === true) m.temp = true;
  if (typeof r.base === 'string') m.base = r.base;
  if (typeof r.name === 'string' && r.name) m.name = r.name;
  return m;
}

/** The folder-list key a place's memory proposes again: the temporary folder, a folder's key, or '' when none. */
export function rememberedKey(m: PlaceMemory): string {
  return m.temp ? TEMP_KEY : m.folder;
}

/** A place's memory after a task added there: a temporary folder is kept as `temp` beside an empty folder, and a task without a worktree keeps the base remembered for the next one. */
export function rememberPlace(prev: PlaceMemory | undefined, choice: { host: string; folder: string; name: string; temp?: boolean; worktree: boolean; base?: string }): PlaceMemory {
  const base = choice.worktree && choice.base ? choice.base : prev?.base;
  const place: PlaceMemory = { host: choice.host, folder: choice.temp ? '' : choice.folder, name: choice.name };
  if (choice.temp) place.temp = true;
  if (base) place.base = base;
  return place;
}

/** Where the last agent of a machine's folder is remembered. */
function agentKey(host: string, folder: string): string {
  return `${host}\t${folder}`;
}

/** The agent of the last task added on a machine's folder, or undefined with none. */
export function rememberedAgent(agents: Record<string, AgentId>, host: string, folder: string): AgentId | undefined {
  return agents[agentKey(host, folder)];
}

/** The agents memory after a task added on a machine's folder. */
export function rememberAgent(agents: Record<string, AgentId>, host: string, folder: string, agent: AgentId): Record<string, AgentId> {
  return { ...agents, [agentKey(host, folder)]: agent };
}

/** The agents memory as saved: absent in a memory of before, and an agent this version does not know is dropped. */
export function agentMemory(raw: unknown): Record<string, AgentId> {
  const agents: Record<string, AgentId> = {};
  if (!raw || typeof raw !== 'object') return agents;
  for (const [key, id] of Object.entries(raw)) {
    const agent = typeof id === 'string' ? agentById(id) : null;
    if (agent) agents[key] = agent.id;
  }
  return agents;
}

/** What a client kept, as it hands it back: a field that is missing or no longer reads is as if never kept. */
export function launchMemory(raw: unknown): LaunchMemory {
  const r = (raw && typeof raw === 'object' ? raw : {}) as { place?: unknown; agents?: unknown; worktree?: unknown; skipPermissions?: unknown };
  const place = placeMemory(r.place);
  return { ...(place && { place }), agents: agentMemory(r.agents), worktree: r.worktree === true, skipPermissions: r.skipPermissions === true };
}

/** What to keep after a task added on a folder; a temporary one, which takes no worktree, leaves that box as it was. */
export function keptMemory(
  prev: LaunchMemory,
  choice: { host: string; target: TaskTarget; name: string; agent: AgentId; worktree: boolean; base?: string; skipPermissions: boolean },
): LaunchMemory {
  const { host, target, name, agent, worktree, base, skipPermissions } = choice;
  const temp = isTempTarget(target);
  const folder = targetKey(target);
  return {
    place: rememberPlace(prev.place, { host, folder, name, temp, worktree: !temp && worktree, base }),
    agents: rememberAgent(prev.agents, host, folder, agent),
    worktree: temp ? prev.worktree : worktree,
    skipPermissions,
  };
}

/** A kept place as its machine opens it, for what is shown as it was saved; undefined with no folder kept. */
export function savedPlace(place: PlaceMemory | undefined): SavedPlace | undefined {
  const target = place && keyTarget(rememberedKey(place));
  return target && { host: place.host, target };
}

// ---------------------------------------------------------------- dictation

/**
 * The dictation of `targets` as another version of the hub may send it. A recording mode or a
 * shortcut that does not read are the usual ones (`''` for the shortcut, as dictationShortcutOf
 * takes it). None without a permit that a websocket takes as a subprotocol: offering any other
 * throws.
 */
export function dialogDictation(raw: unknown): ExtTargets['dictation'] {
  if (typeof raw !== 'object' || !raw) return undefined;
  const { permit, button, shortcut } = raw as { permit?: unknown; button?: unknown; shortcut?: unknown };
  if (typeof permit !== 'string' || !/^[-!#$%&'*+.^_`|~a-z0-9]+$/i.test(permit)) return undefined;
  return { permit, button: button === 'toggle' ? 'toggle' : 'hold', shortcut: typeof shortcut === 'string' ? shortcut : '' };
}

// ---------------------------------------------------------------- what adding sends

/** The task the dialog adds: a temporary folder never carries a worktree or a base, whatever the fields held. */
export function taskRequest(choice: Omit<TaskRequest, 'origin' | 'worktree' | 'base'> & { worktree?: string; base?: string }): Omit<TaskRequest, 'origin'> {
  const { worktree, base, ...rest } = choice;
  return isTempTarget(choice.target) ? rest : { ...rest, worktree, base };
}
