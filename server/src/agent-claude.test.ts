import assert from 'node:assert/strict';
import { test } from 'node:test';
import { boxHoldsAttachment, claude, clearKeys, findInputBox, readBox } from '../../shared/agent-claude.js';
import { capture, plainScreen, screen } from './fixtures/screen.js';

const RULE = /^─{10,}$/;

/** The rows around the box found on `rows`: the one above its text, its first and last rows of text, the one below. */
function around(rows: string[]) {
  const box = findInputBox(rows);
  assert.ok(box, 'a box is found');
  return { above: rows[box.top - 1].trimEnd(), first: rows[box.top], last: rows[box.top + box.height - 1], below: rows[box.top + box.height].trimEnd(), height: box.height };
}

test("an empty box: its text row is the ❯ row, between Claude Code's two rules", () => {
  const box = around(screen('2.1.337-empty'));
  assert.match(box.above, RULE);
  assert.match(box.first, /^❯/);
  assert.match(box.below, RULE);
  assert.equal(box.height, 1);
});

test('an empty box after a turn, under a past prompt that starts with ❯ too: the lowest one', () => {
  const rows = screen('2.1.337-after-turn');
  const box = findInputBox(rows);
  assert.ok(box);
  assert.match(rows[box.top], /^❯/);
  // The past prompt above has no rules around it.
  assert.equal(rows.slice(box.top + 1).some((r) => r.startsWith('❯')), false);
});

test('three lines make a box three rows high', () => {
  const box = around(screen('2.1.337-three-lines'));
  assert.equal(box.height, 3);
  // Claude Code 2.1 writes a no-break space after ❯.
  assert.match(box.first, /^❯\sprimera línea/);
  assert.match(box.last, /tercera línea/);
  assert.match(box.below, RULE);
});

test('a long line wrapped by Claude Code, or an uploaded path in a narrow box, is two rows of the box', () => {
  assert.equal(around(screen('2.1.337-wrapped')).height, 2);
  assert.equal(around(screen('2.1.337-narrow-upload')).height, 2);
});

test("with one of Claude Code's menus open under it, the box holding / or @ is still found, one row high", () => {
  for (const name of ['2.1.337-menu-commands', '2.1.337-menu-files']) {
    const box = around(screen(name));
    assert.match(box.above, RULE);
    assert.equal(box.height, 1);
  }
});

test('the older box form: its rows of text between ╭─╮ and ╰─╯', () => {
  const typed = around(screen('old-box-typed'));
  assert.match(typed.above, /^╭─+╮$/);
  assert.match(typed.first, /^│ > revisa/);
  assert.match(typed.below, /^╰─+╯$/);
  assert.equal(typed.height, 2);
  const empty = around(screen('old-box-empty'));
  assert.match(empty.first, /^│ > /);
  assert.match(empty.below, /^╰─+╯$/);
});

test('a permission is not a box: its rule is followed by no ❯ row', () => {
  assert.equal(findInputBox(screen('2.1.337-permission')), null);
});

test('no box: a shell, a box without its closing rule, a ❯ row without rules', () => {
  assert.equal(findInputBox(['$ ls', 'a  b  c', '$ ']), null);
  assert.equal(findInputBox(['─'.repeat(40), '❯ hola', '  ? for shortcuts']), null);
  assert.equal(findInputBox(['❯ hola', '']), null);
});

// readBox reads `capture-pane -p -e -J`: the screen with its SGR escapes.
const E = '\x1b[';
const LINE = '─'.repeat(60);
const current = (row: string, more: string[] = []) => ['● Hecho.', '', LINE, row, ...more, LINE, '  ? for shortcuts'].join('\n');
const older = (row: string) => ['● Hecho.', `╭${'─'.repeat(58)}╮`, row, `╰${'─'.repeat(58)}╯`, '  ? for shortcuts'].join('\n');

