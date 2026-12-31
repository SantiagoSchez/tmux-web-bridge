import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_DICTATION_SHORTCUT, dictationShortcutOf } from '../../shared/dictation.js';
import {
  formatModifiers,
  formatShortcut,
  matchesShortcut,
  modifiersRefusal,
  NUMBER_SHORTCUT_IDS,
  NUMBER_SHORTCUTS,
  numberCombinations,
  numberModifiers,
  PANEL_SHORTCUT_IDS,
  panelShortcut,
  parseShortcut,
  serializeModifiers,
  serializeShortcut,
  shortcutClash,
  shortcutProblem,
  shortcutRefusal,
  type Shortcut,
} from '../../shared/shortcuts.js';

const sc = (raw: string): Shortcut => {
  const parsed = parseShortcut(raw);
  assert.ok(parsed, raw);
  return parsed;
};

test('shortcuts round-trip in their canonical form', () => {
  for (const s of ['ctrl+shift+Space', 'alt+KeyD', 'F9', 'ctrl+alt+shift+meta+Period', 'shift+meta+KeyK']) {
    assert.equal(serializeShortcut(sc(s)), s);
  }
});

test('combinations that would type, or that the terminal or the number shortcuts use, are refused', () => {
  for (const s of ['Space', 'shift+KeyA', 'ctrl+KeyC', 'ctrl+Digit3', 'ctrl+shift+Digit1', 'ctrl+alt+shift+Digit9', 'shift+ctrl+Space', 'ctrl+ctrl+Space', 'hyper+Space', 'ctrl+Nope', '']) {
    assert.equal(parseShortcut(s), null, s);
  }
});

test('Cmd+K is a combination like any other, now that the search shortcut can change', () => {
  assert.equal(serializeShortcut(sc('meta+KeyK')), 'meta+KeyK');
});

test('a saved panel shortcut wins over the default, unless it is not a valid combination', () => {
  assert.equal(serializeShortcut(panelShortcut('quickNote', 'shift+meta+KeyU', true)), 'shift+meta+KeyU');
  for (const saved of ['KeyU', 'ctrl+KeyU', 'basura', '']) assert.equal(serializeShortcut(panelShortcut('quickNote', saved, true)), 'ctrl+alt+KeyN', saved);
});

test('a key event matches a shortcut only with the same key and the same four modifiers', () => {
  const key = (code: string, mods: Partial<Record<'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey', boolean>> = {}) => ({
    code,
    ctrlKey: false,
    altKey: false,
    shiftKey: false,
    metaKey: false,
    ...mods,
  });
  const note = sc('ctrl+alt+KeyN');
  assert.equal(matchesShortcut(key('KeyN', { ctrlKey: true, altKey: true }), note), true);
  assert.equal(matchesShortcut(key('KeyN', { ctrlKey: true, altKey: true, shiftKey: true }), note), false);
  assert.equal(matchesShortcut(key('KeyN', { altKey: true }), note), false);
  assert.equal(matchesShortcut(key('KeyM', { ctrlKey: true, altKey: true }), note), false);
});

test('a combination another shortcut already uses is named, and a free one is not', () => {
  const taken = [
    { label: 'Plegar la lista', shortcut: sc('meta+KeyB') },
    { label: 'Dictado', shortcut: sc('ctrl+shift+Space') },
  ];
  assert.equal(shortcutClash(sc('meta+KeyB'), taken), 'Plegar la lista');
  assert.equal(shortcutClash(sc('ctrl+shift+Space'), taken), 'Dictado');
  assert.equal(shortcutClash(sc('shift+meta+KeyB'), taken), null);
});

test("the defaults of each kind of device are valid and clash neither with each other nor with the dictation's", () => {
  for (const mac of [true, false]) {
    const all = [...PANEL_SHORTCUT_IDS.map((id) => serializeShortcut(panelShortcut(id, undefined, mac))), DEFAULT_DICTATION_SHORTCUT];
    for (const s of all) assert.ok(parseShortcut(s), s);
    assert.equal(new Set(all).size, all.length, all.join(' '));
  }
});

test('a change or a «Restablecer» is refused with its reason when the combination cannot be set', () => {
  const taken = [{ label: 'Nota rápida', shortcut: sc('meta+KeyB') }];
  // «Restablecer» on fold the list after the quick note took its default ⌘B.
  assert.equal(shortcutRefusal(sc('meta+KeyB'), taken), 'ya es «Nota rápida».');
  assert.match(shortcutRefusal({ ctrl: false, alt: false, shift: true, meta: false, code: 'KeyN' }, taken) ?? '', /se escribiría en el terminal/);
  assert.match(shortcutRefusal({ ctrl: false, alt: false, shift: false, meta: true, code: 'Escape' }, taken) ?? '', /no se puede usar/);
  assert.equal(shortcutRefusal(sc('meta+KeyJ'), taken), null);
});

test("Alt with only 1 to 5 is refused: it chooses the quick note's colour", () => {
  for (const d of [1, 2, 5]) {
    const alt = { ctrl: false, alt: true, shift: false, meta: false, code: `Digit${d}` };
    assert.equal(parseShortcut(`alt+Digit${d}`), null);
    assert.match(shortcutRefusal(alt, []) ?? '', /color/);
  }
  for (const s of ['alt+Digit6', 'alt+shift+Digit1', 'alt+meta+Digit2']) assert.ok(parseShortcut(s), s);
});

test("the dictation shortcut is the hub's when valid, else the default", () => {
  assert.equal(serializeShortcut(dictationShortcutOf('ctrl+shift+KeyD')), 'ctrl+shift+KeyD');
  for (const raw of [undefined, '', 'ctrl+KeyD', 'basura']) assert.equal(serializeShortcut(dictationShortcutOf(raw)), DEFAULT_DICTATION_SHORTCUT, String(raw));
});

