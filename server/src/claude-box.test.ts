import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findInputBox } from '../../shared/claude-box.js';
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
