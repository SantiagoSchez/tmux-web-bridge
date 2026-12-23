import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { agentById } from '../../shared/agents.js';
import { agentsPhrase, countAgents, paneAt, resumableSession, resumeCommand, terminalActions, windowFits, windowSize } from '../../shared/panes.js';
import type { PaneInfo, WindowInfo } from '../../shared/types.js';

/** A window of panes at [left, top, width, height]; the first one is the active one. */
function win(rects: [number, number, number, number][], zoomed = false): WindowInfo {
  const panes = rects.map(([left, top, width, height], i): PaneInfo => ({
    id: `%${i}`, index: i, active: i === 0, command: 'zsh', agent: null, path: `/p${i}`, title: '', icon: '', state: null,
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

test('the floating 📎 and 🎤 at the end of a pane: the 📎 only on an agent that takes files', () => {
  const at = (agent: 'claude' | null) => terminalActions({ host: 'a', pane: { id: '%1', agent }, scrolledBack: false, dictating: null });
  assert.deepEqual(at('claude'), { attach: true, beside: false });
  assert.deepEqual(at(null), { attach: false, beside: false });
});

test('scrolled back, the page buttons take the corner unless the pane is dictating', () => {
  const pane = { id: '%1', agent: 'claude' as const };
  assert.equal(terminalActions({ host: 'a', pane, scrolledBack: true, dictating: null }), null);
  for (const phase of ['recording', 'sending'] as const) {
    assert.deepEqual(terminalActions({ host: 'a', pane, scrolledBack: true, dictating: { phase, host: 'a', pane: '%1' } }), { attach: false, beside: true });
  }
  // A dictation of another pane, or of the same pane id on another machine, does not keep it.
  assert.equal(terminalActions({ host: 'a', pane, scrolledBack: true, dictating: { phase: 'recording', host: 'a', pane: '%2' } }), null);
  assert.equal(terminalActions({ host: 'a', pane, scrolledBack: true, dictating: { phase: 'recording', host: 'b', pane: '%1' } }), null);
});

test('pins the command copied to resume a closed Claude Code: its session, else --continue, in its folder quoted only when needed', () => {
  const claude = { agent: 'claude' as const, state: 'idle' as const };
  assert.equal(resumeCommand({ ...claude, path: '/home/dev/shop', agentSession: 'abc-123' }), 'cd /home/dev/shop && claude --resume abc-123');
  assert.equal(resumeCommand({ ...claude, path: '/home/dev/shop' }), 'cd /home/dev/shop && claude --continue');
  assert.equal(resumeCommand({ ...claude, path: "/home/dev/it's here" }), "cd '/home/dev/it'\\''s here' && claude --continue");
});

test('a session id with other characters is left out of the command, which resumes as with none, for each agent', () => {
  const resume = (agent: 'claude' | 'agy' | 'copilot', agentSession: string) => resumeCommand({ agent, state: 'idle', path: '/home/dev/shop', agentSession });
  for (const id of ['abc;touch marca', '$(touch marca)', 'abc\ntouch marca', '-abc', 'a b', 'a/b']) {
    assert.equal(resume('claude', id), 'cd /home/dev/shop && claude --continue', JSON.stringify(id));
    assert.equal(resume('agy', id), 'cd /home/dev/shop && agy -c', JSON.stringify(id));
    assert.equal(resume('copilot', id), 'cd /home/dev/shop && NODE_OPTIONS=--title=copilot copilot --continue', JSON.stringify(id));
  }
  assert.equal(resume('claude', '0b9c.A_1-f'), 'cd /home/dev/shop && claude --resume 0b9c.A_1-f');
});

test('a session id is used only when it is letters, digits, «.», «_» and «-», and starts with no «-»', () => {
  for (const id of ['abc-123', '0b9c.A_1-f', '_x']) assert.equal(resumableSession(id), id);
  for (const id of ['abc;touch marca', 'abc\ntouch marca', '-abc', 'a b', 'a/b', '', undefined]) assert.equal(resumableSession(id), undefined, JSON.stringify(id));
});

// The copied command run by a real bash, with a `claude` that says which folder it was started in.
for (const [what, name] of [
  ['an escape character and a carriage return', 'a\x1b[201~\rtouch marca'],
  ['a new line and a TAB', "it's\na\tfolder\\n"],
]) {
  test(`the command copied for a folder with ${what} in its name holds no control character, and a shell enters that folder`, () => {
    const dir = realpathSync(mkdtempSync(join(tmpdir(), 'twb-resume-')));
    try {
      const path = join(dir, name);
      mkdirSync(path);
      writeFileSync(join(dir, 'claude'), '#!/bin/sh\npwd -P\n', { mode: 0o755 });

      const command = resumeCommand({ agent: 'claude', state: 'idle', path })!;

      assert.doesNotMatch(command, /[\x00-\x1f\x7f]/);
      const out = execFileSync('bash', ['--norc', '-c', command], { encoding: 'utf8', env: { PATH: `${dir}:${process.env.PATH}` }, cwd: dir });
      assert.equal(out, `${path}\n`);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
}

test('a pane the kit marks with an agent is resumed as that agent, and a pane with no agent is not resumed', () => {
  assert.equal(resumeCommand({ agent: null, agentMark: 'claude', state: 'idle', path: '/home/dev/shop', agentSession: 'abc-123' }), 'cd /home/dev/shop && claude --resume abc-123');
  assert.equal(resumeCommand({ agent: null, state: 'idle', path: '/home/dev/shop' }), null);
  assert.equal(resumeCommand({ agent: null, state: null, path: '/home/dev/shop' }), null);
});

const claude = agentById('claude');
const agy = agentById('agy');

test('the agents of some panes are counted per kind, in the order the panel knows them, whatever the panes order', () => {
  assert.deepEqual(countAgents([agy, null, claude, agy, claude, claude]), [
    { agent: claude, count: 3 },
    { agent: agy, count: 2 },
  ]);
  assert.deepEqual(countAgents([agy]), [{ agent: agy, count: 1 }]);
  assert.deepEqual(countAgents([null, null]), []);
  assert.deepEqual(countAgents([]), []);
});

test('the dialogs name the agents with a Claude and an Antigravity, as a person says them', () => {
  const phrase = (...ids: (typeof claude)[]) => agentsPhrase(countAgents(ids));
  assert.equal(phrase(claude), 'un Claude');
  assert.equal(phrase(agy), 'un Antigravity');
  assert.equal(phrase(claude, claude), '2 Claude');
  assert.equal(phrase(agy, claude), 'un Claude y un Antigravity');
  assert.equal(phrase(agy, claude, agy, agy), 'un Claude y 3 Antigravity');
  assert.equal(phrase(), '');
});

test('an Antigravity pane is resumed with its conversation, the same way the panel counts it in the close dialog', () => {
  const pane = { agent: 'agy' as const, agentMark: 'agy' as const, state: 'idle' as const, path: '/home/dev/shop', agentSession: 'abc-123' };
  assert.equal(resumeCommand(pane), 'cd /home/dev/shop && agy --conversation abc-123');
  assert.deepEqual(countAgents([agentById(pane.agentMark)]), [{ agent: agy, count: 1 }]);
});
