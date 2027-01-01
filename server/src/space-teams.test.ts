import assert from 'node:assert/strict';
import { test } from 'node:test';
import { listSpaces, type SpaceRef } from '../../shared/space-order.js';
import { rowHolders, spaceCards, spaceMascots, teamSummary, windowNumber, type SpaceCard, type TeamRow } from '../../shared/space-teams.js';
import type { BoardTask, HostInfo, SessionInfo, WindowInfo } from '../../shared/types.js';

/** A window whose id is made of its name, on a machine where each name is used once. */
const windowOf = (name: string, index: number, over: Partial<WindowInfo> = {}): WindowInfo => ({
  id: `@${name}`,
  index,
  name,
  active: false,
  icon: '',
  state: null,
  pinned: false,
  autoName: false,
  bell: false,
  activity: false,
  zoomed: false,
  panes: [],
  ...over,
});
const spaceOf = (name: string, windows: WindowInfo[]): SessionInfo => ({ id: `$${name}`, name, created: 1, num: null, icon: '', attached: 0, windows });
const PID = { 'linux-box': 100, mac: 200 } as const;
type MachineId = keyof typeof PID;

/** The spaces of the list as «machine/space: window window», in its order. */
function listed(text: string[], over: Partial<Record<MachineId, Partial<HostInfo>>> = {}, windows: Record<string, Partial<WindowInfo>> = {}) {
  const order: SpaceRef[] = [];
  const sessions: Record<MachineId, SessionInfo[]> = { 'linux-box': [], mac: [] };
  for (const line of text) {
    const [at, names] = line.split(': ');
    const [host, name] = at.split('/') as [MachineId, string];
    order.push({ host, name });
    sessions[host].push(spaceOf(name, names.split(' ').map((w, i) => windowOf(w, i + 1, windows[w]))));
  }
  const hosts = (Object.keys(PID) as MachineId[]).map((id): HostInfo => ({ id, name: id, status: 'ok', serverPid: PID[id], sessions: sessions[id], ...over[id] }));
  return listSpaces(order, hosts);
}

/** The board card of a window, its id «t-<window>», opened by the card of `by` when given. */
function card(window: string, by?: string, over: Partial<BoardTask> & { on?: MachineId } = {}): BoardTask {
  const { on = 'linux-box', ...rest } = over;
  return {
    id: `t-${window}`,
    origin: { kind: 'agent' } as BoardTask['origin'],
    host: on,
    target: { folder: '~/shop' },
    prompt: '',
    skipPermissions: false,
    agent: 'claude',
    column: 'doing',
    addedAt: 1,
    warnings: [],
    window: { session: '$1', space: 'shop', window: `@${window}`, windowName: window, pane: '%1', serverPid: PID[on] },
    ...(by && { parent: { task: `t-${by}`, host: 'linux-box', space: 'plan', windowName: by } }),
    ...rest,
  };
}

/**
 * The side list as text: each card with its own windows, the rows that hang from them («number
 * machine/window», indented by level) and its foot lines.
 */
function drawn(cards: SpaceCard[]): string[] {
  const rows = (list: TeamRow[], indent: string): string[] => list.flatMap((r) => [`${indent}${r.num}.${r.window.index} ${r.host.id}/${r.window.name}`, ...rows(r.rows, `${indent}  `)]);
  return cards.flatMap((c) => [
    `${c.num} ${c.host.id}/${c.session.name}`,
    ...c.windows.flatMap((w) => [`  ${w.window.name}`, ...rows(w.rows, '    ')]),
    ...c.feet.map((f) => `  + ${f.count} with ${f.num}.${f.window.index} ${f.window.name}`),
  ]);
}

const TWO_MACHINES = ['linux-box/plan: plan', 'mac/tests: tests', 'linux-box/docs: docs', 'linux-box/web: web'];

test('with no card naming an orchestrator, every window stays in its space', () => {
  assert.deepEqual(drawn(spaceCards(listed(TWO_MACHINES), [card('plan'), card('docs')])), [
    '1 linux-box/plan',
    '  plan',
    '2 mac/tests',
    '  tests',
    '3 linux-box/docs',
    '  docs',
    '4 linux-box/web',
    '  web',
  ]);
});

