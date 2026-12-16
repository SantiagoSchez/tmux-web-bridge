import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildChangeGraph, layoutGraph, parseTaskGroups, windowsInFolder, type ChangeArtifacts } from '../../shared/change-graph.js';
import type { ChangeGraph, ChangeGraphNode, PaneInfo, SessionInfo, WindowInfo } from '../../shared/types.js';

// ---------------------------------------------------------------- parseTaskGroups

const TASKS = `# Tasks

Some words before any group.

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create the branch

## 3. The graph

- [x] 3.1 Write the tests
  - Result: ok
- [ ] 3.2 Implement it
    - [X] 3.2.1 A nested box, upper case

## 3b. Fixes of the adversarial review

- [ ] 3b.1 Fix it

## 9. Human review

<!-- ka-step: 9 -->
- [ ] 9.1 Ask

## Workflow follow-up

- Archive the change.

## Notes

- [ ] A box in an untracked section
`;

test('each numbered heading starts a group with its number, title, marker, line and checkboxes', () => {
  const groups = parseTaskGroups(TASKS);
  assert.deepEqual(
    groups.map(({ number, title, step, line, done, total }) => ({ number, title, step, line, done, total })),
    [
      { number: '1', title: 'Create the branch', step: 1, line: 5, done: 1, total: 1 },
      { number: '3', title: 'The graph', step: undefined, line: 10, done: 2, total: 3 },
      { number: '3b', title: 'Fixes of the adversarial review', step: undefined, line: 17, done: 0, total: 1 },
      { number: '9', title: 'Human review', step: 9, line: 21, done: 0, total: 1 },
      { number: undefined, title: 'Notes', step: undefined, line: 30, done: 0, total: 1 },
    ],
  );
});

test('a heading without a number and without checkboxes is left out, and text before the first heading belongs to no group', () => {
  const titles = parseTaskGroups(TASKS).map((g) => g.title);
  assert.ok(!titles.includes('Workflow follow-up'));
  assert.ok(!parseTaskGroups(TASKS).some((g) => g.text.includes('Some words before')));
});

test("a group's text is its section without the marker line, its notes kept, blank lines trimmed at both ends", () => {
  const [first, graph, , human] = parseTaskGroups(TASKS);
  assert.equal(first.text, '- [x] 1.1 Create the branch');
  assert.equal(graph.text, '- [x] 3.1 Write the tests\n  - Result: ok\n- [ ] 3.2 Implement it\n    - [X] 3.2.1 A nested box, upper case');
  assert.equal(human.text, '- [ ] 9.1 Ask');
});

test('a marker that is not on the first line after the heading does not count', () => {
  const [g] = parseTaskGroups('## 4. Run tests\n\n- [ ] 4.1 Run\n<!-- ka-step: 4 -->\n');
  assert.equal(g.step, undefined);
});

// ---------------------------------------------------------------- buildChangeGraph

const ALL: ChangeArtifacts = { proposal: true, design: true, tasks: true, specs: 2, skipSpecs: false };

/** A tasks.md with one group per entry: its number, its marker, its ticked and unticked boxes. */
function tasks(...groups: [string, number | null, number, number][]): string {
  return groups
    .map(([n, step, x, o]) => [`## ${n}. Group ${n}`, step === null ? '' : `<!-- ka-step: ${step} -->`, ...Array(x).fill('- [x] t'), ...Array(o).fill('- [ ] t')].join('\n'))
    .join('\n\n');
}

const byKind = <K extends ChangeGraphNode['kind']>(g: ChangeGraph, kind: K) => g.nodes.filter((n): n is Extract<ChangeGraphNode, { kind: K }> => n.kind === kind);
const groupsOf = (g: ChangeGraph) => byKind(g, 'group');
const node = (g: ChangeGraph, pred: (n: ChangeGraphNode) => boolean): ChangeGraphNode => {
  const n = g.nodes.find(pred);
  assert.ok(n, 'node not found');
  return n;
};
const hasEdge = (g: ChangeGraph, from: ChangeGraphNode, to: ChangeGraphNode) => g.edges.some((e) => e.from === from.id && e.to === to.id);

