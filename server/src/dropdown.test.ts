import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chosenOption, dropdownPlacement, edgeOption, filterOptions, optionRuns, optionText, showsSearch, stepOption, typeAhead, type SelectOption } from '../../shared/dropdown.js';

const opt = (label: string, extra: Partial<SelectOption> = {}): SelectOption => ({ value: label, label, ...extra });
const viewport = { width: 1000, height: 800 };
const trigger = (top: number, left = 100, width = 200, height = 30) => ({ left, top, right: left + width, bottom: top + height });

test('the list opens below the drop-down when it fits there', () => {
  const p = dropdownPlacement(trigger(100), { width: 150, height: 300 }, viewport);
  assert.equal(p.above, false);
  assert.ok(p.top >= 130, `top ${p.top}`);
  assert.ok(p.top + Math.min(300, p.maxHeight) <= viewport.height - 8);
});

test('the list opens above when it does not fit below and there is more room above', () => {
  const a = trigger(650);
  const p = dropdownPlacement(a, { width: 150, height: 300 }, viewport);
  assert.equal(p.above, true);
  // Its bottom edge sits over the drop-down, its top inside the screen.
  assert.ok(p.top + 300 <= a.top, `bottom ${p.top + 300} over ${a.top}`);
  assert.ok(p.top >= 8);
});

test('when it fits on neither side, the list goes where there is more room and scrolls within it', () => {
  const below = dropdownPlacement(trigger(200), { width: 150, height: 900 }, viewport);
  assert.equal(below.above, false);
  assert.ok(below.top + below.maxHeight <= viewport.height - 8);
  assert.ok(below.maxHeight < 900);
  const above = dropdownPlacement(trigger(560), { width: 150, height: 900 }, viewport);
  assert.equal(above.above, true);
  assert.equal(above.top, 8);
  assert.ok(above.top + above.maxHeight <= 560);
});

test('a list that shrinks while open keeps the side it opened on', () => {
  const a = trigger(650);
  const opened = dropdownPlacement(a, { width: 150, height: 300 }, viewport);
  assert.equal(opened.above, true);
  // The search leaves one option: it would fit below, but stays above, its bottom edge over the drop-down.
  const shrunk = dropdownPlacement(a, { width: 150, height: 60 }, viewport, 'above');
  assert.equal(shrunk.above, true);
  assert.equal(shrunk.top + 60, opened.top + 300);
  const below = dropdownPlacement(trigger(100), { width: 150, height: 60 }, viewport, 'below');
  assert.equal(below.above, false);
});

test('the list is at least as wide as the drop-down and stays inside the screen with a margin', () => {
  const narrow = dropdownPlacement(trigger(100, 100, 200), { width: 120, height: 100 }, viewport);
  assert.equal(narrow.width, 200);
  assert.equal(narrow.left, 100);
  const nearRight = dropdownPlacement(trigger(100, 850, 120), { width: 300, height: 100 }, viewport);
  assert.equal(nearRight.width, 300);
  assert.equal(nearRight.left + nearRight.width, viewport.width - 8);
  const huge = dropdownPlacement(trigger(100, 10, 120), { width: 1400, height: 100 }, viewport);
  assert.equal(huge.left, 8);
  assert.equal(huge.width, viewport.width - 16);
});

const list = [opt('Alfa'), opt('Beta', { disabled: true }), opt('Gamma'), opt('Delta', { disabled: true })];

test('the arrows skip the options that cannot be chosen and stop at the ends', () => {
  assert.equal(stepOption(list, 0, 1), 2);
  assert.equal(stepOption(list, 2, -1), 0);
  assert.equal(stepOption(list, 2, 1), 2);
  assert.equal(stepOption(list, 0, -1), 0);
  // With nothing highlighted, ↓ goes to the first that can be chosen.
  assert.equal(stepOption([opt('x', { disabled: true }), opt('y')], -1, 1), 1);
});

