import assert from 'node:assert/strict';
import { test } from 'node:test';
import { columnLimit, dragWidth, keyWidth, storedWidth } from '../../shared/column-width.js';

// What the middle allows on a wide screen with room to spare.
const ROOMY = 10_000;

test('a drag gives the column the width the pointer asks for', () => {
  assert.deepEqual(dragWidth(440, ROOMY), { folded: false, width: 440 });
  assert.deepEqual(dragWidth(270, ROOMY), { folded: false, width: 270 });
});

test('a drag stops the column at 600 px', () => {
  assert.deepEqual(dragWidth(900, ROOMY), { folded: false, width: 600 });
});

test('a drag stops where the window in the middle would get narrower than 240 px', () => {
  // A 1000 px screen with the scratchpads at 320.
  assert.equal(columnLimit(1000, 320), 440);
  assert.deepEqual(dragWidth(600, columnLimit(1000, 320)), { folded: false, width: 440 });
});

test('a drag between 120 and 240 px keeps the column at 240 px', () => {
  assert.deepEqual(dragWidth(200, ROOMY), { folded: false, width: 240 });
  assert.deepEqual(dragWidth(120, ROOMY), { folded: false, width: 240 });
});

test('a drag under 120 px folds the column', () => {
  assert.deepEqual(dragWidth(100, ROOMY), { folded: true });
  assert.deepEqual(dragWidth(0, ROOMY), { folded: true });
});

test('a drag out of the strip past 120 px unfolds the column at the width the pointer reaches', () => {
  // The strip is 56 px: a drag that starts on it and stays near it keeps it folded.
  assert.deepEqual(dragWidth(56, ROOMY), { folded: true });
  assert.deepEqual(dragWidth(400, ROOMY), { folded: false, width: 400 });
  assert.deepEqual(dragWidth(150, ROOMY), { folded: false, width: 240 });
});

test('the right arrow widens the list and the left arrow narrows it, by 16 px', () => {
  assert.equal(keyWidth(340, 'ArrowRight', 'list', ROOMY), 356);
  assert.equal(keyWidth(340, 'ArrowLeft', 'list', ROOMY), 324);
});

test('the left arrow widens the scratchpads and the right arrow narrows them, by 16 px', () => {
  assert.equal(keyWidth(320, 'ArrowLeft', 'pads', ROOMY), 336);
  assert.equal(keyWidth(320, 'ArrowRight', 'pads', ROOMY), 304);
});

test('the arrows stop at 240 px without folding, and at 600 px or the middle\'s limit', () => {
  assert.equal(keyWidth(240, 'ArrowLeft', 'list', ROOMY), 240);
  assert.equal(keyWidth(250, 'ArrowLeft', 'list', ROOMY), 240);
  assert.equal(keyWidth(600, 'ArrowRight', 'list', ROOMY), 600);
  assert.equal(keyWidth(430, 'ArrowRight', 'list', 440), 440);
});

test('a key other than the left and right arrows leaves the width alone', () => {
  assert.equal(keyWidth(340, 'ArrowUp', 'list', ROOMY), null);
  assert.equal(keyWidth(340, 'a', 'pads', ROOMY), null);
});

test('a device that never set a width gets 340 px for the list and 320 px for the scratchpads', () => {
  assert.equal(storedWidth(undefined, 'list'), 340);
  assert.equal(storedWidth(undefined, 'pads'), 320);
});

test('a stored width that is not a number or out of range gives the default', () => {
  assert.equal(storedWidth('420', 'list'), 340);
  assert.equal(storedWidth(Number.NaN, 'list'), 340);
  assert.equal(storedWidth(100, 'pads'), 320);
  assert.equal(storedWidth(900, 'pads'), 320);
});

test('a valid stored width is kept', () => {
  assert.equal(storedWidth(420, 'list'), 420);
  assert.equal(storedWidth(240, 'pads'), 240);
  assert.equal(storedWidth(600, 'pads'), 600);
});
