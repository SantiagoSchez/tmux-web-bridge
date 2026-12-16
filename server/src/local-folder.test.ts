import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isExtToPanel, isPanelToExt, localRevealResult } from '../../shared/local-folder.js';

test("the panel's messages to the extension: its hello and a reveal with its path", () => {
  assert.equal(isPanelToExt({ twb: 'panel', type: 'hello' }), true);
  assert.equal(isPanelToExt({ twb: 'panel', type: 'reveal', id: '1', path: '/home/ana/notes/plan.md', home: '/home/ana' }), true);
  assert.equal(isPanelToExt({ twb: 'panel', type: 'reveal', id: '1', path: '/srv/data/report.pdf' }), true);
});

test('a reveal may ask to open the folder itself, with a boolean', () => {
  assert.equal(isPanelToExt({ twb: 'panel', type: 'reveal', id: '1', path: '/home/ana/notes', open: true }), true);
  assert.equal(isPanelToExt({ twb: 'panel', type: 'reveal', id: '1', path: '/home/ana/notes', home: '/home/ana', open: false }), true);
  assert.equal(isPanelToExt({ twb: 'panel', type: 'reveal', id: '1', path: '/home/ana/notes', open: 'yes' }), false);
  assert.equal(isPanelToExt({ twb: 'panel', type: 'reveal', id: '1', path: '/home/ana/notes', open: 1 }), false);
});

test("anything else posted on the panel's page is not the panel talking to the extension", () => {
  assert.equal(isPanelToExt(null), false);
  assert.equal(isPanelToExt('reveal'), false);
  assert.equal(isPanelToExt({ type: 'hello' }), false);
  assert.equal(isPanelToExt({ twb: 'ext', type: 'hello' }), false);
  assert.equal(isPanelToExt({ twb: 'panel', type: 'open' }), false);
  assert.equal(isPanelToExt({ twb: 'panel', type: 'reveal', id: '1' }), false);
  assert.equal(isPanelToExt({ twb: 'panel', type: 'reveal', id: '1', path: 42 }), false);
  assert.equal(isPanelToExt({ twb: 'panel', type: 'reveal', id: '1', path: 'notes/plan.md' }), false);
  assert.equal(isPanelToExt({ twb: 'panel', type: 'reveal', path: '/a' }), false);
  assert.equal(isPanelToExt({ twb: 'panel', type: 'reveal', id: '1', path: '/a', home: 7 }), false);
});

test("the extension's answers to the panel: ready, and the result of a reveal", () => {
  assert.equal(isExtToPanel({ twb: 'ext', type: 'ready', reveal: true, machine: 'mac' }), true);
  assert.equal(isExtToPanel({ twb: 'ext', type: 'ready', reveal: false }), true);
  assert.equal(isExtToPanel({ twb: 'ext', type: 'revealed', id: '1', result: { ok: true, machine: 'mac' } }), true);
  assert.equal(isExtToPanel({ twb: 'ext', type: 'revealed', id: '1', result: { ok: false, error: 'No está' } }), true);
});

test('the panel ignores what is not an answer of the extension', () => {
  assert.equal(isExtToPanel({ twb: 'panel', type: 'hello' }), false);
  assert.equal(isExtToPanel({ twb: 'ext', type: 'ready' }), false);
  assert.equal(isExtToPanel({ twb: 'ext', type: 'revealed', id: '1' }), false);
  assert.equal(isExtToPanel({ twb: 'ext', type: 'revealed', id: '1', result: { ok: true } }), false);
  assert.equal(isExtToPanel({ twb: 'ext', type: 'revealed', result: { ok: false, error: 'x' } }), false);
});

test("the helper's answer is taken as it comes when it is one", () => {
  assert.deepEqual(localRevealResult({ ok: true, machine: 'mac' }), { ok: true, machine: 'mac' });
  assert.deepEqual(localRevealResult({ ok: false, error: '~/work/log.txt no está en este ordenador' }), { ok: false, error: '~/work/log.txt no está en este ordenador' });
});

test("any other answer of the helper is an error that says the helper's answer was not understood", () => {
  for (const odd of [undefined, null, 'OK', { ok: true }, { ok: false }, { ok: 'yes', machine: 'mac' }, { ok: false, error: 3 }]) {
    const r = localRevealResult(odd);
    assert.equal(r.ok, false);
    assert.match(r.ok ? '' : r.error, /ayudante/);
  }
});