test('Home and End go to the first and the last options that can be chosen', () => {
  assert.equal(edgeOption(list, 'first'), 0);
  assert.equal(edgeOption(list, 'last'), 2);
  assert.equal(edgeOption([opt('x', { disabled: true })], 'first'), -1);
});

test('a letter goes to the next option that starts with it, wrapping, with accents and case ignored', () => {
  const trucks = [opt('Camión'), opt('casa'), opt('Coche', { disabled: true }), opt('Barco'), opt('cuna')];
  assert.equal(typeAhead(trucks, -1, 'c'), 0);
  assert.equal(typeAhead(trucks, 0, 'C'), 1);
  assert.equal(typeAhead(trucks, 1, 'c'), 4);
  assert.equal(typeAhead(trucks, 4, 'c'), 0);
  assert.equal(typeAhead(trucks, 3, 'á'), 3, 'no option starts with a: it stays');
  assert.equal(typeAhead(trucks, 1, 'z'), 1);
});

test('the search keeps the options whose label holds the query, with accents and case ignored', () => {
  const found = filterOptions([opt('Camión rojo'), opt('camino'), opt('CAMIONETA')], 'camion');
  assert.deepEqual(
    found.map((o) => o.label),
    ['Camión rojo', 'CAMIONETA'],
  );
  assert.deepEqual(filterOptions([opt('uno')], 'dos'), []);
  assert.equal(filterOptions(list, '').length, list.length);
});

test('an option reads as its label and its detail, and as its label alone without one', () => {
  assert.equal(optionText(opt('shop', { detail: '2 máquinas' })), 'shop · 2 máquinas');
  assert.equal(optionText(opt('shop')), 'shop');
  assert.equal(optionText(opt('shop', { detail: '' })), 'shop');
});

test('the search looks in the detail too, so the name of a machine finds its folders', () => {
  const folders = [opt('shop', { detail: '2 máquinas' }), opt('blog', { detail: 'Mac' }), opt('macros', { detail: 'linux-box' }), opt('api', { detail: 'linux-box' })];
  assert.deepEqual(filterOptions(folders, 'mac').map((o) => o.label), ['blog', 'macros']);
  assert.deepEqual(filterOptions(folders, 'shop · 2').map((o) => o.label), ['shop']);
});

test('the options of one group go together under it, each at its place in the list', () => {
  const rows = [opt('temporal'), opt('api', { group: 'projects' }), opt('web', { group: 'projects' }), opt('notes', { group: 'Sueltas' }), opt('otra')];
  assert.deepEqual(
    optionRuns(rows).map((r) => [r.group, r.from, r.options.map((o) => o.label)]),
    [
      [undefined, 0, ['temporal']],
      ['projects', 1, ['api', 'web']],
      ['Sueltas', 3, ['notes']],
      [undefined, 4, ['otra']],
    ],
  );
  assert.deepEqual(optionRuns([]), []);
});

test('the search keeps only the groups that have a match, in their order', () => {
  const folders = [opt('api', { group: 'Recientes' }), opt('web', { group: 'Recientes' }), opt('webapp', { group: 'Todas' }), opt('docs', { group: 'Todas' })];
  assert.deepEqual(
    filterOptions(folders, 'web').map((o) => `${o.group}/${o.label}`),
    ['Recientes/web', 'Todas/webapp'],
  );
  assert.deepEqual(
    filterOptions(folders, 'doc').map((o) => o.group),
    ['Todas'],
  );
});

test('the search field shows from more than 10 options', () => {
  assert.equal(showsSearch(10), false);
  assert.equal(showsSearch(11), true);
});

test('the chosen option is the one with the value, and none when no option has it', () => {
  const options = [opt('', { label: 'Elige una carpeta', disabled: true }), opt('mac'), opt('linux-box')];
  assert.equal(chosenOption(options, 'linux-box')?.label, 'linux-box');
  assert.equal(chosenOption(options, '')?.label, 'Elige una carpeta');
  // A machine removed since the form was saved: no option stands in for it.
  assert.equal(chosenOption(options, 'viejo'), undefined);
});
