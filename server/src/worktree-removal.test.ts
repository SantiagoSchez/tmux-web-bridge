import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ActivityWorktree, WindowWorktree } from '../../shared/types.js';
import { blockedReason, worktreeActivityText, worktreeRemoval, worktreeStays, worktreeWarnings } from '../../shared/worktree-removal.js';

/** A clean worktree on a branch that origin has whole, on a machine with no hook. */
const worktree = (over: Partial<WindowWorktree> = {}): WindowWorktree => ({
  path: '/home/me/app/.claude/worktrees/login',
  name: 'login',
  branch: 'feature/login',
  dirty: 0,
  untracked: 0,
  ahead: 0,
  hook: false,
  ...over,
});

test('files with changes and untracked ones are warned of as lost, and the hub is told how many of each', () => {
  const w = worktree({ dirty: 2, untracked: 1 });
  assert.deepEqual(worktreeWarnings(w), ['Se perderán 2 ficheros con cambios sin confirmar y 1 sin seguimiento.']);
  assert.deepEqual(worktreeRemoval(w), { path: w.path, dirty: 2, untracked: 1, commits: 0 });
});

test('one file alone is warned of in the singular, changed or untracked', () => {
  assert.deepEqual(worktreeWarnings(worktree({ dirty: 1 })), ['Se perderá 1 fichero con cambios sin confirmar.']);
  assert.deepEqual(worktreeWarnings(worktree({ untracked: 1 })), ['Se perderá 1 fichero sin seguimiento.']);
  assert.deepEqual(worktreeWarnings(worktree({ untracked: 3 })), ['Se perderán 3 ficheros sin seguimiento.']);
});

test('a clean worktree whose branch is whole in origin has no warning and nothing to lose', () => {
  assert.deepEqual(worktreeWarnings(worktree()), []);
  assert.deepEqual(worktreeRemoval(worktree()), { path: worktree().path, dirty: 0, untracked: 0, commits: 0 });
});

test('commits origin does not have keep their branch, and are no reason to lose them', () => {
  const w = worktree({ ahead: 3 });
  assert.deepEqual(worktreeWarnings(w), ['3 commits no están en origin: la rama se conserva.']);
  assert.equal(worktreeRemoval(w).commits, 0);
  assert.deepEqual(worktreeWarnings(worktree({ ahead: 1 })), ['1 commit no está en origin: la rama se conserva.']);
});

test('commits of a worktree with no branch are warned of as lost, and the dialog says so to the hub', () => {
  const w = worktree({ branch: undefined, ahead: 1 });
  assert.deepEqual(worktreeWarnings(w), ['Se perderá 1 commit que no está en ninguna rama.']);
  assert.deepEqual(worktreeRemoval(w), { path: w.path, dirty: 0, untracked: 0, commits: 1 });
  assert.deepEqual(worktreeWarnings(worktree({ branch: undefined, ahead: 2 })), ['Se perderán 2 commits que no están en ninguna rama.']);
});

test('a worktree with no branch and no commit of its own has nothing to lose', () => {
  const w = worktree({ branch: undefined });
  assert.deepEqual(worktreeWarnings(w), []);
  assert.equal(worktreeRemoval(w).commits, 0);
});

test('with a hook on the machine, the dialog says the hook decides, and still gives the hub what it warned of', () => {
  const branch = worktree({ hook: true, dirty: 2, untracked: 1, ahead: 3 });
  assert.deepEqual(worktreeWarnings(branch), [
    '2 ficheros con cambios sin confirmar y 1 sin seguimiento: el hook decide qué pasa con ellos.',
    '3 commits no están en origin: el hook decide qué pasa con ellos.',
  ]);
  assert.deepEqual(worktreeRemoval(branch), { path: branch.path, dirty: 2, untracked: 1, commits: 0 });

  const detached = worktree({ hook: true, branch: undefined, untracked: 1, ahead: 1 });
  assert.deepEqual(worktreeWarnings(detached), [
    '1 fichero sin seguimiento: el hook decide qué pasa con él.',
    '1 commit no está en ninguna rama: el hook decide qué pasa con él.',
  ]);
  assert.deepEqual(worktreeRemoval(detached), { path: detached.path, dirty: 0, untracked: 1, commits: 1 });
});

test('with nobody to ask, a worktree stays for its block even with nothing in it, and a clean one without does not', () => {
  assert.equal(worktreeStays(worktree()), null);
  assert.equal(worktreeStays(worktree({ blocked: { why: 'hook' } })), 'el hook WorktreeRemove de la máquina no se puede leer o ejecutar desde aquí');
  assert.equal(worktreeStays(worktree({ blocked: { why: 'used', by: 'web › tests' } })), 'el worktree lo usa «web › tests»');
});

test('a blocked worktree says why, naming the window that uses it', () => {
  assert.equal(blockedReason({ why: 'used', by: 'web › tests' }), 'No se puede borrar: lo usa «web › tests».');
  assert.equal(blockedReason({ why: 'locked' }), 'No se puede borrar: está bloqueado.');
  assert.equal(blockedReason({ why: 'hook' }), 'No se puede borrar: el hook WorktreeRemove de la máquina no se puede leer o ejecutar desde aquí.');
});

const deleted = (over: Partial<ActivityWorktree> = {}): ActivityWorktree => ({ path: '/home/me/app/.claude/worktrees/login', name: 'login', branch: 'feature/login', removed: true, ...over });

test('«Actividad» says whether git deleted the branch with the worktree or kept it', () => {
  assert.equal(worktreeActivityText(deleted({ branchKept: false })), 'Borrados el worktree login y la rama feature/login');
  assert.equal(worktreeActivityText(deleted({ branchKept: true })), 'Borrado el worktree login; se conserva la rama feature/login');
});

test('«Actividad» claims nothing about the branch a hook or a detached commit left', () => {
  assert.equal(worktreeActivityText(deleted()), 'Borrado el worktree login (rama feature/login)');
  assert.equal(worktreeActivityText(deleted({ branch: undefined })), 'Borrado el worktree login');
});

test('«Actividad» says why a deletion failed, without claiming the folder is still there', () => {
  const failed = deleted({ removed: false });
  assert.equal(worktreeActivityText(failed, 'El hub se reinició mientras borraba el worktree'), 'Borrado fallido del worktree login (rama feature/login): El hub se reinició mientras borraba el worktree');
  assert.equal(worktreeActivityText(deleted({ removed: false, branch: undefined })), 'Borrado fallido del worktree login');
});
