import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { BoardColumn, BoardTask } from '../../shared/types.js';
import {
  clampInto,
  envelopeArc,
  envelopeNext,
  jumpArc,
  mailDue,
  parseMascotJumps,
  placeChanges,
  planMoves,
  storedMascotJumps,
  trailInk,
  trailPoints,
  trailRows,
  trailShows,
  TRAIL_PX,
  type Box,
  type MailSeen,
  type PlaceChange,
  type Point,
} from '../../shared/board-jump.js';
import { boardPlaces, type BoardPlace } from '../../shared/board-teams.js';
import { MASCOT_PALETTES, PALETTE_COUNT } from '../../shared/mascot-palettes.js';
import { mascotPose } from '../../shared/mascots.js';

const board: Box = { left: 20, top: 40, right: 1420, bottom: 860 };

/** Ends all over the board, its edges and corners included: every pair of them is a jump in some direction. */
const SPOTS: Point[] = [20, 300, 720, 1420].flatMap((x) => [40, 90, 450, 860].map((y) => ({ x, y })));
const JUMPS = SPOTS.flatMap((from) => SPOTS.map((to) => [from, to] as const));

/** The whole arc, far finer than the keyframes it is drawn with. */
const along = (at: (u: number) => Point) => Array.from({ length: 2001 }, (_, i) => at(i / 2000));

const near = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y) < 0.001;

test('a jump starts where the mascot is and ends in its new place, in every direction', () => {
  for (const [from, to] of JUMPS) {
    const { at } = jumpArc(from, to, board);
    assert.ok(near(at(0), from), `starts at ${JSON.stringify(at(0))}, not at ${JSON.stringify(from)}`);
    assert.ok(near(at(1), to), `ends at ${JSON.stringify(at(1))}, not at ${JSON.stringify(to)}`);
  }
});

test('a jump never leaves the board, in every direction', () => {
  for (const [from, to] of JUMPS)
    for (const p of along(jumpArc(from, to, board).at))
      assert.ok(p.x >= board.left && p.x <= board.right && p.y >= board.top && p.y <= board.bottom, `${JSON.stringify(from)} to ${JSON.stringify(to)} passes by ${JSON.stringify(p)}`);
});

test('an end outside the board is brought to its edge', () => {
  const { at } = jumpArc({ x: -200, y: 2000 }, { x: 5000, y: -10 }, board);
  assert.deepEqual([at(0), at(1)], [{ x: 20, y: 860 }, { x: 1420, y: 40 }]);
});

test('a jump rises above the higher of its ends by 46 px and 14 % of the distance, 130 px at most', () => {
  const rise = (dx: number) => 450 - Math.min(...along(jumpArc({ x: 100, y: 450 }, { x: 100 + dx, y: 450 }, board).at).map((p) => p.y));
  assert.equal(Math.round(rise(400)), 102);
  assert.equal(Math.round(rise(1200)), 130);
});

test('a jump takes longer the farther it goes, up to a limit', () => {
  const duration = (dx: number) => jumpArc({ x: 100, y: 450 }, { x: 100 + dx, y: 450 }, board).duration;
  assert.equal(duration(400), 540);
  assert.equal(duration(1300), 720);
});

test('the trail lies on the grid of the mascot pixels, with no gap, from the start of the arc to its end', () => {
  const onGrid = (v: number) => Math.abs(v / TRAIL_PX - Math.round(v / TRAIL_PX)) < 1e-6;
  for (const [from, to] of JUMPS) {
    const { at } = jumpArc(from, to, board);
    const points = trailPoints(at);
    for (const [i, p] of points.entries()) {
      assert.ok(onGrid(p.x) && onGrid(p.y), `${JSON.stringify(p)} is off the grid`);
      const last = points[i - 1];
      if (last) {
        assert.ok(Math.abs(p.x - last.x) < TRAIL_PX * 1.01 && Math.abs(p.y - last.y) < TRAIL_PX * 1.01, `gap between ${JSON.stringify(last)} and ${JSON.stringify(p)}`);
        assert.ok(p.u >= last.u, 'the trail is laid in the order the mascot passes');
      }
    }
    assert.ok(Math.abs(points[0]!.x - from.x) <= TRAIL_PX && Math.abs(points[0]!.y - from.y) <= TRAIL_PX);
    assert.ok(Math.abs(points.at(-1)!.x - to.x) <= TRAIL_PX && Math.abs(points.at(-1)!.y - to.y) <= TRAIL_PX);
  }
});

