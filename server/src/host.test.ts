import assert from 'node:assert/strict';
import { test } from 'node:test';
import { markedAgentOf } from '../../shared/agents.js';
import type { PaneInfo, PaneState, SessionInfo, WindowInfo } from '../../shared/types.js';
import { AGENT_KIT, FIELDS, globalOptionWrites, parse, QUOTA_KIT, rollUpStates } from './host.js';

const ICONS: Record<PaneState, string> = { question: '🙋', attention: '💬', done: '✅', busy: '🔨', idle: '🤖', ssh: '📡' };

function pane(state: PaneState | null, agents: Pick<PaneInfo, 'agent' | 'agentMark'> = { agent: 'claude' }): PaneInfo {
  return { id: '%1', index: 0, active: true, command: 'claude', path: '/', title: '', icon: state ? ICONS[state] : '', state, width: 80, height: 24, left: 0, top: 0, dead: false, inMode: false, ...agents };
}

function win(states: (PaneState | null | PaneInfo)[], stale: PaneState | null = null): WindowInfo {
  return { id: '@1', index: 0, name: 'w', active: true, icon: stale ? ICONS[stale] : '', state: stale, pinned: false, autoName: false, bell: false, activity: false, zoomed: false, panes: states.map((s) => (s !== null && typeof s === 'object' ? s : pane(s))) };
}

function space(windows: WindowInfo[], stale = ''): SessionInfo {
  return { id: '$1', name: 's', created: 0, num: 1, icon: stale, attached: 0, windows };
}

test('a window and its space take the most urgent state of their panes, whatever tmux left behind', () => {
  const s = space([win(['idle', 'busy'], 'idle'), win(['question'], 'busy'), win([null], 'done')], '🔨');
  rollUpStates([s]);
  assert.deepEqual(
    s.windows.map((w) => [w.state, w.icon]),
    [
      ['busy', '🔨'],
      ['question', '🙋'],
      [null, ''],
    ],
  );
  assert.equal(s.icon, '🙋');
});

test('a space with nothing going on has no icon', () => {
  const s = space([win([null, null])], '🤖');
  rollUpStates([s]);
  assert.equal(s.icon, '');
  assert.equal(s.windows[0].state, null);
});

const agy = (state: PaneState | null): PaneInfo => pane(state, { agent: 'agy', agentMark: 'agy' });

test("a window carries the agent of its most urgent pane, and the first in tmux's order on a tie", () => {
  const s = space([win([pane('idle'), agy('question')]), win([agy('busy'), pane('busy')]), win([pane('done'), agy('done')])]);
  rollUpStates([s]);
  assert.deepEqual(
    s.windows.map((w) => [w.state, w.agent]),
    [
      ['question', 'agy'],
      ['busy', 'agy'],
      ['done', 'claude'],
    ],
  );
});

test("the agent of a state is the kit's mark, else the pane's process, else Claude Code, the only one whose hooks ran before the mark", () => {
  const marked = pane('busy', { agent: null, agentMark: 'agy' });
  const running = pane('busy', { agent: 'agy' });
  const unknown = pane('done', { agent: null });
  const s = space([win([marked]), win([running]), win([unknown])]);
  rollUpStates([s]);
  assert.deepEqual(
    s.windows.map((w) => w.agent),
    ['agy', 'agy', 'claude'],
  );
});

test('a window with no state has no agent, nor has one that shows ssh, which keeps its emoji', () => {
  const s = space([win([null, null]), win([pane('ssh', { agent: null })])]);
  s.windows[0].agent = 'agy';
  rollUpStates([s]);
  assert.deepEqual(
    s.windows.map((w) => [w.state, w.agent]),
    [
      [null, undefined],
      ['ssh', undefined],
    ],
  );
  assert.equal(s.agent, undefined);
});

test("a space carries the agent of its most urgent window, the first one on a tie", () => {
  const busyAgy = space([win([pane('busy')]), win([agy('busy')]), win([agy('idle')])]);
  const asking = space([win([pane('busy')]), win([agy('question')])]);
  const quiet = space([win([null])]);
  quiet.agent = 'agy';
  rollUpStates([busyAgy, asking, quiet]);
  assert.deepEqual([busyAgy.agent, asking.agent, quiet.agent], ['claude', 'agy', undefined]);
});

/** One line of the poll's list-panes, with these fields set and the rest empty. */
function row(values: Partial<Record<(typeof FIELDS)[number], string>>): string {
  const base = { session_id: '$1', session_name: 's', window_id: '@1', pane_id: '%1', ...values };
  return FIELDS.map((f) => base[f as keyof typeof base] ?? '').join('\x1f');
}

