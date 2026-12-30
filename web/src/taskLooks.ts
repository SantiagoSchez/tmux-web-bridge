import { agentOf, type AgentId } from '../../shared/agents';
import { otherAgents, PANE_STATES, withAnswered, type TaskState } from '../../shared/board';
import type { BoardTask, HostInfo } from '../../shared/types';
import type { MascotPoseName } from './components/Mascot';

// How the board names and draws what an agent does, for a card and for a row of a team alike: apart
// from both components, which import each other.

/** How each state is named, its colour (a variable of the theme) and its mascot's pose. */
export const STATES: Record<TaskState, { label: (machine: string) => string; color: string; pose: MascotPoseName }> = {
  launching: { label: () => 'Lanzando', color: '--teal', pose: 'rest' },
  queued: { label: () => 'En cola', color: '--overlay1', pose: 'rest' },
  failed: { label: () => 'No se ha podido lanzar', color: '--red', pose: 'rest' },
  question: { label: () => 'Te pregunta', color: '--mauve', pose: 'question' },
  permission: { label: () => 'Pide permiso', color: '--peach', pose: 'attention' },
  // It tells neither that the agent works nor that it stopped, and its mascot only stands.
  answered: { label: () => 'Ya no pregunta nada', color: '--overlay1', pose: 'rest' },
  finished: { label: () => 'Turno terminado', color: '--green', pose: 'done' },
  seen: { label: () => 'Turno terminado', color: '--green', pose: 'idle' },
  working: { label: () => 'Trabajando', color: '--yellow', pose: 'busy' },
  lost: { label: () => 'No se encuentra la ventana', color: '--peach', pose: 'rest' },
  offline: { label: (machine) => `${machine} no está conectada`, color: '--overlay1', pose: 'rest' },
};

/** A task in Doing whose window shows no agent state (no kit, or a shell in it). */
export const OPEN = { label: () => 'Abierta', color: '--overlay1', pose: 'rest' } as const;

/** Another agent of a task's window, as «También en la ventana» writes it. */
export interface OtherLine {
  pane: string;
  agent: AgentId;
  text: string;
  pose: MascotPoseName;
}

/** The lines last drawn for each task, by its id: what its card and its row keep showing while its machine does not answer (design D15). */
const lastOthers = new Map<string, OtherLine[]>();

/**
 * The other agents of a task's window (otherAgents), in the words of the board. `host` and `machine`:
 * the task's, and its name; `shown`: the pane the card or the row tells of.
 */
export function otherLines(t: BoardTask, { host, machine }: { host?: HostInfo; machine: string }, shown: string | undefined): OtherLine[] {
  if (t.column !== 'doing') return [];
  if (host?.status !== 'ok') return lastOthers.get(t.id) ?? [];
  const lines = otherAgents(t, host, shown).map((p): OtherLine => {
    const state = p.state ? PANE_STATES[p.state] : undefined;
    const status = withAnswered(t, p.id, state ? { state } : null);
    const look = status ? STATES[status.state] : OPEN;
    const agent = agentOf(p)!;
    return { pane: p.id, agent: agent.id, text: `${agent.name}, ${look.label(machine).toLowerCase()}`, pose: look.pose };
  });
  lastOthers.set(t.id, lines);
  return lines;
}
