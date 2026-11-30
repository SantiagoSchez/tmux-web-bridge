import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AT_END, type ScrollStep, scrollBack } from '../../shared/scroll-back.js';

const ROWS = 24;
const up: ScrollStep = { kind: 'line', dir: -1 };
const down: ScrollStep = { kind: 'line', dir: 1 };
const pageUp: ScrollStep = { kind: 'page', dir: 'up', rows: ROWS };
const pageDown: ScrollStep = { kind: 'page', dir: 'down', rows: ROWS };

/** How far back the panel believes the program is after these steps, from the end of the pane. */
const after = (...steps: ScrollStep[]) => steps.reduce(scrollBack, AT_END).count;
const times = (n: number, step: ScrollStep) => Array<ScrollStep>(n).fill(step);

test('dragging up ten lines, then «Página siguiente», keeps the page buttons', () => {
  assert.ok(after(...times(10, up), pageDown) > 0);
});

test('«Página anterior», then fewer lines dragged down than the rows, keeps the page buttons', () => {
  assert.ok(after(pageUp, ...times(ROWS - 1, down)) > 0);
});

test('ten lines up, «Página anterior» and «Página siguiente», then ten lines down, hide the page buttons', () => {
  assert.equal(after(...times(10, up), pageUp, pageDown, ...times(10, down)), 0);
  assert.equal(after(...times(10, up), pageUp, pageUp, pageDown, pageDown, ...times(10, down)), 0);
});

test('ten lines up, «Página anterior», ten more up, then «Página siguiente», keep the page buttons', () => {
  assert.equal(after(...times(10, up), pageUp, ...times(10, up), pageDown), 20);
});

test('«Página siguiente» with no «Página anterior» left to undo changes nothing', () => {
  assert.equal(after(...times(10, up), pageUp, pageDown, pageDown), 10);
});

test('«Ir al final» hides the page buttons, however far up the pane was', () => {
  assert.equal(after(pageUp, pageUp, ...times(5, up), { kind: 'end' }), 0);
});

test('ten lines up and ten down with the finger hide the page buttons, as before', () => {
  assert.equal(after(...times(10, up), ...times(10, down)), 0);
});

test('dragging down at the end leaves the count at zero, with no page left to undo', () => {
  assert.equal(after(...times(3, down)), 0);
  assert.equal(after(...times(2, up), ...times(5, down), up), 1);
  assert.equal(after(pageUp, ...times(ROWS, down), ...times(10, up), pageDown), 10);
});
