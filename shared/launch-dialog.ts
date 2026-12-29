// What the dialog that adds a task (the hub's launch-dialog.html) shares with the program that
// shows it in a frame over its own page, the client: their messages, and what a client keeps for
// the dialog and sends the hub for it. The two update apart: each ignores the messages and the
// fields it does not know, and a new field is optional.

import { agentById, type AgentId } from './agents.js';
import { isTempTarget } from './board.js';
import { TEMP_KEY } from './launch-choices.js';
import type { TaskRequest } from './types.js';

/** What every message carries as `twb`, so neither side takes another script's for its own. */
export const LAUNCH_DIALOG = 'launch-dialog';

/** The dialog has loaded and listens. It goes to whoever holds the frame, so it says nothing else. */
export interface LaunchDialogReady {
  twb: typeof LAUNCH_DIALOG;
  type: 'ready';
  /** The version of the hub the dialog comes from. */
  version: string;
}

/** The client's answer to `ready`, once the frame has the focus: what the dialog is drawn with. */
export interface LaunchDialogInit {
  twb: typeof LAUNCH_DIALOG;
  type: 'init';
  title: string;
  theme: 'light' | 'dark';
}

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

// ---------------------------------------------------------------- what adding sends

/** The task the dialog adds: a temporary folder never carries a worktree or a base, whatever the fields held. */
export function taskRequest(choice: Omit<TaskRequest, 'origin' | 'worktree' | 'base'> & { worktree?: string; base?: string }): Omit<TaskRequest, 'origin'> {
  const { worktree, base, ...rest } = choice;
  return isTempTarget(choice.target) ? rest : { ...rest, worktree, base };
}