test('the trail thins from seven pixels to one and, at its end, comes loose', () => {
  assert.deepEqual([trailRows(1), trailRows(0.5), trailRows(0.01)], [7, 4, 1]);
  const drawn = (life: number) => Array.from({ length: 100 }, (_, i) => trailShows(i, 0, life)).filter(Boolean).length;
  assert.equal(drawn(0.9), 100);
  assert.ok(drawn(0.4) < 100 && drawn(0.4) > drawn(0.1) && drawn(0.1) > 0);
});

/** The colours an agent's mascot is drawn with while it works, in a palette. */
const bodyFills = (agent: string, palette: number) => new Set(mascotPose(agent, 'busy', palette).frames.flatMap((f) => f.body.map((r) => r.fill)));

test('the trail of Claude Code and of Copilot CLI is the one colour their body is drawn in, in the palette of the space', () => {
  for (const agent of ['claude', 'copilot'])
    for (let palette = 1; palette <= PALETTE_COUNT; palette++) {
      const ink = trailInk(agent, palette);
      assert.equal(ink.length, 1);
      assert.ok(bodyFills(agent, palette).has(ink[0]!), `${agent} in palette ${palette} has no ${ink[0]} on its body`);
    }
  // «Bosque», a green one.
  assert.deepEqual(trailInk('claude', 4), ['#4caf50']);
});

test('the trail of Antigravity has the colours of its arch side by side', () => {
  assert.deepEqual(trailInk('agy', 3), MASCOT_PALETTES[2]!.agy.stops);
});

test('an agent the panel does not know, or a palette that is none, trails as its mascot is drawn', () => {
  assert.deepEqual(trailInk(undefined, 1), ['#d97757']);
  assert.deepEqual(trailInk('other', 99), ['#d97757']);
});

/** Where each agent is drawn, by its id: a card in a column, or a row in the team of `card`. */
const places = (of: Record<string, BoardColumn | { card: string }>) =>
  new Map(Object.entries(of).map(([id, at]): [string, BoardPlace] => [id, typeof at === 'string' ? { in: 'column', column: at } : { in: 'team', card: at.card }]));
const rowOf = (card: string) => ({ card });

/** Every change as «id: from > to», an end that is a row as «column of its card's team». */
const moves = (changes: readonly PlaceChange[]) => {
  const end = ({ column, card }: PlaceChange['from']) => (card === undefined ? column : `${column} row of ${card}`);
  return changes.map((c) => `${c.id}: ${end(c.from)} > ${end(c.to)}`);
};

test('only a task that was on the board and changes column moves: not a new one nor one that goes', () => {
  const before = places({ a: 'working', b: 'working', gone: 'done' });
  const after = places({ a: 'needsOwner', b: 'working', fresh: 'queued' });
  assert.deepEqual(moves(placeChanges(before, after)), ['a: working > needsOwner']);
});

test('an agent jumps out of its row to a card of its own, and back to it', () => {
  const inside = places({ plan: 'resting', tests: rowOf('plan') });
  const out = places({ plan: 'resting', tests: 'needsOwner' });
  assert.deepEqual(moves(placeChanges(inside, out)), ['tests: resting row of plan > needsOwner']);
  assert.deepEqual(moves(placeChanges(out, inside)), ['tests: needsOwner > resting row of plan']);
});

test('an agent that goes from one row to another does not jump, nor does one that goes with its card', () => {
  const before = places({ plan: 'resting', api: rowOf('plan'), tests: rowOf('plan'), other: 'working' });
  const after = places({ plan: 'working', api: rowOf('plan'), tests: rowOf('other'), other: 'working' });
  assert.deepEqual(moves(placeChanges(before, after)), ['plan: resting > working']);
});

test('a tie that appears or goes moves the agent between its card and a row, in the same column too', () => {
  const apart = places({ plan: 'resting', tests: 'working' });
  const tied = places({ plan: 'resting', tests: rowOf('plan') });
  assert.deepEqual(moves(placeChanges(apart, tied)), ['tests: working > resting row of plan']);
  assert.deepEqual(moves(placeChanges(tied, apart)), ['tests: resting row of plan > working']);
  const together = places({ plan: 'working', tests: 'working' });
  assert.deepEqual(moves(placeChanges(together, places({ plan: 'working', tests: rowOf('plan') }))), ['tests: working > working row of plan']);
});

