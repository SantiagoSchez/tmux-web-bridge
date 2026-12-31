import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { HostInfo, HostStatus, PaneState } from '../../shared/types.js';
import { noticeState, paneListed, paneResolved } from './pane-notice.js';
import type { PaneNotice } from './push.js';

/** The hub's reading of a machine with the pane %1 in `state`, or without that pane. */
function reading(state: PaneState | null | undefined, status: HostStatus = 'ok'): HostInfo {
  const panes = state === undefined ? [{ id: '%2', state: 'question' }] : [{ id: '%2', state: 'question' }, { id: '%1', state }];
  return { id: 'mac', name: 'Mac', status, sessions: [{ id: '$1', windows: [{ id: '@1', panes }] }] } as unknown as HostInfo;
}

const notice = (state: PaneState, serverPid: number | null = null): PaneNotice => ({ kind: 'pane', host: 'mac', serverPid, pane: '%1', state });

test('a question or a permission request answered is resolved', () => {
  for (const asked of ['question', 'attention'] as const) {
    for (const now of ['busy', 'idle'] as const) assert.equal(paneResolved(notice(asked), reading(now)), true, `${asked} → ${now}`);
  }
});

test('a finished turn is resolved once its agent works again', () => {
  assert.equal(paneResolved(notice('done'), reading('busy')), true);
});

test('a finished turn is resolved once it has been seen', () => {
  assert.equal(paneResolved(notice('done'), reading('idle')), true);
});

test('the notice of a pane that is closed, or of an agent that left it, is resolved', () => {
  for (const state of ['question', 'attention', 'done'] as const) {
    assert.equal(paneResolved(notice(state), reading(undefined)), true, state);
    assert.equal(paneResolved(notice(state), reading(null)), true, state);
  }
});

test('a pane that still shows the state of its notice is waiting', () => {
  for (const state of ['question', 'attention', 'done', 'idle'] as const) {
    assert.equal(paneResolved(notice(state), reading(state)), false, state);
  }
});

test('a question that becomes a permission request, or the other way round, is still waiting', () => {
  assert.equal(paneResolved(notice('question'), reading('attention')), false);
  assert.equal(paneResolved(notice('attention'), reading('question')), false);
});

test('a finished turn whose pane now asks something is resolved', () => {
  for (const finished of ['done', 'idle'] as const) {
    assert.equal(paneResolved(notice(finished), reading('question')), true, finished);
    assert.equal(paneResolved(notice(finished), reading('attention')), true, finished);
  }
});

test('a machine the hub has no good reading of resolves nothing', () => {
  for (const status of ['error', 'connecting'] as const) {
    assert.equal(paneResolved(notice('question'), reading('busy', status)), false, status);
    assert.equal(paneResolved(notice('question'), reading(undefined, status)), false, status);
  }
});

test('the notices of a machine taken out of the panel are resolved', () => {
  assert.equal(paneResolved(notice('question'), undefined), true);
});

test('a finished turn whose pane never showed the mark waits until its agent works again', () => {
  const state = noticeState('done', 'idle', 'ok');
  assert.equal(paneResolved(notice(state), reading('idle')), false);
  assert.equal(paneResolved(notice(state), reading('busy')), true);
});

test('a notice answered while it was being prepared is resolved as soon as it is recorded', () => {
  assert.equal(paneResolved(notice(noticeState('question', 'busy', 'ok')), reading('busy')), true);
  assert.equal(paneResolved(notice(noticeState('attention', 'idle', 'ok')), reading('idle')), true);
  assert.equal(paneResolved(notice(noticeState('attention', 'busy', 'ok')), reading('busy')), true);
  assert.equal(paneResolved(notice(noticeState('done', 'busy', 'ok')), reading('busy')), true);
});

test('a finished turn noticed without a good reading waits on its mark, whatever the old reading showed', () => {
  for (const status of ['error', 'connecting'] as const) assert.equal(noticeState('done', 'idle', status), 'done', status);
});

// ---------------------------------------------------------------- the tmux server that gave the pane its id

test('a restarted tmux server resolves the notice, whatever its new pane with the same id shows', () => {
  for (const state of ['question', 'attention', 'done'] as const) {
    assert.equal(paneResolved(notice(state, 100), { ...reading(state), serverPid: 200 }), true, state);
  }
});

test('the same tmux server, or a pid unknown on either side, changes nothing', () => {
  for (const [sent, now] of [[100, 100], [null, 200], [100, undefined], [null, undefined]] as const) {
    assert.equal(paneResolved(notice('question', sent), { ...reading('question'), serverPid: now }), false, `${sent} → ${now}`);
  }
});

test('a tmux server with another pid on a machine without a good reading resolves nothing', () => {
  assert.equal(paneResolved(notice('question', 100), { ...reading('question', 'error'), serverPid: 200 }), false);
});

test('«Pendientes» lists the pane of a notice of a connected machine, unless the notice waits on 🤖', () => {
  for (const state of ['question', 'attention', 'done'] as const) assert.equal(paneListed(notice(state), reading(state)), true, state);
  assert.equal(paneListed(notice('idle'), reading('idle')), false);
});

test('«Pendientes» lists no pane of a machine without a good reading, nor of one taken out of the panel', () => {
  for (const status of ['error', 'connecting'] as const) assert.equal(paneListed(notice('question'), reading('question', status)), false, status);
  assert.equal(paneListed(notice('question'), undefined), false);
});
