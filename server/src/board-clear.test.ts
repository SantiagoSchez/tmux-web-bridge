import assert from 'node:assert/strict';
import { test } from 'node:test';
import { filterTasks, type BoardFilter } from '../../shared/board.js';
import { clearedText, clearPlan, clearTexts, type ClearPlan } from '../../shared/board-clear.js';
import { boardPlaces } from '../../shared/board-teams.js';
import type { BoardColumn, BoardTask, HostInfo, PaneInfo, WindowInfo } from '../../shared/types.js';

interface Card {
  /** The column it is shown in. */
  in: BoardColumn;
  /** The card that opened it. */
  by?: string;
  /** Its stage, when it is not the one its column says: a column that lags behind. */
  stage?: BoardTask['column'];
  host?: string;
  repo?: string;
}

/** A task per entry, its id its name, in a window of its own, `@<id>`, on the tmux server of pid 100. */
function board(cards: Record<string, Card>) {
  const tasks = Object.entries(cards).map(([id, c], i): BoardTask => {
    const host = c.host ?? 'linux-box';
    return {
      id,
      origin: { kind: 'agent', title: id },
      host,
      target: { folder: '~/shop' },
      prompt: '',
      skipPermissions: false,
      agent: 'claude',
      column: c.stage ?? (c.in === 'done' ? 'done' : c.in === 'queued' ? 'inbox' : 'doing'),
      addedAt: i,
      window: { session: '$1', space: 'shop', window: `@${id}`, windowName: id, pane: `%${id}`, serverPid: 100 },
      warnings: [],
      ...(c.repo && { repo: c.repo }),
      ...(c.by && { parent: { task: c.by, host: 'linux-box', space: 'shop', windowName: c.by } }),
    };
  });
  return { tasks, shown: new Map(Object.entries(cards).map(([id, c]) => [id, { column: c.in }])) };
}

/** A machine that answers, with an agent open in the windows of these tasks. */
const machine = (open: string[] = [], status: HostInfo['status'] = 'ok') => ({
  status,
  serverPid: 100,
  sessions: [
    {
      id: '$1',
      name: 'shop',
      num: 1,
      icon: '',
      attached: 0,
      created: 0,
      windows: open.map((id) => ({ id: `@${id}`, panes: [{ id: `%${id}`, agent: 'claude', state: 'idle' } as PaneInfo] }) as WindowInfo),
    },
  ],
});

/** The plan of «Limpiar» as the panel works it out: over the tasks the filter leaves and where the board draws them. */
function plan(
  { tasks, shown }: ReturnType<typeof board>,
  machines: Record<string, ReturnType<typeof machine>> = { 'linux-box': machine() },
  filter: BoardFilter | null = null,
): ClearPlan {
  const left = filterTasks(tasks, filter);
  const out = clearPlan(left, boardPlaces(left, shown).places, (host) => machines[host]);
  return { ...out, ids: [...out.ids].sort() };
}

const going = (ids: string[], over: Partial<ClearPlan> = {}): ClearPlan => ({ ids, inTeams: 0, open: 0, offline: 0, ...over });

test('only the tasks of «Hechas» go', () => {
  const cards = board({ docs: { in: 'done' }, lint: { in: 'done' }, api: { in: 'working' }, shop: { in: 'resting' }, later: { in: 'queued' } });
  assert.deepEqual(plan(cards), going(['docs', 'lint']));
});

test('with a project chosen, only the tasks of the project go', () => {
  const cards = board({
    cart: { in: 'done', repo: 'github.com/acme/shop' },
    login: { in: 'done', repo: 'github.com/acme/shop' },
    routes: { in: 'done', repo: 'github.com/acme/api' },
  });
  assert.deepEqual(plan(cards, undefined, { kind: 'project', repo: 'github.com/acme/shop' }), going(['cart', 'login']));
});

test('a done agent in the team of a card at work stays there', () => {
  const cards = board({ plan: { in: 'working' }, docs: { in: 'done', by: 'plan' }, other: { in: 'done' } });
  assert.deepEqual(plan(cards), going(['other']));
});

test('a done team goes whole, its rows counted apart', () => {
  const cards = board({ plan: { in: 'done' }, docs: { in: 'done', by: 'plan' }, lint: { in: 'done', by: 'plan' } });
  assert.deepEqual(plan(cards), going(['docs', 'lint', 'plan'], { inTeams: 2 }));
});