/** The places the board draws for «plan», in `plan`, and the agents it opened: «api» and «tests» at work and «docs» at rest. */
function teamOfPlan(plan: BoardColumn) {
  const agents: [id: string, column: BoardColumn, by?: string][] = [['api', 'working', 'plan'], ['docs', 'resting', 'plan'], ['tests', 'working', 'plan'], ['plan', plan]];
  const tasks = agents.map(([id, , by], i): BoardTask => ({
    id,
    origin: { kind: 'agent' } as BoardTask['origin'],
    host: 'linux-box',
    target: { folder: '~/shop' },
    prompt: '',
    skipPermissions: false,
    agent: 'claude',
    column: 'doing',
    addedAt: i,
    warnings: [],
    ...(by && { parent: { task: by, host: 'linux-box', space: 'shop', windowName: by } }),
  }));
  return boardPlaces(tasks, new Map(agents.map(([id, column]) => [id, { column }]))).places;
}

test('an orchestrator that starts or stops working moves first, then its agents at work, and not those at rest', () => {
  assert.deepEqual(moves(placeChanges(teamOfPlan('resting'), teamOfPlan('working'))), [
    'plan: resting > working',
    'api: working > working row of plan',
    'tests: working > working row of plan',
  ]);
  assert.deepEqual(moves(placeChanges(teamOfPlan('working'), teamOfPlan('needsOwner'))), [
    'plan: working > needsOwner',
    'api: working row of plan > working',
    'tests: working row of plan > working',
  ]);
});

test('on a phone an agent jumps out of a row when its card’s column is in view, and not when neither end is', () => {
  const inside = places({ plan: 'resting', tests: rowOf('plan') });
  const changes = placeChanges(inside, places({ plan: 'resting', tests: 'needsOwner' }));
  const showing = (column: BoardColumn) => ({ ...everywhere, inView: (c: BoardColumn) => c === column });
  assert.deepEqual([...planMoves(changes, showing('resting'))], [['tests', 'jump']]);
  assert.deepEqual([...planMoves(changes, showing('needsOwner'))], [['tests', 'jump']]);
  assert.deepEqual([...planMoves(changes, showing('working'))], []);
});

const toResting = (n: number): PlaceChange[] => Array.from({ length: n }, (_, i) => ({ id: `t${i}`, from: { column: 'needsOwner' }, to: { column: 'resting' } }));
const everywhere = { still: false, limit: 6, flying: 0, inView: () => true };
const count = (plan: ReadonlyMap<string, string>, movement: string) => [...plan.values()].filter((m) => m === movement).length;

test('beyond the number of jumps at once, the other cards fade', () => {
  const plan = planMoves(toResting(10), everywhere);
  assert.deepEqual([count(plan, 'jump'), count(plan, 'fade')], [6, 4]);
  assert.equal(count(planMoves(toResting(10), { ...everywhere, limit: 12 }), 'jump'), 10);
});

test('the mascots still in the air count in the number of jumps at once', () => {
  const plan = planMoves(toResting(3), { ...everywhere, flying: 5 });
  assert.deepEqual([...plan.values()], ['jump', 'fade', 'fade']);
  assert.deepEqual([...planMoves(toResting(1), { ...everywhere, limit: 2, flying: 5 }).values()], ['fade']);
});

test('with a limit of 0, or without movement, every card fades', () => {
  assert.equal(count(planMoves(toResting(3), { ...everywhere, limit: 0 }), 'fade'), 3);
  assert.equal(count(planMoves(toResting(3), { ...everywhere, still: true }), 'fade'), 3);
});

test('on a phone a mascot jumps from or to the column in view, and a change between two others moves nothing', () => {
  const changes: PlaceChange[] = [
    { id: 'elsewhere', from: { column: 'working' }, to: { column: 'needsOwner' } },
    { id: 'leaves', from: { column: 'queued' }, to: { column: 'working' } },
    { id: 'arrives', from: { column: 'resting' }, to: { column: 'queued' } },
  ];
  const plan = planMoves(changes, { ...everywhere, limit: 2, inView: (c) => c === 'queued' });
  assert.deepEqual([...plan], [['leaves', 'jump'], ['arrives', 'jump']]);
});

