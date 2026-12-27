import assert from 'node:assert/strict';
import { test } from 'node:test';
import { agy, boxHoldsAttachment, findInputBox, readBox } from '../../shared/agent-agy.js';
import { claude } from '../../shared/agent-claude.js';
import { capture, plainScreen } from './fixtures/screen.js';

const RULE = /^─{10,}$/;

/** What lies around the box found on a captured screen: the rows above its text and below it, and its height. */
function around(name: string) {
  const rows = plainScreen(name, 'agy');
  const box = findInputBox(rows);
  assert.ok(box, 'a box is found');
  return { above: rows[box.top - 1].trimEnd(), first: rows[box.top], below: rows[box.top + box.height].trimEnd(), height: box.height };
}

test("the box is the > row between the last two rules, whatever it holds", () => {
  for (const name of ['empty', 'typed', 'attached', 'two-attached', 'working', 'done']) {
    const box = around(name);
    assert.match(box.above, RULE, name);
    assert.match(box.first, /^>(\s|$)/, name);
    assert.match(box.below, RULE, name);
    assert.equal(box.height, 1, name);
  }
});

test('the > of a past prompt in the conversation is no box, nor the menu a permission or a question draws', () => {
  for (const name of ['permission', 'question']) assert.equal(findInputBox(plainScreen(name, 'agy')), null, name);
});

test('no box: a shell, a > row with no closing rule, a > row between rules of different widths', () => {
  assert.equal(findInputBox(['$ ls', 'a  b  c', '$ ']), null);
  assert.equal(findInputBox(['─'.repeat(40), '> hola', 'status']), null);
  assert.equal(findInputBox(['─'.repeat(60), '> hola', '─'.repeat(140)]), null);
  assert.equal(findInputBox(['─'.repeat(40), 'hola', '─'.repeat(40)]), null);
});

test("a row of the narrow pane's past prompt between two rules of its own width is no box while a menu follows", () => {
  const rule = '─'.repeat(40);
  assert.equal(findInputBox([rule, '> run it', '● Ran', rule, 'Run this command?', '> 1. Yes', '  2. No']), null);
});

test('a box holding only the grey mode hint is empty', () => {
  assert.equal(readBox(capture('empty', 'agy')), 'empty');
  assert.equal(readBox(capture('done', 'agy')), 'empty');
});

test('a working agy with a queued message has an empty box', () => {
  assert.equal(readBox(capture('queued', 'agy')), 'empty');
});

test('a box with typed text holds text, with a pending attachment above it too', () => {
  assert.equal(readBox(capture('typed', 'agy')), 'text');
  assert.equal(readBox(capture('two-attached', 'agy')), 'text');
});

test('text typed over the hint, in the default colour, is text of the box', () => {
  const rule = `\x1b[90m${'─'.repeat(60)}\x1b[39m`;
  assert.equal(readBox([rule, '\x1b[94m>\x1b[39m \x1b[90mAuto mode\x1b[39mhello', rule].join('\n')), 'text');
  assert.equal(readBox([rule, '\x1b[94m>\x1b[39m \x1b[90mAuto mode\x1b[39m', rule].join('\n')), 'empty');
});

test('a box with nothing typed but a pending attachment holds an attachment: a message would be sent with it', () => {
  assert.equal(readBox(capture('attached', 'agy')), 'attachment');
});

test('a box in shell mode (!) is in shell mode, a command or a pending attachment or neither', () => {
  assert.equal(readBox(capture('shell-mode', 'agy')), 'shell');
  const rule = '─'.repeat(60);
  assert.equal(readBox([rule, '\x1b[94m!\x1b[39m ', rule].join('\n')), 'shell');
});

test('the shell mode is no box for the taps of the terminal, as before', () => {
  assert.equal(findInputBox(plainScreen('shell-mode', 'agy')), null);
});

test('no box on the screen (a shell, a permission, a question) is read as none', () => {
  assert.equal(readBox('$ ls\na  b\n$ '), null);
  assert.equal(readBox(capture('permission', 'agy')), null);
  assert.equal(readBox(capture('question', 'agy')), null);
});

