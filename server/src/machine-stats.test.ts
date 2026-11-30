import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatGB, formatPct, memUse, statsItems } from '../../shared/machine-stats.js';

const GiB = 1024 ** 3;

test('the memory use counts what the system cannot hand out', () => {
  assert.equal(memUse({ at: 0, memTotal: 16 * GiB, memAvailable: 6 * GiB }), 62.5);
});

test('the memory use is unknown without both the total and the available memory', () => {
  assert.equal(memUse({ at: 0, memTotal: 16 * GiB }), undefined);
  assert.equal(memUse({ at: 0, memAvailable: 6 * GiB }), undefined);
});

test('the load line reads CPU, memory and temperature in that order, rounded', () => {
  const items = statsItems({ at: 0, cpu: 23.4, memTotal: 1000, memAvailable: 388, temp: 54.3 });
  assert.deepEqual(
    items.map((i) => i.text),
    ['CPU 23 %', 'Mem 61 %', '54 °C'],
  );
});

test('a value the machine cannot give is left out alone', () => {
  assert.deepEqual(
    statsItems({ at: 0, cpu: 12, memTotal: 100, memAvailable: 30 }).map((i) => i.text),
    ['CPU 12 %', 'Mem 70 %'],
  );
  assert.deepEqual(
    statsItems({ at: 0, memTotal: 100, memAvailable: 30, temp: 40 }).map((i) => i.text),
    ['Mem 70 %', '40 °C'],
  );
  assert.deepEqual(statsItems({ at: 0 }), []);
});

test('CPU or memory above 90 % and a temperature above 80 °C are high', () => {
  const items = statsItems({ at: 0, cpu: 95, memTotal: 100, memAvailable: 60, temp: 85 });
  assert.deepEqual(
    items.map((i) => [i.key, i.high]),
    [['cpu', true], ['mem', false], ['temp', true]],
  );
});

test('a value exactly at its threshold, as shown, is not high', () => {
  const items = statsItems({ at: 0, cpu: 90.4, memTotal: 100, memAvailable: 10, temp: 80 });
  assert.deepEqual(
    items.map((i) => i.high),
    [false, false, false],
  );
  assert.equal(statsItems({ at: 0, memTotal: 100, memAvailable: 9 })[0].high, true);
});

test('sizes are in GB with one decimal and a decimal comma', () => {
  assert.equal(formatGB(1.3 * GiB), '1,3 GB');
  assert.equal(formatGB(16 * GiB), '16,0 GB');
  assert.equal(formatGB(0), '0,0 GB');
});

test('percentages are whole numbers with a space before the sign', () => {
  assert.equal(formatPct(12.5), '13 %');
  assert.equal(formatPct(0.2), '0 %');
});