test('groups go to the review lane at step 6, to the closing lane at steps 7 to 10 or without a number, and to implementation otherwise', () => {
  const text = tasks(['1', 1, 1, 0], ['2', 2, 1, 0], ['3', null, 1, 0], ['3b', null, 1, 0], ['4', 4, 1, 0], ['6', 6, 1, 0], ['9', 9, 0, 1]) + '\n\n## Workflow follow-up\n\n- [ ] a\n- [ ] b\n';
  const g = buildChangeGraph({ artifacts: ALL, tasks: text });
  const lanes = Object.fromEntries(groupsOf(g).map((n) => [n.number ?? n.title, n.lane]));
  assert.deepEqual(lanes, { 1: 'implementation', 2: 'implementation', 3: 'implementation', '3b': 'implementation', 4: 'implementation', 6: 'review', 9: 'closing', 'Workflow follow-up': 'closing' });
  assert.equal(groupsOf(g).at(-1)?.title, 'Workflow follow-up');
});

test('the plan lane marks each artifact present or missing, with the number of capabilities', () => {
  const g = buildChangeGraph({ artifacts: { proposal: true, design: false, tasks: false, specs: 2, skipSpecs: false } });
  const states = Object.fromEntries(byKind(g, 'artifact').map((n) => [n.artifact, [n.lane, n.state, n.count]]));
  assert.deepEqual(states, {
    proposal: ['plan', 'done', undefined],
    design: ['plan', 'pending', undefined],
    specs: ['plan', 'done', 2],
    tasks: ['plan', 'pending', undefined],
  });
});

test('a change that skips specs reads «No aplica» for its specs', () => {
  const g = buildChangeGraph({ artifacts: { proposal: true, design: false, tasks: false, specs: 0, skipSpecs: true } });
  const specs = node(g, (n) => n.kind === 'artifact' && n.artifact === 'specs');
  assert.equal(specs.kind === 'artifact' ? specs.state : null, 'na');
});

test('a group is done when all its boxes are ticked, the first unfinished one is doing, the later ones pending, and one without boxes is empty', () => {
  const half = buildChangeGraph({ artifacts: ALL, tasks: tasks(['1', 1, 2, 0], ['2', 2, 1, 0], ['3', null, 2, 3], ['4', 4, 0, 2]) + '\n\n## 5. Nothing\n<!-- ka-step: 5 -->\n\nJust words.\n' });
  assert.deepEqual(groupsOf(half).map((n) => [n.number, n.state, n.done, n.total]), [
    ['1', 'done', 2, 2],
    ['2', 'done', 1, 1],
    ['3', 'doing', 2, 5],
    ['4', 'pending', 0, 2],
    ['5', 'empty', 0, 0],
  ]);
  const behind = buildChangeGraph({ artifacts: ALL, tasks: tasks(['2', 2, 1, 1], ['3', null, 2, 0], ['4', 4, 1, 0]) });
  assert.deepEqual(groupsOf(behind).map((n) => n.state), ['doing', 'done', 'done']);
});

/** A version 1 registry with the given rounds and findings. */
const registry = (rounds: unknown[], findings: unknown[], version: unknown = 1) => ({ version, pr: 74, budget: { maxRounds: 3, extensions: [], resets: [] }, rounds, findings });

const ROUNDS = [
  { n: 1, budgetRound: null, mode: 'full', sha: '9361d812168b95fede08f84a08251997ece08567', counted: false, source: 'pre-pr', at: '2026-12-16T08:26:39.867Z', counts: { critical: 0, required: 1, suggestion: 0, question: 0, nitpick: 0 } },
  { n: 2, budgetRound: 1, mode: 'full', sha: '73ed315706382e269c37e41359397be676aee03d', counted: true, source: 'review-pr', at: '2026-12-16T09:21:25.659Z', counts: { critical: 0, required: 0, suggestion: 1, question: 0, nitpick: 1 } },
];
const FINDINGS = [
  { id: 'R1-01', severity: 'REQUIRED', title: 'The tooltip names the space', path: 'web/src/components/WindowView.tsx', line: 177, round: 1, state: 'fixed', fixedIn: 2, reason: 'The owner agreed.' },
  { id: 'R2-01', severity: 'SUGGESTION', title: 'Split the helper', path: 'shared/a.ts', line: 3, round: 2, state: 'open', fixedIn: null, reason: null },
  { id: 'R2-02', severity: 'NITPICK', title: 'A word', round: 2, state: 'open' },
];