test('a line "media attached" right above the top rule is an attachment the box holds, read with or without colours', () => {
  for (const name of ['attached', 'two-attached']) {
    assert.equal(boxHoldsAttachment(capture(name, 'agy')), true, name);
    assert.equal(boxHoldsAttachment(plainScreen(name, 'agy').join('\n')), true, `${name} plain`);
  }
});

test('an image sent earlier, shown as "image(s)" in the conversation, is no attachment of the box', () => {
  for (const name of ['working', 'done', 'empty', 'typed']) assert.equal(boxHoldsAttachment(capture(name, 'agy')), false, name);
});

test('the words "media attached" written in the conversation are no attachment', () => {
  const rule = '─'.repeat(40);
  assert.equal(boxHoldsAttachment(['  1 media attached, says the doc', rule, '> hola', rule, 'status'].join('\n')), false);
});

test('without a box on the screen, a pending attachment anywhere on it counts: the box is never emptied over it', () => {
  assert.equal(boxHoldsAttachment('  ▸ 📎 1 media attached (file, 69 B, image/png)  (ctrl+o to expand)\n$ '), true);
  assert.equal(boxHoldsAttachment('$ ls\n$ '), false);
});

test("a permission's menu gives its four options, with the question above them", () => {
  const prompt = agy.parseChoices(plainScreen('permission', 'agy').join('\n'));
  assert.equal(prompt?.question, 'Run this command?');
  assert.deepEqual(
    prompt?.choices.map((c) => [c.key, c.selected]),
    [['1', true], ['2', false], ['3', false], ['4', false]],
  );
  assert.equal(prompt?.choices[0].label, 'Yes, run command');
  assert.equal(prompt?.choices[3].label, 'No, cancel');
});

test('a question gives its options without the write-in row, which a number cannot answer', () => {
  const prompt = agy.parseChoices(plainScreen('question', 'agy').join('\n'));
  assert.equal(prompt?.question, 'Question 1/1: Do you prefer red or blue?');
  assert.deepEqual(prompt?.choices.map((c) => c.label), ['Red', 'Blue']);
  // The owner may be typing in that row: it is no part of what identifies the question.
  assert.deepEqual(prompt?.identity.split('\n'), ['Question 1/1: Do you prefer red or blue?', '  1. Red', '  2. Blue']);
});

const GRANT = [
  'Yes, run command',
  "Yes, and always allow in this conversation for commands that start with 'touch'",
  "Yes, and always allow for commands that start with 'touch' (Persist to settings.json)",
  'No, cancel',
];

/** A capture as the hub reads it for a menu, and with its styles. */
const readings = (name: string) => [plainScreen(name, 'agy').join('\n'), capture(name, 'agy')];

test('an option agy writes in several rows is read whole, with what it allows', () => {
  for (const name of ['permission-wrapped-80', 'permission-wrapped-36']) {
    for (const screen of readings(name)) assert.deepEqual(agy.parseChoices(screen)?.choices.map((c) => c.label), GRANT, name);
  }
});

test('the options of a question keep the words agy wraps, joined again where it cut one in two', () => {
  for (const name of ['question-wrapped-80', 'question-wrapped-40']) {
    for (const screen of readings(name)) {
      const prompt = agy.parseChoices(screen);
      assert.deepEqual(
        prompt?.choices.map((c) => c.label),
        [
          'Keep the current layout and only move the header of the shop page to the top so that nothing else changes for the customers',
          'Rewrite /home/dev/shop/packages/storefront/src/components/checkout/PaymentMethodSelector.tsx from scratch',
          'No',
        ],
        name,
      );
      assert.equal(prompt?.freeRow?.key, '4', name);
    }
  }
});

test('the rest of a wrapped last option is part of its label and of the question', () => {
  const screen = plainScreen('question-wrapped-80', 'agy').join('\n');
  const wrapped = (rest: string) => agy.parseChoices(screen.replace(/^ {2}3\. No */m, `  3. No, and leave it as it is until the\n${rest}`));
  assert.equal(wrapped('next turn')?.choices[2]?.label, 'No, and leave it as it is until the next turn');
  assert.notEqual(wrapped('next turn')?.identity, wrapped('next week')?.identity);
});

