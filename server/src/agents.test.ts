import assert from 'node:assert/strict';
import { test } from 'node:test';
import { agentById, agentByProcess, agentOf, launchAgent, machineAgent, markedAgentOf, noAgentRuns } from '../../shared/agents.js';
import type { PaneInfo } from '../../shared/types.js';

test('Claude Code runs where tmux reports claude or the version Claude Code sets as its process title', () => {
  assert.equal(agentByProcess('claude')?.id, 'claude');
  assert.equal(agentByProcess('2.1.301')?.id, 'claude');
  assert.equal(agentByProcess('zsh'), null);
  assert.equal(agentByProcess('claudette'), null);
});

test('a machine command starts Claude Code when its program is claude, by name or by path', () => {
  assert.equal(machineAgent('claude')?.id, 'claude');
  assert.equal(machineAgent('/usr/local/bin/claude --model x')?.id, 'claude');
  assert.equal(machineAgent('~/.local/bin/claude')?.id, 'claude');
  assert.equal(machineAgent('nvim'), null);
  assert.equal(machineAgent('claudette'), null);
  assert.equal(machineAgent(''), null);
});

test('a machine command starts Antigravity when its program is agy, by name or by path', () => {
  assert.equal(machineAgent('agy')?.id, 'agy');
  assert.equal(machineAgent('/usr/local/bin/agy --model fast')?.id, 'agy');
  assert.equal(machineAgent('agyfetch'), null);
});

test('a launch without an agent starts the one the machine command starts, with its options', () => {
  assert.deepEqual(
    (({ provider, command }) => [provider.id, command])(launchAgent('claude --model opus')),
    ['claude', 'claude --model opus'],
  );
  assert.deepEqual(
    (({ provider, command }) => [provider.id, command])(launchAgent('/usr/local/bin/agy --model fast')),
    ['agy', '/usr/local/bin/agy --model fast'],
  );
});

test('a launch of the agent the machine command starts keeps that command', () => {
  const { provider, command } = launchAgent('claude --model opus', 'claude');
  assert.equal(provider.id, 'claude');
  assert.equal(command, 'claude --model opus');
});

test("a launch of another agent than the machine's types that agent's own command, without the machine's options", () => {
  const { provider, command } = launchAgent('claude --model opus', 'agy');
  assert.equal(provider.id, 'agy');
  assert.equal(command, 'agy');
  assert.equal(launchAgent('agy --model fast', 'claude').command, 'claude');
});

test('a machine command that starts no agent launches Claude Code with its own command', () => {
  for (const command of ['nvim', '']) {
    const { provider, command: typed } = launchAgent(command);
    assert.equal(provider.id, 'claude', command);
    assert.equal(typed, 'claude', command);
  }
  assert.equal(launchAgent('nvim', 'agy').command, 'agy');
});

test('only Claude Code makes a worktree for itself', () => {
  assert.equal(agentById('claude')!.worktrees, true);
  assert.equal(agentById('agy')!.worktrees, false);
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

test('no agent runs in a window whose panes run none, whatever mark an agent that ended left', () => {
  assert.equal(noAgentRuns([pane({}), pane({ agentMark: 'claude' })]), true);
  assert.equal(noAgentRuns([pane({}), pane({ agent: 'agy' })]), false);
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