test('the review lane shows each round and each finding but the nitpicks, with their facts', () => {
  const g = buildChangeGraph({ artifacts: ALL, tasks: tasks(['6', 6, 1, 0]), review: registry(ROUNDS, FINDINGS) });
  assert.deepEqual(
    byKind(g, 'round').map(({ lane, n, source, mode, sha, at, counts }) => ({ lane, n, source, mode, sha, at, counts })),
    [
      { lane: 'review', n: 1, source: 'pre-pr', mode: 'full', sha: '9361d81', at: '2026-12-16T08:26:39.867Z', counts: { critical: 0, required: 1, suggestion: 0, question: 0, nitpick: 0 } },
      { lane: 'review', n: 2, source: 'review-pr', mode: 'full', sha: '73ed315', at: '2026-12-16T09:21:25.659Z', counts: { critical: 0, required: 0, suggestion: 1, question: 0, nitpick: 1 } },
    ],
  );
  assert.deepEqual(
    byKind(g, 'finding').map(({ lane, findingId, severity, title, state, path, line, reason }) => ({ lane, findingId, severity, title, state, path, line, reason })),
    [
      { lane: 'review', findingId: 'R1-01', severity: 'REQUIRED', title: 'The tooltip names the space', state: 'fixed', path: 'web/src/components/WindowView.tsx', line: 177, reason: 'The owner agreed.' },
      { lane: 'review', findingId: 'R2-01', severity: 'SUGGESTION', title: 'Split the helper', state: 'open', path: 'shared/a.ts', line: 3, reason: undefined },
    ],
  );
});

test('a registry of another version, or no registry at all, adds no round or finding', () => {
  for (const review of [registry(ROUNDS, FINDINGS, 2), 'not json', undefined]) {
    const g = buildChangeGraph({ artifacts: ALL, tasks: tasks(['6', 6, 1, 0]), review });
    assert.deepEqual(g.nodes.filter((n) => n.lane === 'review').map((n) => n.kind), ['group']);
  }
});

test('malformed rounds and findings are dropped or stripped, never trusted', () => {
  const g = buildChangeGraph({
    artifacts: ALL,
    review: registry(
      [{ n: 1, source: 7, counts: { required: 'x', suggestion: 2 } }, { source: 'review-pr' }, 'round'],
      [{ id: 'R1-01', severity: 'REQUIRED', title: 'No round', state: 'open', line: -3 }, { severity: 'SUGGESTION' }, null],
    ),
  });
  assert.deepEqual(byKind(g, 'round').map(({ n, source, counts }) => ({ n, source, counts })), [{ n: 1, source: undefined, counts: { suggestion: 2 } }]);
  const findings = byKind(g, 'finding');
  assert.equal(findings.length, 2);
  assert.equal(findings[0].line, undefined);
  assert.equal(findings[1].findingId, '?');
  // A finding with no round of its own has no edge into it.
  assert.ok(!g.edges.some((e) => e.to === findings[0].id));
});

test('edges join the plan, the groups in order, step 6 with the first round, the rounds, and each finding with the round that opened and the one that fixed it', () => {
  const g = buildChangeGraph({ artifacts: ALL, tasks: tasks(['1', 1, 1, 0], ['3', null, 1, 0], ['6', 6, 0, 1], ['9', 9, 0, 1]), review: registry(ROUNDS, FINDINGS) });
  const art = (a: string) => node(g, (n) => n.kind === 'artifact' && n.artifact === a);
  const grp = (num: string) => node(g, (n) => n.kind === 'group' && n.number === num);
  const rnd = (k: number) => node(g, (n) => n.kind === 'round' && n.n === k);
  const fnd = (id: string) => node(g, (n) => n.kind === 'finding' && n.findingId === id);
  const expected: [ChangeGraphNode, ChangeGraphNode][] = [
    [art('proposal'), art('design')],
    [art('design'), art('specs')],
    [art('specs'), art('tasks')],
    [art('tasks'), grp('1')],
    [grp('1'), grp('3')],
    [grp('3'), grp('6')],
    [grp('6'), grp('9')],
    [grp('6'), rnd(1)],
    [rnd(1), rnd(2)],
    [rnd(1), fnd('R1-01')],
    [fnd('R1-01'), rnd(2)],
    [rnd(2), fnd('R2-01')],
  ];
  for (const [from, to] of expected) assert.ok(hasEdge(g, from, to), `${from.id} → ${to.id}`);
  assert.equal(g.edges.length, expected.length);
});

test('a finding fixed in a round the registry does not list keeps the edge from the round that opened it and gets none after it', () => {
  const g = buildChangeGraph({ artifacts: ALL, review: registry([ROUNDS[0]], [{ ...FINDINGS[0], fixedIn: 5 }]) });
  const f = node(g, (n) => n.kind === 'finding');
  assert.deepEqual(g.edges.filter((e) => e.from === f.id || e.to === f.id), [{ from: node(g, (n) => n.kind === 'round').id, to: f.id }]);
});

