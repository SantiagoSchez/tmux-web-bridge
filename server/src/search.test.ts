import assert from 'node:assert/strict';
import { test } from 'node:test';
import { branchChoices, rankActions, rankFiles } from '../../shared/search.js';

test('a file whose name starts with the text goes before one whose name contains it, and that one before a match in its folders', () => {
  const files = ['web/palette/index.ts', 'web/src/OldPalette.tsx', 'web/src/components/Palette.tsx', 'README.md'];
  assert.deepEqual(rankFiles(files, 'palette', 50), ['web/src/components/Palette.tsx', 'web/src/OldPalette.tsx', 'web/palette/index.ts']);
});

test('files that match alike go the shorter path first, then in alphabetical order', () => {
  const files = ['docs/largo/plan.md', 'Zeta/plan.md', 'beta/plan.md', 'árbo/plan.md', 'a/plan.md'];
  assert.deepEqual(rankFiles(files, 'plan', 50), ['a/plan.md', 'árbo/plan.md', 'beta/plan.md', 'Zeta/plan.md', 'docs/largo/plan.md']);
});

test('it ignores accents and case, on both sides', () => {
  const files = ['docs/Guía de uso.md', 'src/CAMIÓN.ts', 'otro.txt'];
  assert.deepEqual(rankFiles(files, 'guia', 50), ['docs/Guía de uso.md']);
  assert.deepEqual(rankFiles(files, 'Camion', 50), ['src/CAMIÓN.ts']);
  // A name as macOS writes it, its accent apart from the letter.
  assert.deepEqual(rankFiles(['Guía.md'.normalize('NFD')], 'guía', 50), ['Guía.md'.normalize('NFD')]);
});

test('it needs every word, in any order, and a name that has them all goes before a match that needs its folders', () => {
  const files = ['uso/guia.md', 'docs/Guía de uso.md', 'docs/guia.md', 'uso.md'];
  assert.deepEqual(rankFiles(files, 'uso guia', 50), ['docs/Guía de uso.md', 'uso/guia.md']);
  assert.deepEqual(rankFiles(files, 'guia de', 50), ['docs/Guía de uso.md']);
  assert.deepEqual(rankFiles(files, '  guia   ', 50), ['uso/guia.md', 'docs/guia.md', 'docs/Guía de uso.md']);
});

test('it gives at most max files, the best ones', () => {
  const files = ['plan/a.md', 'plan/b.md', 'plan/c.md', 'docs/planning.md'];
  assert.deepEqual(rankFiles(files, 'plan', 2), ['docs/planning.md', 'plan/a.md']);
});

test('an empty text gives the first files as they come', () => {
  const files = ['z/largo/nombre.md', 'b', 'a', 'c'];
  assert.deepEqual(rankFiles(files, '', 3), ['z/largo/nombre.md', 'b', 'a']);
  assert.deepEqual(rankFiles(files, '   ', 2), ['z/largo/nombre.md', 'b']);
});

const ACTIONS = [
  { label: 'Nota rápida' },
  { label: 'Nuevo espacio', hint: 'linux-box' },
  { label: 'Nuevo espacio', hint: 'mac-mini' },
  { label: 'Ajustes › Apariencia' },
  { label: 'Ajustes › Atajos' },
];
const found = (query: string) => rankActions(ACTIONS, query).map((a) => [a.label, a.hint].filter(Boolean).join(' · '));

test('an action is found by a word of it, or by the start of several in any order, ignoring accents', () => {
  assert.deepEqual(found('atajos'), ['Ajustes › Atajos']);
  assert.deepEqual(found('ajustes ata'), ['Ajustes › Atajos']);
  assert.deepEqual(found('ata AJUS'), ['Ajustes › Atajos']);
  assert.deepEqual(found('rapida'), ['Nota rápida']);
  assert.deepEqual(found('atajos nota'), []);
});

test('an action is found by its hint too, and those that match keep the order of the list', () => {
  assert.deepEqual(found('nuevo espacio'), ['Nuevo espacio · linux-box', 'Nuevo espacio · mac-mini']);
  assert.deepEqual(found('espacio mac'), ['Nuevo espacio · mac-mini']);
  assert.deepEqual(rankActions(ACTIONS, ' '), ACTIONS);
});

test('the branches to compare with start with the one the current started from, and origin\'s follow without repeating it', () => {
  assert.deepEqual(branchChoices('origin/release/2.0', ['feature/login', 'master', 'release/2.0']), [
    { value: '', label: 'origin/release/2.0' },
    { value: 'feature/login', label: 'origin/feature/login' },
    { value: 'master', label: 'origin/master' },
  ]);
  // Started from a local branch origin does not have: it stays first, and none of origin's is dropped.
  assert.deepEqual(branchChoices('prueba', ['master']), [
    { value: '', label: 'prueba' },
    { value: 'master', label: 'origin/master' },
  ]);
  assert.deepEqual(branchChoices(undefined, ['dev']), [{ value: 'dev', label: 'origin/dev' }]);
  assert.deepEqual(branchChoices(undefined, []), []);
});
