import assert from 'node:assert/strict';
import { test } from 'node:test';
import { settleColumns, type TaskState, type TaskStatus } from '../../shared/board.js';
import { agentRows, boardPlaces, gapReason, sameSpace, teamNodes, teamText, withHolders, type BoardPlaces, type TeamNode } from '../../shared/board-teams.js';
import type { BoardColumn, BoardTask, HostInfo } from '../../shared/types.js';

/** A card in Doing, its id its window's name, opened by the card `by` when given. `at`: when it was added. */
function card(id: string, by?: string, at = 1): BoardTask {
  return {
    id,
    origin: { kind: 'agent' } as BoardTask['origin'],
    host: 'linux-box',
    target: { folder: '~/shop' },
    prompt: '',
    skipPermissions: false,
    agent: 'claude',
    column: 'doing',
    addedAt: at,
    warnings: [],
    ...(by && { parent: { task: by, host: 'linux-box', space: 'shop', windowName: by } }),
  };
}

/** Where each card is shown, by its id, as settleColumns leaves it. */
const inColumns = (of: Record<string, BoardColumn>) => new Map(Object.entries(of).map(([id, column]) => [id, { column }]));

/** The places of the cards of `of`, each `id: [column, orchestrator]`, added in the order they are written. */
function board(of: Record<string, [BoardColumn, string?]>): BoardPlaces & { tasks: BoardTask[] } {
  const stage = (column: BoardColumn) => (column === 'done' ? 'done' : column === 'queued' ? 'inbox' : 'doing');
  const tasks = Object.entries(of).map(([id, [column, by]], i): BoardTask => ({ ...card(id, by, i), column: stage(column) }));
  return { tasks, ...boardPlaces(tasks, inColumns(Object.fromEntries(Object.entries(of).map(([id, [column]]) => [id, column])))) };
}

const line = (n: TeamNode) => (n.kind === 'gap' ? `(${n.task.id}: ${n.column})` : `${n.task.id}${n.hidden ? ' (hidden)' : ''}`);
const tree = (agents: readonly TeamNode[], indent: string): string[] => agents.flatMap((n) => [indent + line(n), ...tree(n.agents, `${indent}  `)]);

/**
 * The board as text: each card with its column, «^plan» when its gap is in the team of «plan», and
 * under it its team, a gap as «(id: column)», indented by level.
 */
function drawn({ places, teams }: BoardPlaces): string[] {
  return [...places].flatMap(([id, place]) =>
    place.in === 'column' ? [`${id} [${place.column}]${place.gapIn ? ` ^${place.gapIn}` : ''}`, ...tree(teams.get(id) ?? [], '  ')] : [],
  );
}

/** The agents that are rows, each with the card that holds it. */
const rows = ({ places }: BoardPlaces) => [...places].flatMap(([id, place]) => (place.in === 'team' ? [`${id} in ${place.card}`] : []));

test('an agent at rest or in the queue is a row of its team, whatever its orchestrator does', () => {
  for (const plan of ['resting', 'working', 'needsOwner'] as const) {
    const view = board({ plan: [plan], tests: ['resting', 'plan'], docs: ['queued', 'plan'] });
    assert.deepEqual(drawn(view), [`plan [${plan}]`, '  tests', '  docs']);
    assert.deepEqual(rows(view), ['tests in plan', 'docs in plan']);
  }
});

test('an agent at work is a row of its team while the card that would hold it is at work, and else has a card and leaves a gap', () => {
  const team = (plan: BoardColumn) => board({ plan: [plan], api: ['working', 'plan'], docs: ['resting', 'plan'] });
  assert.deepEqual(drawn(team('working')), ['plan [working]', '  api', '  docs']);
  for (const plan of ['resting', 'needsOwner'] as const) {
    assert.deepEqual(drawn(team(plan)), [`plan [${plan}]`, '  (api: working)', '  docs', 'api [working] ^plan']);
    assert.deepEqual(rows(team(plan)), ['docs in plan']);
  }
});

test('an agent at work that leaves its team takes the agents it opened with it', () => {
  const view = board({ plan: ['resting'], api: ['working', 'plan'], apiTests: ['working', 'api'], apiDocs: ['resting', 'api'] });
  assert.deepEqual(drawn(view), ['plan [resting]', '  (api: working)', 'api [working] ^plan', '  apiTests', '  apiDocs']);
});