test('an empty box, with or without colours around its prompt, is empty', () => {
  assert.equal(readBox(current('❯ ')), 'empty');
  assert.equal(readBox(current('❯\u00a0')), 'empty');
  assert.equal(readBox(current(`${E}38;5;246m❯${E}0m ${E}7m ${E}27m`)), 'empty');
  assert.equal(readBox(capture('2.1.337-empty')), 'empty');
  assert.equal(readBox(capture('old-box-empty')), 'empty');
});

test("a box holding only Claude Code's faint placeholder is empty", () => {
  assert.equal(readBox(current(`❯ ${E}2mTry "fix lint errors"${E}22m`)), 'empty');
  // As Claude Code 2.1 draws it, read from a real pane: coloured rules, a no-break space after ❯.
  const rule = `${E}38;5;244m${'─'.repeat(60)}`;
  assert.equal(readBox(['● Hecho.', rule, `${E}39m❯\u00a0${E}2mTry "fix typecheck errors"${E}0m${' '.repeat(40)}`, rule, `  ${E}1m${E}36mOpus 5.5 ${E}0;2m${E}38;5;248m| ${E}0m`].join('\n')), 'empty');
  assert.equal(readBox(older(`│ > ${E}2mTry "how does this work?"${E}0m${' '.repeat(28)}│`)), 'empty');
});

test('a working Claude Code with a queued message has an empty box: it shows only the faint hint', () => {
  assert.equal(readBox(capture('2.1.354-queued')), 'empty');
});

test('a box with typed text holds text, on its first row or a later one, a menu open under it or not', () => {
  assert.equal(readBox(current('❯ revisa los tests')), 'text');
  assert.equal(readBox(current('❯ ', ['  segunda línea'])), 'text');
  assert.equal(readBox(older(`│ > hola${' '.repeat(48)}│`)), 'text');
  for (const name of ['2.1.337-three-lines', '2.1.337-menu-commands', '2.1.337-menu-files', 'old-box-typed']) assert.equal(readBox(capture(name)), 'text', name);
});

test('text after a faint stretch ends, or written in a truecolour whose components hold a 2, is not faint', () => {
  assert.equal(readBox(current(`❯ ${E}2mTry${E}0m hola`)), 'text');
  assert.equal(readBox(current(`❯ ${E}2mTry${E}m hola`)), 'text');
  assert.equal(readBox(current(`❯ ${E}38;2;2;2;2mhola${E}0m`)), 'text');
  assert.equal(readBox(current(`❯ ${E}38;5;2mhola${E}0m`)), 'text');
});

test('an attachment, or a long paste collapsed to one placeholder, is text of the box: emptying it deletes them', () => {
  assert.equal(readBox(current('❯ [Image #1] ')), 'text');
  assert.equal(readBox(current('❯ [Pasted text #1 +30 lines]')), 'text');
});

test('a box in shell mode (!) is in shell mode, with a command or with nothing typed after the !', () => {
  assert.equal(readBox(capture('2.1.354-shell-mode')), 'shell');
  assert.equal(readBox(current('!\u00a0')), 'shell');
  assert.equal(readBox(current('!')), 'shell');
  assert.equal(readBox(current('! for i in 1 2; do', ['  echo $i', '  done'])), 'shell');
  assert.equal(readBox(older(`│ ! ls${' '.repeat(52)}│`)), 'shell');
});

test('no box on the screen (a shell, a permission, a question) is read as none', () => {
  assert.equal(readBox('$ ls\na  b\n$ '), null);
  assert.equal(readBox(['Do you want to proceed?', LINE, '❯ 1. Yes', '  2. No'].join('\n')), null);
  for (const name of ['2.1.337-permission', '2.1.337-question-single', '2.1.337-question-multi-checked', '2.1.337-question-submit-tab']) assert.equal(readBox(capture(name)), null, name);
});