test("the agents an orchestrator opened hang from its window, on any machine, and their spaces have no card", () => {
  const tasks = [card('plan'), card('docs', 'plan'), card('tests', 'plan', { on: 'mac' })];
  assert.deepEqual(drawn(spaceCards(listed(TWO_MACHINES), tasks)), ['1 linux-box/plan', '  plan', '    2.1 mac/tests', '    3.1 linux-box/docs', '4 linux-box/web', '  web']);
});

test('a row that hangs says its board card and whether its space has a card, and so does the window it hangs from', () => {
  const [plan] = spaceCards(listed(['linux-box/plan: plan', 'linux-box/shop: tests logs', 'mac/api: api']), [card('plan'), card('tests', 'plan'), card('api', 'plan', { on: 'mac' })]);
  assert.equal(plan.windows[0].card, 't-plan');
  assert.deepEqual(
    plan.windows[0].rows.map((r) => [r.session.name, r.card, r.spaceCarded]),
    [
      ['shop', 't-tests', true],
      ['api', 't-api', false],
    ],
  );
});

/** Each row that hangs, at any level, with whether it is on the machine and in the space of the row it hangs from. */
function sameAsAbove(cards: SpaceCard[]): [string, boolean, boolean][] {
  const rows = (list: TeamRow[]): [string, boolean, boolean][] => list.flatMap((r): [string, boolean, boolean][] => [[r.window.name, r.sameMachine, r.sameSpace], ...rows(r.rows)]);
  return cards.flatMap((c) => c.windows.flatMap((w) => rows(w.rows)));
}

test('a row says whether it is on the machine and in the space of the one above, a space of the same name on another machine being another', () => {
  const list = listed(['linux-box/shop: plan tests', 'linux-box/api: guide', 'mac/shop: e2e']);
  const tasks = [card('plan'), card('tests', 'plan'), card('guide', 'plan'), card('e2e', 'plan', { on: 'mac' })];
  assert.deepEqual(sameAsAbove(spaceCards(list, tasks)), [
    ['tests', true, true],
    ['guide', true, false],
    ['e2e', false, false],
  ]);
});

test('under a row that hangs, a row compares its machine and its space with that row, not with the orchestrator at the top', () => {
  const list = listed(['linux-box/shop: plan docs', 'mac/backend: api api-tests', 'mac/front: web']);
  const tasks = [card('plan'), card('api', 'plan', { on: 'mac' }), card('api-tests', 'api', { on: 'mac' }), card('web', 'api', { on: 'mac' }), card('docs', 'api')];
  assert.deepEqual(sameAsAbove(spaceCards(list, tasks)), [
    ['api', false, false],
    ['docs', false, false],
    ['api-tests', true, true],
    ['web', true, false],
  ]);
});

test('an agent opened by one of the agents hangs one level further in, the rows of a level by space and then window', () => {
  const list = listed(['linux-box/shop: e2e lint', 'linux-box/plan: plan', 'mac/api: api', 'linux-box/web: web']);
  const tasks = [card('plan'), card('web', 'plan'), card('api', 'plan', { on: 'mac' }), card('lint', 'plan'), card('e2e', 'api')];
  assert.deepEqual(drawn(spaceCards(list, tasks)), ['2 linux-box/plan', '  plan', '    1.2 linux-box/lint', '    3.1 mac/api', '      1.1 linux-box/e2e', '    4.1 linux-box/web']);
});

test('an agent whose orchestrator closed shows in its own space, whether its card is in «Hechas» or gone', () => {
  const list = listed(['mac/tests: tests']);
  const tests = card('tests', 'plan', { on: 'mac' });
  const alone = ['1 mac/tests', '  tests'];
  assert.deepEqual(drawn(spaceCards(list, [card('plan', undefined, { column: 'done' }), tests])), alone);
  assert.deepEqual(drawn(spaceCards(list, [tests])), alone);
});

test('under an agent in the middle that closed, its agents hang from the one above', () => {
  const list = listed(['linux-box/plan: plan', 'linux-box/e2e: e2e']);
  const tasks = [card('plan'), card('api', 'plan', { column: 'done' }), card('e2e', 'api')];
  assert.deepEqual(drawn(spaceCards(list, tasks)), ['1 linux-box/plan', '  plan', '    2.1 linux-box/e2e']);
});