test('one at work below an agent at rest leaves its gap under the row of that one', () => {
  const view = board({ plan: ['resting'], api: ['resting', 'plan'], apiTests: ['working', 'api'] });
  assert.deepEqual(drawn(view), ['plan [resting]', '  api', '    (apiTests: working)', 'apiTests [working] ^plan']);
});

test('one at work below an agent that waits leaves its gap under the gap of that one', () => {
  const view = board({ plan: ['resting'], api: ['needsOwner', 'plan'], apiTests: ['working', 'api'] });
  assert.deepEqual(drawn(view), ['plan [resting]', '  (api: needsOwner)', '    (apiTests: working)', 'api [needsOwner] ^plan', 'apiTests [working] ^plan']);
});

test('a done agent with one at work below it stays in view, over the gap of that one', () => {
  const view = board({ plan: ['resting'], api: ['done', 'plan'], apiTests: ['working', 'api'] });
  assert.deepEqual(drawn(view), ['plan [resting]', '  api', '    (apiTests: working)', 'apiTests [working] ^plan']);
});

test('the agents of an agent of a team are its rows, under it, on the card at the top', () => {
  const view = board({ plan: ['working'], api: ['working', 'plan'], apiTests: ['working', 'api'] });
  assert.deepEqual(drawn(view), ['plan [working]', '  api', '    apiTests']);
  assert.deepEqual(rows(view), ['api in plan', 'apiTests in plan']);
});

test('an agent that waits for the owner has a card and leaves a gap, with its own agents still under it', () => {
  const view = board({ plan: ['working'], api: ['needsOwner', 'plan'], apiTests: ['working', 'api'], docs: ['working', 'plan'] });
  assert.deepEqual(drawn(view), ['plan [working]', '  (api: needsOwner)', '    apiTests', '  docs', 'api [needsOwner] ^plan']);
  assert.deepEqual(rows(view), ['apiTests in plan', 'docs in plan']);
});

test('one that waits below another that waits has its card and its gap under the gap of that one', () => {
  const view = board({ plan: ['resting'], api: ['needsOwner', 'plan'], apiTests: ['needsOwner', 'api'] });
  assert.deepEqual(drawn(view), ['plan [resting]', '  (api: needsOwner)', '    (apiTests: needsOwner)', 'api [needsOwner] ^plan', 'apiTests [needsOwner] ^plan']);
});

test('an orchestrator that waits keeps its team, and one of it that waits too leaves it', () => {
  const view = board({ plan: ['needsOwner'], tests: ['needsOwner', 'plan'], docs: ['resting', 'plan'] });
  assert.deepEqual(drawn(view), ['plan [needsOwner]', '  (tests: needsOwner)', '  docs', 'tests [needsOwner] ^plan']);
});

test('a queued agent is a row of its team', () => {
  const view = board({ plan: ['resting'], docs: ['queued', 'plan'] });
  assert.deepEqual(drawn(view), ['plan [resting]', '  docs']);
});

test('a card not settled yet goes where its state asks: a launch that failed leaves its team', () => {
  const plan = card('plan');
  const docs: BoardTask = { ...card('docs', 'plan', 2), column: 'inbox', error: 'no hay carpeta' };
  const later: BoardTask = { ...card('later', 'plan', 3), column: 'inbox' };
  const states = new Map<string, TaskStatus>([['plan', { state: 'seen' }], ['docs', { state: 'failed' }], ['later', { state: 'queued' }]]);
  assert.deepEqual(drawn(boardPlaces([plan, docs, later], new Map(), states)), ['plan [resting]', '  (docs: needsOwner)', '  later', 'docs [needsOwner] ^plan']);
});

test('the column a card is shown in decides, not the one its state asks for', () => {
  // «tests» asks, but it has not asked for a second yet, or the owner is on its row.
  const states = new Map<string, TaskStatus>([['tests', { state: 'question' }]]);
  const view = boardPlaces([card('plan'), card('tests', 'plan', 2)], inColumns({ plan: 'working', tests: 'working' }), states);
  assert.deepEqual(drawn(view), ['plan [working]', '  tests']);
});