/** The Ctrl+U and Backspace pairs, then the Ctrl+K and Delete pairs, that emptyBoxKeys holds, after checking it holds nothing else. */
function emptyPairs(keys: readonly string[]): [number, number] {
  const before = keys.indexOf('C-k');
  const [first, rest] = [keys.slice(0, before), keys.slice(before)];
  first.forEach((k, i) => assert.equal(k, i % 2 ? 'BSpace' : 'C-u'));
  rest.forEach((k, i) => assert.equal(k, i % 2 ? 'DC' : 'C-k'));
  return [first.length / 2, rest.length / 2];
}

test('emptying any box takes 50 pairs before the cursor, then 50 after it, and never Ctrl+C or Escape, which interrupt', () => {
  assert.deepEqual(emptyPairs(claude.emptyBoxKeys), [50, 50]);
});

/** How many Ctrl+U and Backspace pairs clearKeys sends, after checking it sends nothing else, in that order. */
function pairs(keys: string[]): number {
  keys.forEach((k, i) => assert.equal(k, i % 2 ? 'BSpace' : 'C-u'));
  assert.equal(keys.length % 2, 0);
  return keys.length / 2;
}

test('the box is emptied line by line: one more Ctrl+U and Backspace per line the dictation takes, and 50 for what was there before', () => {
  assert.equal(pairs(clearKeys('', 80)), 50);
  assert.equal(pairs(clearKeys('x'.repeat(760), 80)), 60);
  assert.ok(pairs(clearKeys('x'.repeat(760), 40)) > pairs(clearKeys('x'.repeat(760), 80)));
  assert.equal(pairs(clearKeys('uno\ndos\ntres', 80)), 53);
});

test('emptying the box never sends more than 400 pairs, however long the dictation or narrow the pane', () => {
  assert.equal(pairs(clearKeys('x'.repeat(100_000), 20)), 400);
  assert.equal(pairs(clearKeys('x'.repeat(100), 0)), 60);
});

/** A line of the rules Claude Code draws above and below its input box. */
const RULE_LINE = '─'.repeat(40);

test('an attachment counts only inside Claude Code\'s input box, between the last two rules of the screen', () => {
  assert.equal(boxHoldsAttachment([RULE_LINE, '❯ antes [Pasted text #1 +30 lines] despues', RULE_LINE, '  🧠 Opus 5.5 | 12%'].join('\n')), true);
  assert.equal(boxHoldsAttachment(['● Revisado', RULE_LINE, '❯ uno', '  dos [Image #3]', RULE_LINE, ''].join('\n')), true);
  assert.equal(boxHoldsAttachment(['❯ mira esto [Image #1]', '● Ya lo veo', RULE_LINE, '❯ revisa los tests ', RULE_LINE].join('\n')), false);
  assert.equal(boxHoldsAttachment([RULE_LINE, '❯ revisa el PR #12 y el Issue #3 ', RULE_LINE].join('\n')), false);
});

test('without a box on the screen, an attachment anywhere on it counts', () => {
  assert.equal(boxHoldsAttachment('[Image #1] eh pues revisa los tests '), true);
  assert.equal(boxHoldsAttachment(['[Pasted text #2 +5 lines]', RULE_LINE, '❯ hola'].join('\n')), true);
  assert.equal(boxHoldsAttachment('eh pues revisa los tests '), false);
});

/** What a line's image references cover, and the query that finds each. */
const refs = (line: string) => claude.imageRefs(line).map((r) => [line.slice(r.start, r.end), r.query]);

test('Claude Code writes pasted images as [Image #N]: each is a reference to image N, covering its brackets', () => {
  assert.deepEqual(refs('mira esto [Image #1] y [Image #12]'), [
    ['[Image #1]', { n: 1 }],
    ['[Image #12]', { n: 12 }],
  ]);
});

test('what only looks like an image placeholder is none', () => {
  for (const line of ['Image #1', '[image #1]', '[Image #]', '[Image #1', 'PR #12', '[Pasted text #1 +30 lines]']) assert.deepEqual(refs(line), [], line);
});

