import { machineAgent, type AgentId } from '../../shared/agents';
import { DEFAULT_COMMAND } from '../../shared/folders';
import { proposedAgent, rememberAgent, type LaunchPlace } from '../../shared/launch-agents';
import { referenceMachine } from '../../shared/new-space';
import type { ActionOp } from '../../shared/types';
import { prefs, setPref } from './prefs';
import { route } from './router';
import { hubSettings } from './state';

// Which agent a launch from this panel starts: the machine's «Comando al abrir», what this device
// launched last (`prefs.launchAgents`, the logic of shared/launch-agents.ts) and whether a dialog asks.

/** The machine's «Comando al abrir». */
export const hostCommand = (host: string): string => hubSettings.value?.commands[host] ?? DEFAULT_COMMAND;

/** Whether a dialog that opens a session on the machine offers the agent: its command starts one (else it types that command as it is). */
export const choosesAgent = (host: string): boolean => machineAgent(hostCommand(host)) !== null;

/** The agent a launch dialog proposes for a folder of a machine, or for the machine alone. */
export const agentProposal = (host: string, place?: LaunchPlace): AgentId => proposedAgent(prefs.value.launchAgents, hostCommand(host), host, place);

/** The machine whose agent is proposed with no folder chosen, of the connected `machines`: the open window's, else the first that starts an agent (`referenceMachine`). */
export function proposingMachine(machines: readonly string[]): string | undefined {
  const at = route.value;
  return referenceMachine(machines, at.name === 'window' ? at.host : null, choosesAgent);
}

/** Keeps `agent` as what this device last launched in `place` of `host` (and on the machine). */
export function rememberLaunch(host: string, place: LaunchPlace | undefined, agent: AgentId): void {
  setPref('launchAgents', rememberAgent(prefs.value.launchAgents, host, place, agent));
}

/** After a launch went through: remembers the agent an action named, in the folder it named (the machine's alone when it names none). */
export function rememberAction(host: string, op: ActionOp): void {
  if (!('agent' in op) || !op.agent) return;
  rememberLaunch(host, 'folder' in op && op.folder ? { folder: op.folder, sub: 'sub' in op ? op.sub : undefined } : undefined, op.agent);
}
