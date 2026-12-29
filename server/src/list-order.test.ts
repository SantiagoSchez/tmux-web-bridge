import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bySpaceOrder, dropIndex, edgeStep, menuPlaces, moveItem, reindexed, shownPlace } from '../../shared/list-order.js';

const ids = ['a', 'b', 'c', 'd'];

test('an item moved up lands before the one now at the index', () => {
  assert.deepEqual(moveItem(ids, 'c', 0), ['c', 'a', 'b', 'd']);
  assert.deepEqual(moveItem(ids, 'd', 1), ['a', 'd', 'b', 'c']);
});

test('an item moved down lands before the one now at the index, and the length means last', () => {
  assert.deepEqual(moveItem(ids, 'a', 3), ['b', 'c', 'a', 'd']);
  assert.deepEqual(moveItem(ids, 'a', 4), ['b', 'c', 'd', 'a']);
  assert.deepEqual(moveItem(ids, 'b', 99), ['a', 'c', 'd', 'b']);
});

test('dropping an item in its own place, right after it or for an unknown id leaves the list as it was', () => {
  assert.equal(moveItem(ids, 'b', 1), null);
  assert.equal(moveItem(ids, 'b', 2), null);
  assert.equal(moveItem(ids, 'x', 0), null);
  assert.deepEqual(ids, ['a', 'b', 'c', 'd']);
});

// A list that shows «plan», «logs» and «docs» of the order: «tests» and «web» are not shown.
const whole = ['plan', 'tests', 'logs', 'web', 'docs'];
const shown = ['plan', 'logs', 'docs'];
/** The order once `id` is put at `place` of it, as the panel then moves it; null when nothing is asked. */
const placed = (id: string, place: number | null) => (place === null ? null : moveItem(whole, id, place));

test('a row dropped above a shown one goes right before it, also past those the list does not show', () => {
  assert.deepEqual(placed('docs', shownPlace(whole, shown, 'docs', 1)), ['plan', 'tests', 'docs', 'logs', 'web']);
  assert.deepEqual(placed('docs', shownPlace(whole, shown, 'docs', 0)), ['docs', 'plan', 'tests', 'logs', 'web']);
  assert.deepEqual(placed('plan', shownPlace(whole, shown, 'plan', 2)), ['tests', 'logs', 'web', 'plan', 'docs']);
});

test('a row dropped after the last shown one goes last', () => {
  assert.deepEqual(placed('plan', shownPlace(whole, shown, 'plan', 3)), ['tests', 'logs', 'web', 'docs', 'plan']);
});

test('a row dropped where it shows, or one the list does not show, moves nothing', () => {
  // Its own gap and the next one: «logs» would otherwise jump over «tests» or «web», unseen.
  assert.equal(shownPlace(whole, shown, 'logs', 1), null);
  assert.equal(shownPlace(whole, shown, 'logs', 2), null);
  assert.equal(shownPlace(whole, shown, 'plan', -1), null);
  assert.equal(shownPlace(whole, shown, 'docs', 9), null);
  assert.equal(shownPlace(whole, shown, 'tests', 0), null);
});

test('the menu moves a row past the shown ones around it, and to the first place of the whole order', () => {
  const { up, down, top } = menuPlaces(whole, shown, 'logs');
  assert.deepEqual(placed('logs', up), ['logs', 'plan', 'tests', 'web', 'docs']);
  assert.deepEqual(placed('logs', down), ['plan', 'tests', 'web', 'docs', 'logs']);
  assert.deepEqual(placed('logs', top), ['logs', 'plan', 'tests', 'web', 'docs']);
});

test('moving up goes before the shown row above, and to the top before rows that are not shown too', () => {
  const order = ['shop', 'plan', 'api', 'docs'];
  const { up, top } = menuPlaces(order, ['plan', 'docs'], 'docs');
  assert.deepEqual(moveItem(order, 'docs', up!), ['shop', 'docs', 'plan', 'api']);
  assert.deepEqual(moveItem(order, 'docs', top!), ['docs', 'shop', 'plan', 'api']);
});

test('each menu entry is disabled where it would move nothing on the screen', () => {
  const at = (id: string) => Object.entries(menuPlaces(whole, shown, id)).map(([entry, place]) => `${entry} ${place === null ? 'off' : 'on'}`);
  assert.deepEqual(at('plan'), ['up off', 'down on', 'top off']);
  assert.deepEqual(at('logs'), ['up on', 'down on', 'top on']);
  assert.deepEqual(at('docs'), ['up on', 'down off', 'top on']);
  assert.deepEqual(at('tests'), ['up off', 'down off', 'top off']);
  assert.deepEqual(menuPlaces(whole, ['logs'], 'logs'), { up: null, down: null, top: null });
});

