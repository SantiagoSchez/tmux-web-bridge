import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_GITHUB_TEMPLATE, issueFromPath, parseIssueRef, renderIssueTemplate } from '../../shared/github.js';

const ISSUE = { repo: 'acme/shop', number: 42, title: 'Arreglar el login en móvil', url: 'https://github.com/acme/shop/issues/42' };

// ---------------------------------------------------------------- shared/github.ts

test('the default template gives the issue to do by its address', () => {
  assert.equal(renderIssueTemplate(DEFAULT_GITHUB_TEMPLATE, ISSUE), 'Haz el issue https://github.com/acme/shop/issues/42');
});

test('the template gets every issue placeholder and keeps anything else, $-patterns of the title included', () => {
  assert.equal(
    renderIssueTemplate('{repo}#{number}: {title} ({url}) {name}', ISSUE),
    'acme/shop#42: Arreglar el login en móvil (https://github.com/acme/shop/issues/42) {name}',
  );
  assert.equal(renderIssueTemplate('{title}', { ...ISSUE, title: "precio $& y $'" }), "precio $& y $'");
});

test('an issue reference takes only a GitHub owner/name and a positive number', () => {
  assert.deepEqual(parseIssueRef('acme/shop', 42), { repo: 'acme/shop', number: 42 });
  assert.deepEqual(parseIssueRef('Acme-Corp/my.app_2', '7'), { repo: 'Acme-Corp/my.app_2', number: 7 });
  for (const repo of ['acme/../admin', 'acme/..', 'acme/.', '-acme/shop', 'acme', 'acme/shop/x', 'ac me/shop', `${'a'.repeat(40)}/shop`, `acme/${'r'.repeat(101)}`, 'acme/shop?x=1', 42]) {
    assert.equal(parseIssueRef(repo, 1), null, String(repo));
  }
  for (const n of [0, -1, 1.5, '0', '01', '12345678901', 'x', null, undefined]) {
    assert.equal(parseIssueRef('acme/shop', n), null, String(n));
  }
});

test("an issue's page path is an issue; a pull request, the list or a sub-page is not", () => {
  assert.deepEqual(issueFromPath('/acme/shop/issues/42'), { repo: 'acme/shop', number: 42 });
  assert.deepEqual(issueFromPath('/acme/shop/issues/42/'), { repo: 'acme/shop', number: 42 });
  assert.equal(issueFromPath('/acme/shop/pull/43'), null);
  assert.equal(issueFromPath('/acme/shop/issues'), null);
  assert.equal(issueFromPath('/acme/shop/issues/new'), null);
  assert.equal(issueFromPath('/acme/shop/issues/42/linked_closing_reference'), null);
  assert.equal(issueFromPath('/orgs/acme/projects/1'), null);
});