test('the agents of one orchestrator go in the order they were added, and by id on a tie', () => {
  const tasks = [card('docs', 'plan', 5), card('c', 'plan', 3), card('plan', undefined, 9), card('b', 'plan', 3), card('api', 'plan', 1)];
  const view = boardPlaces(tasks, inColumns({ plan: 'resting', docs: 'working', c: 'working', b: 'needsOwner', api: 'working' }));
  assert.deepEqual(view.teams.get('plan')!.map((n) => n.task.id), ['api', 'b', 'c', 'docs']);
});

test('an orchestrator in «Hechas» keeps a gap for each agent that is not done, which takes its own agents with it', () => {
  const view = board({ plan: ['done'], api: ['working', 'plan'], apiTests: ['resting', 'api'], docs: ['queued', 'plan'], old: ['done', 'plan'] });
  assert.deepEqual(drawn(view), [
    'plan [done]',
    '  (api: working)',
    '  (docs: queued)',
    '  old',
    'api [working] ^plan',
    '  apiTests',
    'docs [queued] ^plan',
  ]);
  assert.deepEqual(rows(view), ['apiTests in api', 'old in plan']);
});

test('below a done agent of an orchestrator in «Hechas», one that goes on leaves a gap under it', () => {
  const view = board({ plan: ['done'], api: ['done', 'plan'], apiTests: ['working', 'api'] });
  assert.deepEqual(drawn(view), ['plan [done]', '  api', '    (apiTests: working)', 'apiTests [working] ^plan']);
});

test('a done agent inside the team of an orchestrator that goes on keeps its agents as rows of that team', () => {
  const view = board({ plan: ['working'], api: ['done', 'plan'], apiTests: ['working', 'api'] });
  assert.deepEqual(drawn(view), ['plan [working]', '  api', '    apiTests']);
  assert.deepEqual(rows(view), ['api in plan', 'apiTests in plan']);
});

test('below a gap the walk goes on with the same card, through the done agents too', () => {
  // «api» waits, so it has a card of its own, with no team. «apiTests» is done, but no orchestrator
  // whose card is in «Hechas»: its agent is a row of «plan» as well.
  const view = board({ plan: ['working'], api: ['needsOwner', 'plan'], apiTests: ['done', 'api'], e2e: ['working', 'apiTests'] });
  assert.deepEqual(drawn(view), ['plan [working]', '  (api: needsOwner)', '    apiTests', '      e2e', 'api [needsOwner] ^plan']);
});

test('an agent with its own card because its holder is done holds its team as any orchestrator', () => {
  const view = board({ plan: ['done'], api: ['needsOwner', 'plan'], apiTests: ['resting', 'api'], e2e: ['needsOwner', 'api'] });
  assert.deepEqual(drawn(view), ['plan [done]', '  (api: needsOwner)', 'api [needsOwner] ^plan', '  apiTests', '  (e2e: needsOwner)', 'e2e [needsOwner] ^api']);
});

test('an agent whose orchestrator is not among the cards has a card of its own, with its team', () => {
  // A filter left «plan» out, or its card left the board.
  const view = board({ api: ['working', 'plan'], apiTests: ['working', 'api'] });
  assert.deepEqual(drawn(view), ['api [working]', '  apiTests']);
});

test('agents that name each other as orchestrator each have a card, and hold the others below them', () => {
  const view = board({ a: ['working', 'b'], b: ['resting', 'a'], c: ['working', 'a'], self: ['working', 'self'] });
  assert.deepEqual(drawn(view), ['a [working]', '  c', 'b [resting]', 'self [working]']);
});

test('the done agents of a team are hidden, unless one below them is not done', () => {
  const view = board({
    plan: ['working'],
    api: ['done', 'plan'],
    apiTests: ['done', 'api'],
    web: ['done', 'plan'],
    webTests: ['working', 'web'],
    docs: ['done', 'plan'],
    e2e: ['needsOwner', 'docs'],
    lint: ['working', 'plan'],
    lintDocs: ['done', 'lint'],
  });
  assert.deepEqual(drawn(view), [
    'plan [working]',
    '  api (hidden)',
    '    apiTests (hidden)',
    '  web',
    '    webTests',
    '  docs',
    '    (e2e: needsOwner)',
    '  lint',
    '    lintDocs (hidden)',
    'e2e [needsOwner] ^plan',
  ]);
});

