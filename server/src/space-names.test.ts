import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { PaneInfo, SessionInfo, WindowInfo } from '../../shared/types.js';
import { oneWindowNames } from '../../shared/space-names.js';

function pane(command: string): PaneInfo {
  return { id: '%1', index: 0, active: true, command, agent: null, path: '/home/ana/work/shop', title: '', icon: '', state: null, width: 80, height: 24, left: 0, top: 0, dead: false, inMode: false };
}

/** The space «shop» with a single window: its name, whether it was set by hand, whether tmux names it, and its pane's command. */
function space(name: string, opts: { pinned?: boolean; autoName?: boolean; command?: string } = {}): { session: SessionInfo; window: WindowInfo } {
  const window: WindowInfo = { id: '@1', index: 1, name, active: true, icon: '', state: null, pinned: opts.pinned ?? false, autoName: opts.autoName ?? false, bell: false, activity: false, zoomed: false, panes: [pane(opts.command ?? 'claude')] };
  const session: SessionInfo = { id: '$1', name: 'shop', created: 1, num: 1, icon: '', attached: 0, windows: [window] };
  return { session, window };
}

test('a window named apart from its space leads, and the space is the other name', () => {
  const { session, window } = space('Login en el móvil');
  assert.deepEqual(oneWindowNames(session, window), { lead: 'Login en el móvil', other: 'shop', pinned: false, auto: false });
});

test("a shell tmux names after its command leaves the lead to the space's name", () => {
  const { session, window } = space('zsh', { autoName: true, command: 'zsh' });
  assert.deepEqual(oneWindowNames(session, window), { lead: 'shop', other: 'zsh', pinned: false, auto: true });
});

test("a shell scrolled back, which tmux names «[tmux]», still leaves the lead to the space's name", () => {
  const { session, window } = space('[tmux]', { autoName: true, command: 'zsh' });
  assert.deepEqual(oneWindowNames(session, window), { lead: 'shop', other: '[tmux]', pinned: false, auto: true });
});

test('a name set by hand leads with its mark, even when it equals the command', () => {
  const { session, window } = space('htop', { pinned: true, command: 'htop' });
  assert.deepEqual(oneWindowNames(session, window), { lead: 'htop', other: 'shop', pinned: true, auto: false });
});

test('a name the panel gave that equals the command leads: tmux does not name it', () => {
  const { session, window } = space('claude', { command: 'claude' });
  assert.deepEqual(oneWindowNames(session, window), { lead: 'claude', other: 'shop', pinned: false, auto: false });
});

test("a window with the space's name shows it once", () => {
  const { session, window } = space('shop', { command: 'zsh' });
  assert.deepEqual(oneWindowNames(session, window), { lead: 'shop', other: '', pinned: false, auto: false });
});

test('a name tmux gave that equals the space shows once', () => {
  const { session, window } = space('shop', { autoName: true, command: 'shop' });
  assert.deepEqual(oneWindowNames(session, window), { lead: 'shop', other: '', pinned: false, auto: true });
});

test('a generated title leads', () => {
  const { session, window } = space('Revisar el login', { command: 'claude' });
  assert.deepEqual(oneWindowNames(session, window), { lead: 'Revisar el login', other: 'shop', pinned: false, auto: false });
});