test('a Mac writes shortcuts with its symbols in its order, other computers with names', () => {
  assert.equal(formatShortcut(sc('ctrl+alt+KeyN'), true), '⌃⌥N');
  assert.equal(formatShortcut(sc('meta+Period'), true), '⌘.');
  assert.equal(formatShortcut(sc('alt+meta+KeyD'), true), '⌥⌘D');
  assert.equal(formatShortcut(sc('ctrl+shift+Space'), true), '⌃⇧Espacio');
  assert.equal(formatShortcut(sc('ctrl+alt+KeyN'), false), 'Ctrl+Alt+N');
  assert.equal(formatShortcut(sc('ctrl+shift+Space'), false), 'Ctrl+Shift+Espacio');
  assert.equal(formatShortcut(sc('F9'), false), 'F9');
});

/** The modifiers written «ctrl+shift», as a device that is no Mac reads them. */
const mods = (raw: string) => {
  const { code: _, ...rest } = sc(`${raw}${raw && '+'}F9`);
  return rest;
};
const family = (label: string, raw: string) => ({ label, modifiers: mods(raw) });

test('each family of number shortcuts has its default modifiers, shown as the keyboard names them', () => {
  const shown = (mac: boolean) => NUMBER_SHORTCUT_IDS.map((id) => formatModifiers(numberModifiers(id, undefined, mac), mac));
  assert.deepEqual(shown(true), ['⌃1…9', '⌃⇧1…9', '⌃⌥⇧1…9']);
  assert.deepEqual(shown(false), ['Ctrl+1…9', 'Ctrl+Shift+1…9', 'Ctrl+Alt+Shift+1…9']);
});

test('the saved modifiers of a family win over the default, unless they are not valid ones', () => {
  const kept = (saved: string | undefined, mac = false) => serializeModifiers(numberModifiers('space', saved, mac));
  for (const saved of ['ctrl+alt', 'alt', 'meta', 'alt+shift', 'ctrl+alt+shift+meta']) assert.equal(kept(saved), saved);
  for (const saved of [undefined, '', 'shift', 'basura', 'shift+ctrl', 'ctrl+ctrl', 'ctrl+KeyA', 'ctrl+']) assert.equal(kept(saved), 'ctrl+shift', String(saved));
  // On a Mac, Option with a number types a character.
  for (const saved of ['alt', 'alt+shift']) assert.equal(kept(saved, true), 'ctrl+shift', saved);
  assert.equal(kept('ctrl+alt', true), 'ctrl+alt');
});

test('modifiers that would type are refused, with the reason', () => {
  const why = (m: Partial<Record<'ctrl' | 'alt' | 'shift' | 'meta', boolean>>, mac: boolean) => modifiersRefusal({ ctrl: false, alt: false, shift: false, meta: false, ...m }, mac, [], []);
  for (const mac of [true, false]) {
    assert.match(why({}, mac) ?? '', /se escribiría en el terminal/);
    assert.match(why({ shift: true }, mac) ?? '', /se escribiría en el terminal/);
  }
  assert.match(why({ alt: true }, true) ?? '', /«@»/);
  assert.match(why({ alt: true, shift: true }, true) ?? '', /«@»/);
  assert.equal(why({ alt: true }, false), null);
  assert.equal(why({ alt: true, shift: true }, false), null);
  assert.equal(why({ alt: true, meta: true }, true), null);
});

test('modifiers another family or a shortcut of the panel uses with a number are refused, naming it', () => {
  const families = [family('Ir al espacio N', 'ctrl+shift')];
  const taken = [
    { label: 'Buscar', shortcut: sc('alt+shift+Digit7') },
    { label: 'Nota rápida', shortcut: sc('alt+meta+KeyN') },
    { label: 'Plegar la lista', shortcut: sc('meta+Digit0') },
  ];
  assert.equal(modifiersRefusal(mods('ctrl+shift'), false, families, taken), 'ya es «Ir al espacio N».');
  assert.equal(modifiersRefusal(mods('alt+shift'), false, families, taken), '«Buscar» ya usa Alt+Shift+7.');
  // Another key, or a number no family has, takes nothing from a family.
  assert.equal(modifiersRefusal(mods('alt+meta'), false, families, taken), null);
  assert.equal(modifiersRefusal(mods('meta'), false, families, taken), null);
});

test('a shortcut of the panel is refused the combinations of the number shortcuts, and Ctrl with a number whatever theirs', () => {
  const taken = numberCombinations(NUMBER_SHORTCUTS.window.label, mods('alt+shift'));
  assert.equal(taken.length, 9);
  for (const d of [1, 9]) assert.equal(shortcutRefusal(sc(`alt+shift+Digit${d}`), taken), 'ya es «Ir al agente N del espacio».');
  assert.equal(shortcutRefusal(sc('alt+shift+Digit0'), taken), null);
  for (const [ctrl, alt, shift] of [[true, false, false], [true, true, false], [true, false, true]])
    assert.match(shortcutRefusal({ ctrl, alt, shift, meta: false, code: 'Digit2' }, []) ?? '', /atajos numéricos/);
});

test('a free combination has no problem, and Ctrl with a number is refused naming what the numbers move between', () => {
  assert.equal(shortcutProblem(sc('meta+KeyJ')), null);
  assert.equal(
    shortcutProblem({ ctrl: true, alt: false, shift: false, meta: false, code: 'Digit3' }),
    'Ctrl con un número está reservado a los atajos numéricos de la app (agente o terminal, espacio y máquina).',
  );
});
