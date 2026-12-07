import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HIDDEN_MAX, labelColumns, nameBreaks, placeKey, sanitizeExplorerHidden, splitHidden } from '../../shared/task-explorer.js';

const BOARD = '5f1e2d3c4b5a69788796a5b4';
const OTHER = 'aaaaaaaaaaaaaaaaaaaaaaaa';

test('a place key names the Trello board or the GitHub repository', () => {
  assert.equal(placeKey('trello', BOARD), `trello:${BOARD}`);
  assert.equal(placeKey('github', 'acme/shop'), 'github:acme/shop');
});

test('the hidden places keep the well-formed keys of both kinds, in order and once each', () => {
  const raw = [`trello:${BOARD}`, 'github:acme/shop', 'github:acme/shop', `trello:${OTHER}`, 'github:acme/old.repo'];
  assert.deepEqual(sanitizeExplorerHidden(raw, []), [`trello:${BOARD}`, 'github:acme/shop', `trello:${OTHER}`, 'github:acme/old.repo']);
});

test('the hidden places drop malformed keys', () => {
  const raw = ['trello:123', `trello:${BOARD.toUpperCase()}x`, 'github:acme', 'github:acme/shop/extra', 'github:-acme/shop', 'github:acme/..', 'gitlab:acme/shop', 42, null, { key: 'github:acme/shop' }, `trello:${BOARD}`];
  assert.deepEqual(sanitizeExplorerHidden(raw, []), [`trello:${BOARD}`]);
});

test('the hidden places keep at most the cap, the first ones', () => {
  const raw = Array.from({ length: HIDDEN_MAX + 20 }, (_, i) => `github:acme/repo-${i}`);
  const kept = sanitizeExplorerHidden(raw, []);
  assert.equal(kept.length, HIDDEN_MAX);
  assert.equal(kept[0], 'github:acme/repo-0');
  assert.equal(kept.at(-1), `github:acme/repo-${HIDDEN_MAX - 1}`);
});

test('a value that is not a list leaves the hidden places as they were', () => {
  const previous = ['github:acme/shop'];
  assert.deepEqual(sanitizeExplorerHidden('github:acme/old', previous), previous);
  assert.deepEqual(sanitizeExplorerHidden(undefined, previous), previous);
  assert.deepEqual(sanitizeExplorerHidden([], previous), []);
});

test('places split into shown and hidden, each in the order given', () => {
  const places = [{ k: 'github:acme/a' }, { k: 'github:acme/b' }, { k: 'github:acme/c' }, { k: 'github:acme/d' }];
  const { shown, hidden } = splitHidden(places, (p) => p.k, ['github:acme/d', 'github:acme/b', 'github:acme/gone']);
  assert.deepEqual(shown.map((p) => p.k), ['github:acme/a', 'github:acme/c']);
  assert.deepEqual(hidden.map((p) => p.k), ['github:acme/b', 'github:acme/d']);
});

const issue = (n: number, ...labels: string[]) => ({ n, labels: labels.map((name) => ({ name })) });

test('issues go into a column per label, alphabetically without accents or case, each in every column of its labels', () => {
  const cols = labelColumns([issue(42, 'ui', 'bug'), issue(7, 'Épica'), issue(3, 'bug'), issue(9, 'documentación')]);
  assert.deepEqual(
    cols.map((c) => [c.label, c.items.map((i) => i.n)]),
    [
      ['bug', [42, 3]],
      ['documentación', [9]],
      ['Épica', [7]],
      ['ui', [42]],
    ],
  );
});

test('issues without a named label go into a last column, which is there only when one exists', () => {
  const cols = labelColumns([issue(1), issue(2, 'bug'), issue(3, '')]);
  assert.deepEqual(
    cols.map((c) => [c.label, c.items.map((i) => i.n)]),
    [
      ['bug', [2]],
      [null, [1, 3]],
    ],
  );
  assert.equal(labelColumns([issue(2, 'bug')]).at(-1)?.label, 'bug');
});

test('labels that differ only in case are two columns, as on GitHub, and no issues give no columns', () => {
  const cols = labelColumns([issue(1, 'Bug'), issue(2, 'bug')]);
  assert.deepEqual(cols.map((c) => [c.label, c.items.map((i) => i.n)]), [
    ['Bug', [1]],
    ['bug', [2]],
  ]);
  assert.deepEqual(labelColumns([]), []);
});

test('a name breaks after each slash, dash, dot or underscore, and nowhere else', () => {
  assert.deepEqual(nameBreaks('acme/tmux-web-bridge'), ['acme/', 'tmux-', 'web-', 'bridge']);
  assert.deepEqual(nameBreaks('acme/site.example.com'), ['acme/', 'site.', 'example.', 'com']);
  assert.deepEqual(nameBreaks('my_app'), ['my_', 'app']);
  assert.deepEqual(nameBreaks('Plataforma Agéntica de IA'), ['Plataforma Agéntica de IA']);
});

test('separators at the end or in a row give no empty part, and an empty name gives none', () => {
  assert.deepEqual(nameBreaks('HD&MOV - Caminos'), ['HD&MOV -', ' Caminos']);
  assert.deepEqual(nameBreaks('a--b/'), ['a-', '-', 'b/']);
  assert.deepEqual(nameBreaks(''), []);
});