test('the card of a window is the open one, else the last one that reached «Hechas»', () => {
  const list = listed(['linux-box/plan: plan', 'linux-box/shop: shop', 'linux-box/tests: tests']);
  const by = (id: string, parent: string, over: Partial<BoardTask>) => ({ ...card('tests', parent), id, ...over });
  const tasks = [card('plan'), card('shop'), by('old', 'plan', { column: 'done', doneAt: 10 }), by('late', 'shop', { column: 'done', doneAt: 20 })];
  const under = (all: BoardTask[]) => spaceCards(list, all).map((c) => [c.session.name, c.windows[0].rows.map((r) => r.card)]);
  assert.deepEqual(under(tasks), [
    ['plan', []],
    ['shop', ['late']],
  ]);
  assert.deepEqual(under([...tasks, by('open', 'plan', {})]), [
    ['plan', ['open']],
    ['shop', []],
  ]);
});

test('cards that name each other leave their windows in their spaces, and every window shows once', () => {
  const list = listed(['linux-box/plan: plan', 'linux-box/api: api', 'linux-box/tests: tests']);
  const tasks = [card('plan', 'api'), card('api', 'plan'), card('tests', 'api')];
  assert.deepEqual(drawn(spaceCards(list, tasks)), ['1 linux-box/plan', '  plan', '2 linux-box/api', '  api', '    3.1 linux-box/tests']);
});

test('a loop of closed cards above an agent leaves it in its space', () => {
  const tasks = [card('tests', 'api'), card('api', 'docs', { column: 'done' }), card('docs', 'api', { column: 'done' })];
  assert.deepEqual(drawn(spaceCards(listed(['linux-box/tests: tests']), tasks)), ['1 linux-box/tests', '  tests']);
});

test('a space keeps the windows that hang from none, and says how many went with each orchestrator', () => {
  const list = listed(['linux-box/api: api', 'linux-box/plan: notes plan', 'linux-box/blog: blog', 'mac/shop: logs tests docs e2e']);
  const tasks = [card('plan'), card('api'), card('tests', 'plan', { on: 'mac' }), card('docs', 'plan', { on: 'mac' }), card('e2e', 'api', { on: 'mac' })];
  assert.deepEqual(drawn(spaceCards(list, tasks)).slice(-4), ['4 mac/shop', '  logs', '  + 1 with 1.1 api', '  + 2 with 2.2 plan']);
});

test('a space whose windows went with two orchestrators of one space ends with a line for each', () => {
  const list = listed(['linux-box/api: api', 'linux-box/plan: plan audit', 'linux-box/shop: logs tests docs']);
  const tasks = [card('plan'), card('audit'), card('tests', 'plan'), card('docs', 'audit')];
  assert.deepEqual(drawn(spaceCards(list, tasks)).slice(-4), ['3 linux-box/shop', '  logs', '  + 1 with 2.1 plan', '  + 1 with 2.2 audit']);
});

test('a foot line counts the windows of another space at any level, under the orchestrator at the top', () => {
  const list = listed(['linux-box/plan: plan', 'linux-box/shop: logs api e2e']);
  // «e2e» was opened by «api», of its own space, which hangs from «plan», of another.
  const tasks = [card('plan'), card('api', 'plan'), card('e2e', 'api')];
  assert.deepEqual(drawn(spaceCards(list, tasks)), ['1 linux-box/plan', '  plan', '    2.2 linux-box/api', '      2.3 linux-box/e2e', '2 linux-box/shop', '  logs', '  + 2 with 1.1 plan']);
});

test("agents in the orchestrator's own space hang from it, with no foot line", () => {
  const list = listed(['linux-box/shop: plan api tests']);
  const tasks = [card('plan'), card('api', 'plan'), card('tests', 'api')];
  assert.deepEqual(drawn(spaceCards(list, tasks)), ['1 linux-box/shop', '  plan', '    1.2 linux-box/api', '      1.3 linux-box/tests']);
});