test("a line with agy's sent-image text is no image of Claude Code", () => {
  assert.deepEqual(refs('  ▸ 📎 2 image(s) (4 KB)  (ctrl+o to expand)'), []);
});

test('Claude Code ignores the folder to trust: the hub records it in its account file instead', () => {
  const o = { command: 'claude', skipPermissions: false, prompt: 'hola' };
  assert.equal(claude.launch({ ...o, trust: '/tmp/twb-tmp/k3f9' }), claude.launch(o));
  assert.equal(claude.launch({ ...o, trust: '/tmp/twb-tmp/k3f9' }), "claude --permission-mode auto 'hola'");
});

// ---------------------------------------------------------------- a box taller than the pane

/** A screen of plain rows, as capture-pane joins them. */
const rows = (...lines: string[]) => lines.join('\n');
const MORE_ABOVE = `─── ↑ 10 more ${'─'.repeat(31)}`;
const MORE_BELOW = `─── ↓ 15 more ${'─'.repeat(31)}`;
const STATUS = '  ⏸ manual mode on';

const CUT = ['cut', 'cut-first-row', 'scrolled-end', 'scrolled-middle'].map((n) => `2.1.354-low-pane-${n}`);

test('a box taller than the pane holds text: cut above the screen in the normal mode, or scrolled under labelled rules in full screen', () => {
  for (const name of CUT) assert.equal(readBox(capture(name)), 'text', name);
});

test("the terminal's taps find no box on a pane that does not show the whole of it", () => {
  for (const name of CUT) assert.equal(findInputBox(screen(name)), null, name);
});

test('a box with a label on one of its rules: hidden rows under it, or a past prompt shown on its upper rule', () => {
  assert.equal(readBox(rows('● Listo.', LINE, '❯ primera', '  segunda', MORE_BELOW, STATUS)), 'text');
  assert.equal(readBox(rows('● Listo.', `─── History 17/17 ${'─'.repeat(27)}`, '❯ revisa los tests', LINE, STATUS)), 'text');
  // What is in sight may be blank: the hidden rows are what the box holds.
  assert.equal(readBox(rows('● Listo.', MORE_ABOVE, '', '', LINE, STATUS)), 'text');
  assert.equal(readBox(rows('● Listo.', LINE, '❯ ', MORE_BELOW, STATUS)), 'text');
});

test('a cut box whose first row in sight starts with ! is in shell mode', () => {
  assert.equal(readBox(rows('! for f in *; do', '  echo $f', LINE, STATUS)), 'shell');
  assert.equal(readBox(rows('● Listo.', LINE, '! for f in *; do', MORE_BELOW, STATUS)), 'shell');
});

test("a dialog of a low pane is no box: an Enter there would answer it", () => {
  for (const name of ['2.1.354-low-pane-permission', '2.1.354-low-pane-question']) assert.equal(readBox(capture(name)), null, name);
});

