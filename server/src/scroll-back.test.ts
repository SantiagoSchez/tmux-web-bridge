import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AT_END, type ScrollState, type ScrollStep, scrollBack } from '../../shared/scroll-back.js';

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

test('«Página anterior», a drag past the end and back up, then «Página siguiente», keep the page buttons', () => {
  assert.ok(after(pageUp, ...times(20, down), ...times(20, up), pageDown) > 0);
});

test('the count never falls below how far back a program that stops at its end is', () => {
  // The program, in wheel steps: a page key moves it `page` steps, at most a screen's rows,
  // and it stops at its end. Every sequence of up to DEPTH single steps, for every page size.
  const rows = 6;
  const DEPTH = 10;
  const steps: ScrollStep[] = [up, down, { kind: 'page', dir: 'up', rows }, { kind: 'page', dir: 'down', rows }];
  const move = (back: number, step: ScrollStep, page: number) => {
    if (step.kind === 'line') return Math.max(0, back - step.dir);
    if (step.kind === 'page') return Math.max(0, step.dir === 'up' ? back + page : back - page);
    return 0;
  };
  const names = ['↑', '↓', 'PgUp', 'PgDn'];
  const path: string[] = [];
  for (let page = 1; page <= rows; page++) {
    const walk = (state: ScrollState, back: number) => {
      if (state.count < back) assert.fail(`page of ${page}: ${path.join(' ')} leaves the count at ${state.count}, the program ${back} back`);
      if (path.length === DEPTH) return;
      steps.forEach((step, i) => {
        path.push(names[i]);
        walk(scrollBack(state, step), move(back, step, page));
        path.pop();
      });
    };
    walk(AT_END, 0);
  }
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