test("a window tmux names on its own is told apart from a named one, and a tmux that cannot say counts as named", () => {
  const { sessions } = parse(
    [
      row({ window_id: '@1', window_name: '[tmux]', 'automatic-rename': '1', pane_id: '%1' }),
      row({ window_id: '@2', window_index: '1', window_name: 'deploy', 'automatic-rename': '0', pane_id: '%2' }),
      row({ window_id: '@3', window_index: '2', window_name: 'zsh', pane_id: '%3' }),
    ].join('\n'),
  );
  assert.deepEqual(
    sessions[0].windows.map((w) => [w.name, w.autoName]),
    [
      ['[tmux]', true],
      ['deploy', false],
      ['zsh', false],
    ],
  );
});

test('a generated window title is not shown as a name pinned by hand', () => {
  const { sessions } = parse(
    [
      row({ window_id: '@1', window_name: 'Login en el móvil', '@name_pinned': '1', '@name_auto': '1', pane_id: '%1' }),
      row({ window_id: '@2', window_index: '1', window_name: 'deploy', '@name_pinned': '1', pane_id: '%2' }),
      row({ window_id: '@3', window_index: '2', window_name: 'shop', pane_id: '%3' }),
    ].join('\n'),
  );
  assert.deepEqual(
    sessions[0].windows.map((w) => [w.name, w.pinned]),
    [
      ['Login en el móvil', false],
      ['deploy', true],
      ['shop', false],
    ],
  );
});

test("a pane's agent data comes from the kit's @agent_* options: its folder, its conversation and its account", () => {
  const { sessions } = parse(
    row({ pane_current_command: '2.1.301', pane_current_path: '/home/dev', '@agent': 'claude', '@agent_cwd': '/home/dev/shop', '@agent_session': 'abc-123', '@agent_account': 's1@example.com' }),
  );
  const p = sessions[0].windows[0].panes[0];
  assert.deepEqual([p.path, p.agentSession, p.account], ['/home/dev/shop', 'abc-123', 's1@example.com']);
});

test("a kit older than the agent options' leaves them unread: what it left from a newer kit is stale", () => {
  const agentData = { '@agent': 'claude', '@agent_cwd': '/home/dev/shop', '@agent_session': 'abc-123', '@agent_account': 's1@example.com', '@agent_rate_limits': '40 2000000000 20 2000500000 1900000000 s1@example.com' };
  const read = (kit: string) => {
    const { sessions, limits } = parse(row({ pane_current_command: 'zsh', pane_current_path: '/home/dev', '@twb_kit_version': kit, ...agentData }));
    const p = sessions[0].windows[0].panes[0];
    return [p.agentMark, p.path, p.agentSession, p.account, limits?.length ?? 0];
  };
  assert.deepEqual(read('1.47.0'), [undefined, '/home/dev', undefined, undefined, 0]);
  assert.deepEqual(read(AGENT_KIT), ['claude', '/home/dev/shop', 'abc-123', 's1@example.com', 1]);
});

test("the hub reads @agent_quota only from a kit of the release that publishes it: an older kit gives no Gemini reading", () => {
  // What host-kit/agy-statusline.sh writes: two accounts, the first without the third-party buckets.
  const quota = 'ana@example.com 1766300000 2 1766306520 2 1766820447 - 0 - 0;work@example.com 1766299000 40 1766305000 10 1766900000 0 0 100 1766800000';
  const read = (kit: string, option = quota) => parse(row({ pane_current_command: 'zsh', '@twb_kit_version': kit, '@agent_quota': option })).quota;
  assert.deepEqual(read(QUOTA_KIT), [
    { email: 'ana@example.com', updatedAt: 1766300000, buckets: { g5: { used: 2, reset: 1766306520 }, gw: { used: 2, reset: 1766820447 } } },
    {
      email: 'work@example.com',
      updatedAt: 1766299000,
      buckets: { g5: { used: 40, reset: 1766305000 }, gw: { used: 10, reset: 1766900000 }, t5: { used: 0, reset: 0 }, tw: { used: 100, reset: 1766800000 } },
    },
  ]);
  assert.deepEqual(read(AGENT_KIT), [], 'a kit that publishes the agent options but not the quota, and left a stale option');
  assert.deepEqual(read('1.47.0'), []);
  assert.deepEqual(read(QUOTA_KIT, ''), []);
  assert.deepEqual(read(QUOTA_KIT, 'garbage;ana@example.com 1 2'), [], 'a malformed entry is skipped');
});

