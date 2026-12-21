import assert from 'node:assert/strict';
import { test } from 'node:test';
import { boxHoldsAttachment, boxIsEmpty, claude, clearKeys, findInputBox } from '../../shared/agent-claude.js';
import { screen } from './fixtures/screen.js';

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

// boxIsEmpty reads `capture-pane -p -e -J`: the screen with its SGR escapes.
const E = '\x1b[';
const LINE = '─'.repeat(60);
const current = (row: string, more: string[] = []) => ['● Hecho.', '', LINE, row, ...more, LINE, '  ? for shortcuts'].join('\n');
const older = (row: string) => ['● Hecho.', `╭${'─'.repeat(58)}╮`, row, `╰${'─'.repeat(58)}╯`, '  ? for shortcuts'].join('\n');

test('an empty box, with or without colours around its prompt, is empty', () => {
  assert.equal(boxIsEmpty(current('❯ ')), true);
  assert.equal(boxIsEmpty(current('❯ ')), true);
  assert.equal(boxIsEmpty(current(`${E}38;5;246m❯${E}0m ${E}7m ${E}27m`)), true);
});

test("a box holding only Claude Code's faint placeholder is empty", () => {
  assert.equal(boxIsEmpty(current(`❯ ${E}2mTry "fix lint errors"${E}22m`)), true);
  // As Claude Code 2.1 draws it, read from a real pane: coloured rules, a no-break space after ❯.
  const rule = `${E}38;5;244m${'─'.repeat(60)}`;
  assert.equal(boxIsEmpty(['● Hecho.', rule, `${E}39m❯\u00a0${E}2mTry "fix typecheck errors"${E}0m${' '.repeat(40)}`, rule, `  ${E}1m${E}36mOpus 5.5 ${E}0;2m${E}38;5;248m| ${E}0m`].join('\n')), true);
  assert.equal(boxIsEmpty(older(`│ > ${E}2mTry "how does this work?"${E}0m${' '.repeat(28)}│`)), true);
});

test('a box with typed text is not empty, on its first row or a later one', () => {
  assert.equal(boxIsEmpty(current('❯ revisa los tests')), false);
  assert.equal(boxIsEmpty(current('❯ ', ['  segunda línea'])), false);
  assert.equal(boxIsEmpty(older(`│ > hola${' '.repeat(48)}│`)), false);
});

test('text after a faint stretch ends, or written in a truecolour whose components hold a 2, is not faint', () => {
  assert.equal(boxIsEmpty(current(`❯ ${E}2mTry${E}0m hola`)), false);
  assert.equal(boxIsEmpty(current(`❯ ${E}2mTry${E}m hola`)), false);
  assert.equal(boxIsEmpty(current(`❯ ${E}38;2;2;2;2mhola${E}0m`)), false);
  assert.equal(boxIsEmpty(current(`❯ ${E}38;5;2mhola${E}0m`)), false);
});

test('a box holding an attachment is not empty', () => {
  assert.equal(boxIsEmpty(current('❯ [Image #1] ')), false);
});

test('no box on the screen (a shell, a permission) is never empty', () => {
  assert.equal(boxIsEmpty('$ ls\na  b\n$ '), false);
  assert.equal(boxIsEmpty(['Do you want to proceed?', LINE, '❯ 1. Yes', '  2. No'].join('\n')), false);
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
