import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MASCOT_PALETTES, PALETTE_COUNT, gradientAt, isPalette, paletteName, spacePalette } from '../../shared/mascot-palettes.js';

// The approved table, as the owner accepted it on the sample page: number, name, Clawd's body and eye, the five stops of
// Antigravity's arch from the left foot over the top to the right foot, and its eye.
const APPROVED = [
  '2 Fuego #e8452c #232634 #ffd23f #ff9f1c #ff5e2b #d62828 #9d0208 #232634',
  '3 Océano #2a9df4 #232634 #90e0ef #48cae4 #00b4d8 #0077b6 #023e8a #232634',
  '4 Bosque #4caf50 #232634 #d8f3dc #95d5b2 #52b788 #2d6a4f #1b4332 #232634',
  '5 Lavanda #a78bfa #232634 #f3e8ff #d8b4fe #c084fc #9333ea #6b21a8 #232634',
  '6 Chicle #f472b6 #232634 #ffe4f1 #fbcfe8 #f472b6 #db2777 #9d174d #232634',
  '7 Limón #e5d13a #232634 #fff9c4 #fff176 #ffeb3b #fbc02d #f57f17 #232634',
  '8 Menta #5eead4 #232634 #ccfbf1 #99f6e4 #2dd4bf #0d9488 #115e59 #232634',
  '9 Medianoche #3b4a8c #e6e9ff #a5b4fc #6366f1 #4338ca #312e81 #1e1b4b #e6e9ff',
  '10 Carbón #4a4a4a #f5f5f5 #d4d4d4 #a3a3a3 #737373 #525252 #262626 #f5f5f5',
  '11 Nieve #f1f5f9 #232634 #ffffff #f1f5f9 #e2e8f0 #cbd5e1 #94a3b8 #232634',
  '12 Atardecer #ff7e5f #232634 #feb47b #ff7e5f #eb5e83 #a4508b #5f0a87 #232634',
  '13 Aurora #34d399 #232634 #a7f3d0 #34d399 #22d3ee #818cf8 #c084fc #232634',
  '14 Cobre #b87333 #232634 #f6d5b0 #e0a96d #b87333 #8c4a1f #5a2e12 #232634',
  '15 Oro #d4af37 #232634 #fff1a8 #f5d76e #d4af37 #a67c00 #6b4f00 #232634',
  '16 Cereza #c2185b #fff0f5 #ff8fab #fb6f92 #e11d48 #9f1239 #5c0a24 #fff0f5',
  '17 Neón #39ff14 #232634 #00f5d4 #00bbf9 #9b5de5 #f15bb5 #fee440 #232634',
  '18 Pastel #ffb5a7 #232634 #cdb4db #ffc8dd #ffafcc #bde0fe #a2d2ff #232634',
  '19 Desierto #c19a6b #232634 #e9d8a6 #ee9b00 #ca6702 #bb3e03 #9b2226 #232634',
  '20 Hielo #9fd8ef #232634 #e0fbfc #c2dfe3 #9db4c0 #5c6b73 #253237 #232634',
];

test('the palettes are the 20 the owner approved, numbered from 1, and the first is the original colours', () => {
  assert.equal(PALETTE_COUNT, 20);
  assert.equal(MASCOT_PALETTES.length, 20);
  assert.deepEqual(MASCOT_PALETTES[0]!.claude, { body: '#d97757', eye: '#232634' });
  assert.equal(MASCOT_PALETTES[0]!.agy.eye, '#232634');
  assert.equal(MASCOT_PALETTES[0]!.name, 'Original');
  for (const row of APPROVED) {
    const [n, name, body, eye, ...stops] = row.split(' ');
    const p = MASCOT_PALETTES[Number(n) - 1]!;
    assert.deepEqual({ name: p.name, claude: p.claude, stops: p.agy.stops, agyEye: p.agy.eye }, { name, claude: { body, eye }, stops: stops.slice(0, 5), agyEye: stops[5] }, `palette ${n}`);
  }
});

test('paletteName gives the Spanish name of a palette, and the original one for a number that is none', () => {
  assert.equal(paletteName(7), 'Limón');
  assert.equal(paletteName(20), 'Hielo');
  assert.equal(paletteName(0), 'Original');
  assert.equal(paletteName(21), 'Original');
});

test('isPalette takes the integers 1 to 20 and nothing else', () => {
  for (const ok of [1, 2, 10, 20]) assert.equal(isPalette(ok), true, String(ok));
  for (const bad of [0, 21, -1, 1.5, NaN, Infinity, '3', null, undefined, {}, [2], true]) assert.equal(isPalette(bad), false, String(bad));
});

test("spacePalette gives the number stored for a machine and a space's name, and 1 for a machine or a space the map lacks", () => {
  const stored = { 'dev-box': { web: 7, blog: 12 }, other: { web: 3 } };
  assert.equal(spacePalette(stored, 'dev-box', 'web'), 7);
  assert.equal(spacePalette(stored, 'dev-box', 'blog'), 12);
  assert.equal(spacePalette(stored, 'other', 'web'), 3);
  assert.equal(spacePalette(stored, 'dev-box', 'shop'), 1);
  assert.equal(spacePalette(stored, 'unknown', 'web'), 1);
  assert.equal(spacePalette({}, 'dev-box', 'web'), 1);
  assert.equal(spacePalette(undefined, 'dev-box', 'web'), 1);
});

test("spacePalette never reads what Object has: a space called «constructor» or «__proto__» has no palette, and a stored number that is no palette is 1", () => {
  assert.equal(spacePalette({ m: {} }, 'm', 'constructor'), 1);
  assert.equal(spacePalette({ m: {} }, 'm', '__proto__'), 1);
  assert.equal(spacePalette({}, 'toString', 'web'), 1);
  assert.equal(spacePalette({ m: { web: 99 } }, 'm', 'web'), 1);
});

test('gradientAt gives the first stop at 0, the last at 1 and the middle one at 0.5, and a colour in between, clamped outside', () => {
  const stops = ['#90e0ef', '#48cae4', '#00b4d8', '#0077b6', '#023e8a'] as const;
  assert.equal(gradientAt(stops, 0), stops[0]);
  assert.equal(gradientAt(stops, 0.25), stops[1]);
  assert.equal(gradientAt(stops, 0.5), stops[2]);
  assert.equal(gradientAt(stops, 0.75), stops[3]);
  assert.equal(gradientAt(stops, 1), stops[4]);
  assert.equal(gradientAt(stops, -3), stops[0]);
  assert.equal(gradientAt(stops, 7), stops[4]);
});

test('gradientAt blends in OKLab: black and white meet at a mid grey of lightness one half, which is brighter than the sRGB average', () => {
  const grey = gradientAt(['#000000', '#000000', '#000000', '#ffffff', '#ffffff'], 0.625);
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(grey.slice(i, i + 2), 16));
  assert.ok(r === g && g === b, grey);
  // OKLab L = 0.5 is about #636363; a mix of the sRGB values would give #808080.
  assert.ok(r! >= 0x5e && r! <= 0x68, grey);
});

test('gradientAt moves from one stop to the next without leaving the range of colours', () => {
  const stops = ['#39ff14', '#00bbf9', '#9b5de5', '#f15bb5', '#fee440'] as const;
  for (let i = 0; i <= 100; i++) assert.match(gradientAt(stops, i / 100), /^#[0-9a-f]{6}$/, String(i));
});
