import assert from 'node:assert/strict';
import test from 'node:test';
import type { PaneInfo } from '../../shared/types.js';
import { holdsAgent, windowCountText, windowNoun } from '../../shared/vocabulary.js';

type Pane = Pick<PaneInfo, 'agent' | 'agentMark' | 'state'>;

const SHELL: Pane = { agent: null, state: null };
const CLAUDE: Pane = { agent: 'claude', state: null };
const SSH: Pane = { agent: null, state: 'ssh' };
/** An agent started from a shell without job control: tmux reports the shell, the kit marks the pane. */
const MARKED: Pane = { agent: null, agentMark: 'claude', state: 'busy' };
/** A kit older than the agents' mark: it only publishes the state. */
const STATE_ONLY: Pane = { agent: null, state: 'done' };

test('a window with an agent is an «agente», whether it runs, is marked or only has its state', () => {
  for (const pane of [CLAUDE, MARKED, STATE_ONLY]) assert.deepEqual([holdsAgent([pane]), windowNoun([pane])], [true, 'agente'], JSON.stringify(pane));
});

test('a window with a shell, over ssh or with the mark of an agent that exited is a «terminal»', () => {
  for (const pane of [SHELL, SSH, { agent: null, agentMark: 'claude', state: null } satisfies Pane]) assert.deepEqual([holdsAgent([pane]), windowNoun([pane])], [false, 'terminal'], JSON.stringify(pane));
});

test('a split window is an «agente» when any of its panes holds one', () => {
  assert.equal(windowNoun([SHELL, CLAUDE]), 'agente');
  assert.equal(windowNoun([SHELL, SSH]), 'terminal');
});

test('a count names agents and terminals, in singular and plural', () => {
  const agent = { panes: [CLAUDE] };
  const terminal = { panes: [SHELL] };
  assert.equal(windowCountText([agent, terminal, agent]), '2 agentes y 1 terminal');
  assert.equal(windowCountText([agent, terminal, terminal]), '1 agente y 2 terminales');
});

test('a count leaves out the kind there is none of', () => {
  assert.equal(windowCountText([{ panes: [CLAUDE, SHELL] }]), '1 agente');
  assert.equal(windowCountText([{ panes: [SHELL] }, { panes: [SSH] }, { panes: [SHELL] }]), '3 terminales');
  assert.equal(windowCountText([]), '');
});