test('a dialog under its rule is no box, even with only indented or empty rows above it, which could be rows of a box', () => {
  const indented = ['  38 38. Winter storms closed the highway fo', '     r most of Sunday afternoon', ''];
  const plain = (name: string) => capture(name).replace(/\x1b\[[0-9;:]*[A-Za-z]/g, '').split('\n');
  /** The dialog of a capture from the first row that `from` matches, under a rule and the conversation. */
  const dialog = (name: string, from: RegExp) => {
    const all = plain(name);
    const at = all.findIndex((r) => from.test(r));
    assert.ok(at >= 0, `${name} holds ${from}`);
    return all.slice(at);
  };
  const dialogs = [
    dialog('2.1.354-low-pane-permission', /Do you want/),
    dialog('2.1.354-low-pane-question', /Ask · Approach/),
    dialog('2.1.337-permission', /Bash command/),
    dialog('2.1.337-question-single', /☐ Color/),
  ];
  for (const under of dialogs)
    for (const rule of [LINE, MORE_ABOVE]) {
      assert.equal(readBox(rows(...indented, rule, ...under)), null, under[0]);
      // Its rule may be the first row of the screen, and a past prompt may be above it.
      assert.equal(readBox(rows(rule, ...under)), null, under[0]);
      assert.equal(readBox(rows('❯ revisa los tests', ...indented, rule, ...under)), null, under[0]);
    }
});

test('a numbered option or a ❯ under a rule makes it no cut box', () => {
  assert.equal(readBox(rows('  texto', LINE, '  Elige', '  2. No')), null);
  assert.equal(readBox(rows('  texto', LINE, '  Elige', ' ❯ Sí')), null);
});

test('a rule under rows that no box holds is no box, and the older form is not read when cut', () => {
  assert.equal(readBox(rows('● Listo.', '  texto', LINE, STATUS)), null);
  assert.equal(readBox(rows('│ > revisa los tests │', '│   y el lint         │', '╰─────────────────────╯')), null);
  assert.equal(readBox(rows('│   y el lint         │', '╰─────────────────────╯')), null);
});

const menu = (name: string) => claude.parseChoices(plainScreen(name).join('\n'));
const marks = (name: string) => menu(name)?.choices.map((c) => [c.key, c.label, c.checked]);
const field = (name: string) => claude.freeAnswer!.read(capture(name));

test("a question's row for an answer of one's own is no option: it is reported apart, with the arrows that reach it", () => {
  const prompt = menu('2.1.358-question-single')!;
  assert.deepEqual(prompt.choices.map((c) => c.label), ['PostgreSQL', 'SQLite']);
  assert.deepEqual(prompt.freeRow, { key: '3', selected: false, away: 2 });
  assert.equal(prompt.multiple, undefined);
});

test('the row is known by its place: with text typed in it, under the cursor, it is still no option', () => {
  const typed = menu('2.1.358-question-single-free-typed')!;
  assert.deepEqual(typed.choices.map((c) => c.label), ['PostgreSQL', 'SQLite']);
  assert.deepEqual(typed.freeRow, { key: '3', selected: true, away: 0 });
  // What is typed in it does not make it another question.
  assert.equal(typed.identity, menu('2.1.358-question-single-free-open')!.identity);
});

test('a numbered list typed in the row is its text, not a menu under the question’s', () => {
  const prompt = menu('2.1.358-question-free-list');
  assert.deepEqual(prompt?.choices.map((c) => c.label), ['Go', 'Rust']);
  assert.deepEqual(prompt?.freeRow, { key: '3', selected: true, away: 0 });
  assert.equal(prompt?.question, '¿Qué motor H?');
  assert.deepEqual(field('2.1.358-question-free-list'), { text: 'haz esto:\n1. uno\n2. dos' });
});

test('nor with an empty line before the list, with several answers', () => {
  const prompt = menu('2.1.358-question-multi-free-list');
  assert.deepEqual(prompt?.choices.map((c) => [c.key, c.label]), [['1', '[ ] Go'], ['2', '[ ] Rust'], ['3', '[ ] Zig']]);
  assert.deepEqual(prompt?.freeRow, { key: '4', selected: true, away: 0, checked: true });
  assert.equal(prompt?.submitAway, 1);
  assert.deepEqual(field('2.1.358-question-multi-free-list'), { text: 'además:\n\n1. uno\n2. dos' });
});

test('in the older form the row is the one over «Chat about this», which stays an option', () => {
  const prompt = menu('2.1.337-question-single-free-typed')!;
  assert.deepEqual(prompt.choices.map((c) => c.label), ['Rojo', 'Verde', 'Azul', 'Chat about this']);
  assert.equal(prompt.freeRow?.key, '4');
});

test('a question with several answers: each option with its mark, and the row with a draft left in it', () => {
  const prompt = menu('2.1.358-question-multi-free-left')!;
  assert.equal(prompt.multiple, true);
  assert.deepEqual(marks('2.1.358-question-multi-free-left'), [
    ['1', '[✔] Manzana', true],
    ['2', '[ ] Plátano', false],
    ['3', '[✔] Fresa', true],
  ]);
  // The cursor is on «Submit», one row under the field.
  assert.deepEqual(prompt.freeRow, { key: '4', selected: false, away: -1, checked: true });
  assert.equal(prompt.submitAway, 0);
  assert.equal(menu('2.1.358-question-multi-free-open')!.submitAway, 1);
  assert.equal(menu('2.1.358-question-multi-free-open')!.freeRow?.checked, false);
});

test('the row that moves on is found under a long draft with empty lines', () => {
  const screen = plainScreen('2.1.358-question-multi-free-left')
    .join('\n')
    .replace('           otra línea, con coma', '           otra línea, con coma\n\n           más\n\n           y más');
  const prompt = claude.parseChoices(screen);
  assert.ok(prompt);
  assert.equal(prompt.submitAway, 0);
  assert.deepEqual(prompt.choices.map((c) => c.key), ['1', '2', '3']);
});

test('the step that reviews the answers has a text of its own, and no row to write in', () => {
  const prompt = menu('2.1.358-question-review')!;
  assert.equal(prompt.question, 'Review your answers');
  assert.deepEqual(prompt.choices.map((c) => c.label), ['Submit answers', 'Cancel']);
  assert.equal(prompt.freeRow, undefined);
});

test('a permission has no row to write in', () => {
  for (const name of ['2.1.337-permission', '2.1.358-permission', '2.1.357-permission-first', '2.1.354-low-pane-permission']) {
    const prompt = menu(name)!;
    assert.equal(prompt.freeRow, undefined, name);
    assert.ok(prompt.choices.length >= 3, name);
  }
});

test('the field reads as closed while the cursor is elsewhere, and as empty while it shows its placeholder', () => {
  assert.equal(field('2.1.358-question-single'), null);
  assert.equal(field('2.1.358-question-multi-free-left'), null);
  assert.equal(field('2.1.358-permission'), null);
  assert.deepEqual(field('2.1.358-question-single-free-open'), { text: '' });
  assert.deepEqual(field('2.1.358-question-multi-free-open'), { text: '' });
});

test('the field reads what it holds, over several rows', () => {
  assert.deepEqual(field('2.1.358-question-single-free-typed'), { text: 'MariaDB 3\nsegunda línea; con "comillas" $HOME `x`\n\ncuarta;' });
  assert.deepEqual(field('2.1.358-question-multi-free-typed'), { text: 'kiwi y 3 piñas\notra línea, con coma' });
});

test('the field of an answer already given is read without the mark beside its first row', () => {
  assert.deepEqual(field('2.1.358-pages-given-text-on-field'), { text: 'En mi casa' });
  // A long one has it at the end of its first row, in the middle of the text.
  const long = Array.from({ length: 30 }, (_, i) => `frase número ${i + 1} del texto largo`).join('; ');
  assert.equal(field('2.1.358-pages-long-given-on-field')?.text.replace(/\s+/g, ' '), `${long}; final`);
});

test('a text taller than the pane reads as its end', () => {
  const text = field('2.1.358-question-free-cut')?.text ?? '';
  assert.match(text, /^línea \d+\nlínea \d+\n/);
  assert.match(text, /\nlínea 40$/);
});

/** What the hub reads of a capture, and what the typing of an answer reads of it, styles included. */
const readings = (name: string) => [plainScreen(name).join('\n'), capture(name)];

test('an option of a permission that goes on in indented rows is read whole, a word cut mid-row without a space', () => {
  const repo = '/srv/shared-1000/w/000000000000/workspaces/demo-stores/repo';
  const commands = `Yes, and don't ask again for npm run *, pnpm --filter storefront-payments typecheck, yarn workspace *, and cargo test * commands in ${repo}/shop/packages/storefront`;
  const auto = 'Yes, and switch to auto mode · auto mode handles these prompts for you';
  for (const [name, second] of [
    ['2.1.358-permission-wrapped-80', commands],
    ['2.1.358-permission-wrapped-50', commands],
    ['2.1.358-permission-path-40', `Yes, and always allow access to ${repo}/outside/packages/storefront/src/components/checkout from this project`],
  ] as const) {
    for (const screen of readings(name)) {
      assert.deepEqual(claude.parseChoices(screen)!.choices.map((c) => c.label), ['Yes', second, auto, 'No'], name);
    }
  }
});

test('the rows under the option of a question are its description, out of its label', () => {
  assert.deepEqual(menu('2.1.358-question-wrapped-40')!.choices.map((c) => c.label), ['Keep the current layout and', 'Rewrite /home/dev/shop/packages']);
});

/** The questions of one menu, as their options read whole. */
const PLAN = ['Keep the current layout and only move the header of the shop page to the top', 'Rewrite packages/storefront/src/components/checkout/PaymentMethodSelector.tsx from scratch'];
const extras = (box: string) => [`${box} Send a confirmation email with the invoice attached to every customer`, '[ ] Dark mode'];

const QUESTIONS = [
  ['question-dark-first-50', PLAN],
  ['question-dark-field-40', PLAN],
  ['question-light-first-50', PLAN],
  ['question-light-second-40', PLAN],
  ['question-daltonized-first-40', PLAN],
  ['question-ansi-first-40', PLAN],
  ['question-ansi-second-50', PLAN],
  ['question-dark-multiple-40', extras('[ ]')],
  ['question-dark-ticked-40', extras('[✔]')],
  ['question-light-ticked-50', extras('[✔]')],
  ['question-ansi-ticked-50', extras('[✔]')],
  ['question-dark-next-40', extras('[✔]')],
  ['question-dark-review-40', ['Submit answers', 'Cancel']],
] as const;

const labelsOf = (screen: string) => claude.parseChoices(screen)?.choices.map((c) => c.label);
/** A captured screen without its styles. */
const unstyled = (screen: string) => screen.replace(/\x1b\[[0-9;:]*m/g, '');

test("an option of a question that goes on in more rows is read whole, by the style its label is written in: under the cursor or not, ticked or not, whatever the theme", () => {
  for (const [name, labels] of QUESTIONS) assert.deepEqual(labelsOf(capture(`2.1.358-${name}`)), labels, name);
});

test('the styles change no menu but its labels: the same question, the same hash', () => {
  for (const [name] of QUESTIONS) {
    const styled = claude.parseChoices(capture(`2.1.358-${name}`))!;
    const bare = claude.parseChoices(unstyled(capture(`2.1.358-${name}`)))!;
    assert.deepEqual([styled.identity, styled.question, styled.freeRow, styled.submitAway], [bare.identity, bare.question, bare.freeRow, bare.submitAway], name);
  }
});

test('a description written as its label is leaves the option at its first row', () => {
  // The descriptions of the dark theme are written in 248, the label under the cursor in 153 and the other with no colour.
  const described = (as: string) => labelsOf(capture('2.1.358-question-dark-first-50').replaceAll('\x1b[38;5;248m', as));
  assert.deepEqual(described('\x1b[39m'), [PLAN[0], 'Rewrite packages/storefront/src/component']);
  assert.deepEqual(described('\x1b[38;5;153m'), ['Keep the current layout and only move the', PLAN[1]]);
});

test("a row only partly written as the label is is none of it: a description may start as the label is", () => {
  const screen = capture('2.1.358-question-dark-first-50').replace('\x1b[38;5;248mOnly', '\x1b[38;5;153mOnly\x1b[38;5;248m');
  assert.deepEqual(labelsOf(screen), PLAN);
});

test('a question keeps its row to write in, and its labels, whatever its footer says in a narrow pane', () => {
  // With the cursor on that row, in a question with several answers, and on the row that moves on.
  for (const name of ['question-dark-field-40', 'question-dark-multiple-40', 'question-dark-next-40']) {
    const prompt = claude.parseChoices(capture(`2.1.358-${name}`))!;
    assert.deepEqual([prompt.choices.length, prompt.freeRow?.key], [2, '3'], name);
  }
});

test('«enter to confirm» alone is no question: other dialogs say it, and their indented rows are their options', () => {
  const rows = [' Do you trust the files in this folder?', '', ' ❯ 1. Yes, proceed with the work in this', '      folder', '   2. No, exit', '', ' Enter to confirm · Esc to cancel'];
  const prompt = claude.parseChoices(rows.join('\n'))!;
  assert.equal(prompt.freeRow, undefined);
  assert.deepEqual(prompt.choices.map((c) => c.label), ['Yes, proceed with the work in this folder', 'No, exit']);
});

// Claude Code 2.1.358 asking four options of six rows each in panes of 48 columns: whole from 34 rows up.
const tall = (name: string) => claude.parseChoices(capture(`2.1.358-question-tall-${name}`));
const TALL = ['Por precio, de menor a mayor', 'Por novedad', 'Por nombre', 'Como está ahora'];

test('a question that says it has options out of sight is no menu, as «+N more options» or as «↓ N more»', () => {
  for (const name of ['15', '24', 'multi-24']) assert.equal(tall(name), null, name);
});

test('a question of more than 24 rows is read whole, its labels without their descriptions', () => {
  for (const [name, checked] of [['34', undefined], ['200', undefined], ['multi-34', false], ['multi-200', false]] as const) {
    const prompt = tall(name);
    assert.ok(prompt, name);
    assert.deepEqual(prompt.choices.map((c) => c.label.replace(/^\[ \] | \(Recommended\)/g, '')), TALL, name);
    assert.deepEqual(prompt.choices.map((c) => c.checked), TALL.map(() => checked), name);
    assert.equal(prompt.freeRow?.key, '5', name);
  }
});

test('a question read low but whole and read in a tall pane is the same one', () => {
  for (const [low, high] of [['34', '200'], ['multi-60', 'multi-200']] as const) {
    assert.ok(tall(low), low);
    assert.equal(tall(low)!.identity, tall(high)!.identity, low);
  }
});

test('only the footer of a question makes its menu be looked for further up than the last 24 rows', () => {
  const echoed = ['❯ 1. lee el código', '  2. pregúntame el color', ...Array<string>(30).fill('● Hecho.'), '─'.repeat(48), '❯ ', '─'.repeat(48), '  ⏵⏵ auto mode on (shift+tab to cycle)'];
  assert.equal(claude.parseChoices(echoed.join('\n')), null);
});

test('a placeholder under the cursor Claude Code draws is still a placeholder: its first cell is not typed text', () => {
  assert.deepEqual(field('2.1.358-question-field-cursor-40'), { text: '' });
  assert.equal(readBox(current(`❯ ${E}7mT${E}0;2mry "fix lint errors"${E}0m`)), 'empty');
  assert.equal(readBox(current(`❯ ${E}7m${E}39mT${E}27m${E}2mry "fix lint errors"${E}0m`)), 'empty');
});

test('the cell under the cursor counts when what follows it was typed, or when something typed comes before', () => {
  assert.equal(readBox(current(`❯ ${E}7mh${E}27mola`)), 'text');
  // Nothing but padding follows it.
  assert.equal(readBox(current(`❯ ${E}7mh${E}27m    `)), 'text');
  // The cursor on the first cell of a faint suggestion, after what was typed.
  assert.equal(readBox(current(`❯ /co${E}7mm${E}0;2mmit${E}0m`)), 'text');
});
