import assert from 'node:assert/strict';
import { test } from 'node:test';
import { paneAt, runsClaudeCode, terminalActions, windowFits, windowSize } from '../../shared/panes.js';
import type { PaneInfo, WindowInfo } from '../../shared/types.js';

/** A window of panes at [left, top, width, height]; the first one is the active one. */
function win(rects: [number, number, number, number][], zoomed = false): WindowInfo {
  const panes = rects.map(([left, top, width, height], i): PaneInfo => ({
    id: `%${i}`, index: i, active: i === 0, command: 'zsh', path: `/p${i}`, title: '', icon: '', state: null,
    width, height, left, top, dead: false, inMode: false,
  }));
  return { id: '@1', index: 0, name: 'w', active: true, icon: '', state: null, pinned: false, autoName: false, bell: false, activity: false, zoomed, panes };
}

const id = (w: WindowInfo, col: number, row: number, cols = 80, rows = 24) => paneAt(w, col, row, cols, rows)?.id;

test('side by side: the pane left or right of the border', () => {
  // tmux leaves column 40 for the border.
  const w = win([[0, 0, 40, 24], [41, 0, 39, 24]]);
  assert.equal(id(w, 0, 0), '%0');
  assert.equal(id(w, 39, 23), '%0');
  assert.equal(id(w, 41, 0), '%1');
  assert.equal(id(w, 79, 12), '%1');
});

test('one on top of the other: the pane above or below the border', () => {
  const w = win([[0, 0, 80, 12], [0, 13, 80, 11]]);
  assert.equal(id(w, 10, 11), '%0');
  assert.equal(id(w, 10, 13), '%1');
});

test('nothing on a border', () => {
  const w = win([[0, 0, 40, 24], [41, 0, 39, 24]]);
  assert.equal(id(w, 40, 5), undefined);
});

test('a zoomed window shows only its active pane, wherever the cell is', () => {
  // While zoomed, the active pane takes the whole window; the others keep their old place.
  const w = win([[0, 0, 80, 24], [41, 0, 39, 24]], true);
  w.panes.reverse();
  assert.equal(id(w, 60, 5), '%0');
});

test('nothing when the window does not fit in the terminal', () => {
  // tmux then shows part of it at an offset the panel does not know.
  const w = win([[0, 0, 100, 24], [0, 25, 100, 10]]);
  assert.equal(id(w, 10, 5), undefined);
  assert.equal(id(win([[0, 0, 80, 30]]), 10, 5), undefined);
});

test('a window fits while its panes stay inside the terminal; a zoomed one by its active pane alone', () => {
  assert.equal(windowFits(win([[0, 0, 40, 24], [41, 0, 39, 24]]), 80, 24), true);
  assert.equal(windowFits(win([[0, 0, 40, 24], [41, 0, 40, 24]]), 80, 24), false);
  assert.equal(windowFits(win([[0, 0, 80, 25]]), 80, 24), false);
  assert.equal(windowFits(win([[0, 0, 80, 24], [81, 0, 40, 24]], true), 80, 24), true);
});

test("a window's size is the right and bottom edge of its panes; a zoomed one's is its active pane's", () => {
  assert.deepEqual(windowSize(win([[0, 0, 40, 24], [41, 0, 39, 12], [41, 13, 39, 11]])), { width: 80, height: 24 });
  assert.deepEqual(windowSize(win([[0, 0, 53, 19]])), { width: 53, height: 19 });
  assert.deepEqual(windowSize(win([[0, 0, 80, 24], [81, 0, 40, 30]], true)), { width: 80, height: 24 });
});

test('a window smaller than the terminal sits at its top left corner', () => {
  const w = win([[0, 0, 30, 10], [31, 0, 29, 10]]);
  assert.equal(id(w, 35, 2), '%1');
  assert.equal(id(w, 35, 15), undefined);
});

test('a pane runs Claude Code when the hub reports its command as claude', () => {
  const pane = (command: string, state: PaneInfo['state'] = null) => ({ command, state });
  assert.equal(runsClaudeCode(pane('claude')), true);
  assert.equal(runsClaudeCode(pane('claude', 'busy')), true);
  assert.equal(runsClaudeCode(pane('zsh')), false);
  assert.equal(runsClaudeCode(pane('ssh', 'ssh')), false);
  // A shell left with the kit's mark of a Claude Code that exited.
  assert.equal(runsClaudeCode(pane('zsh', 'done')), false);
});

test('the floating 📎 and 🎤 at the end of a pane: the 📎 only on Claude Code', () => {
  const at = (command: string) => terminalActions({ host: 'a', pane: { id: '%1', command }, scrolledBack: false, dictating: null });
  assert.deepEqual(at('claude'), { attach: true, beside: false });
  assert.deepEqual(at('zsh'), { attach: false, beside: false });
});

test('scrolled back, the page buttons take the corner unless the pane is dictating', () => {
  const pane = { id: '%1', command: 'claude' };
  assert.equal(terminalActions({ host: 'a', pane, scrolledBack: true, dictating: null }), null);
  for (const phase of ['recording', 'sending'] as const) {
    assert.deepEqual(terminalActions({ host: 'a', pane, scrolledBack: true, dictating: { phase, host: 'a', pane: '%1' } }), { attach: false, beside: true });
  }
  // A dictation of another pane, or of the same pane id on another machine, does not keep it.
  assert.equal(terminalActions({ host: 'a', pane, scrolledBack: true, dictating: { phase: 'recording', host: 'a', pane: '%2' } }), null);
  assert.equal(terminalActions({ host: 'a', pane, scrolledBack: true, dictating: { phase: 'recording', host: 'b', pane: '%1' } }), null);
});
