import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { buildChangeGraph, layoutGraph, parseTaskGroups, zoomOffsetY, type ChangeArtifacts } from '../../shared/change-graph.js';
import type { ChangeGraph, ChangeGraphNode } from '../../shared/types.js';
import { changesScript, parseChangesView } from './change-graph.js';
import { MAX_REVIEW } from './change-progress.js';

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

test('a heading with a long run of spaces is read in a time in proportion to its length', () => {
  const run = ' '.repeat(100_000);
  const time = (text: string) => {
    const start = performance.now();
    parseTaskGroups(text);
    return performance.now() - start;
  };
  // The same length in short lines, so only how the heading is read differs.
  const plain = time(`## a\n${'- note\n'.repeat(run.length / 7)}`);
  const spaced = time(`## a${run}b\n- [ ] 1.1 Task\n`);
  assert.ok(spaced < Math.max(100, 20 * plain), `the heading took ${spaced.toFixed(0)} ms, short lines ${plain.toFixed(0)} ms`);
  assert.deepEqual(parseTaskGroups(`## a${run}b\n- [ ] 1.1 Task\n`).map((g) => g.title), [`a${run}b`]);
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

test('the review lane shows each round and every finding, nitpicks included, with their facts and rounds', () => {
  const g = buildChangeGraph({ artifacts: ALL, tasks: tasks(['6', 6, 1, 0]), review: registry(ROUNDS, FINDINGS) });
  assert.deepEqual(
    byKind(g, 'round').map(({ lane, n, source, mode, sha, at, counts }) => ({ lane, n, source, mode, sha, at, counts })),
    [
      { lane: 'review', n: 1, source: 'pre-pr', mode: 'full', sha: '9361d81', at: '2026-12-16T08:26:39.867Z', counts: { critical: 0, required: 1, suggestion: 0, question: 0, nitpick: 0 } },
      { lane: 'review', n: 2, source: 'review-pr', mode: 'full', sha: '73ed315', at: '2026-12-16T09:21:25.659Z', counts: { critical: 0, required: 0, suggestion: 1, question: 0, nitpick: 1 } },
    ],
  );
  assert.deepEqual(
    byKind(g, 'finding').map(({ lane, findingId, severity, title, state, path, line, reason, round, fixedIn }) => ({ lane, findingId, severity, title, state, path, line, reason, round, fixedIn })),
    [
      { lane: 'review', findingId: 'R1-01', severity: 'REQUIRED', title: 'The tooltip names the space', state: 'fixed', path: 'web/src/components/WindowView.tsx', line: 177, reason: 'The owner agreed.', round: 1, fixedIn: 2 },
      { lane: 'review', findingId: 'R2-01', severity: 'SUGGESTION', title: 'Split the helper', state: 'open', path: 'shared/a.ts', line: 3, reason: undefined, round: 2, fixedIn: undefined },
      { lane: 'review', findingId: 'R2-02', severity: 'NITPICK', title: 'A word', state: 'open', path: undefined, line: undefined, reason: undefined, round: 2, fixedIn: undefined },
    ],
  );
});

test('a registry of another version, or no registry at all, adds no round or finding', () => {
  for (const review of [{ ...registry(ROUNDS, FINDINGS, 2), budget: { resets: [{ reason: 'x', afterRound: 1 }], extensions: [] } }, 'not json', undefined]) {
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
    [rnd(2), fnd('R2-02')],
  ];
  for (const [from, to] of expected) assert.ok(hasEdge(g, from, to), `${from.id} → ${to.id}`);
  assert.equal(g.edges.length, expected.length);
});

test('a budget reset and an extension sit between their round and the next, with their reason and date', () => {
  const r3 = { ...ROUNDS[1], n: 3 };
  const review = {
    ...registry([ROUNDS[0], ROUNDS[1], r3], []),
    budget: {
      maxRounds: 3,
      resets: [{ reason: 'The scope changed', at: '2026-12-16T16:53:29.578Z', afterRound: 1 }, { reason: 'No round of its own' }],
      extensions: [{ reason: 'One more', at: '2026-12-16T18:00:00.000Z', afterRound: 2 }],
    },
  };
  const g = buildChangeGraph({ artifacts: ALL, review });
  const marks = byKind(g, 'mark');
  assert.deepEqual(
    marks.map(({ lane, mark, afterRound, reason, at }) => ({ lane, mark, afterRound, reason, at })),
    [
      { lane: 'review', mark: 'reset', afterRound: 1, reason: 'The scope changed', at: '2026-12-16T16:53:29.578Z' },
      { lane: 'review', mark: 'extension', afterRound: 2, reason: 'One more', at: '2026-12-16T18:00:00.000Z' },
    ],
  );
  const rnd = (k: number) => node(g, (n) => n.kind === 'round' && n.n === k);
  for (const [from, to] of [[rnd(1), marks[0]], [marks[0], rnd(2)], [rnd(2), marks[1]], [marks[1], rnd(3)]] as const) assert.ok(hasEdge(g, from, to), `${from.id} → ${to.id}`);
  assert.ok(!hasEdge(g, rnd(1), rnd(2)));
  assert.ok(!hasEdge(g, rnd(2), rnd(3)));
  const layout = layoutGraph(g);
  assert.ok(layout.at[marks[0].id].col > layout.at[rnd(1).id].col && layout.at[marks[0].id].col < layout.at[rnd(2).id].col);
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

// ---------------------------------------------------------------- the machine's script (server/src/change-graph.ts)

/** Runs a script as the machine would, with only PATH and HOME: no GIT_* variable inherited from a hook. */
const sh = (script: string, home: string) =>
  new Promise<string>((resolve, reject) =>
    execFile('/bin/sh', ['-c', script], { env: { PATH: process.env.PATH, HOME: home } }, (err, out) => (err ? reject(err) : resolve(out))),
  );

/** A main checkout «shop» on master with .claude/ka.json and one merged, archived change, and a linked worktree branched from it. */
function repository(home: string) {
  const env = { PATH: process.env.PATH, HOME: home };
  const main = join(home, 'shop');
  const put = (path: string, text: string) => {
    mkdirSync(join(path, '..'), { recursive: true });
    writeFileSync(path, text);
  };
  mkdirSync(main);
  const git = (cwd: string, ...args: string[]) => execFileSync('git', ['-C', cwd, '-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { env, stdio: 'pipe' });
  git(main, 'init', '-q', '-b', 'master');
  put(join(main, '.claude/ka.json'), '{}');
  put(join(main, 'openspec/changes/archive/2026-12-01-merged/tasks.md'), '## 1. A\n- [x] a\n');
  git(main, 'add', '.');
  git(main, 'commit', '-q', '-m', 'x');
  const wt = join(home, "feature-74 'estado'");
  git(main, 'worktree', 'add', '-q', '-b', 'feature/74-estado', wt);
  return { main, wt, put, git };
}

const read = async (cwd: string, home: string) => parseChangesView(await sh(changesScript(cwd), home));

// Two lanes 100 and 200 units tall at 100 % without their bands, each band 16 px on screen at any zoom.
const LANES = [100, 200];

test('a zoom keeps a point below a lane\'s band where it was in the graph', () => {
  // Lane 0, 50 units below its band: 16 + 50 at 100 %, 16 + 100 at 200 %.
  assert.equal(zoomOffsetY(LANES, 16, 1, 2, 66), 116);
  // Lane 1, 20 units below its band: (16 + 100) + 16 + 20 at 100 %; (16 + 200) + 16 + 40 at 200 %.
  assert.equal(zoomOffsetY(LANES, 16, 1, 2, 152), 272);
});

test('a point inside a band keeps its offset in it, after the lanes above have scaled', () => {
  // 4 px into lane 1's band: at 116 + 4 at 100 %, at 216 + 4 at 200 %.
  assert.equal(zoomOffsetY(LANES, 16, 1, 2, 120), 220);
});

test('zooming from 25 % to 200 % and back returns the same offset', () => {
  // Lane 1, 60 units below its band at 25 %: (16 + 25) + 16 + 15.
  const at25 = 72;
  const at200 = zoomOffsetY(LANES, 16, 0.25, 2, at25);
  // (16 + 200) + 16 + 120.
  assert.equal(at200, 352);
  assert.equal(zoomOffsetY(LANES, 16, 2, 0.25, at200), at25);
});

test('a point below the last lane stays as far below its end', () => {
  // The lanes end at 16 + 100 + 16 + 200 = 332 at 100 % and 16 + 200 + 16 + 400 = 632 at 200 %.
  assert.equal(zoomOffsetY(LANES, 16, 1, 2, 340), 640);
});

test('the script reads the active changes of the pane\'s worktree in name order, with their artifacts, tasks and registry', async () => {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'twb-graph-')));
  try {
    const { wt, put } = repository(home);
    const change = join(wt, 'openspec/changes/show-progress');
    put(join(change, 'proposal.md'), '# Proposal');
    put(join(change, 'specs/change-graph/spec.md'), '# Spec');
    put(join(change, 'specs/change-progress/spec.md'), '# Spec');
    put(join(change, 'specs/empty/notes.md'), 'not a spec');
    put(join(change, 'tasks.md'), '# Tasks\r\n\r\n## 1. Create the branch\r\n<!-- ka-step: 1 -->\r\n\r\n- [x] 1.1 Done\r\n\r\n## 3. The graph\r\n\r\n- [ ] 3.1 Write\tit');
    put(join(change, 'review.json'), JSON.stringify({ version: 1, pr: 74, rounds: [{ n: 1, source: 'pre-pr', counts: {} }], findings: [{ id: 'R1-01', severity: 'REQUIRED', title: 'A\ttab', round: 1, state: 'open' }] }, null, 2));
    put(join(wt, 'openspec/changes/fix-login/tasks.md'), '## 1. A\n- [ ] a\n');

    // A folder that is gone gives no repository at all.
    assert.deepEqual(await read(join(wt, 'src'), home), { root: null, changes: [] });
    mkdirSync(join(wt, 'src'), { recursive: true });
    const view = await read(join(wt, 'src'), home);
    assert.equal(view.root, wt);
    assert.deepEqual(view.changes.map((c) => [c.name, c.path, c.archived]), [
      ['fix-login', join(wt, 'openspec/changes/fix-login'), undefined],
      ['show-progress', change, undefined],
    ]);
    const graph = view.changes[1].graph;
    const art = Object.fromEntries(graph.nodes.flatMap((n) => (n.kind === 'artifact' ? [[n.artifact, [n.state, n.count]]] : [])));
    assert.deepEqual(art, { proposal: ['done', undefined], design: ['pending', undefined], specs: ['done', 2], tasks: ['done', undefined] });
    assert.deepEqual(graph.nodes.flatMap((n) => (n.kind === 'group' ? [[n.number, n.state, n.line, n.text]] : [])), [
      ['1', 'done', 3, '- [x] 1.1 Done'],
      ['3', 'doing', 8, '- [ ] 3.1 Write\tit'],
    ]);
    assert.deepEqual(graph.nodes.flatMap((n) => (n.kind === 'finding' ? [n.title] : n.kind === 'round' ? [n.source] : [])), ['pre-pr', 'A\ttab']);
    // No specs/ folder: none counted, though its pattern matches nothing.
    assert.deepEqual(view.changes[0].graph.nodes.flatMap((n) => (n.kind === 'artifact' && n.artifact === 'specs' ? [[n.state, n.count]] : [])), [['pending', undefined]]);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('the script reads the changes archived on the branch, committed, staged or not, newest first, and none on the base branch', async () => {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'twb-graph-')));
  try {
    const { main, wt, put, git } = repository(home);
    const archive = join(wt, 'openspec/changes/archive');
    put(join(archive, '2026-12-15-old/tasks.md'), '## 1. A\n- [x] a\n');
    git(wt, 'add', '.');
    git(wt, 'commit', '-q', '-m', 'archive old');
    put(join(archive, '2026-12-16-staged/proposal.md'), '# Proposal');
    git(wt, 'add', '.');
    put(join(archive, '2026-12-17-fresh/review.json'), JSON.stringify({ version: 1, rounds: [{ n: 1, counts: {} }], findings: [] }));
    put(join(wt, 'openspec/changes/next/proposal.md'), '# Proposal');

    const view = await read(wt, home);
    assert.deepEqual(view.changes.map((c) => [c.name, c.archived, c.path]), [
      ['next', undefined, join(wt, 'openspec/changes/next')],
      ['fresh', '2026-12-17', join(archive, '2026-12-17-fresh')],
      ['staged', '2026-12-16', join(archive, '2026-12-16-staged')],
      ['old', '2026-12-15', join(archive, '2026-12-15-old')],
    ]);
    assert.deepEqual(view.changes[1].graph.nodes.flatMap((n) => (n.kind === 'round' ? [n.n] : [])), [1]);
    assert.deepEqual(view.changes[2].graph.nodes.flatMap((n) => (n.kind === 'artifact' ? [n.state] : [])), ['done', 'pending', 'pending', 'pending']);

    // The main checkout on master holds the archive of every merged change, and lists none of it.
    assert.deepEqual(await read(main, home), { root: main, changes: [] });

    // At most ten archived changes, the newest.
    for (let d = 1; d <= 12; d++) put(join(archive, `2027-01-${String(d).padStart(2, '0')}-many/proposal.md`), '#');
    const many = (await read(wt, home)).changes.filter((c) => c.archived);
    assert.equal(many.length, 10);
    assert.equal(many[0].archived, '2027-01-12');
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('a repository without a harness configuration lists no change; skipped specs and a registry too big read as such', async () => {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'twb-graph-')));
  try {
    const { main, wt, put } = repository(home);
    const change = join(wt, 'openspec/changes/chore');
    put(join(change, '.openspec.yaml'), 'schema: spec-driven\nskip_specs: true\n');
    put(join(change, 'tasks.md'), '## 6. Review loop\n<!-- ka-step: 6 -->\n- [ ] 6.1 Review\n');
    put(join(change, 'review.json'), JSON.stringify({ version: 1, rounds: [{ n: 1, counts: {}, pad: 'x'.repeat(MAX_REVIEW) }], findings: [] }));
    const skipped = (await read(wt, home)).changes[0].graph;
    assert.deepEqual(skipped.nodes.flatMap((n) => (n.kind === 'artifact' && n.artifact === 'specs' ? [n.state] : [])), ['na']);
    assert.deepEqual(skipped.nodes.filter((n) => n.lane === 'review').map((n) => n.kind), ['group']);

    rmSync(join(main, '.claude'), { recursive: true });
    rmSync(join(wt, '.claude'), { recursive: true });
    assert.deepEqual(await read(wt, home), { root: wt, changes: [] });
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