test('a change between two columns out of view takes no jump from the ones seen', () => {
  const changes: PlaceChange[] = [...toResting(1), { id: 'seen', from: { column: 'queued' }, to: { column: 'working' } }];
  const plan = planMoves(changes, { ...everywhere, limit: 1, inView: (c) => c === 'queued' || c === 'working' });
  assert.deepEqual([...plan], [['seen', 'jump']]);
});

test('the number of jumps at once is a whole number from 0 to 50; anything else kept on the device counts as 6', () => {
  assert.deepEqual([0, 6, 12, 50].map(storedMascotJumps), [0, 6, 12, 50]);
  assert.deepEqual([-1, 51, 80, 1.5, NaN, Infinity, '12', null, undefined, {}].map(storedMascotJumps), Array(10).fill(6));
});

test('what the owner writes is taken only when it is one of those numbers', () => {
  assert.deepEqual(['0', '12', ' 50 '].map(parseMascotJumps), [0, 12, 50]);
  assert.deepEqual(['', '  ', '80', '-1', '1.5', 'seis'].map(parseMascotJumps), Array(6).fill(null));
});

test('a point out of a box is brought to its nearest edge', () => {
  assert.deepEqual(clampInto({ x: 5, y: 900 }, board), { x: 20, y: 860 });
  assert.deepEqual(clampInto({ x: 100, y: 100 }, board), { x: 100, y: 100 });
});

/** Ends one above the other, or nearly: less than 80 px apart across. */
const STACKED: [from: Point, to: Point][] = [
  [{ x: 400, y: 200 }, { x: 400, y: 400 }],
  [{ x: 470, y: 400 }, { x: 400, y: 300 }],
];

test('an envelope goes from the sender to the receiver over the higher end, pulled 80 px above it', () => {
  const at = envelopeArc({ x: 300, y: 450 }, { x: 900, y: 450 }, board);

  assert.ok(near(at(0), { x: 300, y: 450 }) && near(at(1), { x: 900, y: 450 }));
  // A quadratic curve passes halfway to its control point.
  assert.ok(near(at(0.5), { x: 600, y: 410 }), JSON.stringify(at(0.5)));

  const down = envelopeArc({ x: 300, y: 200 }, { x: 900, y: 600 }, board);
  assert.ok(near(down(0.5), { x: 600, y: 260 }), JSON.stringify(down(0.5)));
});

test('an envelope between two ends one above the other goes round by their right, farther the farther apart, 170 px at most', () => {
  const [straight, aside] = STACKED;
  // The control point: the greater x plus 80 and half the height between them.
  assert.ok(near(envelopeArc(...straight!, board)(0.5), { x: 400 + 170 / 2, y: 300 }));
  assert.ok(near(envelopeArc(...aside!, board)(0.5), { x: (470 + (470 + 130) * 2 + 400) / 4, y: 350 }));
  assert.ok(near(envelopeArc({ x: 400, y: 100 }, { x: 400, y: 800 }, board)(0.5), { x: 400 + 170 / 2, y: 450 }));
  // 80 px apart across and it goes over the top again.
  assert.ok(near(envelopeArc({ x: 400, y: 450 }, { x: 480, y: 450 }, board)(0.5), { x: 440, y: 410 }));
});

test('an envelope with no room at the right goes round by the left', () => {
  const at = envelopeArc({ x: 1400, y: 200 }, { x: 1400, y: 400 }, board);

  assert.ok(near(at(0.5), { x: 1400 - 170 / 2, y: 300 }), JSON.stringify(at(0.5)));
});

test('an envelope never leaves the screen, wherever its ends are', () => {
  for (const [from, to] of JUMPS)
    for (const p of along(envelopeArc(from, to, board)))
      assert.ok(near(p, clampInto(p, board)), `${JSON.stringify(from)} to ${JSON.stringify(to)} passes by ${JSON.stringify(p)}`);
});

