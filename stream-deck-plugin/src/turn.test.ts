import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { StatusPane } from '../../shared/types.js';
import { nextInTurn, paneKey } from './turn.js';

function pane(host: string, id: string): StatusPane {
  return { host, hostName: host, space: 's', spaceNum: 1, window: '@1', windowIndex: 1, windowName: id, pane: id, paneIndex: 0, agent: 'claude', palette: 1, state: 'question', link: `#/h/${host}/w/1/p/${id.slice(1)}` };
}

const A = pane('dev-box', '%1');
const B = pane('dev-box', '%2');
const C = pane('mac', '%1'); // the same pane id as A, on another machine

test('with nothing opened yet the turn starts at the most urgent', () => {
  assert.equal(nextInTurn([A, B, C], null), A);
});

test('each long press opens the pane after the last one, and the first after the last', () => {
  const opened: string[] = [];
  let last = paneKey(A); // a short press opened A
  for (let i = 0; i < 3; i++) {
    const p = nextInTurn([A, B, C], last)!;
    opened.push(`${p.host}${p.pane}`);
    last = paneKey(p);
  }
  assert.deepEqual(opened, ['dev-box%2', 'mac%1', 'dev-box%1']);
});

test('when the last one opened no longer waits, the turn goes back to the most urgent', () => {
  assert.equal(nextInTurn([A, C], paneKey(B)), A);
});

test('with nothing waiting there is nothing to open', () => {
  assert.equal(nextInTurn([], paneKey(A)), undefined);
});
