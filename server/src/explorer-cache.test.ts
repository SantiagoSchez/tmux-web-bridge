import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cachedEntry, EXPLORER_CACHE_PLACES, explorerAccount, EXPLORER_CACHE_TTL, isBoards, isIssues, isLists, isRepos, readExplorerCache, withEntry, type ExplorerCacheData } from '../../shared/explorer-cache.js';

const HOUR = 60 * 60 * 1000;
const NOW = Date.UTC(2026, 11, 6, 20, 0);
const anyArray = (v: unknown): v is unknown[] => Array.isArray(v);
const BOARDS = [{ id: '5f1e2d3c4b5a69788796a5b4', name: 'Producto', updatedAt: '2026-12-05T10:00:00.000Z' }];

const empty = (): ExplorerCacheData => readExplorerCache(null);

test('what the device kept is read back as it was written', () => {
  const data = withEntry(empty(), 'places:trello', 'Ana (@ana)', BOARDS, NOW);
  const again = readExplorerCache(JSON.parse(JSON.stringify(data)));
  assert.deepEqual(cachedEntry(again, 'places:trello', 'Ana (@ana)', NOW, isBoards), { value: BOARDS, at: NOW, stale: false });
});

test('a kept value of another version, or a broken one, is dropped whole', () => {
  const data = withEntry(empty(), 'places:trello', 'Ana (@ana)', BOARDS, NOW);
  for (const raw of [{ ...data, version: 2 }, { version: 1 }, { version: 1, entries: [] }, 'texto', 42, null, undefined]) {
    assert.equal(cachedEntry(readExplorerCache(raw), 'places:trello', 'Ana (@ana)', NOW, isBoards), null, JSON.stringify(raw));
  }
});

test('an entry without a numeric time, a string account or a list is dropped, and the others stay', () => {
  const good = { at: NOW, account: 'ana', value: BOARDS };
  const data = readExplorerCache({
    version: 1,
    entries: { 'places:trello': good, 'places:github': { at: 'ayer', account: 'ana', value: [] }, 'github:acme/a': { at: NOW, account: 7, value: [] }, 'github:acme/b': { at: NOW, account: 'ana', value: {} }, 'github:acme/c': null },
  });
  assert.deepEqual(Object.keys(data.entries), ['places:trello']);
});

test('nothing is given for a key never read, or one read with another account', () => {
  const data = withEntry(empty(), 'places:trello', 'Ana (@ana)', BOARDS, NOW);
  assert.equal(cachedEntry(data, 'places:github', 'Ana (@ana)', NOW, anyArray), null);
  assert.equal(cachedEntry(data, 'places:trello', 'Otra (@otra)', NOW, anyArray), null);
});

test('an entry is stale only once it is more than an hour old', () => {
  const data = withEntry(empty(), 'github:acme/shop', 'octocat', [], NOW);
  assert.equal(cachedEntry(data, 'github:acme/shop', 'octocat', NOW + HOUR - 1, anyArray)?.stale, false);
  assert.equal(cachedEntry(data, 'github:acme/shop', 'octocat', NOW + EXPLORER_CACHE_TTL + 1, anyArray)?.stale, true);
});

test('a kept value the guard refuses is not given', () => {
  const data = withEntry(empty(), 'places:trello', 'ana', [{ id: 3 }], NOW);
  assert.equal(cachedEntry(data, 'places:trello', 'ana', NOW, isBoards), null);
});

test('past the cap, the place read longest ago is dropped, never the boards or the repositories', () => {
  let data = withEntry(empty(), 'places:trello', 'ana', BOARDS, NOW - 10 * HOUR);
  data = withEntry(data, 'places:github', 'octocat', [], NOW - 10 * HOUR);
  for (let i = 0; i < EXPLORER_CACHE_PLACES; i++) data = withEntry(data, `github:acme/repo-${i}`, 'octocat', [], NOW - HOUR + i);
  data = withEntry(data, 'github:acme/new', 'octocat', [], NOW);
  const keys = Object.keys(data.entries);
  assert.equal(keys.length, EXPLORER_CACHE_PLACES + 2);
  assert.ok(keys.includes('places:trello') && keys.includes('places:github'));
  assert.ok(!keys.includes('github:acme/repo-0'), 'the oldest place is dropped');
  assert.ok(keys.includes('github:acme/repo-1') && keys.includes('github:acme/new'));
});