test('the team of an orchestrator in «Hechas» hides none of its done agents', () => {
  const view = board({ plan: ['done'], api: ['done', 'plan'], apiTests: ['done', 'api'] });
  assert.deepEqual(drawn(view), ['plan [done]', '  api', '    apiTests']);
});

/** What is held when `ids` are in use on the board `view`, in order. */
const held = (view: ReturnType<typeof board>, ...ids: string[]) => [...withHolders(ids, view.tasks, view.places)].sort();

test('what is in use also holds the card that holds its row, and the one with the gap of that card, up to the top', () => {
  // The row of «apiDocs» is in the card of «api», which left the card of «plan» for being at work.
  const view = board({ plan: ['resting'], api: ['working', 'plan'], apiDocs: ['resting', 'api'], docs: ['resting', 'plan'] });
  assert.deepEqual(held(view, 'apiDocs'), ['api', 'apiDocs', 'plan']);
  assert.deepEqual(held(view, 'api'), ['api', 'plan']);
  assert.deepEqual(held(view, 'docs'), ['docs', 'plan']);
  assert.deepEqual(held(view, 'plan'), ['plan']);
});

test('one shown in «Te esperan» holds nobody, whose card it has whatever its orchestrator does', () => {
  const view = board({ plan: ['resting'], tests: ['needsOwner', 'plan'] });
  assert.deepEqual(held(view, 'tests'), ['tests']);
});

test('what is in use also holds the agents between its own card and the one with its gap', () => {
  const view = board({ plan: ['resting'], api: ['resting', 'plan'], apiTests: ['working', 'api'] });
  assert.deepEqual(held(view, 'apiTests'), ['api', 'apiTests', 'plan']);
});

test('what is in use also holds the agents between its row and the card that holds it', () => {
  const view = board({ plan: ['resting'], api: ['resting', 'plan'], apiDocs: ['resting', 'api'] });
  assert.deepEqual(held(view, 'apiDocs'), ['api', 'apiDocs', 'plan']);
});

test('an agent between them that waits for the owner is held too, though it holds nobody on its own', () => {
  const view = board({ plan: ['resting'], api: ['needsOwner', 'plan'], apiTests: ['working', 'api'], apiDocs: ['resting', 'api'] });
  assert.deepEqual(held(view, 'apiTests'), ['api', 'apiTests', 'plan']);
  assert.deepEqual(held(view, 'apiDocs'), ['api', 'apiDocs', 'plan']);
  assert.deepEqual(held(view, 'api'), ['api']);
});

test('with what is held kept in its column, an agent in between that starts to work leaves the one in use where it is', () => {
  // Under one at rest, with its own card or as a row, and under one that waited for the owner.
  const cases: [between: BoardColumn, inUse: BoardColumn][] = [['resting', 'working'], ['resting', 'resting'], ['needsOwner', 'working']];
  for (const [between, inUse] of cases) {
    const view = board({ plan: ['resting'], api: [between, 'plan'], apiTests: [inUse, 'api'] });
    const holding = withHolders(['apiTests'], view.tasks, view.places);
    const columns = (api: BoardColumn) => new Map<string, BoardColumn>([['plan', 'resting'], ['api', api], ['apiTests', inUse]]);
    // «api» starts to work, and a second later it has moved unless it is held.
    const first = settleColumns(new Map(), columns(between), holding, 0).settled;
    const pending = settleColumns(first, columns('working'), holding, 0).settled;
    const later = settleColumns(pending, columns('working'), holding, 2000).settled;
    assert.deepEqual(boardPlaces(view.tasks, later).places.get('apiTests'), view.places.get('apiTests'), `${inUse} under ${between}`);
  }
});

test('the walk up to the card that holds what is in use ends at an agent that is not there, and in a loop', () => {
  const view = board({ plan: ['resting'], api: ['resting', 'plan'], apiTests: ['working', 'api'] });
  // The places are those drawn, the tasks may have changed since: «api» is gone.
  const left = view.tasks.filter((t) => t.id !== 'api');
  assert.deepEqual([...withHolders(['apiTests'], left, view.places)].sort(), ['apiTests', 'plan']);
  // «a» and «b» name each other, and never the card the row of «c» was drawn in.
  const looped = [card('a', 'b'), card('b', 'a'), card('c', 'a')];
  const drawnIn = new Map([['c', { in: 'team' as const, card: 'plan' }]]);
  assert.deepEqual([...withHolders(['c'], looped, drawnIn)].sort(), ['a', 'b', 'c', 'plan']);
});

