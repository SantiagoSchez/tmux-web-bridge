// What the panel proposes as the agent of a launch: the one last launched from this device in the
// folder, else on the machine, else the machine's own (its «Comando al abrir»). The memory is a
// device preference (`launchAgents` of web/src/prefs.ts); the logic is here to be tested.

import { agentById, defaultAgent, machineAgent, type AgentId } from './agents.js';

/** The agent last launched from this device, keyed «host\tfolder\tsub» per folder and «host» per machine. */
export type LaunchAgents = Record<string, AgentId>;

/** A folder of a machine, or one inside a folder with subfolders. */
export interface LaunchPlace {
  folder: string;
  sub?: string;
}

/**
 * The place a launch to `target` is remembered under: its folder, or none for the temporary folder, a
 * new one at each launch whose agent is remembered per machine.
 */
export function launchPlace(target: LaunchPlace | { temp: true }): LaunchPlace | undefined {
  return 'folder' in target ? target : undefined;
}

/** The memory's key of a folder on a machine, or of the machine itself when there is no folder. */
export function launchAgentKey(host: string, place?: LaunchPlace): string {
  return place ? `${host}\t${place.folder}\t${place.sub ?? ''}` : host;
}

/** The agent of a memory entry, or undefined for a missing one or one this panel does not know (a value of a newer panel). */
function remembered(memory: LaunchAgents, key: string): AgentId | undefined {
  const id = memory[key];
  return typeof id === 'string' && agentById(id) ? id : undefined;
}

/**
 * The agent a launch dialog proposes: the folder's last (`place`), else the machine's last, else the agent
 * the machine's `command` starts, else Claude Code.
 */
export function proposedAgent(memory: LaunchAgents, command: string, host: string, place?: LaunchPlace): AgentId {
  return (place && remembered(memory, launchAgentKey(host, place))) || remembered(memory, launchAgentKey(host)) || (machineAgent(command) ?? defaultAgent).id;
}

/** The memory after a launch of `agent` in `place` of `host`: the folder's entry (when there is a folder) and the machine's. */
export function rememberAgent(memory: LaunchAgents, host: string, place: LaunchPlace | undefined, agent: AgentId): LaunchAgents {
  return { ...memory, ...(place ? { [launchAgentKey(host, place)]: agent } : {}), [launchAgentKey(host)]: agent };
}