test('a space whose windows all hang has no card, and it comes back in its place with a window that does not', () => {
  const tasks = [card('plan'), card('tests', 'plan')];
  const before = listed(['linux-box/plan: plan', 'linux-box/shop: tests', 'linux-box/docs: docs']);
  assert.deepEqual(drawn(spaceCards(before, tasks)), ['1 linux-box/plan', '  plan', '    2.1 linux-box/tests', '3 linux-box/docs', '  docs']);
  const after = listed(['linux-box/plan: plan', 'linux-box/shop: tests logs', 'linux-box/docs: docs']);
  assert.deepEqual(drawn(spaceCards(after, tasks)), ['1 linux-box/plan', '  plan', '    2.1 linux-box/tests', '2 linux-box/shop', '  logs', '  + 1 with 1.1 plan', '3 linux-box/docs', '  docs']);
});

test("a card whose window is lost, or of another tmux server, hangs nothing: its window id names no window there", () => {
  const list = listed(['linux-box/plan: plan', 'linux-box/tests: tests']);
  const alone = ['1 linux-box/plan', '  plan', '2 linux-box/tests', '  tests'];
  const tests = card('tests', 'plan');
  for (const over of [{ windowLost: true }, { window: { ...tests.window!, serverPid: 7 } }, { window: { ...tests.window!, serverPid: null } }, { host: 'mac' }]) {
    assert.deepEqual(drawn(spaceCards(list, [card('plan'), { ...tests, ...over }])), alone, JSON.stringify(over));
    assert.deepEqual(drawn(spaceCards(list, [{ ...card('plan'), ...over, ...(over.window && { window: { ...over.window, window: '@plan' } }) }, tests])), alone, JSON.stringify(over));
  }
});

test('a machine that stopped answering keeps its rows while the list still holds its spaces', () => {
  const list = listed(['linux-box/plan: plan', 'mac/tests: tests'], { mac: { status: 'error' } });
  const tasks = [card('plan'), card('tests', 'plan', { on: 'mac' })];
  assert.deepEqual(drawn(spaceCards(list, tasks)), ['1 linux-box/plan', '  plan', '    2.1 mac/tests']);
});

test('a window linked into two spaces hangs once, and counts for both', () => {
  const list = listed(['linux-box/plan: plan', 'linux-box/shop: logs tests', 'linux-box/web: web tests']);
  const tasks = [card('plan'), card('tests', 'plan')];
  assert.deepEqual(drawn(spaceCards(list, tasks)), ['1 linux-box/plan', '  plan', '    2.2 linux-box/tests', '2 linux-box/shop', '  logs', '  + 1 with 1.1 plan', '3 linux-box/web', '  web', '  + 1 with 1.1 plan']);
});

test('an orchestrator linked into two spaces shows its team once', () => {
  const list = listed(['linux-box/shop: plan', 'linux-box/web: plan', 'linux-box/tests: tests']);
  assert.deepEqual(drawn(spaceCards(list, [card('plan'), card('tests', 'plan')])), ['1 linux-box/shop', '  plan', '    3.1 linux-box/tests', '2 linux-box/web', '  plan']);
});

/** The rows under «plan», which opened every window named in `states`, in the state given there. */
function teamOf(states: Record<string, Partial<WindowInfo>>, openedBy: Record<string, string> = {}) {
  const names = Object.keys(states);
  const list = listed(['linux-box/plan: plan', ...names.map((n) => `linux-box/${n}: ${n}`)], {}, states);
  return spaceCards(list, [card('plan'), ...names.map((n) => card(n, openedBy[n] ?? 'plan'))])[0].windows[0].rows;
}
const claude = (state: WindowInfo['state']): Partial<WindowInfo> => ({ agent: 'claude', state });

test('the line of a team counts its agents at any level: waiting, finished, working, at rest', () => {
  const rows = teamOf({ tests: claude('busy'), api: claude('question'), e2e: claude('done') }, { e2e: 'api' });
  assert.equal(teamSummary(rows).states, '1 te espera, 1 ha terminado, 1 trabajando');
  const eight = teamOf({
    a: claude('busy'),
    b: claude('idle'),
    c: claude('done'),
    d: claude('question'),
    e: claude('busy'),
    f: claude('idle'),
    g: claude('done'),
    h: claude('attention'),
  });
  assert.equal(teamSummary(eight).states, '2 te esperan, 2 han terminado, 2 trabajando, 2 en reposo');
});

test('a window with no agent state, or in an ssh, counts as at rest, as on the board', () => {
  assert.equal(teamSummary(teamOf({ a: claude(null), b: claude('ssh'), c: {} })).states, '3 en reposo');
});