test('an id the board does not draw, as that of a card the filter leaves out, is held with nothing else', () => {
  assert.deepEqual(held(board({ plan: ['resting'] }), 'gone'), ['gone']);
  assert.deepEqual(held(board({ plan: ['resting'] })), []);
});

test('the head of a team counts its agents at every level, those with a gap included', () => {
  const view = board({ plan: ['working'], api: ['working', 'plan'], apiTests: ['working', 'api'], tests: ['needsOwner', 'plan'], docs: ['needsOwner', 'plan'], old: ['done', 'plan'] });
  const states = new Map<string, TaskStatus>([['api', { state: 'working' }], ['apiTests', { state: 'working' }], ['tests', { state: 'question' }], ['docs', { state: 'finished' }]]);
  const team = view.teams.get('plan')!;
  assert.equal(teamText(team, states), '5 agentes: 1 te espera, 1 ha terminado, 2 trabajando, 1 hecho');
  // In the order they are drawn.
  assert.deepEqual(teamNodes(team).map((n) => n.task.id), ['api', 'apiTests', 'tests', 'docs', 'old']);
});

test('the detail lists every agent below a card as a row, in the order they were opened, and counts them so', () => {
  const tasks: BoardTask[] = [
    card('plan'),
    card('docs', 'plan', 3),
    card('api', 'plan', 1),
    card('apiTests', 'api', 2),
    { ...card('old', 'plan', 4), column: 'done' },
    { ...card('next', 'plan', 5), column: 'inbox' },
    card('away', 'plan', 6),
    card('other', undefined, 7),
  ];
  const listed = agentRows(tasks, 'plan');
  // Nobody left it and nothing is hidden: the one that asks and the one done are rows like the rest.
  assert.deepEqual(tree(listed, ''), ['api', '  apiTests', 'docs', 'old', 'next', 'away']);
  const states = new Map<string, TaskStatus>([['api', { state: 'working' }], ['apiTests', { state: 'permission' }], ['docs', { state: 'seen' }], ['next', { state: 'queued' }], ['away', { state: 'offline' }]]);
  assert.equal(teamText(listed, states), '6 agentes: 1 te espera, 1 trabajando, 1 en reposo, 1 en cola, 1 sin conexión, 1 hecho');
  assert.deepEqual(agentRows(tasks, 'other'), []);
});

test('two agents that opened each other list each other once', () => {
  const listed = agentRows([card('a', 'b'), card('b', 'a')], 'a');
  assert.deepEqual(tree(listed, ''), ['b']);
  assert.equal(teamText(listed, new Map([['b', { state: 'working' }]])), '1 agente: 1 trabajando');
});

test('a gap says why its agent waits, and nothing for one that waits no longer', () => {
  const said = (state: TaskState) => gapReason({ state });
  assert.deepEqual(
    (['question', 'permission', 'finished', 'failed', 'lost', 'offline'] as const).map(said),
    ['te pregunta', 'pide permiso', 'ha terminado', 'no se ha podido lanzar', 'no se encuentra el agente', 'sin conexión'],
  );
  // A card stays in its column a moment, or while in use, after its state changed.
  assert.deepEqual((['working', 'answered', 'seen', 'launching', 'queued'] as const).map(said), [undefined, undefined, undefined, undefined, undefined]);
  assert.equal(gapReason(null), undefined);
});

test('a gap says that its agent wants to send a message when it waits for nothing else, and its team counts it as waiting', () => {
  const said = (state: TaskState) => gapReason({ state, writes: 8 });
  assert.deepEqual((['working', 'answered', 'seen', 'launching'] as const).map(said), Array(4).fill('quiere enviar un mensaje'));
  assert.deepEqual((['question', 'permission', 'finished', 'offline', 'lost'] as const).map(said), ['te pregunta', 'pide permiso', 'ha terminado', 'sin conexión', 'no se encuentra el agente']);
  const tasks = [card('plan'), card('tests', 'plan'), card('api', 'plan')];
  const states = new Map<string, TaskStatus>([['plan', { state: 'working' }], ['tests', { state: 'working', writes: 8 }], ['api', { state: 'working' }]]);
  const view = boardPlaces(tasks, new Map(), states);
  assert.deepEqual(drawn(view), ['plan [working]', '  api', '  (tests: needsOwner)', 'tests [needsOwner] ^plan']);
  assert.equal(teamText(view.teams.get('plan')!, states), '2 agentes: 1 te espera, 1 trabajando');
});

