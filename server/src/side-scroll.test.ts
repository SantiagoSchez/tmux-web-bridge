import assert from 'node:assert/strict';
import { test } from 'node:test';
import { carriedPx, dragAxis, sideDelta, sideReports, takeColumns } from '../../shared/side-scroll.js';

test('a drag has no direction until the finger has moved 10px', () => {
  assert.equal(dragAxis(0, 0), null);
  assert.equal(dragAxis(9, 0), null);
  assert.equal(dragAxis(0, -9), null);
  assert.equal(dragAxis(-9, 9), null);
});

test('from 10px a drag takes the direction the finger has moved more in, either way', () => {
  assert.equal(dragAxis(10, 0), 'x');
  assert.equal(dragAxis(-10, 3), 'x');
  assert.equal(dragAxis(-30, 29), 'x');
  assert.equal(dragAxis(0, 10), 'y');
  assert.equal(dragAxis(4, -12), 'y');
});

test('a drag as much sideways as up and down scrolls up and down, as before', () => {
  assert.equal(dragAxis(10, 10), 'y');
  assert.equal(dragAxis(-12, 12), 'y');
});

test('a distance splits into whole columns, both ways, and the pixels left over', () => {
  assert.deepEqual(takeColumns(20, 8), { columns: 2, rest: 4 });
  assert.deepEqual(takeColumns(-20, 8), { columns: -2, rest: -4 });
  assert.deepEqual(takeColumns(7, 8), { columns: 0, rest: 7 });
  assert.deepEqual(takeColumns(-7, 8), { columns: 0, rest: -7 });
  assert.deepEqual(takeColumns(16, 8), { columns: 2, rest: 0 });
});

test('many small moves add up to the columns of the whole distance', () => {
  for (const step of [3, -3]) {
    let rest = 0;
    let columns = 0;
    for (let i = 0; i < 40; i++) {
      const taken = takeColumns(rest + step, 8);
      rest = taken.rest;
      columns += taken.columns;
    }
    assert.equal(columns, step * 5); // 40 moves of 3px are 120px, 15 columns of 8px
    assert.equal(rest, 0);
  }
});

test('pins the SGR reports of the sideways wheel: 67 to the right, at the 1-based cell', () => {
  assert.equal(sideReports(1, 0, 0), '\x1b[<67;1;1M');
});

test('pins the SGR reports of the sideways wheel: 66 to the left, one per column', () => {
  assert.equal(sideReports(-3, 9, 4), '\x1b[<66;10;5M\x1b[<66;10;5M\x1b[<66;10;5M');
});

test('no column sends no report', () => {
  assert.equal(sideReports(0, 9, 4), '');
});

const wheel = { deltaX: 0, deltaY: 0, shiftKey: false, deltaMode: 0 };

test('a sideways wheel counts its sideways distance, to the right and to the left', () => {
  assert.equal(sideDelta({ ...wheel, deltaX: 30, deltaY: 4 }, 17, 400), 30);
  assert.equal(sideDelta({ ...wheel, deltaX: -30, deltaY: 4 }, 17, 400), -30);
});

test('a wheel that moves more up and down, or as much, counts nothing sideways', () => {
  assert.equal(sideDelta({ ...wheel, deltaY: 100 }, 17, 400), 0);
  assert.equal(sideDelta({ ...wheel, deltaX: 3, deltaY: 40 }, 17, 400), 0);
  assert.equal(sideDelta({ ...wheel, deltaX: 10, deltaY: -10 }, 17, 400), 0);
});

test('with Shift and no deltaX (Firefox) the vertical distance counts as sideways', () => {
  assert.equal(sideDelta({ ...wheel, deltaY: 100, shiftKey: true }, 17, 400), 100);
  assert.equal(sideDelta({ ...wheel, deltaY: -100, shiftKey: true }, 17, 400), -100);
});

test('with Shift and a deltaX (a browser that turns the wheel itself) the deltaX counts', () => {
  assert.equal(sideDelta({ ...wheel, deltaX: 50, shiftKey: true }, 17, 400), 50);
});

test('with Shift a trackpad that moves mostly up and down counts that distance, whatever deltaX it drifts', () => {
  assert.equal(sideDelta({ ...wheel, deltaX: 2, deltaY: 40, shiftKey: true }, 17, 400), 40);
});

test('a wheel in lines counts a row each, and one in pages the width of the terminal', () => {
  assert.equal(sideDelta({ ...wheel, deltaX: 3, deltaMode: 1 }, 17, 400), 51);
  assert.equal(sideDelta({ ...wheel, deltaY: -3, shiftKey: true, deltaMode: 1 }, 17, 400), -51);
  assert.equal(sideDelta({ ...wheel, deltaX: -1, deltaMode: 2 }, 17, 400), -400);
});

test('what a wheel left over adds to the next move the same way', () => {
  assert.equal(carriedPx(5, 3), 8);
  assert.equal(carriedPx(-5, -3), -8);
  assert.equal(carriedPx(0, -3), -3);
});

test('what a wheel left over is dropped when it reverses', () => {
  assert.equal(carriedPx(5, -3), -3);
  assert.equal(carriedPx(-5, 3), 3);
});

test('what a wheel left over is dropped by an event that moves nothing sideways', () => {
  assert.equal(carriedPx(5, 0), 0);
  assert.equal(carriedPx(-5, 0), 0);
});