test('a done orchestrator goes and its agent at work does not', () => {
  const cards = board({ plan: { in: 'done' }, tests: { in: 'working', by: 'plan' } });
  assert.deepEqual(plan(cards), going(['plan']));
});

test('a task whose agent is still open stays, as a card or as a row of a team', () => {
  const cards = board({ plan: { in: 'done' }, docs: { in: 'done', by: 'plan' }, lint: { in: 'done', by: 'plan' }, other: { in: 'done' } });
  assert.deepEqual(plan(cards, { 'linux-box': machine(['docs', 'other']) }), going(['lint', 'plan'], { inTeams: 1, open: 2 }));
  assert.deepEqual(plan(cards, { 'linux-box': machine(['plan']) }), going(['docs', 'lint', 'other'], { inTeams: 2, open: 1 }));
});

test('a task whose machine does not answer stays, and one of a machine out of the panel goes', () => {
  const cards = board({ here: { in: 'done' }, away: { in: 'done', host: 'mac' }, gone: { in: 'done', host: 'old-box' } });
  assert.deepEqual(plan(cards, { 'linux-box': machine(), mac: machine([], 'error') }), going(['gone', 'here'], { offline: 1 }));
});

test('a card drawn in «Hechas» whose task was reopened is left out, and so is a done task not drawn there yet', () => {
  const cards = board({ reopened: { in: 'done', stage: 'doing' }, late: { in: 'working', stage: 'done' }, docs: { in: 'done' } });
  assert.deepEqual(plan(cards, { 'linux-box': machine(['reopened', 'late']) }), going(['docs']));
});

const STAYS = 'No se puede deshacer. Las tarjetas de Trello, los issues, los correos, los agentes y los worktrees se quedan como están.';
const planOf = (n: number, over: Partial<ClearPlan> = {}): ClearPlan => going(Array.from({ length: n }, (_, i) => `t${i}`), over);

test('the dialog says how many tasks go, that it cannot be undone and what stays as it is', () => {
  assert.deepEqual(clearTexts(planOf(1)), { title: '¿Limpiar «Hechas»?', message: `1 tarea sale del tablero. ${STAYS}`, points: [] });
  assert.deepEqual(clearTexts(planOf(3), ''), { title: '¿Limpiar «Hechas»?', message: `3 tareas salen del tablero. ${STAYS}`, points: [] });
});

test('the dialog says how many of the tasks that go are in teams', () => {
  const message = (n: number, inTeams: number) => clearTexts(planOf(n, { inTeams })).message.replace(` ${STAYS}`, '');
  assert.equal(message(3, 1), '3 tareas salen del tablero, 1 de ellas en un equipo.');
  assert.equal(message(3, 2), '3 tareas salen del tablero, 2 de ellas en equipos.');
  assert.equal(message(2, 2), '2 tareas de equipos salen del tablero.');
  assert.equal(message(1, 1), '1 tarea de un equipo sale del tablero.');
});

test('with a filter on the board, the dialog says that only what it shows goes', () => {
  assert.equal(clearTexts(planOf(2), 'acme/shop').message, `2 tareas salen del tablero. Con el filtro «acme/shop» solo salen las tareas que muestra. ${STAYS}`);
  assert.match(clearTexts(planOf(2), 'Familia de plan').message, / Con el filtro «Familia de plan» solo salen las tareas que muestra\. /);
});

test('the dialog says how many tasks stay for each reason', () => {
  assert.deepEqual(clearTexts(planOf(1, { open: 1, offline: 1 })).points, ['1 tarea se queda: su agente sigue abierto.', '1 tarea se queda: su máquina no responde.']);
  assert.deepEqual(clearTexts(planOf(1, { open: 2, offline: 3 })).points, ['2 tareas se quedan: sus agentes siguen abiertos.', '3 tareas se quedan: sus máquinas no responden.']);
});

test('the notice of an answer says what stayed in the end, and there is none when nothing did', () => {
  assert.equal(clearedText({ removed: 2, open: 0, offline: 0 }), null);
  assert.equal(clearedText({ removed: 0, open: 0, offline: 0 }), null);
  assert.equal(clearedText({ removed: 1, open: 1, offline: 0 }), '1 tarea se queda: su agente sigue abierto.');
  assert.equal(clearedText({ removed: 0, open: 0, offline: 2 }), '2 tareas se quedan: sus máquinas no responden.');
  assert.equal(clearedText({ removed: 0, open: 2, offline: 1 }), '2 tareas se quedan: sus agentes siguen abiertos. 1 tarea se queda: su máquina no responde.');
});