test('a screen with only the input box has no menu', () => {
  assert.equal(agy.parseChoices(plainScreen('typed', 'agy').join('\n')), null);
  assert.equal(agy.parseChoices(plainScreen('empty', 'agy').join('\n')), null);
});

test('a line of images sent is found with its count and size, the range covering "📎 N image(s) (T)"', () => {
  const line = '  ▸ 📎 2 image(s) (4 KB)  (ctrl+o to expand)';
  const refs = agy.imageRefs(line);
  assert.deepEqual(refs.map((r) => r.query), [{ count: 2, size: '4 KB' }]);
  assert.equal(line.slice(refs[0].start, refs[0].end), '📎 2 image(s) (4 KB)');
});

test('sizes in bytes, KB and MB are read whole', () => {
  const sizes = ['75 B', '600 B', '1 KB', '1.3 MB'].map((s) => agy.imageRefs(`▸ 📎 1 image(s) (${s})`)[0]?.query);
  assert.deepEqual(sizes, [{ count: 1, size: '75 B' }, { count: 1, size: '600 B' }, { count: 1, size: '1 KB' }, { count: 1, size: '1.3 MB' }]);
});

test("what is not a sent image of agy gives none: a pending attachment, Claude Code's placeholder, a count with no size", () => {
  for (const line of ['  ▸ 📎 1 media attached (file, 69 B, image/png)  (ctrl+o to expand)', 'mira esto [Image #1]', '📎 2 image(s)', '2 image(s) (4 KB)', '📎 x image(s) (4 KB)'])
    assert.deepEqual(agy.imageRefs(line), [], line);
});

test("Claude Code's placeholders are not images of agy and agy's are not Claude Code's", () => {
  assert.deepEqual(claude.imageRefs('▸ 📎 2 image(s) (4 KB)'), []);
  assert.deepEqual(agy.imageRefs('[Image #1]'), []);
});

test('agy takes files and the agents messages, and empties its box with the keys Claude Code uses', () => {
  assert.equal(agy.attach, true);
  assert.equal(agy.messages, true);
  assert.deepEqual(agy.clearKeys('hola', 80), claude.clearKeys('hola', 80));
  assert.deepEqual(agy.emptyBoxKeys, claude.emptyBoxKeys);
});

test('a typed command starts agy when its program is agy, by name or by path', () => {
  assert.equal(agy.starts('agy'), true);
  assert.equal(agy.starts('/usr/local/bin/agy --model fast'), true);
  assert.equal(agy.starts('agyfetch'), false);
  assert.equal(agy.starts('claude'), false);
  assert.equal(agy.starts(''), false);
});

test('agy is launched with the permission mode chosen', () => {
  assert.equal(agy.launch({ command: 'agy', skipPermissions: false }), 'agy --mode auto');
  assert.equal(agy.launch({ command: 'agy', skipPermissions: true }), 'agy --dangerously-skip-permissions');
  assert.equal(agy.launch({ command: '/usr/local/bin/agy --model fast', skipPermissions: false }), '/usr/local/bin/agy --model fast --mode auto');
});

test('the prompt of agy is one quoted word after -i, so the shell expands nothing in it', () => {
  assert.equal(agy.launch({ command: 'agy', skipPermissions: false, prompt: 'hola' }), "agy --mode auto -i 'hola'");
  assert.equal(agy.launch({ command: 'agy', skipPermissions: false, prompt: 'cd $HOME; echo `id`' }), "agy --mode auto -i 'cd $HOME; echo `id`'");
});

test('agy starts in the folder the hub prepared, and never makes a worktree with --worktree', () => {
  assert.equal(agy.launch({ command: 'agy', skipPermissions: true, cd: '/home/dev/my shop' }), "cd '/home/dev/my shop' && agy --dangerously-skip-permissions");
  assert.equal(agy.launch({ command: 'agy', skipPermissions: false, worktree: '142-login', prompt: 'hola' }), "agy --mode auto -i 'hola'");
});

