import assert from 'node:assert/strict';
import { test } from 'node:test';
import { agentById, agentByCommand, agentByProcess, agentOf, markedAgentOf } from '../../shared/agents.js';
import type { PaneInfo } from '../../shared/types.js';

test('Claude Code runs where tmux reports claude or the version Claude Code sets as its process title', () => {
  assert.equal(agentByProcess('claude')?.id, 'claude');
  assert.equal(agentByProcess('2.1.301')?.id, 'claude');
  assert.equal(agentByProcess('zsh'), null);
  assert.equal(agentByProcess('claudette'), null);
});

test('a typed command starts Claude Code when its program is claude, by name or by path', () => {
  assert.equal(agentByCommand('claude')?.id, 'claude');
  assert.equal(agentByCommand('/usr/local/bin/claude --model x')?.id, 'claude');
  assert.equal(agentByCommand('~/.local/bin/claude')?.id, 'claude');
  assert.equal(agentByCommand('nvim'), null);
  assert.equal(agentByCommand('claudette'), null);
  assert.equal(agentByCommand(''), null);
});

test('an agent id the hub does not know gives no agent', () => {
  assert.equal(agentById('claude')?.name, 'Claude Code');
  assert.equal(agentById('codex'), null);
  assert.equal(agentById(''), null);
});

const pane = (o: Partial<Pick<PaneInfo, 'agent' | 'agentMark' | 'state'>>): Pick<PaneInfo, 'agent' | 'agentMark' | 'state'> => ({ agent: null, state: null, ...o });

test("a pane's agent is the one whose process runs there, whatever the kit marks", () => {
  assert.equal(agentOf(pane({ agent: 'claude', state: 'busy' }))?.id, 'claude');
  // A shell left with the mark of a Claude Code that exited, or started from a shell without job control.
  assert.equal(agentOf(pane({ agentMark: 'claude', state: 'done' })), null);
  assert.equal(agentOf(pane({})), null);
});

test("a pane's marked agent is the running one, else the one the kit marks a pane in a state other than ssh with", () => {
  assert.equal(markedAgentOf(pane({ agent: 'claude' }))?.id, 'claude');
  assert.equal(markedAgentOf(pane({ agentMark: 'claude', state: 'done' }))?.id, 'claude');
  assert.equal(markedAgentOf(pane({ agentMark: 'claude', state: 'question' }))?.id, 'claude');
  // The kit marks an ssh pane with 📡 only; a stale agent mark there names no agent.
  assert.equal(markedAgentOf(pane({ agentMark: 'claude', state: 'ssh' })), null);
  assert.equal(markedAgentOf(pane({ agentMark: 'claude' })), null);
  // A machine on the previous kit publishes no agent mark.
  assert.equal(markedAgentOf(pane({ state: 'done' })), null);
});

test('Antigravity runs where tmux reports agy, and no shell or other program is taken for it', () => {
  assert.equal(agentByProcess('agy')?.id, 'agy');
  assert.equal(agentByProcess('agy')?.name, 'Antigravity');
  assert.equal(agentByProcess('zsh'), null);
  assert.equal(agentByProcess('agyx'), null);
  assert.equal(agentByProcess('2.1.301')?.id, 'claude');
});

test('an agy pane is Antigravity whether tmux reports its process or the kit marks it', () => {
  assert.equal(agentOf(pane({ agent: 'agy', state: 'busy' }))?.id, 'agy');
  // The kit's mark on a shell, after agy exited: no agent runs there.
  assert.equal(agentOf(pane({ agentMark: 'agy', state: 'done' })), null);
  assert.equal(markedAgentOf(pane({ agentMark: 'agy', state: 'done' }))?.id, 'agy');
  assert.equal(markedAgentOf(pane({ agentMark: 'agy', state: 'ssh' })), null);
  assert.equal(agentById('agy')?.id, 'agy');
});

test('agy is resumed in its folder with its conversation, or with the last one when the hub has none', () => {
  const agy = agentById('agy')!;
  assert.equal(agy.resume({ path: '/home/dev/shop', session: 'abc-123' }), 'cd /home/dev/shop && agy --conversation abc-123');
  assert.equal(agy.resume({ path: '/home/dev/shop' }), 'cd /home/dev/shop && agy -c');
  assert.equal(agy.resume({ path: '/home/dev/my shop' }), "cd '/home/dev/my shop' && agy -c");
});

test('a typed command starts Claude Code only: launching agy from the panel waits for its own change', () => {
  assert.equal(agentByCommand('agy'), null);
  assert.equal(agentByCommand('claude')?.id, 'claude');
});

test('typing agy into a shell is the command as it is, in the folder the hub prepared when there is one', () => {
  const agy = agentById('agy')!;
  assert.equal(agy.launch({ command: 'agy', skipPermissions: false }), 'agy');
  assert.equal(agy.launch({ command: 'agy', skipPermissions: true, cd: '/home/dev/shop' }), "cd '/home/dev/shop' && agy");
});
