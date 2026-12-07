import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CLICK_GAP_MS, clickReport, tapAction } from '../../shared/tap.js';

const base = { onLink: false, typing: false, atEnd: true, mouse: true, sinceClick: Infinity, outsideBox: false };

test('a tap on a link opens it, with no click and no keyboard', () => {
  assert.deepEqual(tapAction({ ...base, onLink: true }), { kind: 'link' });
  assert.deepEqual(tapAction({ ...base, onLink: true, typing: true }), { kind: 'link' });
  assert.deepEqual(tapAction({ ...base, onLink: true, atEnd: false }), { kind: 'link' });
});

test('a tap while typing moves the cursor, with no click', () => {
  assert.deepEqual(tapAction({ ...base, typing: true }), { kind: 'cursor' });
});

test('a tap while typing outside Claude Code\'s input box clicks there, as with the keyboard hidden: its menu takes the tap', () => {
  assert.deepEqual(tapAction({ ...base, typing: true, outsideBox: true }), { kind: 'click', click: true, keyboard: true });
  assert.deepEqual(tapAction({ ...base, typing: true, outsideBox: true, mouse: false }), { kind: 'click', click: false, keyboard: true });
  assert.deepEqual(tapAction({ ...base, typing: true, outsideBox: true, sinceClick: 150 }), { kind: 'click', click: false, keyboard: true });
});

test('a link outside the box still opens while typing', () => {
  assert.deepEqual(tapAction({ ...base, typing: true, outsideBox: true, onLink: true }), { kind: 'link' });
});

test('a tap at the live end clicks the pane and brings up the keyboard', () => {
  assert.deepEqual(tapAction(base), { kind: 'click', click: true, keyboard: true });
});

test('a tap while reading back only clicks the pane', () => {
  assert.deepEqual(tapAction({ ...base, atEnd: false }), { kind: 'click', click: true, keyboard: false });
});

test('with the mouse off a tap sends no click: the keyboard at the live end, nothing while reading back', () => {
  assert.deepEqual(tapAction({ ...base, mouse: false }), { kind: 'click', click: false, keyboard: true });
  assert.deepEqual(tapAction({ ...base, mouse: false, atEnd: false }), { kind: 'click', click: false, keyboard: false });
});

test('a tap right after a click sends no click, so tmux never sees a double click, and keeps the keyboard rule', () => {
  assert.deepEqual(tapAction({ ...base, sinceClick: 150 }), { kind: 'click', click: false, keyboard: true });
  assert.deepEqual(tapAction({ ...base, sinceClick: CLICK_GAP_MS - 1, atEnd: false }), { kind: 'click', click: false, keyboard: false });
});

test('a tap once the gap has passed clicks again', () => {
  assert.deepEqual(tapAction({ ...base, sinceClick: CLICK_GAP_MS }), { kind: 'click', click: true, keyboard: true });
  assert.deepEqual(tapAction({ ...base, sinceClick: 700 }), { kind: 'click', click: true, keyboard: true });
});

test('a tap just past tmux double-click time (300 ms) still sends no click: the network may have delayed the first', () => {
  assert.deepEqual(tapAction({ ...base, sinceClick: 320 }), { kind: 'click', click: false, keyboard: true });
});

test('the click is an SGR left-button press and release at the 1-based cell', () => {
  assert.equal(clickReport(0, 0), '\x1b[<0;1;1M\x1b[<0;1;1m');
  assert.equal(clickReport(9, 4), '\x1b[<0;10;5M\x1b[<0;10;5m');
});

test('the SGR click reaches columns the legacy encoding cannot (past 223)', () => {
  assert.equal(clickReport(299, 2), '\x1b[<0;300;3M\x1b[<0;300;3m');
});