test('spaces sort by their number, then by session id as a number; spaces without one go last', () => {
  const spaces = [
    { id: '$10', num: undefined },
    { id: '$2', num: 3 },
    { id: '$9', num: undefined },
    { id: '$7', num: 1 },
    { id: '$4', num: 3 },
  ];
  assert.deepEqual(
    [...spaces].sort(bySpaceOrder).map((s) => s.id),
    ['$7', '$2', '$4', '$9', '$10'],
  );
});

test("reindexed puts the windows in the order asked for on the space's own indices, keeping the rest of each window", () => {
  const windows = [
    { id: '@4', index: 1, name: 'claude' },
    { id: '@9', index: 3, name: 'server' },
    { id: '@2', index: 7, name: 'logs' },
  ];
  assert.deepEqual(reindexed(windows, ['@2', '@4', '@9']), [
    { id: '@2', index: 1, name: 'logs' },
    { id: '@4', index: 3, name: 'claude' },
    { id: '@9', index: 7, name: 'server' },
  ]);
});

test('reindexed skips an id the space does not have', () => {
  const windows = [
    { id: '@4', index: 1 },
    { id: '@9', index: 3 },
  ];
  assert.deepEqual(reindexed(windows, ['@9', '@5', '@4']), [
    { id: '@9', index: 1 },
    { id: '@4', index: 3 },
  ]);
});

/** A list of 300 px with three rows of 40 px, 8 px apart, and room left above and below them. */
const box = { top: 100, bottom: 400 };
const rows = [
  { top: 120, bottom: 160 },
  { top: 168, bottom: 208 },
  { top: 216, bottom: 256 },
];

test('a dragged row lands before the first row whose middle is below the pointer, gaps included', () => {
  assert.equal(dropIndex(139, box, rows), 0);
  assert.equal(dropIndex(140, box, rows), 1);
  assert.equal(dropIndex(164, box, rows), 1);
  assert.equal(dropIndex(200, box, rows), 2);
});

test('below the middle of the last row, a dragged row lands last', () => {
  assert.equal(dropIndex(237, box, rows), 3);
  assert.equal(dropIndex(256, box, rows), 3);
});

test('a row lands nowhere above the first row or below the last, though still in the list', () => {
  assert.equal(dropIndex(119, box, rows), null);
  assert.equal(dropIndex(257, box, rows), null);
});

test('with rows hidden above and below, a row lands only on the visible part of the list', () => {
  const short = { top: 100, bottom: 200 };
  const scrolled = [
    { top: 60, bottom: 100 },
    { top: 108, bottom: 148 },
    { top: 156, bottom: 196 },
    { top: 204, bottom: 244 },
  ];
  assert.equal(dropIndex(99, short, scrolled), null);
  assert.equal(dropIndex(201, short, scrolled), null);
  assert.equal(dropIndex(100, short, scrolled), 1);
  assert.equal(dropIndex(200, short, scrolled), 3);
});

test('a row lands nowhere in a list with no rows', () => {
  assert.equal(dropIndex(150, box, []), null);
});

test('a drag scrolls the list up near its top edge, down near its bottom edge and not in between', () => {
  const tall = { top: 100, bottom: 500 };
  assert.equal(edgeStep(147, tall, 300), -8);
  assert.equal(edgeStep(148, tall, 300), 0);
  assert.equal(edgeStep(300, tall, 300), 0);
  assert.equal(edgeStep(452, tall, 300), 0);
  assert.equal(edgeStep(453, tall, 300), 8);
});

test('a row held still near an edge scrolls nothing', () => {
  const tall = { top: 100, bottom: 500 };
  assert.equal(edgeStep(120, tall, 120), 0);
  assert.equal(edgeStep(480, tall, 480), 0);
});

test('a drag moving away from the edge it is near scrolls nothing', () => {
  const tall = { top: 100, bottom: 500 };
  assert.equal(edgeStep(140, tall, 110), 0);
  assert.equal(edgeStep(460, tall, 490), 0);
});

test('near an edge, a drag scrolls only once the pointer has moved more than 8 px towards it', () => {
  const tall = { top: 100, bottom: 500 };
  assert.equal(edgeStep(112, tall, 120), 0);
  assert.equal(edgeStep(111, tall, 120), -8);
  assert.equal(edgeStep(488, tall, 480), 0);
  assert.equal(edgeStep(489, tall, 480), 8);
});

test('a drag keeps scrolling while the pointer is beyond the list', () => {
  assert.equal(edgeStep(20, box, 250), -8);
  assert.equal(edgeStep(900, box, 250), 8);
  // Pressed already near the edge and moved past it.
  assert.equal(edgeStep(95, box, 110), -8);
  assert.equal(edgeStep(405, box, 390), 8);
});

test('in a list shorter than two edges, each edge is a third of it, so its middle scrolls nothing', () => {
  const block = { top: 100, bottom: 190 };
  assert.equal(edgeStep(129, block, 145), -8);
  assert.equal(edgeStep(130, block, 145), 0);
  assert.equal(edgeStep(160, block, 145), 0);
  assert.equal(edgeStep(161, block, 145), 8);
});
