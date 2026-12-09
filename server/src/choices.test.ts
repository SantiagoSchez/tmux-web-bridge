import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { arrowsTo, choiceMenu, parseChoices, questionTabs } from '../../shared/choices.js';
import { backgrounds, screen } from './fixtures/screen.js';

/** A captured pane as the hub reads it (capture-pane -p): the text with the placeholder's words still there. */
function plain(name: string): string {
  return readFileSync(join(import.meta.dirname, 'fixtures', 'composer', `${name}.ansi`), 'utf8').replace(/\x1b\[[0-9;:]*[A-Za-z]/g, '');
}

/** What the test compares of each option. */
function options(name: string) {
  const menu = choiceMenu(screen(name));
  assert.ok(menu);
  return menu.options.map(({ key, top, height, left, label, cursor, checked, free }) => ({ key, top, height, left, label, cursor, checked, free }));
}

test('a single-choice question: each option over its rows, its description included, the cursor on the first', () => {
  assert.deepEqual(options('2.1.337-question-single'), [
    { key: '1', top: 19, height: 2, left: 5, label: 'Rojo', cursor: true, checked: undefined, free: false },
    { key: '2', top: 21, height: 2, left: 5, label: 'Verde', cursor: false, checked: undefined, free: false },
    { key: '3', top: 23, height: 2, left: 5, label: 'Azul', cursor: false, checked: undefined, free: false },
    { key: '4', top: 25, height: 1, left: 5, label: 'Type something.', cursor: false, checked: undefined, free: true },
    { key: '5', top: 27, height: 1, left: 5, label: 'Chat about this', cursor: false, checked: undefined, free: false },
  ]);
  assert.equal(choiceMenu(screen('2.1.337-question-single'))?.submit, null);
});

test('a multiple-choice question: each option checked or not, the label after its box, and the row that moves on', () => {
  assert.deepEqual(options('2.1.337-question-multi-checked'), [
    { key: '1', top: 17, height: 2, left: 9, label: 'Manzana', cursor: false, checked: true, free: false },
    { key: '2', top: 19, height: 2, left: 9, label: 'Plátano', cursor: false, checked: false, free: false },
    { key: '3', top: 21, height: 2, left: 9, label: 'Fresa', cursor: true, checked: true, free: false },
    { key: '4', top: 23, height: 1, left: 9, label: 'Type something', cursor: false, checked: false, free: true },
    { key: '5', top: 26, height: 1, left: 5, label: 'Chat about this', cursor: false, checked: undefined, free: false },
  ]);
  // `Next` in a question of several parts, `Submit` in a question alone.
  assert.equal(choiceMenu(screen('2.1.337-question-multi-checked'))?.submit, 24);
  assert.equal(choiceMenu(screen('2.1.337-question-multi-alone'))?.submit, 25);
});

test('the cursor on the row that moves on: still a menu, with no option under the cursor', () => {
  const menu = choiceMenu(screen('2.1.337-question-multi-submit-cursor'));
  assert.ok(menu);
  assert.deepEqual(
    menu.options.map((o) => [o.key, o.top, o.cursor, o.free]),
    [
      ['1', 29, false, false],
      ['2', 31, false, false],
      ['3', 33, false, true],
      ['4', 36, false, false],
    ],
  );
  assert.equal(menu.submit, 34);
  assert.equal(menu.submitCursor, true);
  assert.equal(choiceMenu(screen('2.1.337-question-multi-checked'))?.submitCursor, false);
});

test('the hub reads the same prompt with the cursor on the row that moves on as with it on an option', () => {
  const onSubmit = plain('2.1.337-question-multi-submit-cursor');
  const onFirst = onSubmit.replace('❯    Submit', '     Submit').replace('  1. [ ] Manzana', '❯ 1. [ ] Manzana');
  assert.ok(parseChoices(onSubmit));
  assert.equal(parseChoices(onSubmit)?.fingerprint, parseChoices(onFirst)?.fingerprint);
});

test("the arrows to an option count the cursor's stops, the row that moves on included", () => {
  const down = '\x1b[B';
  const up = '\x1b[A';
  const single = choiceMenu(screen('2.1.337-question-single'));
  assert.ok(single);
  assert.equal(arrowsTo(single, 3), down.repeat(3));
  const rows = screen('2.1.337-question-multi-submit-cursor');
  const onSubmit = choiceMenu(rows);
  assert.ok(onSubmit);
  assert.equal(arrowsTo(onSubmit, 2), up);
  const onChat = choiceMenu(rows.map((r) => r.replace('❯    Submit', '     Submit').replace('  4. Chat about this', '❯ 4. Chat about this')));
  assert.ok(onChat);
  assert.equal(arrowsTo(onChat, 2), up.repeat(2));
});

test('the empty free-text option under the cursor, its placeholder blank: an option with no label', () => {
  const single = options('2.1.337-question-single-free-empty')[3];
  assert.deepEqual(single, { key: '4', top: 24, height: 1, left: 5, label: '', cursor: true, checked: undefined, free: true });
  const multi = options('2.1.337-question-multi-free-empty')[3];
  assert.deepEqual(multi, { key: '4', top: 23, height: 1, left: 9, label: '', cursor: true, checked: false, free: true });
});

test('a free-text answer wrapped onto a second row: the option takes both', () => {
  const free = options('2.1.337-question-single-free-wrapped')[3];
  assert.deepEqual({ top: free.top, height: free.height, free: free.free }, { top: 23, height: 2, free: true });
});

test('a permission: its options, none of them free text', () => {
  assert.deepEqual(options('2.1.337-permission'), [
    { key: '1', top: 34, height: 1, left: 6, label: 'Yes', cursor: true, checked: undefined, free: false },
    { key: '2', top: 35, height: 1, left: 6, label: 'Yes, allow reading from /tmp/twb-uploads from this project', cursor: false, checked: undefined, free: false },
    { key: '3', top: 36, height: 1, left: 6, label: 'Yes, and switch to auto mode · auto mode handles these prompts for you', cursor: false, checked: undefined, free: false },
    { key: '4', top: 37, height: 1, left: 6, label: 'No', cursor: false, checked: undefined, free: false },
  ]);
});

test('Claude Code 2.1.340: a free-text option last in the menu, with no rule under it, is free text with the cursor on it', () => {
  // Rebuilt from a phone capture: the question cut short by the keyboard, option 3 holding «333», the footer offering ctrl+g.
  assert.deepEqual(options('2.1.340-question-free-last-typed'), [
    { key: '1', top: 7, height: 5, left: 6, label: 'La reviso yo', cursor: false, checked: undefined, free: false },
    { key: '2', top: 12, height: 4, left: 6, label: 'La doy por buena', cursor: false, checked: undefined, free: false },
    { key: '3', top: 16, height: 1, left: 6, label: '333', cursor: true, checked: undefined, free: true },
  ]);
});

test('Claude Code 2.1.340: with the cursor elsewhere, the free-text option last in the menu is known by its placeholder', () => {
  assert.deepEqual(options('2.1.340-question-free-last'), [
    { key: '1', top: 7, height: 5, left: 6, label: 'La reviso yo', cursor: true, checked: undefined, free: false },
    { key: '2', top: 12, height: 4, left: 6, label: 'La doy por buena', cursor: false, checked: undefined, free: false },
    { key: '3', top: 16, height: 1, left: 6, label: 'Type something.', cursor: false, checked: undefined, free: true },
  ]);
});

test('the «ctrl+g to edit» Claude Code writes above an input box of three lines is no footer: a numbered message above it has no free-text option', () => {
  const rule = '─'.repeat(40);
  const rows = ['❯ 1. Revisa el login', '  2. Añade tests', '', '● Hecho.', '', '                              ctrl+g to edit in Vim', rule, '❯ primera línea', '  segunda línea', '  tercera línea', rule];
  assert.deepEqual(choiceMenu(rows)?.options.map((o) => o.free), [false, false]);
  // Sent while Claude Code has not answered yet: the hint is the first row under the message.
  const unanswered = ['❯ 1. Revisa el login', '  2. Añade tests', '', '                              ctrl+g to edit in Vim', rule, '❯ primera línea', '  segunda línea', '  tercera línea', rule];
  assert.deepEqual(choiceMenu(unanswered)?.options.map((o) => o.free), [false, false]);
});

test('Claude Code 2.1.340: a footer a narrow pane wraps between «ctrl+g to» and «edit» still marks the option under the cursor free text', () => {
  const rows = ['¿Quién revisa la PR?', '', '  1. La reviso yo', '  2. La doy por buena', '❯ 3. 333', '', 'Enter to submit · ctrl+g to   ', 'edit in Vim · Esc to cancel'];
  assert.deepEqual(choiceMenu(rows)?.options.map((o) => o.free), [false, false, true]);
});

test('Claude Code 2.1.340: a multiple-choice question with its free-text option last and «Submit» right under it', () => {
  // Rebuilt from a phone capture: option 4 holding «44» under the cursor, the footer offering ctrl+g.
  assert.deepEqual(options('2.1.340-question-multi-free-last-typed'), [
    { key: '1', top: 5, height: 2, left: 10, label: 'Manzana', cursor: false, checked: false, free: false },
    { key: '2', top: 7, height: 2, left: 10, label: 'Plátano', cursor: false, checked: false, free: false },
    { key: '3', top: 9, height: 2, left: 10, label: 'Fresa', cursor: false, checked: false, free: false },
    { key: '4', top: 11, height: 1, left: 10, label: '44', cursor: true, checked: true, free: true },
  ]);
});

test('Claude Code 2.1.340: with the cursor on «Submit», the footer offering ctrl+g marks no option free text', () => {
  const rows = ['¿Qué frutas te gustan?', '', '  1. [ ] Manzana', '  2. [✔] 44', '❯    Submit', '', 'Enter to confirm · ctrl+g to edit in Vim · Esc to cancel'];
  assert.deepEqual(choiceMenu(rows)?.options.map((o) => o.free), [false, false]);
});

test('an option with a blank label (a faint placeholder) is free text, last in the menu too', () => {
  const menu = choiceMenu(['¿Qué color?', '', '❯ 1. Rojo', '  2. Verde', '  3. ', '', 'Enter to submit · Esc to cancel']);
  assert.deepEqual(menu?.options.map((o) => o.free), [false, false, true]);
});

test('a numbered list with no cursor is no menu', () => {
  assert.equal(choiceMenu(['Pasos:', '', '1. Instalar', '2. Configurar', '3. Arrancar']), null);
  assert.equal(parseChoices('Pasos:\n\n1. Instalar\n2. Configurar\n3. Arrancar'), null);
});

/** The tabs on the tabs row of a captured question, the current one read from the cells drawn with a background. */
function tabs(name: string) {
  const rows = screen(name);
  const row = rows.findIndex((r) => r.startsWith('←'));
  const bg = backgrounds(name)[row];
  return questionTabs(rows[row], (col) => bg.has(col));
}

test('the tabs of a question: each part over its columns, the one on screen current, and the arrows at both ends', () => {
  assert.deepEqual(tabs('2.1.337-question-multi'), {
    back: 0,
    forward: 42,
    tabs: [
      { left: 2, right: 11, label: 'Color', current: false },
      { left: 11, right: 21, label: 'Frutas', current: true },
      { left: 21, right: 31, label: 'Tamaño', current: false },
      { left: 31, right: 41, label: 'Submit', current: false },
    ],
  });
  assert.deepEqual(
    tabs('2.1.337-question-single')?.tabs.map((t) => [t.label, t.current]),
    [['Color', true], ['Frutas', false], ['Tamaño', false], ['Submit', false]],
  );
  assert.deepEqual(
    tabs('2.1.337-question-multi-alone')?.tabs.map((t) => [t.label, t.current]),
    [['Frutas', true], ['Submit', false]],
  );
});

test('a row that is not a question\'s tabs gives no tabs', () => {
  const none = () => false;
  assert.equal(questionTabs('¿Cuál es tu color favorito?', none), null);
  assert.equal(questionTabs('❯ 1. Rojo', none), null);
  assert.equal(questionTabs('← volver', none), null);
});

test('the hub reads the same labels and fingerprints as before from a question, an answer typed in it, a review and a permission', () => {
  const read = (name: string) => {
    const p = parseChoices(plain(name));
    return p && { question: p.question, labels: p.choices.map((c) => `${c.selected ? '❯' : ''}${c.key}.${c.label}`), fingerprint: p.fingerprint };
  };
  assert.deepEqual(read('2.1.337-question-single'), {
    question: '¿Cuál es tu color favorito?',
    labels: ['❯1.Rojo', '2.Verde', '3.Azul', '4.Type something.', '5.Chat about this'],
    fingerprint: '87f1b806',
  });
  assert.deepEqual(read('2.1.337-question-multi-checked'), {
    question: '¿Qué frutas te gustan?',
    labels: ['1.[✔] Manzana', '2.[ ] Plátano', '❯3.[✔] Fresa', '4.[ ] Type something', '5.Chat about this'],
    fingerprint: 'f2f090ba',
  });
  assert.deepEqual(read('2.1.337-question-single-free-typed'), {
    question: '¿Cuál es tu color favorito?',
    labels: ['1.Rojo', '2.Verde', '3.Azul', '❯4.morado', '5.Chat about this'],
    fingerprint: 'ac2f2daa',
  });
  assert.deepEqual(read('2.1.337-question-submit-tab'), { question: '→ Manzana, Fresa, kiwi', labels: ['❯1.Submit answers', '2.Cancel'], fingerprint: 'fd557ea' });
  assert.deepEqual(read('2.1.337-permission'), {
    question: 'Do you want to proceed?',
    labels: ['❯1.Yes', '2.Yes, allow reading from /tmp/twb-uploads from this project', '3.Yes, and switch to auto mode · auto mode handles these prompts for you', '4.No'],
    fingerprint: '5b431f62',
  });
});