/** A card whose agent was last seen in the window `at`; its host is the machine's. */
function inSpace(id: string, at: Partial<NonNullable<BoardTask['window']>> = {}, host = 'linux-box'): BoardTask {
  return { ...card(id), host, window: { session: '$1', space: 'shop', window: '@1', windowName: id, pane: '%1', serverPid: 1111, ...at } };
}

/** A machine that does not answer: what is left to compare is the space each card kept. */
const NO_ANSWER = undefined;

test('two agents are in one space when their windows are in the same session of the same tmux server of a machine', () => {
  assert.equal(sameSpace(inSpace('plan'), inSpace('tests', { window: '@2', pane: '%2' }), NO_ANSWER), true);
  // Renamed since one of them was seen: names never count.
  assert.equal(sameSpace(inSpace('plan'), inSpace('tests', { space: 'old-name' }), NO_ANSWER), true);
});

test('two agents are not in one space when the session, the machine or the tmux server differs', () => {
  // Another space of the machine, though it has the same name.
  assert.equal(sameSpace(inSpace('plan'), inSpace('tests', { session: '$2' }), NO_ANSWER), false);
  // tmux gives the same ids on every machine, and again once it starts anew.
  assert.equal(sameSpace(inSpace('plan'), inSpace('tests', {}, 'mac'), NO_ANSWER), false);
  assert.equal(sameSpace(inSpace('plan'), inSpace('tests', { serverPid: 2222 }), NO_ANSWER), false);
});

test('an agent whose space is not known is in no space with another', () => {
  const known = inSpace('plan');
  const unknown: [string, BoardTask][] = [
    ['in the queue', card('tests')],
    ['with its window lost', { ...inSpace('tests'), windowLost: true }],
    ['with no known server', inSpace('tests', { serverPid: null })],
  ];
  for (const [why, one] of unknown) {
    assert.equal(sameSpace(known, one, NO_ANSWER), false, why);
    assert.equal(sameSpace(one, known, NO_ANSWER), false, why);
    // Nor with one that is as unknown as itself.
    assert.equal(sameSpace(one, { ...one, id: 'docs' }, NO_ANSWER), false, why);
  }
});

/** The machine of those cards as the panel has it: the windows in each of its sessions, by their tmux ids. */
function live(sessions: Record<string, string[]>): HostInfo {
  const found = Object.entries(sessions).map(([id, windows]) => ({ id, windows: windows.map((window) => ({ id: window, panes: [] })) }));
  return { id: 'linux-box', status: 'ok', serverPid: 1111, sessions: found } as unknown as HostInfo;
}

// The hub keeps in the card of a launched agent (origin `agent`) the space it opened in, although its
// window may have been moved since with tmux.
test('a launched agent is in the space its window is in now, not in the one its card keeps', () => {
  const plan = inSpace('plan');
  const tests = inSpace('tests', { window: '@2' });
  const moved = live({ $1: ['@1'], $2: ['@2'] });
  assert.equal(sameSpace(plan, tests, moved), false, 'moved away');
  assert.equal(sameSpace(tests, plan, moved), false, 'moved away, the other way round');
  assert.equal(sameSpace(plan, tests, live({ $1: ['@1', '@2'] })), true, 'moved back');

  const elsewhere = inSpace('tests', { window: '@2', session: '$2' });
  assert.equal(sameSpace(plan, elsewhere, live({ $1: ['@1', '@2'] })), true, 'opened in another space and moved here');
});

test('where a window is not found, the space its card keeps is the one compared', () => {
  const plan = inSpace('plan');
  const notFound: [string, HostInfo | undefined][] = [
    ['the machine does not answer', NO_ANSWER],
    ['the machine is in error', { ...live({ $2: ['@1', '@2'] }), status: 'error' }],
    ['the window is gone', live({ $1: ['@1'] })],
  ];
  for (const [why, machine] of notFound) {
    assert.equal(sameSpace(plan, inSpace('tests', { window: '@2' }), machine), true, why);
    assert.equal(sameSpace(plan, inSpace('tests', { window: '@2', session: '$2' }), machine), false, why);
  }
});
