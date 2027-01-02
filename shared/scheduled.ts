import { agentProblem } from './agents.js';
import type { ScheduledMessageInput } from './types.js';
import { branchNameProblem, runWorktreeName, worktreeNameProblem } from './worktree.js';

// Scheduled messages: a prompt the hub launches once, at a fixed date and time (the right
// panel's «Programados»). The checks the panel runs before sending and the hub runs again
// when it saves one.

export const MAX_SCHEDULED_PROMPT = 10_000;
const MAX_NAME = 60;

/**
 * A scheduled message as kept, from what the panel sent (unknown keys dropped, the name
 * cleaned of control characters, the base only with a worktree), or why it is not one.
 */
export function parseScheduled(raw: unknown, now: Date): ScheduledMessageInput | string {
  if (!raw || typeof raw !== 'object') return 'Mensaje programado inválido';
  const x = raw as Partial<ScheduledMessageInput>;
  const name = typeof x.name === 'string' ? x.name.replace(/[\x00-\x1f\x7f]+/g, ' ').trim().slice(0, MAX_NAME) : '';
  if (!name) return 'Falta el nombre';
  if (typeof x.host !== 'string' || !x.host) return 'Falta la máquina';
  const t = x.target as { folder?: unknown; sub?: unknown } | undefined;
  if (!t || typeof t.folder !== 'string' || !t.folder) return 'Falta la carpeta';
  if (t.sub !== undefined && typeof t.sub !== 'string') return 'Carpeta inválida';
  const prompt = typeof x.prompt === 'string' ? x.prompt.trim() : '';
  if (!prompt) return 'Falta el prompt';
  if (prompt.length > MAX_SCHEDULED_PROMPT) return 'El prompt es demasiado largo';
  if (typeof x.at !== 'number' || !Number.isFinite(x.at)) return 'Falta la fecha y la hora';
  if (x.at <= now.getTime()) return 'Esa hora ya ha pasado';
  const unknownAgent = agentProblem(x.agent);
  if (unknownAgent) return unknownAgent;
  const worktree = x.worktree === true;
  const base = worktree && typeof x.base === 'string' ? x.base.trim() : '';
  if (worktree) {
    const wt = worktreeNameProblem(runWorktreeName(name, new Date(x.at)));
    if (wt) return wt;
    const bad = base && branchNameProblem(base);
    if (bad) return bad;
  }
  const out: ScheduledMessageInput = {
    name,
    host: x.host,
    target: typeof t.sub === 'string' && t.sub ? { folder: t.folder, sub: t.sub } : { folder: t.folder },
    prompt,
    worktree,
    skipPermissions: x.skipPermissions === true,
    at: x.at,
  };
  if (base) out.base = base;
  if (x.agent !== undefined) out.agent = x.agent;
  if (typeof x.id === 'string' && x.id) out.id = x.id;
  return out;
}

/** Why the panel cannot save this scheduled message, or null when it can. */
export function scheduledProblem(raw: unknown, now: Date): string | null {
  const r = parseScheduled(raw, now);
  return typeof r === 'string' ? r : null;
}