test("a pane's agent is the one its process is, and the kit's mark is kept apart, an unknown one dropped", () => {
  const { sessions } = parse(
    [
      row({ pane_id: '%1', pane_index: '0', pane_current_command: '2.1.301', '@pane_icon': '🔨', '@agent': 'claude' }),
      row({ pane_id: '%2', pane_index: '1', pane_current_command: 'zsh', '@pane_icon': '🤖', '@agent': 'claude' }),
      row({ pane_id: '%3', pane_index: '2', pane_current_command: 'zsh', '@pane_icon': '🤖', '@agent': 'codex' }),
      row({ pane_id: '%4', pane_index: '3', pane_current_command: 'zsh' }),
    ].join('\n'),
  );
  assert.deepEqual(
    sessions[0].windows[0].panes.map((p) => [p.id, p.command, p.agent, p.agentMark]),
    [
      ['%1', 'claude', 'claude', 'claude'],
      ['%2', 'zsh', null, 'claude'],
      ['%3', 'zsh', null, undefined],
      ['%4', 'zsh', null, undefined],
    ],
  );
});

test("an agy mark is trusted as Claude Code's is: a pane whose command is a shell keeps its state, conversation, folder and the agent's buttons", () => {
  const { sessions } = parse(
    [
      row({ window_id: '@1', pane_id: '%1', pane_current_command: 'agy', '@pane_icon': '🔨', '@agent': 'agy', '@agent_session': 'abc-123', '@agent_cwd': '/home/dev/shop' }),
      // sh -c 'agy; true': tmux reports sh, and the kit's mark is what says agy runs.
      row({ window_id: '@2', window_index: '1', pane_id: '%2', pane_current_command: 'sh', pane_current_path: '/home/dev', '@pane_icon': '🙋', '@agent': 'agy', '@agent_session': 'abc-123', '@agent_cwd': '/home/dev/shop' }),
      row({ window_id: '@3', window_index: '2', pane_id: '%3', pane_current_command: 'zsh', '@pane_icon': '🔨', '@agent': 'claude' }),
      // The kit clears the mark and the state when agy exits: a shell with neither shows none.
      row({ window_id: '@4', window_index: '3', pane_id: '%4', pane_current_command: 'zsh', pane_current_path: '/home/dev/other' }),
    ].join('\n'),
  );
  const panes = sessions[0].windows.map((w) => w.panes[0]);
  assert.deepEqual(
    panes.map((p) => [p.id, p.state, p.agentMark, p.agentSession, p.path, markedAgentOf(p)?.id ?? null]),
    [
      ['%1', 'busy', 'agy', 'abc-123', '/home/dev/shop', 'agy'],
      ['%2', 'question', 'agy', 'abc-123', '/home/dev/shop', 'agy'],
      ['%3', 'busy', 'claude', undefined, '', 'claude'],
      ['%4', null, undefined, undefined, '/home/dev/other', null],
    ],
  );
  assert.deepEqual(
    sessions[0].windows.map((w) => [w.state, w.agent]),
    [
      ['busy', 'agy'],
      ['question', 'agy'],
      ['busy', 'claude'],
      [null, undefined],
    ],
  );
  assert.equal(sessions[0].icon, '🙋');
});

test("🤖 is an agent waiting, idle, also under the window state a previous kit names claude", () => {
  const { sessions } = parse(row({ pane_id: '%1', pane_current_command: '2.1.301', '@pane_icon': '🤖', '@win_icon': '🤖', '@win_state': 'claude' }));
  rollUpStates(sessions);
  assert.equal(sessions[0].windows[0].panes[0].state, 'idle');
  assert.equal(sessions[0].windows[0].state, 'idle');
  assert.equal(sessions[0].icon, '🤖');
});

/** The rows of a session of a tmux group, one per window, in the order given. */
function grouped(session_id: string, session_name: string, list: string, windows: string[], group = 'shop'): string[] {
  return windows.map((window_id, i) => row({ session_id, session_name, session_group: group, session_group_list: list, window_id, window_index: String(i), pane_id: `%${window_id.slice(1)}` }));
}

const mixesOf = (rows: string[]) => [...parse(rows.join('\n')).mixed].map(([id, { name, windows, other }]) => ({ id, name, windows, other }));