test('without tasks, the plan is the whole graph and its last artifact has no edge out', () => {
  const g = buildChangeGraph({ artifacts: { proposal: true, design: false, tasks: false, specs: 0, skipSpecs: false } });
  assert.deepEqual(g.nodes.map((n) => n.kind), ['artifact', 'artifact', 'artifact', 'artifact']);
  assert.equal(g.edges.length, 3);
});

// ---------------------------------------------------------------- layoutGraph

test('every edge goes to a later column, and nodes of one lane and column stack in rows', () => {
  const g = buildChangeGraph({ artifacts: ALL, tasks: tasks(['1', 1, 1, 0], ['3', null, 1, 0], ['6', 6, 0, 1], ['9', 9, 0, 1]), review: registry(ROUNDS, [...FINDINGS, { id: 'R1-02', severity: 'CRITICAL', title: 'b', round: 1, state: 'open' }]) });
  const layout = layoutGraph(g);
  for (const e of g.edges) assert.ok(layout.at[e.to].col > layout.at[e.from].col, `${e.from} → ${e.to}`);
  const r1a = g.nodes.find((n) => n.kind === 'finding' && n.findingId === 'R1-01')!;
  const r1b = g.nodes.find((n) => n.kind === 'finding' && n.findingId === 'R1-02')!;
  assert.equal(layout.at[r1a.id].col, layout.at[r1b.id].col);
  assert.deepEqual([layout.at[r1a.id].row, layout.at[r1b.id].row].sort(), [0, 1]);
  assert.equal(layout.cols, Math.max(...Object.values(layout.at).map((p) => p.col)) + 1);
});

test('lanes keep their order and take the height of their tallest column; an empty lane keeps one row', () => {
  const g = buildChangeGraph({ artifacts: ALL, review: registry([ROUNDS[0]], [FINDINGS[0], { ...FINDINGS[0], id: 'R1-02' }, { ...FINDINGS[0], id: 'R1-03' }]) });
  const layout = layoutGraph(g);
  assert.deepEqual(layout.lanes, [
    { lane: 'plan', rows: 1 },
    { lane: 'implementation', rows: 1 },
    { lane: 'review', rows: 3 },
    { lane: 'closing', rows: 1 },
  ]);
});

test('a cycle in the edges does not stop the layout: every node still gets a place', () => {
  const g: ChangeGraph = {
    nodes: [
      { id: 'a', kind: 'round', lane: 'review', n: 1, counts: {} },
      { id: 'b', kind: 'round', lane: 'review', n: 2, counts: {} },
    ],
    edges: [
      { from: 'a', to: 'b' },
      { from: 'b', to: 'a' },
    ],
  };
  const layout = layoutGraph(g);
  assert.deepEqual(Object.keys(layout.at).sort(), ['a', 'b']);
});

// ---------------------------------------------------------------- windowsInFolder

const pane = (id: string, path: string): PaneInfo => ({ id, index: 0, active: true, command: 'claude', path, title: '', icon: '', state: null, width: 80, height: 24, left: 0, top: 0, dead: false, inMode: false });
const win = (id: string, ...panes: PaneInfo[]): WindowInfo => ({ id, index: 1, name: id, active: true, icon: '', state: null, pinned: false, autoName: false, bell: false, activity: false, zoomed: false, panes });
const session = (id: string, ...windows: WindowInfo[]): SessionInfo => ({ id, name: id, created: 1, num: null, icon: '', attached: 0, windows });

test('the windows working in a folder are those with a pane in it or under it, once each, in the list order', () => {
  const sessions = [
    session('$1', win('@1', pane('%1', '/srv/shop-wt')), win('@2', pane('%2', '/srv/shop-wt/src'), pane('%3', '/srv/shop-wt'))),
    session('$2', win('@3', pane('%4', '/srv/shop-wt-2')), win('@4', pane('%5', '/srv/shop'))),
    // The same window linked into another session is listed once.
    session('$3', win('@1', pane('%1', '/srv/shop-wt'))),
  ];
  assert.deepEqual(windowsInFolder(sessions, '/srv/shop-wt').map((w) => w.window.id), ['@1', '@2']);
  assert.deepEqual(windowsInFolder(sessions, '/srv/shop-wt/').map((w) => w.window.id), ['@1', '@2']);
  assert.deepEqual(windowsInFolder(sessions, '/srv/nothing'), []);
});
