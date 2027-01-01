// «Limpiar» of «Hechas»: which of the tasks the column shows it asks the hub to remove, and what the
// panel says of it before and after. The hub checks each again (TaskBoard.clearDone).

import { doneHeld, type TaskMachine } from './board.js';
import type { BoardPlace } from './board-teams.js';
import type { BoardTask, ClearDoneResult } from './types.js';

export interface ClearPlan {
  /** The tasks in view that nothing holds (doneHeld). */
  ids: string[];
  /** How many of `ids` are rows of a team. */
  inTeams: number;
  /** How many in view stay: their agent is open. */
  open: number;
  /** How many in view stay: their machine does not answer. */
  offline: number;
}

/**
 * In view in «Hechas» are its cards and the rows of their teams, of the tasks that are in Done: a
 * card's column can lag behind its task's stage. `tasks`: those the filter leaves; `places`: where
 * the board draws them (boardPlaces).
 */
export function clearPlan(tasks: readonly BoardTask[], places: ReadonlyMap<string, BoardPlace>, machineOf: (host: string) => TaskMachine | undefined): ClearPlan {
  const plan: ClearPlan = { ids: [], inTeams: 0, open: 0, offline: 0 };
  for (const t of tasks) {
    const place = places.get(t.id);
    const card = place?.in === 'team' ? places.get(place.card) : place;
    if (t.column !== 'done' || card?.in !== 'column' || card.column !== 'done') continue;
    const held = doneHeld(t, machineOf(t.host));
    if (held) {
      plan[held]++;
      continue;
    }
    plan.ids.push(t.id);
    if (place!.in === 'team') plan.inTeams++;
  }
  return plan;
}

const taskCount = (n: number): string => (n === 1 ? '1 tarea' : `${n} tareas`);

/** How many tasks leave, and how many of them are in teams. */
function leaving({ ids, inTeams }: ClearPlan): string {
  const n = ids.length;
  const verb = n === 1 ? 'sale' : 'salen';
  if (inTeams && inTeams === n) return `${taskCount(n)} ${n === 1 ? 'de un equipo' : 'de equipos'} ${verb} del tablero.`;
  const teams = inTeams ? `, ${inTeams} de ellas ${inTeams === 1 ? 'en un equipo' : 'en equipos'}` : '';
  return `${taskCount(n)} ${verb} del tablero${teams}.`;
}

/** A sentence per reason some tasks stay. */
function staying({ open, offline }: Pick<ClearPlan, 'open' | 'offline'>): string[] {
  const out: string[] = [];
  if (open) out.push(`${taskCount(open)} ${open === 1 ? 'se queda: su agente sigue abierto' : 'se quedan: sus agentes siguen abiertos'}.`);
  if (offline) out.push(`${taskCount(offline)} ${offline === 1 ? 'se queda: su máquina no responde' : 'se quedan: sus máquinas no responden'}.`);
  return out;
}

/** What the dialog says before clearing. `filter`: the name of the board's filter, when it has one. */
export function clearTexts(plan: ClearPlan, filter?: string): { title: string; message: string; points: string[] } {
  const message = [
    leaving(plan),
    ...(filter ? [`Con el filtro «${filter}» solo salen las tareas que muestra.`] : []),
    'No se puede deshacer.',
    'Las tarjetas de Trello, los issues, los correos, los agentes y los worktrees se quedan como están.',
  ];
  return { title: '¿Limpiar «Hechas»?', message: message.join(' '), points: staying(plan) };
}

/** The notice of the hub's answer: what stayed of what was asked for, or null when all of it left. */
export function clearedText(result: ClearDoneResult): string | null {
  return staying(result).join(' ') || null;
}