test('agy trusts the folder it is given for its session only, with --settings, and nothing without one', () => {
  const trust = '/tmp/twb-tmp/k3f9';
  assert.equal(
    agy.launch({ command: 'agy', skipPermissions: false, trust }),
    `agy --mode auto --settings '{"trustedWorkspaces":["/tmp/twb-tmp/k3f9"]}'`,
  );
  assert.equal(
    agy.launch({ command: 'agy', skipPermissions: true, trust, prompt: 'hola' }),
    `agy --dangerously-skip-permissions --settings '{"trustedWorkspaces":["/tmp/twb-tmp/k3f9"]}' -i 'hola'`,
  );
  assert.doesNotMatch(agy.launch({ command: 'agy', skipPermissions: false, prompt: 'hola' }), /--settings/);
});

test('the folder agy trusts is one quoted word: a quote in its name does not leave the JSON', () => {
  const line = agy.launch({ command: 'agy', skipPermissions: false, trust: "/tmp/it's" });
  assert.equal(line, `agy --mode auto --settings '{"trustedWorkspaces":["/tmp/it'\\''s"]}'`);
});

const menu = (name: string) => agy.parseChoices(plainScreen(name, 'agy').join('\n'));
const field = (name: string) => agy.freeAnswer!.read(capture(name, 'agy'));

test('a numbered list written in the field is its text, not a menu under the question’s', () => {
  const prompt = menu('question-free-list');
  assert.deepEqual(prompt?.choices.map((c) => c.label), ['A', 'B']);
  assert.deepEqual(prompt?.freeRow, { key: '3', selected: true, away: 0 });
  assert.equal(prompt?.question, 'Question 1/1: Pregunta ocho');
  assert.deepEqual(field('question-free-list'), { text: 'haz esto:\n1. uno\n2. dos' });
});

test('what is written in the field is no menu on the screen with its styles either, as the hub reads it', () => {
  assert.deepEqual(agy.parseChoices(capture('question-free-list', 'agy')), menu('question-free-list'));
});

test("a question's «Write-in...» row is reported apart, with the digit that reaches it", () => {
  assert.deepEqual(menu('question')!.freeRow, { key: '3', selected: false, away: 2 });
  assert.deepEqual(menu('question-free-open')!.freeRow, { key: '3', selected: true, away: 0 });
  assert.equal(menu('permission')!.freeRow, undefined);
});

test('a question with several answers: each option with its mark', () => {
  const prompt = menu('question-multi-checked')!;
  assert.equal(prompt.multiple, true);
  assert.deepEqual(
    prompt.choices.map((c) => [c.key, c.checked]),
    [
      ['1', false],
      ['2', true],
      ['3', false],
    ],
  );
  assert.equal(prompt.freeRow?.key, '4');
});

test('the field reads as closed until it opens, as empty on blank rows, and then what it holds', () => {
  assert.equal(field('question'), null);
  assert.equal(field('question-multi-checked'), null);
  assert.equal(field('permission'), null);
  assert.deepEqual(field('question-free-open'), { text: '' });
  // Only its last rows: the first line is out of sight.
  assert.deepEqual(field('question-free-typed'), { text: 'segunda línea; con "comillas" $HOME `x`\n\ncuarta;' });
  assert.deepEqual(field('question-multi-free-typed'), { text: 'y kiwi,\n"con dos líneas"' });
});

test('a long text shows only its last rows, which is what the field reads', () => {
  const rows = field('question-free-long')!.text.split('\n');
  assert.equal(rows.length, 3);
  assert.match(rows[2]!, /final$/);
});

test('a question of more than 24 rows, as a tall pane draws one that did not fit, is read whole', () => {
  // The captured question with its two options made 15 rows long each, wrapped as agy does: full rows with no indent.
  const long = (option: string) => [`${option} ${'muy '.repeat(40)}`.slice(0, 138), ...Array<string>(14).fill('largo '.repeat(23))].join('\n');
  const screen = capture('question', 'agy').replace(/^.*1\. Red.*$/m, long('> 1.')).replace(/^.*2\. Blue.*$/m, long('  2.'));
  const prompt = agy.parseChoices(screen);
  assert.deepEqual(prompt?.choices.map((c) => c.key), ['1', '2']);
  assert.equal(prompt!.freeRow?.key, '3');
});