test('a folded team says how many agents it has, at any level', () => {
  assert.equal(teamSummary(teamOf({ tests: claude('busy'), api: claude('question'), e2e: claude('done') }, { e2e: 'api' })).agents, '3 agentes');
  assert.equal(teamSummary(teamOf({ tests: claude('busy') })).agents, '1 agente');
});

/** Mascots as «number window agent:state». */
const faces = (list: ReturnType<typeof spaceMascots>) => list.map((m) => `${m.num} ${m.window.name} ${m.window.agent}:${m.window.state}`);

test('a folded team shows the mascot of each agent and state it is in, once, and none for a window with no state', () => {
  const rows = teamOf({ a: claude('busy'), b: claude('busy'), c: { agent: 'copilot', state: 'busy' }, d: claude(null), e: claude('question') }, { e: 'b' });
  assert.deepEqual(faces(teamSummary(rows).mascots), ['2 a claude:busy', '6 e claude:question', '4 c copilot:busy']);
});

test('a folded space shows the mascots of its windows and of the teams under them', () => {
  const list = listed(['linux-box/plan: notes plan', 'linux-box/api: api', 'mac/tests: tests', 'linux-box/shop: logs docs'], {}, {
    notes: claude('busy'),
    plan: claude('busy'),
    api: claude('question'),
    tests: claude('busy'),
    logs: claude('done'),
    docs: claude('idle'),
  });
  const [plan, shop] = spaceCards(list, [card('plan'), card('api', 'plan'), card('tests', 'api', { on: 'mac' }), card('docs', 'plan')]);
  assert.deepEqual(faces(spaceMascots(plan)), ['1 notes claude:busy', '2 api claude:question', '4 docs claude:idle']);
  // The windows that went to a team show there, not in the space they left.
  assert.deepEqual(faces(spaceMascots(shop)), ['4 logs claude:done']);
});

test("a window's whole number is its space's and tmux's, and only the space's when the space is a single row", () => {
  assert.equal(windowNumber(2, { index: 1 }, false), '2.1');
  assert.equal(windowNumber(8, { index: 1 }, true), '8');
  assert.equal(windowNumber(3, { index: 0 }, false), '3.0');
});

/** What holds the row of a window: the spaces, as «machine/name», and the teams, by the orchestrator's card. */
function held(cards: SpaceCard[], window: string, host: MachineId = 'linux-box') {
  const { spaces, teams } = rowHolders(cards, host, `@${window}`);
  // Their order does not matter: all of them unfold.
  return { spaces: spaces.map((s) => `${s.host.id}/${s.session.name}`).sort(), teams: teams.sort() };
}

test("a window's row is held by its space and, under an orchestrator, by the space and the teams it hangs from", () => {
  // «review» and «guide» of «docs»; «review» opened by «tests», on the other machine, which «plan» opened.
  const cards = spaceCards(listed(['linux-box/plan: plan shell', 'mac/tests: tests', 'linux-box/docs: guide review']), [card('plan'), card('tests', 'plan', { on: 'mac' }), card('review', 'tests')]);
  assert.deepEqual(held(cards, 'plan'), { spaces: ['linux-box/plan'], teams: [] });
  assert.deepEqual(held(cards, 'guide'), { spaces: ['linux-box/docs'], teams: [] });
  // A space whose windows all hang has no card, and it is still the space of its window.
  assert.deepEqual(held(cards, 'tests', 'mac'), { spaces: ['linux-box/plan', 'mac/tests'], teams: ['t-plan'] });
  assert.deepEqual(held(cards, 'review'), { spaces: ['linux-box/docs', 'linux-box/plan'], teams: ['t-plan', 't-tests'] });
  // A window of no list, or of another machine with the same id, holds nothing.
  assert.deepEqual(held(cards, 'gone'), { spaces: [], teams: [] });
  assert.deepEqual(held(cards, 'plan', 'mac'), { spaces: [], teams: [] });
});

test('a window linked into two spaces is held by both', () => {
  const cards = spaceCards(listed(['linux-box/plan: plan', 'linux-box/docs: plan guide']), []);
  assert.deepEqual(held(cards, 'plan'), { spaces: ['linux-box/docs', 'linux-box/plan'], teams: [] });
});
