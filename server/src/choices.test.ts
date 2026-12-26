import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseChoices } from '../../shared/choices.js';
import { plainScreen } from './fixtures/screen.js';

/** A captured pane as the hub reads it (capture-pane -p): the text with a placeholder's words still there. */
const plain = (name: string) => plainScreen(name).join('\n');

/** What the hub reads of a captured pane: the question and each option (❯ on the cursor's). */
function read(screen: string) {
  const p = parseChoices(screen);
  return p && { question: p.question, labels: p.choices.map((c) => `${c.selected ? '❯' : ''}${c.key}.${c.label}`) };
}

test('a single-choice question: its options in order, their descriptions left out, the cursor on the first', () => {
  assert.deepEqual(read(plain('2.1.337-question-single')), {
    question: '¿Cuál es tu color favorito?',
    labels: ['❯1.Rojo', '2.Verde', '3.Azul', '4.Type something.', '5.Chat about this'],
  });
});

test('a multiple-choice question: each option with its box, checked or not, the cursor on the third', () => {
  assert.deepEqual(read(plain('2.1.337-question-multi-checked')), {
    question: '¿Qué frutas te gustan?',
    labels: ['1.[✔] Manzana', '2.[ ] Plátano', '❯3.[✔] Fresa', '4.[ ] Type something', '5.Chat about this'],
  });
});

test('an answer typed in the free-text option is read as that option', () => {
  assert.deepEqual(read(plain('2.1.337-question-single-free-typed')), {
    question: '¿Cuál es tu color favorito?',
    labels: ['1.Rojo', '2.Verde', '3.Azul', '❯4.morado', '5.Chat about this'],
  });
});

test('the review of the answers is a menu of its own', () => {
  assert.deepEqual(read(plain('2.1.337-question-submit-tab')), { question: '→ Manzana, Fresa, kiwi', labels: ['❯1.Submit answers', '2.Cancel'] });
});

test('the cursor on the row that moves on: still a menu, with no option under the cursor', () => {
  const p = parseChoices(plain('2.1.337-question-multi-submit-cursor'));
  assert.ok(p);
  assert.deepEqual(
    p.choices.map((c) => [c.key, c.selected]),
    [
      ['1', false],
      ['2', false],
      ['3', false],
      ['4', false],
    ],
  );
});

test('the hub reads the same prompt with the cursor on the row that moves on as with it on an option', () => {
  const onSubmit = plain('2.1.337-question-multi-submit-cursor');
  const onFirst = onSubmit.replace('❯    Submit', '     Submit').replace('  1. [ ] Manzana', '❯ 1. [ ] Manzana');
  assert.ok(parseChoices(onSubmit));
  assert.equal(parseChoices(onSubmit)?.identity, parseChoices(onFirst)?.identity);
});

test('a permission: its question and its options', () => {
  assert.deepEqual(read(plain('2.1.337-permission')), {
    question: 'Do you want to proceed?',
    labels: ['❯1.Yes', '2.Yes, allow reading from /tmp/twb-uploads from this project', '3.Yes, and switch to auto mode · auto mode handles these prompts for you', '4.No'],
  });
});

/** The rows of the identity of a screen's menu. */
const identity = (screen: string) => parseChoices(screen)?.identity.split('\n') ?? [];

test("a permission's identity is its whole box, from under its rule to its last option, without the cursor", () => {
  const command = '╌'.repeat(100);
  assert.deepEqual(identity(plain('2.1.337-permission')), [
    ' Bash command',
    ' Listar el contenido del directorio de subidas',
    '',
    command,
    ' ls -la /tmp/twb-uploads',
    command,
    '',
    ' Do you want to proceed?',
    '   1. Yes',
    '   2. Yes, allow reading from /tmp/twb-uploads from this project',
    '   3. Yes, and switch to auto mode · auto mode handles these prompts for you',
    '   4. No',
  ]);
});

test("a question's identity holds its descriptions and the options past the inner rule, not the row that moves on", () => {
  const rows = identity(plain('2.1.337-question-multi-checked'));
  assert.equal(rows[0], '←  ☒ Color  ☒ Frutas  ☐ Tamaño  ✔ Submit  →');
  assert.equal(rows.at(-1), '  5. Chat about this');
  assert.ok(rows.includes('         Pequeña, roja y aromática.'));
  assert.ok(rows.includes('  3. [✔] Fresa'));
  assert.ok(!rows.some((r) => r.includes('Next')));
});

test('a box cut by the pane counts from the top of the screen and holds the number of lines out of sight', () => {
  const screen = plain('2.1.354-low-pane-permission');
  const rows = identity(screen);
  assert.equal(rows[0], screen.split('\n')[0].trimEnd());
  assert.equal(rows.at(-1), ' ↑ 79 more lines');
});

test('an option left out of the menu is left out of its identity, wherever it is', () => {
  const rows = parseChoices(plain('2.1.337-permission'), undefined, (texts) => texts.findIndex((text) => text.startsWith('Yes, allow reading')))?.identity.split('\n') ?? [];
  assert.deepEqual(rows.slice(-3), ['   1. Yes', '   3. Yes, and switch to auto mode · auto mode handles these prompts for you', '   4. No']);
});

test('a numbered list with no cursor is no menu', () => {
  assert.equal(parseChoices('Pasos:\n\n1. Instalar\n2. Configurar\n3. Arrancar'), null);
});
