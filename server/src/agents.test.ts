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