test('an envelope grows as it leaves and shrinks as it lands', () => {
  const at = envelopeArc({ x: 100, y: 450 }, { x: 900, y: 450 }, board);

  assert.deepEqual(
    [0, 0.075, 0.15, 0.5, 0.88, 1].map((u) => Math.round(at(u).scale * 100) / 100),
    [0.4, 0.7, 1, 1, 1, 0.64],
  );
});

/** What the board remembers once it has been shown each list in turn, watched unless it says otherwise. */
function shown(...lists: [list: { id: number; status: 'accepted' | 'delivering' | 'delivered' }[], watched?: boolean][]) {
  let seen: MailSeen | null = null;
  const due: number[][] = [];
  for (const [list, watched = true] of lists) {
    const next = mailDue(seen, list, watched);
    seen = next.seen;
    due.push(next.due);
  }
  return { due, seen: seen! };
}
const accepted = (id: number) => ({ id, status: 'accepted' as const });
const delivered = (id: number) => ({ id, status: 'delivered' as const });

test('no envelope flies for the messages of the first list', () => {
  assert.deepEqual(shown([[accepted(1), delivered(2)]]).due, [[]]);
});

test('a message flies once, when it first comes after the first list', () => {
  const { due } = shown([[delivered(1)]], [[delivered(1), accepted(2), delivered(3)]], [[delivered(1), delivered(2), delivered(3)]], [[]], [[delivered(2)]]);

  assert.deepEqual(due, [[], [2, 3], [], [], []]);
});

test('one that comes while nobody watches the board only counts as seen', () => {
  assert.deepEqual(shown([[]], [[accepted(1)], false], [[delivered(1), accepted(2)]]).due, [[], [], [2]]);
});

test('one that waits for its receiver to have a card flies when it is delivered, and no more', () => {
  let seen = shown([[]], [[accepted(1)]]).seen;
  seen = { ...seen, held: new Set([1]) };

  const still = mailDue(seen, [{ id: 1, status: 'delivering' }], true);
  assert.deepEqual(still.due, []);

  const there = mailDue(still.seen, [delivered(1)], true);
  assert.deepEqual(there.due, [1]);
  assert.deepEqual(mailDue(there.seen, [delivered(1)], true).due, []);
});

test('one that waits for a card is dropped when it is delivered with nobody watching, or never delivered', () => {
  const seen: MailSeen = { ids: new Set([1, 2]), held: new Set([1, 2]) };

  // Message 2 ends without being delivered: it leaves the list.
  const unwatched = mailDue(seen, [delivered(1)], false);
  assert.deepEqual(unwatched.due, []);
  assert.deepEqual([...unwatched.seen.held], []);
  assert.deepEqual(mailDue(unwatched.seen, [delivered(1), delivered(2)], true).due, []);
});

/** What happens to an envelope from `checkout` to `tests`, on a board with room for one more and both in sight. */
const next = (
  ends: Partial<{ from: string | undefined; to: string | undefined; delivered: boolean }> = {},
  board: Partial<{ free: number; still: boolean; seen: readonly string[] }> = {},
) => {
  const { free = 1, still = false, seen = ['checkout', 'tests'] } = board;
  return envelopeNext({ from: 'checkout', to: 'tests', delivered: false, ...ends }, { free, still, inSight: (card) => seen.includes(card) });
};

test('an envelope flies between the cards of its two ends, with one of them in sight', () => {
  assert.equal(next(), 'fly');
  assert.equal(next({ delivered: true }), 'fly');
  assert.equal(next({}, { seen: ['checkout'] }), 'fly');
  assert.equal(next({}, { seen: ['tests'] }), 'fly');
  assert.equal(next({}, { seen: [] }), 'drop');
});

test('none flies with reduced motion or no mascots, nor beyond the number that fly at once', () => {
  assert.equal(next({}, { still: true }), 'drop');
  assert.equal(next({ to: undefined }, { still: true }), 'drop');
  assert.equal(next({}, { free: 0 }), 'drop');
  assert.equal(next({}, { free: -1 }), 'drop');
});

test('none flies from a sender with no card, nor between two agents of one card', () => {
  assert.equal(next({ from: undefined }), 'drop');
  assert.equal(next({ to: 'checkout' }), 'drop');
});

test('one to a receiver with no card waits until it is delivered, and then is dropped', () => {
  assert.equal(next({ to: undefined }), 'hold');
  assert.equal(next({ to: undefined, delivered: true }), 'drop');
});