test('writing a place again replaces it and makes it the newest', () => {
  let data = withEntry(empty(), 'github:acme/shop', 'octocat', [], NOW - 2 * HOUR);
  data = withEntry(data, 'github:acme/shop', 'octocat', [{ number: 1 }], NOW);
  assert.deepEqual(cachedEntry(data, 'github:acme/shop', 'octocat', NOW, anyArray), { value: [{ number: 1 }], at: NOW, stale: false });
});

test('the guards take what the routes give and refuse a value missing what the explorer reads', () => {
  assert.ok(isBoards(BOARDS));
  assert.ok(isBoards([{ id: 'b', name: 'Sin fecha' }]));
  assert.ok(!isBoards([{ id: 'b' }]));

  const repo = { repo: 'acme/shop', description: '', updatedAt: '2026-12-05T10:00:00Z', private: true };
  assert.ok(isRepos([repo]));
  assert.ok(!isRepos([{ ...repo, repo: 7 }]));

  const card = { id: 'c', name: 'Login', idShort: 3, url: 'https://trello.com/c/abc', labels: [{ name: 'Bug', color: 'red' }], desc: '', updatedAt: '', members: ['Ana'] };
  assert.ok(isLists([{ id: 'l', name: 'Backlog', cards: [card] }]));
  assert.ok(!isLists([{ id: 'l', name: 'Backlog', cards: [{ ...card, idShort: '3' }] }]));
  assert.ok(!isLists([{ id: 'l', name: 'Backlog' }]));

  const issue = { repo: 'acme/shop', number: 42, title: 'Login', url: 'https://github.com/acme/shop/issues/42', labels: [{ name: 'bug' }], state: 'open', assignees: [], body: '', updatedAt: '' };
  assert.ok(isIssues([issue]));
  assert.ok(!isIssues([{ ...issue, labels: 'bug' }]));
  assert.ok(!isIssues([{ ...issue, number: '42' }]));
  assert.ok(!isIssues('nada'));
});

test('whose kept values show: the account the hub named, and none while it has not answered or none is set up', () => {
  const data = withEntry(empty(), 'places:trello', 'Ana (@ana)', BOARDS, NOW);
  assert.equal(explorerAccount(data, 'trello', { configured: true, account: 'Luis (@luis)' }), 'Luis (@luis)');
  assert.equal(explorerAccount(data, 'trello', null), undefined);
  assert.equal(explorerAccount(data, 'trello', { configured: false }), undefined);
});

test('when the hub could not name the account, the one this device read that origin with last', () => {
  let data = withEntry(empty(), 'places:trello', 'Ana (@ana)', BOARDS, NOW - 2 * HOUR);
  data = withEntry(data, 'trello:5f1e2d3c4b5a69788796a5b4', 'Luis (@luis)', [], NOW - HOUR);
  data = withEntry(data, 'places:github', 'otro', [], NOW);
  data = withEntry(data, 'github:acme/shop', 'otro', [], NOW);
  assert.equal(explorerAccount(data, 'trello', { configured: true }), 'Luis (@luis)');
  assert.equal(explorerAccount(data, 'github', { configured: true }), 'otro');
});

test('when the hub could not name the account and nothing of that origin was kept, none', () => {
  const data = withEntry(empty(), 'places:github', 'otro', [], NOW);
  assert.equal(explorerAccount(data, 'trello', { configured: true }), undefined);
  assert.equal(explorerAccount(empty(), 'github', { configured: true }), undefined);
});
