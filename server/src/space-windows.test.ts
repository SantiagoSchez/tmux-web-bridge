import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spaceStop } from '../../shared/space-windows.js';
import type { PaneInfo, WindowInfo } from '../../shared/types.js';

const pane = (over: Partial<PaneInfo> = {}): PaneInfo => ({
  id: '%1',
  index: 0,
  active: true,
  command: 'zsh',
  agent: null,
  path: '/srv/demo',
  title: '',
  icon: '',
  state: null,
  width: 100,
  height: 30,
  left: 0,
  top: 0,
  dead: false,
  inMode: false,
  ...over,
});

const windowOf = (name: string, index: number, panes: PaneInfo[] = [pane()], active = false): WindowInfo => ({
  id: `@${name}`,
  index,
  name,
  active,
  icon: '',
  state: null,
  pinned: false,
  autoName: false,
  bell: false,
  activity: false,
  zoomed: false,
  panes,
});

const agent = () => [pane({ agent: 'claude', state: 'busy' })];

/** «shell», with no agent and active, then «plan» and «tests», each with one. */
const api = () => [windowOf('shell', 1, [pane()], true), windowOf('plan', 2, agent()), windowOf('tests', 3, agent())];

test('from outside the space, opens its first window with an agent', () => {
  assert.equal(spaceStop(api(), null), '@plan');
  assert.equal(spaceStop(api(), '@elsewhere'), '@plan');
});

test('an agent in any pane of a window counts', () => {
  const split = [windowOf('shell', 1, [pane()], true), windowOf('split', 2, [pane(), pane({ id: '%2', active: false, agent: 'agy', state: 'idle' })])];
  assert.equal(spaceStop(split, null), '@split');
});

test('inside the space, opens the next window, with an agent or without one', () => {
  assert.equal(spaceStop(api(), '@plan'), '@tests');
  assert.equal(spaceStop(api(), '@shell'), '@plan');
  assert.equal(spaceStop([windowOf('plan', 1, agent()), windowOf('logs', 2)], '@plan'), '@logs');
});

test('goes round to the first window after the last', () => {
  assert.equal(spaceStop(api(), '@tests'), '@shell');
});

test('in a space with no agent, opens its active window, or else its first', () => {
  assert.equal(spaceStop([windowOf('guide', 1), windowOf('logs', 2, [pane()], true)], null), '@logs');
  assert.equal(spaceStop([windowOf('guide', 1), windowOf('logs', 2)], null), '@guide');
});

test('a space with one window stays at it', () => {
  assert.equal(spaceStop([windowOf('web', 1)], '@web'), '@web');
  assert.equal(spaceStop([windowOf('web', 1)], null), '@web');
});

test('goes by the number of each window, whatever order they come in', () => {
  const shuffled = [windowOf('tests', 7, agent()), windowOf('shell', 1, [pane()], true), windowOf('plan', 4, agent())];
  assert.equal(spaceStop(shuffled, null), '@plan');
  assert.equal(spaceStop(shuffled, '@plan'), '@tests');
  assert.equal(spaceStop(shuffled, '@tests'), '@shell');
});

test('counts an agent known only by the mark of the kit, as tmux reports the shell that started it', () => {
  const marked = [windowOf('shell', 1, [pane()], true), windowOf('plan', 2, [pane({ agentMark: 'claude', state: 'idle' })])];
  assert.equal(spaceStop(marked, null), '@plan');
});

test('counts an agent known only by its state, on a machine whose kit does not mark the panes', () => {
  const unmarked = [windowOf('guide', 1, [pane()], true), windowOf('review', 2, [pane({ state: 'busy' })])];
  assert.equal(spaceStop(unmarked, null), '@review');
});

test('a pane in an ssh session is no agent', () => {
  assert.equal(spaceStop([windowOf('remote', 1, [pane({ state: 'ssh' })]), windowOf('logs', 2, [pane()], true)], null), '@logs');
});

test('opens nothing in a space with no windows', () => {
  assert.equal(spaceStop([], null), null);
});
