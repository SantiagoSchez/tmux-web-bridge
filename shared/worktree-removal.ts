import type { ActivityWorktree, WindowWorktree, WorktreeRemoval } from './types.js';

const files = (n: number) => `${n} ${n === 1 ? 'fichero' : 'ficheros'}`;
const commits = (n: number) => `${n} ${n === 1 ? 'commit' : 'commits'}`;
const lost = (n: number) => (n === 1 ? 'Se perderá' : 'Se perderán');
const are = (n: number) => (n === 1 ? 'está' : 'están');
/** A machine's WorktreeRemove hook may save what git would delete: the dialog cannot say what happens. */
const hookDecides = (what: string, n: number) => `${what}: el hook decide qué pasa con ${n === 1 ? 'él' : 'ellos'}.`;

/** Commits nothing but this worktree holds: with no branch, deleting it loses them. */
const onlyHere = ({ branch, ahead }: WindowWorktree) => !branch && ahead > 0;

/** What deleting the worktree does with its uncommitted work, or null when it has none. */
function changesWarning({ dirty, untracked, hook }: WindowWorktree): string | null {
  const parts: string[] = [];
  if (dirty) parts.push(`${files(dirty)} con cambios sin confirmar`);
  if (untracked) parts.push(`${dirty ? untracked : files(untracked)} sin seguimiento`);
  if (!parts.length) return null;
  const n = dirty + untracked;
  return hook ? hookDecides(parts.join(' y '), n) : `${lost(n)} ${parts.join(' y ')}.`;
}

/** What deleting the worktree does with its commits that origin does not have, or null without any. */
function commitsWarning(w: WindowWorktree): string | null {
  const { ahead, hook } = w;
  if (!ahead) return null;
  const where = `no ${are(ahead)} ${onlyHere(w) ? 'en ninguna rama' : 'en origin'}`;
  if (hook) return hookDecides(`${commits(ahead)} ${where}`, ahead);
  return onlyHere(w) ? `${lost(ahead)} ${commits(ahead)} que ${where}.` : `${commits(ahead)} ${where}: la rama se conserva.`;
}

/** The warnings of a worktree's checkbox, one sentence each. */
export function worktreeWarnings(w: WindowWorktree): string[] {
  return [changesWarning(w), commitsWarning(w)].filter((text) => text !== null);
}

/** What the hub is asked for a ticked worktree: it may only lose what `worktreeWarnings` told of. */
export function worktreeRemoval(w: WindowWorktree): WorktreeRemoval {
  return { path: w.path, dirty: w.dirty, untracked: w.untracked, commits: onlyHere(w) ? w.ahead : 0 };
}

/** What blocks the deletion of a worktree, as said after its name. */
function blockedWhy(blocked: NonNullable<WindowWorktree['blocked']>): string {
  if (blocked.why === 'used') return `lo usa «${blocked.by}»`;
  return blocked.why === 'locked' ? 'está bloqueado' : 'el hook WorktreeRemove de la máquina no se puede leer o ejecutar desde aquí';
}

/** Why the dialog offers no checkbox for a worktree. */
export function blockedReason(blocked: NonNullable<WindowWorktree['blocked']>): string {
  return `No se puede borrar: ${blockedWhy(blocked)}.`;
}

/** Why a worktree is not to be deleted with nobody asked about what it holds; null when nothing would be lost. */
export function worktreeStays(w: WindowWorktree): string | null {
  const { blocked, dirty, untracked, ahead } = w;
  if (blocked) return blocked.why === 'hook' ? blockedWhy(blocked) : `el worktree ${blockedWhy(blocked)}`;
  const holds: string[] = [];
  if (dirty) holds.push(`${files(dirty)} con cambios sin confirmar`);
  if (untracked) holds.push(`${dirty ? untracked : files(untracked)} sin seguimiento`);
  if (ahead) holds.push(`${commits(ahead)} que no ${are(ahead)} ${onlyHere(w) ? 'en ninguna rama' : 'en origin'}`);
  const last = holds.pop();
  if (!last) return null;
  return `el worktree tiene ${holds.length ? `${holds.join(', ')} y ${last}` : last}`;
}

/**
 * The words of a deletion's entry in «Actividad», with the hub's `reason` when it failed. A failure
 * says nothing of the folder: a deletion cut by a restart may have finished.
 */
export function worktreeActivityText({ name, branch, removed, branchKept }: ActivityWorktree, reason?: string): string {
  const inBranch = branch ? ` (rama ${branch})` : '';
  if (!removed) return `Borrado fallido del worktree ${name}${inBranch}${reason ? `: ${reason}` : ''}`;
  if (branch && branchKept === false) return `Borrados el worktree ${name} y la rama ${branch}`;
  if (branch && branchKept) return `Borrado el worktree ${name}; se conserva la rama ${branch}`;
  return `Borrado el worktree ${name}${inBranch}`;
}