test("a space whose group would give its terminal another space's windows is mixed, with its windows in their order", () => {
  const list = 'notes,shop';
  assert.deepEqual(mixesOf([...grouped('$1', 'notes', list, ['@1']), ...grouped('$2', 'shop', list, ['@3', '@2'])]), [{ id: '$2', name: 'shop', windows: ['@3', '@2'], other: 'notes' }]);
});

test('a group made on purpose, whose sessions show the same windows, is no mix', () => {
  const list = 'shop,shop-tv';
  assert.deepEqual(mixesOf([...grouped('$1', 'shop', list, ['@1', '@2']), ...grouped('$2', 'shop-tv', list, ['@1', '@2'])]), []);
});

test('the first session of a group is told from a list of names that hold commas: the longest that starts it', () => {
  const list = 'a,b,a,shop';
  const rows = [...grouped('$1', 'a', list, ['@2']), ...grouped('$2', 'a,b', list, ['@1']), ...grouped('$3', 'shop', list, ['@2'])];
  assert.deepEqual(
    mixesOf(rows).map(({ name, other }) => [name, other]),
    [
      ['a', 'a,b'],
      ['shop', 'a,b'],
    ],
  );
  // «no» starts the list but is not a whole name of it, and «notes» of another group is not this one's.
  const other = 'notes,shop';
  assert.deepEqual(mixesOf([...grouped('$4', 'no', other, ['@9']), ...grouped('$5', 'notes', other, ['@5']), ...grouped('$6', 'shop', other, ['@6']), ...grouped('$7', 'notes', 'notes', ['@7'], 'elsewhere')]).map(({ name, other }) => [name, other]), [
    ['no', 'notes'],
    ['shop', 'notes'],
  ]);
});

test("a terminal's session at the head of a group is told as a space with those windows, or as none when none is left", () => {
  const owned = '_tw-1,notes,shop';
  const rows = [...grouped('$1', '_tw-1', owned, ['@1']), ...grouped('$2', 'notes', owned, ['@1']), ...grouped('$3', 'shop', owned, ['@2'])];
  assert.deepEqual(mixesOf(rows), [{ id: '$3', name: 'shop', windows: ['@2'], other: 'notes' }]);

  const alone = '_tw-1,shop';
  const left = [...grouped('$1', '_tw-1', alone, ['@1']), ...grouped('$3', 'shop', alone, ['@2'])];
  assert.deepEqual(mixesOf(left), [{ id: '$3', name: 'shop', windows: ['@2'], other: null }]);
  // The names its separation must stay clear of: every session of the machine, the hidden ones too.
  assert.deepEqual([...parse(left.join('\n')).mixed.get('$3')!.taken].sort(), ['_tw-1', 'shop']);
});

const ON = { limitsInStatusLine: true, windowTitles: true };

test('the hub turns the window titles off on a machine whose tmux lacks it, and back on', () => {
  assert.deepEqual(globalOptionWrites({ ...ON, windowTitles: false }, { limitsInStatus: '', windowTitlesOff: '' }), [['set-option', '-gq', '@twb_window_titles_off', '1']]);
  assert.deepEqual(globalOptionWrites(ON, { limitsInStatus: '', windowTitlesOff: '1' }), [['set-option', '-gq', '@twb_window_titles_off', '0']]);
});

test('the hub writes nothing when the machine already has the settings, or has no tmux server to ask', () => {
  assert.deepEqual(globalOptionWrites(ON, { limitsInStatus: '', windowTitlesOff: '' }), []);
  assert.deepEqual(globalOptionWrites(ON, { limitsInStatus: '0', windowTitlesOff: '0' }), []);
  assert.deepEqual(globalOptionWrites({ limitsInStatusLine: false, windowTitles: false }, { limitsInStatus: '1', windowTitlesOff: '1' }), []);
  assert.deepEqual(globalOptionWrites({ limitsInStatusLine: false, windowTitles: false }, { limitsInStatus: null, windowTitlesOff: null }), []);
});

test('the hub hides the limits from the status line and turns the titles off in one go', () => {
  assert.deepEqual(globalOptionWrites({ limitsInStatusLine: false, windowTitles: false }, { limitsInStatus: '', windowTitlesOff: '' }), [
    ['set-option', '-gq', '@agent_limits_in_status', '1'],
    ['set-option', '-gq', '@twb_window_titles_off', '1'],
  ]);
  assert.deepEqual(globalOptionWrites(ON, { limitsInStatus: '1', windowTitlesOff: '' }), [['set-option', '-gq', '@agent_limits_in_status', '0']]);
});
